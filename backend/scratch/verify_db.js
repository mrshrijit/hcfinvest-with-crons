import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config({ path: './.env' });

async function verifyConnection() {
    try {
        console.log('Connecting to:', process.env.MONGODB_URI.substring(0, 30) + '...');
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ MongoDB connection successful!');
        process.exit(0);
    } catch (err) {
        console.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    }
}

verifyConnection();
