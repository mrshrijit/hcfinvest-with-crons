/**
 * Cleanup Script: Market Gap Dot Removal
 * 
 * Usage: node backend/scripts/cleanupMarketGaps.js
 * 
 * This script connects to the HCFinvest MongoDB and deletes all candles that were
 * created during the daily maintenance breaks (21:00-22:00 UTC).
 * This will instantly clean up the "dots" and flat lines on your charts.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Utility for paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

import Candle from '../models/Candle.js';

async function runCleanup() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌ MONGODB_URI not found in .env');
    process.exit(1);
  }

  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(uri);
    console.log('✅ Connected successfully.');

    // 🚀 Symbols that have the daily break (21:00-22:00 UTC)
    const targetSymbols = [
      'XAUUSD', 'XAGUSD',      // Metals
      'US30', 'US100', 'US500', // US Indices
      'GER40', 'UK100', 'FRA40' // European Indices
    ];

    console.log(`🧹 Cleaning up stray candles for ${targetSymbols.length} symbols...`);

    for (const symbol of targetSymbols) {
      /**
       * Mongoose $expr allows us to use aggregation operators in find/delete.
       * We find candles where the UTC hour of the "time" field is exactly 21.
       * (21:00 UTC up to 21:59 UTC)
       */
      const result = await Candle.deleteMany({
        symbol: symbol,
        $expr: { $eq: [{ $hour: "$time" }, 21] }
      });

      if (result.deletedCount > 0) {
        console.log(`✨ [${symbol}] Removed ${result.deletedCount} stray candles from the daily break.`);
      } else {
        console.log(`[${symbol}] No stray candles found in the break window.`);
      }
    }

    console.log('\n✅ Cleanup complete. Your charts will now be clean on the next reload.');
    process.exit(0);

  } catch (err) {
    console.error('❌ Cleanup failed:', err.message);
    process.exit(1);
  }
}

runCleanup();
