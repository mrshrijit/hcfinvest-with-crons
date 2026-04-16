import dotenv from 'dotenv';
import fetch from 'node-fetch';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
const ALLTICK_REST_URL = 'https://quote.alltick.io/quote-b-api';

async function searchSymbol(query) {
    console.log(`🔍 Searching AllTick for: ${query}...`);
    const url = `${ALLTICK_REST_URL}/search?token=${ALLTICK_TOKEN}&query=${query}`;
    
    try {
        const response = await fetch(url);
        const result = await response.json();
        console.log('Search Result:', JSON.stringify(result, null, 2));
    } catch (err) {
        console.error('❌ Search Error:', err.message);
    }
}

searchSymbol('XAG');
searchSymbol('Silver');
