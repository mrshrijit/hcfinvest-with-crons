import mongoose from 'mongoose';
import dotenv from 'dotenv';
import analyticsService from '../services/mobile/analyticsService.js';
import TradingAccount from '../models/TradingAccount.js';
import User from '../models/User.js';

dotenv.config({ path: './backend/.env' });

async function test() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // Find a test user and their account
        const account = await TradingAccount.findOne();
        if (!account) {
            console.log('No trading account found to test with');
            process.exit(0);
        }

        console.log(`Testing with Account: ${account._id} (User: ${account.userId})`);

        // 1. Test Trading Analytics
        console.log('\n--- Trading Analytics ---');
        const tradingData = await analyticsService.getTradingAnalytics(account._id, 'all');
        console.log('Summary:', JSON.stringify(tradingData.summary, null, 2));
        console.log('Symbol Breakdown Count:', tradingData.symbolBreakdown.length);
        console.log('Daily PnL Count:', tradingData.dailyPnl.length);

        // 2. Test IB Analytics
        const user = await User.findById(account.userId);
        if (user && user.isIB) {
            console.log('\n--- IB Analytics ---');
            const ibData = await analyticsService.getIBAnalytics(user._id);
            console.log('Stats:', JSON.stringify(ibData.stats, null, 2));
        } else {
            console.log('\nUser is not IB, skipping IB analytics test');
        }

        // 3. Test Market Analytics
        console.log('\n--- Market Analytics ---');
        const marketData = await analyticsService.getMarketAnalytics();
        console.log('Feed Items:', marketData.feed.length);
        console.log('Alerts Count:', marketData.alerts.length);

        console.log('\nTests Completed Successfully');
        process.exit(0);
    } catch (error) {
        console.error('Test Failed:', error);
        process.exit(1);
    }
}

test();
