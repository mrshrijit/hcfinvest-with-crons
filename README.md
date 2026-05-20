# HC Finvest (With Crons)

This is the backend and frontend repository for the HC Finvest platform, featuring advanced automated scheduling (Crons) and distributed systems management.

## Key Features

- **Automated Dividend Adjustments (`dividendAdjustmentCron.js`)**: Automatically calculates and applies dividends to user trading accounts for open positions at 07:00 UTC daily.
- **Weekend Market Freeze (`weekendFreezeCron.js`)**: Automatically disables trading globally at Friday 22:00 UTC and resumes at Sunday 22:00 UTC to simulate real-world market closures.
- **Redis Distributed Locks**: Built-in support for Redis (`ioredis`) with `SETNX` distributed locking to ensure that cron jobs scale safely across multiple instances without race conditions or duplicate execution.
- **Administrative API**: RESTful endpoints to manage the `DividendSchedule` (`POST`, `GET`, `DELETE` via `/api/admin/dividend-schedule`).

## Setup and Running

1. Make sure MongoDB and Redis are running locally or remotely.
2. Provide your `.env` variables (e.g., `REDIS_HOST`, `REDIS_PORT`, `MONGODB_URI`).
3. Start the backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. Start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
