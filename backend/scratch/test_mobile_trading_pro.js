
import fetch from 'node-fetch';

const BASE_URL = 'https://testing.hcfinvest.com/api/mobile/v1';
const EMAIL = 'test_user_final_999@example.com';
const PASSWORD = 'Password123';

async function testProTradingApis() {
    console.log('--- Testing Mobile PRO Trading APIs ---');
    
    // 1. Login
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;
    const accountId = '69e9224be03c797bb1875455'; // Use a dummy account ID for testing

    // 2. Test Trading Settings
    console.log('\nTesting Trading Settings...');
    const settingsRes = await fetch(`${BASE_URL}/profile/trading-settings`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultLotSize: 0.1, oneClickTrading: true })
    });
    console.log('Settings Result:', await settingsRes.json());

    // 3. Test Symbol Info
    console.log('\nTesting Symbol Info...');
    const infoRes = await fetch(`${BASE_URL}/market/info/EURUSD`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('Symbol Info:', (await infoRes.json()).success ? 'SUCCESS' : 'FAILED');

    // 4. Test Active Positions
    console.log('\nTesting Active Positions...');
    const posRes = await fetch(`${BASE_URL}/trade/positions/${accountId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('Positions Result:', (await posRes.json()).success ? 'SUCCESS' : 'FAILED');

    // 5. Test Pending Orders
    console.log('\nTesting Pending Orders...');
    const pendRes = await fetch(`${BASE_URL}/trade/pending/${accountId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('Pending Result:', (await pendRes.json()).success ? 'SUCCESS' : 'FAILED');

    // 6. Test Close All (Dry Run)
    console.log('\nTesting Close All...');
    const closeRes = await fetch(`${BASE_URL}/trade/close-all`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, type: 'ALL' })
    });
    console.log('Close All Result:', await closeRes.json());
}

testProTradingApis();
