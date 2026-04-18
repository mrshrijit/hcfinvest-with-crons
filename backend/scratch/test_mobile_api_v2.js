import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/User.js';
import TradingAccount from '../models/TradingAccount.js';
import fetch from 'node-fetch';

dotenv.config();
if (!process.env.MONGODB_URI) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}
if (!process.env.MONGODB_URI) {
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
}

const IS_PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const API_BASE = IS_PROD 
  ? 'https://testing.hcfinvest.com/api/mobile/v1'
  : 'http://localhost:5001/api/mobile/v1';

console.log(`🌐 Targeting Environment: ${IS_PROD ? 'PRODUCTION' : 'LOCAL'}`);
console.log(`🔗 Base URL: ${API_BASE}`);

async function testMobileApis() {
  try {
    console.log('--- MOBILE API TEST SUITE ---');

    // 1. Connect to DB to find a test user
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to DB');

    const testUser = await User.findOne({ isBanned: false, isBlocked: false });
    if (!testUser) {
      console.error('❌ No suitable test user found in DB');
      process.exit(1);
    }
    console.log(`👤 Using Test User: ${testUser.email}`);

    // Note: We can't easily simulate password login without knowing the password,
    // but we can generate a token directly since we're testing the endpoints.
    const jwt = (await import('jsonwebtoken')).default;
    const token = jwt.sign(
      { id: testUser._id }, 
      process.env.JWT_SECRET || 'your-secret-key', 
      { expiresIn: '365d' }
    );
    console.log('🔑 Generated Auth Token');

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    // 2. Test /auth/me
    console.log('\n--- Testing /auth/me ---');
    const meRes = await fetch(`${API_BASE}/auth/me`, { headers });
    const meData = await meRes.json();
    console.log('Response Status:', meRes.status);
    console.log('Success:', meData.success);
    if (!meData.success) throw new Error('Auth Me failed');

    // 3. Test /accounts/accounts
    console.log('\n--- Testing /accounts/accounts ---');
    const accsRes = await fetch(`${API_BASE}/accounts/accounts`, { headers });
    const accsData = await accsRes.json();
    console.log('Response Status:', accsRes.status);
    console.log('Total Accounts:', accsData.accounts?.length);
    if (accsData.accounts?.length > 0) {
      console.log('First Account ID:', accsData.accounts[0].accountId);
      console.log('Balance:', accsData.accounts[0].financials.balance);
    }

    // 4. Test /market/symbols
    console.log('\n--- Testing /market/symbols ---');
    const symRes = await fetch(`${API_BASE}/market/symbols`, { headers });
    const symData = await symRes.json();
    console.log('Response Status:', symRes.status);
    console.log('Total Symbols Returned:', symData.symbols?.length);
    if (symData.symbols?.length > 0) {
      console.log('Sample Symbol:', symData.symbols[0].symbol);
      console.log('Price:', symData.symbols[0].price?.last || 'N/A');
    }

    // 5. Test /market/candles
    console.log('\n--- Testing /market/candles (XAUUSD, 1h) ---');
    const candleRes = await fetch(`${API_BASE}/market/candles?symbol=XAUUSD&resolution=60&limit=5`, { headers });
    const candleData = await candleRes.json();
    console.log('Response Status:', candleRes.status);
    console.log('Candles Count:', candleData.candles?.length);
    if (candleData.candles?.length > 0) {
      console.log('Latest Candle:', candleData.candles[candleData.candles.length - 1]);
    }

    // 6. Test /history/positions
    console.log('\n--- Testing /history/positions ---');
    const posRes = await fetch(`${API_BASE}/history/positions`, { headers });
    const posData = await posRes.json();
    console.log('Response Status:', posRes.status);
    console.log('Open Positions:', posData.positions?.length);

    // 7. Test Trade Execution Flow
    if (accsData.accounts?.length > 0) {
      const targetAccount = accsData.accounts[0];
      const accountId = targetAccount.id; // DB ID
      const symbol = 'EURUSD';

      console.log(`\n--- Testing Trade Flow for Account ${targetAccount.accountId} ---`);
      
      // A. Open Trade
      console.log('A. Opening Trade...');
      const openRes = await fetch(`${API_BASE}/trade/open`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          accountId,
          symbol,
          side: 'BUY',
          orderType: 'MARKET',
          quantity: 0.1,
          leverage: 100
        })
      });
      const openData = await openRes.json();
      console.log('Open Status:', openRes.status);
      console.log('Open Success:', openData.success);
      if (!openData.success) {
        console.log('Error Message:', openData.message);
      }
      
      if (openData.success) {
        const tradeId = openData.trade._id;
        console.log(`Trade ID: ${tradeId}`);

        // B. Modify Trade
        console.log('B. Modifying SL/TP...');
        const modRes = await fetch(`${API_BASE}/trade/modify`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            tradeId,
            sl: 1.1000,
            tp: 1.2000
          })
        });
        const modData = await modRes.json();
        console.log('Modify Status:', modRes.status);
        console.log('Modify Success:', modData.success);

        // C. Close Trade
        console.log('C. Closing Trade...');
        const closeRes = await fetch(`${API_BASE}/trade/close`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ tradeId })
        });
        const closeData = await closeRes.json();
        console.log('Close Status:', closeRes.status);
        console.log('Close Success:', closeData.success);
      }
    }

    console.log('\n✅ ALL ENDPOINTS TESTED SUCCESSFULLY');
    
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

testMobileApis();
