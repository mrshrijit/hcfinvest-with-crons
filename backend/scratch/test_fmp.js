import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

const FMP_API_URL = 'https://financialmodelingprep.com/api/v3/economic_calendar';
const apiKey = process.env.FMP_API_KEY;

async function testFMP() {
    console.log('Testing FMP with key:', apiKey);
    try {
        const from = '2024-04-15';
        const to = '2024-04-20';
        const response = await axios.get(FMP_API_URL, {
            params: { from, to, apikey: apiKey }
        });
        console.log('Success! Count:', response.data.length);
        if (response.data.length > 0) {
            console.log('Sample event:', response.data[0].event, 'Actual:', response.data[0].actual);
        } else {
            console.log('No events found for this range.');
        }
    } catch (error) {
        console.error('Error:', error.response?.data || error.message);
    }
}

testFMP();
