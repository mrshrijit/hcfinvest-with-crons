import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Charges from '../models/Charges.js';
import { getInstrumentConfig } from '../utils/instrumentRegistry.js';

dotenv.config();

/**
 * Enhanced Charges Seeder for HCFinvest
 * Ensures all major pairs have institutional-grade spreads and commissions.
 * Priority: INSTRUMENT level charges will be created for each symbol.
 */

const symbols = [
  // Forex Major
  'EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP',
  // JPY Pairs
  'USDJPY', 'EURJPY', 'GBPJPY',
  // Metals
  'XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD',
  // Commodities
  'USOIL', 'UKOIL', 'NGAS',
  // Crypto
  'BTCUSD', 'ETHUSD', 'LTCUSD',
  // Indices
  'US30', 'US500', 'US100', 'UK100', 'GER40', 'JP225'
];

async function seedCharges() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hcfinvest';
    console.log(`Connecting to MongoDB at ${mongoUri}...`);
    await mongoose.connect(mongoUri);
    console.log('✅ Connected.');

    // 1. Clear existing GLOBAL and INSTRUMENT level charges to prevent duplicates
    console.log('Cleaning up existing charges...');
    await Charges.deleteMany({ level: { $in: ['GLOBAL', 'INSTRUMENT'] } });

    // 2. Seed GLOBAL Default
    // These apply to any symbol not explicitly defined at INSTRUMENT level
    console.log('Seeding GLOBAL default charges...');
    await Charges.create({
      level: 'GLOBAL',
      spreadType: 'FIXED',
      spreadValue: 15, // 1.5 Pips / 15 points
      commissionType: 'PER_LOT',
      commissionValue: 10,
      swapLong: -5.0,
      swapShort: -2.0,
      swapType: 'POINTS',
      isActive: true
    });

    // 3. Seed Specific INSTRUMENT charges
    console.log(`Seeding specific charges for ${symbols.length} instruments...`);
    
    for (const sym of symbols) {
      const config = getInstrumentConfig(sym);
      let spread = 12;      // Default 1.2 Pips / 12 Points
      let commission = 7;   // Default $7/lot
      let sLong = -5.0;
      let sShort = -2.0;
      let sType = 'POINTS';

      // --- Institutional Calibration ---
      
      if (config.type === 'FOREX') {
        spread = 15;        // 1.5 Pips
        commission = 7;
      } else if (config.type === 'JPY') {
        spread = 20;        // 2.0 Pips equivalent
        commission = 7;
      } else if (config.type === 'METAL') {
        if (sym === 'XAUUSD') {
          spread = 12;      // ~0.12 Gold Points
          commission = 10;
        } else if (sym === 'XAGUSD') {
          spread = 20;      // ~0.020 Silver Points
          commission = 10;
        } else {
          spread = 30;
          commission = 15;
        }
      } else if (config.type === 'CRYPTO') {
        // Crypto often has wider spreads and zero commission on retail platforms
        spread = 500;       // $5.00 for BTC? (Scaled by 1.0 multiplier)
        commission = 0;
        sLong = -25.0;      // Higher crypto swaps
        sShort = -15.0;
      } else if (config.type === 'INDEX') {
        spread = 20;        // 2.0 Index Points
        commission = 5;     // Lower commission for indices
      } else if (config.type === 'COMMODITY') {
        spread = 40;
        commission = 10;
      }

      await Charges.create({
        level: 'INSTRUMENT',
        instrumentSymbol: sym,
        spreadType: 'FIXED',
        spreadValue: spread,
        commissionType: 'PER_LOT',
        commissionValue: commission,
        swapLong: sLong,
        swapShort: sShort,
        swapType: sType,
        isActive: true
      });
      console.log(`- Seeded ${sym} (type: ${config.type}, spread: ${spread}, comm: ${commission})`);
    }

    console.log('✅ Seeding complete.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding FAILED:', err.message);
    process.exit(1);
  }
}

seedCharges();
