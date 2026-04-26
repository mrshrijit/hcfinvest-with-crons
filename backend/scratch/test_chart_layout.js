import mongoose from 'mongoose';
import dotenv from 'dotenv';
import ChartLayout from '../models/ChartLayout.js';

dotenv.config({ path: './backend/.env' });

async function test() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        const testUserId = new mongoose.Types.ObjectId('69b69d44f42d13b797f43ea7');
        const testSymbol = 'BTCUSD';
        const testLayoutData = {
            panes: [
                {
                    sources: [
                        { type: 'MainSeries', id: 'MS1', properties: { color: '#ff0000' } }
                    ]
                }
            ],
            drawings: [
                { type: 'TrendLine', points: [{ price: 77000, time: 123456789 }] }
            ]
        };

        // 1. Test Save (Insert)
        console.log('\n--- Testing Save (Insert) ---');
        const savedLayout = await ChartLayout.findOneAndUpdate(
            { userId: testUserId, symbol: testSymbol },
            { layoutData: testLayoutData },
            { new: true, upsert: true }
        );
        console.log('Saved Layout Symbol:', savedLayout.symbol);
        console.log('Saved Layout Data Length:', JSON.stringify(savedLayout.layoutData).length);

        // 2. Test Load
        console.log('\n--- Testing Load ---');
        const loadedLayout = await ChartLayout.findOne({ userId: testUserId, symbol: testSymbol });
        console.log('Loaded Layout Symbol:', loadedLayout.symbol);
        console.log('Loaded Layout Data Matches:', JSON.stringify(loadedLayout.layoutData) === JSON.stringify(testLayoutData));

        // 3. Test Update (Upsert)
        console.log('\n--- Testing Update (Upsert) ---');
        const updatedLayoutData = { ...testLayoutData, background: '#000000' };
        const updatedLayout = await ChartLayout.findOneAndUpdate(
            { userId: testUserId, symbol: testSymbol },
            { layoutData: updatedLayoutData },
            { new: true, upsert: true }
        );
        console.log('Updated Layout Background:', updatedLayout.layoutData.background);

        console.log('\nTests Completed Successfully');
        process.exit(0);
    } catch (error) {
        console.error('Test Failed:', error);
        process.exit(1);
    }
}

test();
