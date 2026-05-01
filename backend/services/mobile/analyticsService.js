import mongoose from 'mongoose';
import Trade from '../../models/Trade.js';
import Transaction from '../../models/Transaction.js';
import ibService from '../../modules/ib/services/ibService.js';
import marketInsightService from '../../services/marketInsightService.js';
import MarketEvent from '../../models/MarketEvent.js';
import MarketNews from '../../models/MarketNews.js';

class AnalyticsService {
    /**
     * Get trading performance analytics for a specific account
     */
    async getTradingAnalytics(accountId, period = 'all', userId = null) {
        const query = { status: 'CLOSED' };
        
        if (accountId) {
            query.tradingAccountId = new mongoose.Types.ObjectId(accountId);
        } else if (userId) {
            query.userId = new mongoose.Types.ObjectId(userId);
        } else {
            return { summary: { totalTrades: 0, totalPnl: 0 }, equityCurve: [], symbolBreakdown: [], dailyPnl: [] };
        }
        
        if (period !== 'all') {
            const days = parseInt(period);
            if (!isNaN(days)) {
                const startDate = new Date();
                startDate.setDate(startDate.getDate() - days);
                query.closedAt = { $gte: startDate };
            }
        }

        const trades = await Trade.find(query).sort({ closedAt: 1 }).lean();

        if (trades.length === 0) {
            return {
                summary: {
                    totalTrades: 0,
                    winTrades: 0,
                    lossTrades: 0,
                    winRate: 0,
                    totalPnl: 0,
                    averageWin: 0,
                    averageLoss: 0,
                    profitFactor: 0
                },
                equityCurve: [],
                symbolBreakdown: [],
                dailyPnl: []
            };
        }

        let totalPnl = 0;
        let winTrades = 0;
        let lossTrades = 0;
        let totalWinAmount = 0;
        let totalLossAmount = 0;
        const symbolStats = {};
        const dailyStats = {};
        const equityCurve = [];
        
        let peakEquity = 0;
        let maxDrawdownValue = 0;
        let currentEquity = 0;

        trades.forEach(trade => {
            const pnl = trade.realizedPnl || 0;
            totalPnl += pnl;
            currentEquity += pnl;

            if (pnl > 0) {
                winTrades++;
                totalWinAmount += pnl;
            } else if (pnl < 0) {
                lossTrades++;
                totalLossAmount += Math.abs(pnl);
            }

            // Drawdown calculation
            if (currentEquity > peakEquity) {
                peakEquity = currentEquity;
            }
            const currentDrawdown = peakEquity - currentEquity;
            if (currentDrawdown > maxDrawdownValue) {
                maxDrawdownValue = currentDrawdown;
            }

            // Symbol breakdown
            if (!symbolStats[trade.symbol]) {
                symbolStats[trade.symbol] = { symbol: trade.symbol, pnl: 0, trades: 0 };
            }
            symbolStats[trade.symbol].pnl += pnl;
            symbolStats[trade.symbol].trades++;

            // Daily Stats
            const date = trade.closedAt.toISOString().split('T')[0];
            if (!dailyStats[date]) {
                dailyStats[date] = 0;
            }
            dailyStats[date] += pnl;

            equityCurve.push({
                date: trade.closedAt,
                pnl: Math.round(totalPnl * 100) / 100
            });
        });

        const totalTrades = trades.length;
        const dailyPnl = Object.keys(dailyStats).map(date => ({
            date,
            pnl: Math.round(dailyStats[date] * 100) / 100
        })).sort((a, b) => a.date.localeCompare(b.date));

        const symbolBreakdown = Object.values(symbolStats)
            .map(s => ({ ...s, pnl: Math.round(s.pnl * 100) / 100 }))
            .sort((a, b) => b.pnl - a.pnl);

        return {
            summary: {
                totalTrades,
                winTrades,
                lossTrades,
                winRate: Math.round((winTrades / totalTrades) * 1000) / 10,
                totalPnl: Math.round(totalPnl * 100) / 100,
                averageWin: winTrades > 0 ? Math.round((totalWinAmount / winTrades) * 100) / 100 : 0,
                averageLoss: lossTrades > 0 ? Math.round((totalLossAmount / lossTrades) * 100) / 100 : 0,
                profitFactor: totalLossAmount > 0 ? Math.round((totalWinAmount / totalLossAmount) * 100) / 100 : totalWinAmount > 0 ? 99 : 0,
                maxDrawdown: Math.round(maxDrawdownValue * 100) / 100
            },
            equityCurve,
            symbolBreakdown,
            dailyPnl
        };
    }

    /**
     * Get IB Analytics for the user
     */
    async getIBAnalytics(userId) {
        const [stats, earnings, referrals, performance] = await Promise.all([
            ibService.getIBStats(userId),
            ibService.getEarningsAnalytics(userId, 30),
            ibService.getReferralAnalytics(userId, 30),
            ibService.getPerformanceAnalytics(userId)
        ]);

        return {
            stats,
            earningsTrend: earnings,
            referralGrowth: referrals,
            performanceBreakdown: performance
        };
    }

    /**
     * Get Market Analytics (Unified Feed)
     */
    async getMarketAnalytics() {
        const [feed, alerts] = await Promise.all([
            marketInsightService.getUnifiedFeed(),
            marketInsightService.getAlerts ? marketInsightService.getAlerts() : [] // Fallback if method differs
        ]);

        // If marketInsightService doesn't have getAlerts, manually fetch
        let finalAlerts = alerts;
        if (finalAlerts.length === 0) {
            finalAlerts = await marketInsightService.MarketAlert?.find().sort({ time: -1 }).limit(10) || [];
        }

        return {
            feed: feed.slice(0, 50), // Limit for mobile
            alerts: finalAlerts
        };
    }
}

export default new AnalyticsService();
