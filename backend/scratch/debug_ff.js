import axios from 'axios';
const FOREX_FACTORY_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';

async function test() {
  try {
    const response = await axios.get(FOREX_FACTORY_URL);
    console.log('Sample Event Keys:', Object.keys(response.data[0]));
    console.log('Sample Event Data:', response.data[0]);
  } catch (e) {
    console.error('Error:', e.message);
  }
}
test();
