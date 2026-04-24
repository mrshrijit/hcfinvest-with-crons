
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

async function findTestUser() {
    await mongoose.connect(process.env.MONGODB_URI);
    const user = await User.findOne({ email: /test/i });
    if (user) {
        console.log('Found test user:', user.email);
    } else {
        const anyUser = await User.findOne();
        console.log('Found any user:', anyUser.email);
    }
    process.exit(0);
}

findTestUser();
