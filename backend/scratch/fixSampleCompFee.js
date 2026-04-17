import mongoose from 'mongoose';
import Competition from '../models/Compitition.js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve('backend/.env') });

async function fixFee() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const result = await Competition.updateMany(
      { competitionName: /Sample Competition/i },
      { $set: { entryFee: 0 } }
    );

    console.log(`Updated ${result.modifiedCount} competitions. Setting fee to 0.`);

    await mongoose.disconnect();
  } catch (err) {
    console.error('Error:', err);
  }
}

fixFee();
