
import fetch from 'node-fetch';

const BASE_URL = 'https://testing.hcfinvest.com/api/mobile/v1';
const EMAIL = 'test_user_final_999@example.com';
const PASSWORD = 'Password123'; // Assuming this is the test password

async function testProfileApi() {
    console.log('--- Testing Mobile Profile API ---');
    
    // 1. Login
    console.log('Logging in...');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD })
    });
    const loginData = await loginRes.json();
    
    if (!loginData.token) {
        console.error('Login failed:', loginData);
        return;
    }
    const token = loginData.token;
    console.log('Login successful. Token acquired.');

    // 2. Get Profile
    console.log('\nFetching Profile...');
    const profileRes = await fetch(`${BASE_URL}/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const profileData = await profileRes.json();
    console.log('Profile Data:', JSON.stringify(profileData, null, 2));

    // 3. Update Profile
    console.log('\nUpdating Profile...');
    const updateRes = await fetch(`${BASE_URL}/profile/update`, {
        method: 'PUT',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
            firstName: 'UpdatedName',
            lastName: 'UpdatedLast',
            phone: '9876543210',
            city: 'New York'
        })
    });
    const updateData = await updateRes.json();
    console.log('Update Result:', JSON.stringify(updateData, null, 2));

    // 4. Update Bank Details
    console.log('\nUpdating Bank Details...');
    const bankRes = await fetch(`${BASE_URL}/profile/bank-details`, {
        method: 'PUT',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
            bankDetails: {
                bankName: 'Global Bank',
                accountNumber: '123456789'
            },
            upiId: 'test@upi'
        })
    });
    const bankData = await bankRes.json();
    console.log('Bank Update Result:', JSON.stringify(bankData, null, 2));

    // 5. Change Password
    console.log('\nChanging Password...');
    const passRes = await fetch(`${BASE_URL}/profile/change-password`, {
        method: 'PATCH',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
            currentPassword: PASSWORD,
            newPassword: 'NewPassword123'
        })
    });
    const passData = await passRes.json();
    console.log('Password Change Result:', JSON.stringify(passData, null, 2));

    // 6. Verify Login with New Password
    console.log('\nVerifying login with new password...');
    const newLoginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: EMAIL, password: 'NewPassword123' })
    });
    const newLoginData = await newLoginRes.json();
    if (newLoginData.token) {
        console.log('Login with new password successful!');
    } else {
        console.error('Login with new password failed:', newLoginData);
    }

    // Cleanup: Revert password back
    console.log('\nCleaning up (reverting password)...');
    await fetch(`${BASE_URL}/profile/change-password`, {
        method: 'PATCH',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${newLoginData.token}`
        },
        body: JSON.stringify({ 
            currentPassword: 'NewPassword123',
            newPassword: PASSWORD
        })
    });
}

testProfileApi();
