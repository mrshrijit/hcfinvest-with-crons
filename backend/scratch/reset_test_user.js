
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

async function resetTestUser() {
    await mongoose.connect(process.env.MONGODB_URI);
    const user = await User.findOne({ email: 'test_user_final_999@example.com' });
    if (user) {
        user.password = 'Password123';
        await user.save();
        console.log('Password reset for test_user_final_999@example.com');
    } else {
        console.log('Test user not found');
    }
    process.exit(0);
}

resetTestUser();
