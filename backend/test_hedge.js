import mongoose from 'mongoose';
import tradeEngine from './services/tradeEngine.js';
import TradingAccount from './models/TradingAccount.js';
import Trade from './models/Trade.js';
import dotenv from 'dotenv';

dotenv.config();

async function testHedge() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to DB');

  const accountId = '66041926678229b9f7a7ebc4'; // Test account
  
  // Mock prices
  const prices = {
    'XAUUSD': { bid: 2350, ask: 2351, rawBid: 2350, rawAsk: 2351 }
  };

  // Create two hedged trades
  const buyTrade = {
    symbol: 'XAUUSD',
    side: 'BUY',
    marginUsed: 100,
    quantity: 1,
    status: 'OPEN',
    swap: 0,
    openPrice: 2350
  };

  const sellTrade = {
    symbol: 'XAUUSD',
    side: 'SELL',
    marginUsed: 100,
    quantity: 1,
    status: 'OPEN',
    swap: 0,
    openPrice: 2351
  };

  const summary = await tradeEngine.getAccountSummary(accountId, [buyTrade, sellTrade], prices);
  
  console.log('--- Hedge Test Results ---');
  console.log(`Buy Margin: 100, Sell Margin: 100`);
  console.log(`Institutional Used Margin: ${summary.usedMargin}`);
  
  if (summary.usedMargin === 100) {
    console.log('✅ PASS: Hedged margin uses Max(Buy, Sell) = 100');
  } else {
    console.log('❌ FAIL: Hedged margin is incorrect');
  }

  process.exit(0);
}

testHedge();
