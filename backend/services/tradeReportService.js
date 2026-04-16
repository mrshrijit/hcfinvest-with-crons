import User from '../models/User.js';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import emailService from './emailService.js';

/**
 * TradeReportService handles the generation and delivery of daily trading summaries.
 * Designed for production scale with batch processing and robust error handling.
 */
class TradeReportService {
  /**
   * Generates and sends daily trade reports to users who had closed trades today.
   * @param {Date} date Optional date to report for (defaults to today)
   */
  async generateDailyReports(date = new Date()) {
    console.log('📊 Starting Daily Trade Report Generation...');
    
    // Start of the day being reported (UTC by default)
    const reportDateStart = new Date(date);
    reportDateStart.setHours(0, 0, 0, 0); 
    
    const reportDateEnd = new Date(date);
    reportDateEnd.setHours(23, 59, 59, 999);

    try {
      // 1. Find unique users with trades closed during the report period
      const activeUserIds = await Trade.distinct('userId', {
        status: 'CLOSED',
        closedAt: { $gte: reportDateStart, $lte: reportDateEnd }
      });
      
      console.log(`Found ${activeUserIds.length} users with trading activity on ${reportDateStart.toDateString()}.`);
      
      if (activeUserIds.length === 0) {
        console.log('No trading activity for this period. Skipping reports.');
        return { success: true, count: 0 };
      }

      // 2. Process in batches to handle production scale and avoid memory overhead
      const batchSize = 50;
      let processedCount = 0;
      
      for (let i = 0; i < activeUserIds.length; i += batchSize) {
        const batchIds = activeUserIds.slice(i, i + batchSize);
        const users = await User.find({ _id: { $in: batchIds } });
        
        // Use Promise.all for concurrent batch processing
        await Promise.all(users.map(user => this.sendDailyReportToUser(user, reportDateStart, reportDateEnd)));
        
        processedCount += users.length;
        console.log(`Progress: ${processedCount}/${activeUserIds.length} reports processed.`);
      }

      console.log('✅ Daily Trade Report Generation completed successfully.');
      return { success: true, count: processedCount };
      
    } catch (error) {
      console.error('❌ Error in generateDailyReports:', error);
      throw error;
    }
  }

  /**
   * Internal helper to aggregate data and send email to a specific user
   */
  async sendDailyReportToUser(user, startDate, endDate) {
    try {
      // Fetch closed trades for the period
      const closedTrades = await Trade.find({
        userId: user._id,
        status: 'CLOSED',
        closedAt: { $gte: startDate, $lte: endDate }
      }).sort({ closedAt: -1 });

      if (closedTrades.length === 0) return;

      // Calculate daily stats
      let totalPnl = 0;
      closedTrades.forEach(t => {
        totalPnl += (t.realizedPnl || 0);
      });

      // Get user's trading account balances (Live accounts only)
      const accounts = await TradingAccount.find({ 
        userId: user._id, 
        isDemo: false,
        status: { $ne: 'Closed' } 
      });
      
      const totalBalance = accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);
      
      // Format total PnL with consistent currency styling
      const pnlSign = totalPnl >= 0 ? '+' : '-';
      const pnlColor = totalPnl >= 0 ? '#16a34a' : '#dc2626';
      const formattedPnl = `<span style="color: ${pnlColor}; font-weight: bold;">${pnlSign}$${Math.abs(totalPnl).toFixed(2)}</span>`;

      // Build the detailed trades HTML table
      const tradesTable = this._buildTradesTable(closedTrades);

      const displayDate = startDate.toLocaleDateString('en-US', { 
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
      });

      // Send via common email template architecture
      await emailService.sendTemplateEmail({
        to: user.email,
        toName: user.firstName,
        userId: user._id,
        templateSlug: 'daily-trade-report',
        data: {
          date: displayDate,
          total_trades: closedTrades.length,
          total_pnl: formattedPnl,
          balance: `$${totalBalance.toFixed(2)}`,
          equity: `$${totalBalance.toFixed(2)}`, // In daily report, Balance = Equity after market close (fixed)
          trades_table_html: tradesTable
        },
        category: 'notification',
        metadata: {
          type: 'daily_report',
          reportDate: startDate.toISOString()
        }
      });

    } catch (err) {
      console.error(`Failed to send report to ${user.email}:`, err.message);
    }
  }

  /**
   * Constructs a clean, professional HTML table for trade details
   * @private
   */
  _buildTradesTable(trades) {
    const headerStyle = "padding: 12px 10px; text-align: left; border-bottom: 2px solid #edf2f7; background: #f8fafc; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569;";
    const cellStyle = "padding: 12px 10px; border-bottom: 1px solid #edf2f7; font-size: 13px; color: #1e293b;";

    const rows = trades.map(t => {
      const pnl = t.realizedPnl || 0;
      const pnlColor = pnl >= 0 ? '#16a34a' : '#dc2626';
      const sideColor = t.side === 'BUY' ? '#2563eb' : '#ea580c';
      
      return `
        <tr>
          <td style="${cellStyle}">
            <div style="font-weight: 700; color: #0f172a;">${t.symbol}</div>
            <div style="font-size: 11px; color: #64748b;">${new Date(t.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </td>
          <td style="${cellStyle}">
            <span style="background: ${sideColor}15; color: ${sideColor}; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 11px;">${t.side}</span>
          </td>
          <td style="${cellStyle}">${t.quantity.toFixed(2)}</td>
          <td style="${cellStyle}">$${(t.openPrice || 0).toFixed(5)}</td>
          <td style="${cellStyle}">$${(t.closePrice || 0).toFixed(5)}</td>
          <td style="${cellStyle}; font-weight: 700; color: ${pnlColor}; text-align: right;">
            ${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)}
          </td>
        </tr>
      `;
    }).join('');

    return `
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; min-width: 500px; border: 1px solid #e2e8f0; font-family: sans-serif;">
        <thead>
          <tr>
            <th style="${headerStyle}">Instrument</th>
            <th style="${headerStyle}">Side</th>
            <th style="${headerStyle}">Lots</th>
            <th style="${headerStyle}">Entry</th>
            <th style="${headerStyle}">Exit</th>
            <th style="${headerStyle}; text-align: right;">Profit/Loss</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }
}

export default new TradeReportService();
