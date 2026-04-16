import 'dotenv/config';
import mongoose from 'mongoose';
import tradeReportService from '../services/tradeReportService.js';

/**
 * TEST SCRIPT: Manually triggers the Daily Trade Report generation.
 * This script connects to the DB, runs the report orchestrator, and logs results.
 */
async function test() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/hcf';
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');

    console.log('🚀 Triggering Daily Trade Report manual run...');
    
    // We run it for the current day
    const result = await tradeReportService.generateDailyReports();
    
    console.log('--------------------------------------------------');
    console.log('📊 TEST RESULTS');
    console.log(`Success: ${result.success}`);
    console.log(`Reports Processed: ${result.count}`);
    console.log('--------------------------------------------------');

    await mongoose.disconnect();
    console.log('👋 Disconnected from MongoDB');
    process.exit(0);
  } catch (err) {
    console.error('❌ Test Execution Failed:', err);
    process.exit(1);
  }
}

test();
