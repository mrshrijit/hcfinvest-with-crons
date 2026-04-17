import { HistoryService } from './backend/charting/HistoryService.js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

async function testHistory() {
  try {
    console.log('Fetching XAUUSD history...');
    const candles = await HistoryService.fetch('XAUUSD', '1m', null, null, 5);
    console.log('Latest XAUUSD candles:', JSON.stringify(candles, null, 2));
    
    console.log('Fetching EURUSD history...');
    const eurusd = await HistoryService.fetch('EURUSD', '1m', null, null, 5);
    console.log('Latest EURUSD candles:', JSON.stringify(eurusd, null, 2));
  } catch (err) {
    console.error('Test failed:', err);
  }
  process.exit(0);
}

testHistory();
