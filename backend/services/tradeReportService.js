import User from '../models/User.js';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import Transaction from '../models/Transaction.js';
import emailService from './emailService.js';
import alltickApiService from './alltickApiService.js';

/**
 * TradeReportService handles the generation and delivery of MT5-style daily trading confirmation statements.
 * Designed to replicate the professional "Exness" layout with precise accounting of deals, positions, and orders.
 */
class TradeReportService {
  /**
   * Generates and sends daily trade reports to all users with activity.
   * @param {Date} date Optional date to report for (defaults to today)
   */
  async generateDailyReports(date = new Date()) {
    console.log('📊 Starting Detailed Daily Trade Statement Generation...');
    
    const reportDateStart = new Date(date);
    reportDateStart.setHours(0, 0, 0, 0); 
    
    const reportDateEnd = new Date(date);
    reportDateEnd.setHours(23, 59, 59, 999);

    try {
      // Find all users who are "active" today:
      // 1. Had a trade closed today
      // 2. Currently have an open position
      // 3. Currently have a pending order
      // 4. Had a financial transaction today
      const [closedUserIds, openUserIds, pendingUserIds, transactionUserIds] = await Promise.all([
        Trade.distinct('userId', { status: 'CLOSED', closedAt: { $gte: reportDateStart, $lte: reportDateEnd } }),
        Trade.distinct('userId', { status: 'OPEN' }),
        Trade.distinct('userId', { status: 'PENDING' }),
        Transaction.distinct('userId', { status: 'Completed', updatedAt: { $gte: reportDateStart, $lte: reportDateEnd } })
      ]);

      const activeUserIds = [...new Set([...closedUserIds, ...openUserIds, ...pendingUserIds, ...transactionUserIds])];
      
      console.log(`Found ${activeUserIds.length} users with any activity/state on ${reportDateStart.toDateString()}.`);
      
      if (activeUserIds.length === 0) {
        console.log('No activity found. Skipping reports.');
        return { success: true, count: 0 };
      }

      // Sync live prices for the entire run
      const livePrices = await alltickApiService.getAllPrices();

      const batchSize = 50;
      let processedCount = 0;
      
      for (let i = 0; i < activeUserIds.length; i += batchSize) {
        const batchIds = activeUserIds.slice(i, i + batchSize);
        const users = await User.find({ _id: { $in: batchIds } });
        
        await Promise.all(users.map(user => this.sendDetailedStatementToUser(user, reportDateStart, reportDateEnd, livePrices)));
        
        processedCount += users.length;
        console.log(`Progress: ${processedCount}/${activeUserIds.length} statements processed.`);
      }

      console.log('✅ Detailed Daily Statement Generation completed successfully.');
      return { success: true, count: processedCount };
      
    } catch (error) {
      console.error('❌ Error in generateDailyReports:', error);
      throw error;
    }
  }

  /**
   * Aggregates multi-source data and sends the MT5-style statement
   */
  async sendDetailedStatementToUser(user, startDate, endDate, livePrices) {
    try {
      // 1. Fetch Data
      const [closedTrades, transactions, openTrades, pendingTrades, accounts] = await Promise.all([
        Trade.find({ userId: user._id, status: 'CLOSED', closedAt: { $gte: startDate, $lte: endDate } }).sort({ closedAt: 1 }),
        Transaction.find({ userId: user._id, status: 'Completed', updatedAt: { $gte: startDate, $lte: endDate } }).sort({ updatedAt: 1 }),
        Trade.find({ userId: user._id, status: 'OPEN' }).sort({ createdAt: 1 }),
        Trade.find({ userId: user._id, status: 'PENDING' }).sort({ createdAt: 1 }),
        TradingAccount.find({ userId: user._id, isDemo: false, status: { $ne: 'Closed' } })
      ]);

      if (accounts.length === 0) return; // Only for live trading accounts

      // For simplicity, we aggregate metrics across all live accounts (unified statement)
      // Standard production usually handles one account per statement, but here we unify for the user.
      const accountNo = accounts[0].accountNo || 'N/A';
      const currency = accounts[0].currency || 'USD';
      const currentBalance = accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);
      
      // 2. Calculate Floating PnL and Margin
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

      const currentEquity = currentBalance + totalFloatingPnl;
      const availableMargin = Math.max(0, currentEquity - totalMarginUsed);

      // 3. Financial Logic for Deals and Summary
      const closedTradePnl = closedTrades.reduce((sum, t) => sum + (t.realizedPnl || 0), 0);
      const netFinancials = transactions.reduce((sum, tx) => {
        if (tx.type === 'Deposit') return sum + tx.amount;
        if (tx.type === 'Withdrawal') return sum - tx.amount;
        return sum;
      }, 0);

      // Previous Balance Calculation
      // prev_balance = current_balance - today_realized_pnl - net_deposits
      const prevBalance = currentBalance - closedTradePnl - netFinancials;
      const prevEquity = prevBalance; // Simplified start-of-day equity assumption

      // 4. Generate HTML Rows
      const dealsRows = this._buildDealsHtml(closedTrades, transactions);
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
          account_no: accountNo,
          client_name: `${user.firstName} ${user.lastName || ''}`,
          currency: currency,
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
          type: 'daily_confirmation',
          reportDate: startDate.toISOString()
        }
      });

    } catch (err) {
      console.error(`Failed to send detailed statement to ${user.email}:`, err.message);
    }
  }

  _calculateFloatingPnl(trade, currentPrice) {
    if (!currentPrice || !trade.openPrice) return 0;
    const diff = trade.side === 'BUY' ? (currentPrice - trade.openPrice) : (trade.openPrice - currentPrice);
    
    // Default contract sizes for HCF
    let contractSize = 100000; // Standard Forex
    if (trade.symbol.includes('XAU') || trade.symbol.includes('XAG')) contractSize = 100;
    if (trade.symbol.includes('BTC') || trade.symbol.includes('ETH')) contractSize = 1;

    return diff * trade.quantity * contractSize;
  }

  _buildDealsHtml(trades, transactions) {
    if (trades.length === 0 && transactions.length === 0) {
      return '<tr><td colspan="13" class="no-trans">No transactions</td></tr>';
    }

    let html = '';
    
    // Transactions (Deposits/Withdrawals)
    transactions.forEach(tx => {
      const type = tx.type === 'Deposit' ? 'balance' : 'balance'; // MT5 uses 'balance' for financial ops
      const ticket = tx.transactionId || 'N/A';
      const comment = (tx.type === 'Deposit' ? 'D-' : 'W-') + (tx.transactionRef || ticket);
      const profit = tx.type === 'Deposit' ? tx.amount : -tx.amount;
      
      html += `<tr>
        <td>${tx.updatedAt.toISOString().slice(0, 19).replace('T', ' ').replace(/-/g, '.')}</td>
        <td>${ticket}</td>
        <td>${type}</td>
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
