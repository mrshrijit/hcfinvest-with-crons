import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import AccountType from '../models/AccountType.js';
import Charges from '../models/Charges.js';
import TradeSettings from '../models/TradeSettings.js';
import tradeEngine from '../services/tradeEngine.js';
import alltickApiService from '../services/alltickApiService.js';

dotenv.config({ path: './backend/.env' });

async function test() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // 1. Find a test user and their account
        const account = await TradingAccount.findOne();
        if (!account) {
            console.log('No trading account found to test with');
            process.exit(0);
        }

        const userId = account.userId;
        console.log(`Testing with User: ${userId}, Account: ${account._id}`);

        // 2. Open a few test trades
        console.log('\n--- Opening Test Trades ---');
        const symbol = 'BTCUSD';
        const prices = await alltickApiService.getLivePrice(symbol);
        if (!prices) {
            console.error('Market closed or no price available');
            process.exit(1);
        }

        const trade1 = await tradeEngine.openTrade(userId, account._id, symbol, 'FOREX', 'BUY', 'MARKET', 0.1, prices.bid, prices.ask);
        const trade2 = await tradeEngine.openTrade(userId, account._id, symbol, 'FOREX', 'SELL', 'MARKET', 0.1, prices.bid, prices.ask);
        
        console.log(`Opened Trade 1: ${trade1._id}`);
        console.log(`Opened Trade 2: ${trade2._id}`);

        // 3. Test Partial Close
        console.log('\n--- Testing Partial Close ---');
        const partialResult = await tradeEngine.closeTrade(trade1._id, prices.bid, prices.ask, 'USER', null, null, null, 0.05);
        console.log('Partial Close Result:', partialResult.trade.quantity === 0.05 ? 'SUCCESS (Quantity 0.05)' : 'FAILED');

        // 4. Test Modify SL/TP
        console.log('\n--- Testing Modify SL/TP ---');
        const modifyResult = await tradeEngine.modifyTrade(trade2._id, prices.bid - 10, prices.bid + 10);
        console.log('Modify Result SL:', modifyResult.stopLoss);
        console.log('Modify Result TP:', modifyResult.takeProfit);

        // 5. Test Bulk Close (Close All)
        console.log('\n--- Testing Bulk Close (ALL) ---');
        const openTrades = await Trade.find({ tradingAccountId: account._id, status: 'OPEN', userId });
        console.log(`Found ${openTrades.length} open trades to close`);

        for (const trade of openTrades) {
            await tradeEngine.closeTrade(trade._id, prices.bid, prices.ask, 'USER');
        }
        
        const remaining = await Trade.countDocuments({ tradingAccountId: account._id, status: 'OPEN', userId });
        console.log(`Remaining open trades: ${remaining}`);

        console.log('\nTests Completed Successfully');
        process.exit(0);
    } catch (error) {
        console.error('Test Failed:', error);
        process.exit(1);
    }
}

test();
