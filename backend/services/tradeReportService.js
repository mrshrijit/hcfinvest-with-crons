import User from '../models/User.js';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import Transaction from '../models/Transaction.js';
import emailService from './emailService.js';
import alltickApiService from './alltickApiService.js';

/**
 * TradeReportService handles the generation and delivery of per-account daily statements.
 * It strictly processes Real (isDemo: false) accounts with daily activity and provides 
 * a professional "Account ID -" based confirmation.
 */
class TradeReportService {
  /**
   * Generates and sends daily trade reports for all active REAL accounts.
   * @param {Date} date Optional date to report for (defaults to today)
   */
  async generateDailyReports(date = new Date()) {
    console.log('📊 Starting Per-Account Daily Statement Generation...');
    
    const reportDateStart = new Date(date);
    reportDateStart.setHours(0, 0, 0, 0); 
    
    const reportDateEnd = new Date(date);
    reportDateEnd.setHours(23, 59, 59, 999);

    try {
      // 1. Identify all REAL accounts with activity today or current open/pending state
      // Activity covers: 
      // - Closed trades today
      // - Transactions today
      // - Any currently open position
      // - Any currently pending order
      const [closedAccountIds, transactionAccountIds, openAccountIds, pendingAccountIds] = await Promise.all([
        Trade.distinct('tradingAccountId', { status: 'CLOSED', closedAt: { $gte: reportDateStart, $lte: reportDateEnd } }),
        Transaction.distinct('tradingAccountId', { status: 'Completed', updatedAt: { $gte: reportDateStart, $lte: reportDateEnd } }),
        Trade.distinct('tradingAccountId', { status: 'OPEN' }),
        Trade.distinct('tradingAccountId', { status: 'PENDING' })
      ]);

      const activeAccountIds = [...new Set([
        ...closedAccountIds, 
        ...transactionAccountIds, 
        ...openAccountIds, 
        ...pendingAccountIds
      ])];

      // 2. Fetch the actual accounts, strictly filtering for REAL accounts and Active status
      const activeRealAccounts = await TradingAccount.find({
        _id: { $in: activeAccountIds },
        isDemo: false,
        status: { $ne: 'Closed' }
      }).populate('userId');

      console.log(`Found ${activeRealAccounts.length} Real accounts with activity/state on ${reportDateStart.toDateString()}.`);
      
      if (activeRealAccounts.length === 0) {
        console.log('No Real account activity found. Skipping reports.');
        return { success: true, count: 0 };
      }

      // Sync live prices once for the batch
      const livePrices = await alltickApiService.getAllPrices();

      const batchSize = 50;
      let processedCount = 0;
      
      for (let i = 0; i < activeRealAccounts.length; i += batchSize) {
        const batch = activeRealAccounts.slice(i, i + batchSize);
        
        await Promise.all(batch.map(account => {
          if (!account.userId) return Promise.resolve();
          return this.sendDetailedStatementToAccount(account, reportDateStart, reportDateEnd, livePrices);
        }));
        
        processedCount += batch.length;
        console.log(`Progress: ${processedCount}/${activeRealAccounts.length} account statements processed.`);
      }

      console.log('✅ Per-Account Daily Statements completed successfully.');
      return { success: true, count: processedCount };
      
    } catch (error) {
      console.error('❌ Error in generateDailyReports:', error);
      throw error;
    }
  }

  /**
   * Aggregates data for a specific account and sends the MT5-style statement
   */
  async sendDetailedStatementToAccount(account, startDate, endDate, livePrices) {
    try {
      const user = account.userId;
      
      // 1. Fetch Data Filtering strictly by the specific tradingAccountId
      const [closedTrades, transactions, openTrades, pendingTrades] = await Promise.all([
        Trade.find({ tradingAccountId: account._id, status: 'CLOSED', closedAt: { $gte: startDate, $lte: endDate } }).sort({ closedAt: 1 }),
        Transaction.find({ 
          $or: [{ tradingAccountId: account._id }, { toTradingAccountId: account._id }, { fromTradingAccountId: account._id }],
          status: 'Completed', 
          updatedAt: { $gte: startDate, $lte: endDate } 
        }).sort({ updatedAt: 1 }),
        Trade.find({ tradingAccountId: account._id, status: 'OPEN' }).sort({ createdAt: 1 }),
        Trade.find({ tradingAccountId: account._id, status: 'PENDING' }).sort({ createdAt: 1 })
      ]);

      // 2. Calculate Floating PnL and Margin for this account
      let totalFloatingPnl = 0;
      let totalMarginUsed = 0;
      
      openTrades.forEach(t => {
        const priceObj = livePrices[t.symbol];
        if (priceObj) {
          const currentPrice = t.side === 'BUY' ? priceObj.bid : priceObj.ask;
          const pnl = this._calculateFloatingPnl(t, currentPrice);
          t.floatingPnl = pnl;
          t.marketPrice = currentPrice;
          totalFloatingPnl += pnl;
        } else {
          t.floatingPnl = 0;
          t.marketPrice = t.openPrice;
        }
        totalMarginUsed += (t.marginUsed || 0);
      });

      const currentBalance = account.balance || 0;
      const currentEquity = currentBalance + totalFloatingPnl;
      const availableMargin = Math.max(0, currentEquity - totalMarginUsed);

      // 3. Financial Logic for Deals and Summary
      const closedTradePnl = closedTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
      
      // Calculate net deposits/withdrawals/transfers for this specific account
      const netFinancials = transactions.reduce((sum, tx) => {
        // If it's a deposit or transfer-in to this account
        if (tx.type === 'Deposit' || tx.type === 'Transfer_To_Account' || tx.type === 'Account_Transfer_In') {
          return sum + tx.amount;
        }
        // If it's a withdrawal or transfer-out from this account
        if (tx.type === 'Withdrawal' || tx.type === 'Transfer_From_Account' || tx.type === 'Account_Transfer_Out') {
          return sum - tx.amount;
        }
        return sum;
      }, 0);

      // Previous Balance Calculation (Back-calc)
      // prev_balance = current_balance - today_realized_pnl - net_financials
      const prevBalance = currentBalance - closedTradePnl - netFinancials;
      const prevEquity = prevBalance; // Assumption for start-of-day

      // 4. Generate HTML Rows
      const dealsRows = this._buildDealsHtml(closedTrades, transactions, account._id);
      const positionsRows = this._buildPositionsHtml(openTrades, livePrices);
      const workingOrdersRows = this._buildWorkingOrdersHtml(pendingTrades);

      const displayDate = startDate.toISOString().split('T')[0].replace(/-/g, '.');
      const displayDateTime = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(/-/g, '.');

      // 5. Send Email
      await emailService.sendTemplateEmail({
        to: user.email,
        toName: user.firstName,
        userId: user._id,
        templateSlug: 'daily-trade-report',
        data: {
          account_no: account.accountId, // 8-digit identification number
          client_name: `${user.firstName} ${user.lastName || ''}`,
          currency: account.currency || 'USD',
          date: displayDate,
          datetime: displayDateTime,
          deals_rows_html: dealsRows,
          positions_rows_html: positionsRows,
          working_orders_rows_html: workingOrdersRows,
          closed_pnl: closedTradePnl.toFixed(2),
          deposit_withdrawal: netFinancials.toFixed(2),
          floating_pnl: totalFloatingPnl.toFixed(2),
          prev_balance: prevBalance.toFixed(2),
          prev_equity: prevEquity.toFixed(2),
          balance: currentBalance.toFixed(2),
          equity: currentEquity.toFixed(2),
          margin: totalMarginUsed.toFixed(2),
          available_margin: availableMargin.toFixed(2)
        },
        category: 'notification',
        metadata: {
          type: 'daily_confirmation_account',
          accountId: account.accountId,
          reportDate: startDate.toISOString()
        }
      });

    } catch (err) {
      console.error(`Failed to send per-account statement for account ID: ${account.accountId}:`, err.message);
    }
  }

  _calculateFloatingPnl(trade, currentPrice) {
    if (!currentPrice || !trade.openPrice) return 0;
    const diff = trade.side === 'BUY' ? (currentPrice - trade.openPrice) : (trade.openPrice - currentPrice);
    
    // Default contract sizes for HCF
    let contractSize = trade.contractSize || 100000; 
    if (trade.symbol.includes('XAU') || trade.symbol.includes('XAG')) contractSize = 100;

    return diff * trade.quantity * contractSize;
  }

  _buildDealsHtml(trades, transactions, currentAccountId) {
    if (trades.length === 0 && transactions.length === 0) {
      return '<tr><td colspan="13" class="no-trans">No transactions</td></tr>';
    }

    let html = '';
    
    // Transactions
    transactions.forEach(tx => {
      let profit = 0;
      let signPrefix = '';
      
      // Determine if it was an inflow or outflow relative to THIS account
      if (tx.tradingAccountId?.toString() === currentAccountId.toString() || 
          tx.toTradingAccountId?.toString() === currentAccountId.toString()) {
        profit = tx.amount;
      } else {
        profit = -tx.amount;
      }

      const ticket = tx.transactionId || 'N/A';
      const comment = (profit >= 0 ? 'D-' : 'W-') + (tx.transactionRef || ticket);
      
      html += `<tr>
        <td>${tx.updatedAt.toISOString().slice(0, 19).replace('T', ' ').replace(/-/g, '.')}</td>
        <td>${ticket}</td>
        <td>balance</td>
        <td></td><td></td><td></td><td></td>
        <td>${comment}</td>
        <td></td><td>0.00</td><td>0.00</td><td>0.00</td>
        <td align="right">${profit.toFixed(2)}</td>
      </tr>`;
    });

    // Trades
    trades.forEach(t => {
      const time = t.closedAt.toISOString().slice(0, 19).replace('T', ' ').replace(/-/g, '.');
      html += `<tr>
        <td>${time}</td>
        <td>${t.tradeId}</td>
        <td>${t.side.toLowerCase()}</td>
        <td>${t.quantity.toFixed(2)}</td>
        <td>${t.symbol}</td>
        <td>${(t.openPrice || 0).toFixed(5)}</td>
        <td>${t.tradeId}</td>
        <td></td><td>in/out</td>
        <td>${(t.commission || 0).toFixed(2)}</td>
        <td>0.00</td>
        <td>${(t.swap || 0).toFixed(2)}</td>
        <td align="right">${(t.realizedPnl || 0).toFixed(2)}</td>
      </tr>`;
    });

    return html;
  }

  _buildPositionsHtml(trades, livePrices) {
    if (trades.length === 0) {
      return '<tr><td colspan="11" class="no-trans">No transactions</td></tr>';
    }

    return trades.map(t => {
      const priceObj = livePrices[t.symbol] || { bid: t.openPrice, ask: t.openPrice };
      const marketPrice = t.side === 'BUY' ? priceObj.bid : priceObj.ask;
      const profit = this._calculateFloatingPnl(t, marketPrice);
      
      return `<tr>
        <td>${t.createdAt.toISOString().slice(0, 19).replace('T', ' ').replace(/-/g, '.')}</td>
        <td>${t.tradeId}</td>
        <td>${t.side.toLowerCase()}</td>
        <td>${t.quantity.toFixed(2)}</td>
        <td>${t.symbol}</td>
        <td>${(t.openPrice || 0).toFixed(5)}</td>
        <td>${(t.stopLoss || 0).toFixed(5)}</td>
        <td>${(t.takeProfit || 0).toFixed(5)}</td>
        <td>${marketPrice.toFixed(5)}</td>
        <td>${(t.swap || 0).toFixed(2)}</td>
        <td align="right">${profit.toFixed(2)}</td>
      </tr>`;
    }).join('');
  }

  _buildWorkingOrdersHtml(trades) {
    if (trades.length === 0) {
      return '<tr><td colspan="10" class="no-trans">No transactions</td></tr>';
    }

    return trades.map(t => {
      return `<tr>
        <td>${t.createdAt.toISOString().slice(0, 19).replace('T', ' ').replace(/-/g, '.')}</td>
        <td>${t.tradeId}</td>
        <td>${t.side.toLowerCase()} limit</td>
        <td>${t.quantity.toFixed(2)}</td>
        <td>${t.symbol}</td>
        <td>${(t.openPrice || 0).toFixed(5)}</td>
        <td>${(t.stopLoss || 0).toFixed(5)}</td>
        <td>${(t.takeProfit || 0).toFixed(5)}</td>
        <td>${(t.openPrice || 0).toFixed(5)}</td>
        <td></td>
      </tr>`;
    }).join('');
  }
}

export default new TradeReportService();
