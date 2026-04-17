import mongoose from 'mongoose';
import AccountType from '../models/AccountType.js';
import Competition from '../models/Compitition.js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve('backend/.env') });

async function checkCompetitionSetup() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const demoType = await AccountType.findOne({ isDemo: true });
    console.log('Demo Account Type found:', demoType ? 'YES' : 'NO');
    if (demoType) {
      console.log(' - Name:', demoType.name);
    }

    const comps = await Competition.find().limit(5);
    console.log('\nCompetitions Found:', comps.length);
    comps.forEach(c => {
      console.log(` - ${c.competitionName}: Fee=${c.entryFee}, Deposit=${c.initialDeposit}`);
    });

    await mongoose.disconnect();
  } catch (err) {
    console.error('Error:', err);
  }
}

checkCompetitionSetup();
