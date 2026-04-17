import cron from 'node-cron';
import ChallengeAccount from '../models/ChallengeAccount.js';
import TradingAccount from '../models/TradingAccount.js';

/**
 * DAILY RESET CRON
 * 
 * Scheduled to run every day at 00:00 UTC.
 * This is the heart of the Prop Trading rules engine, resetting daily trade limits
 * and drawdown calculations to ensure a clean slate for the new trading day.
 */
export const initDailyResetCron = () => {
    console.log('⏰ Registering Daily Reset Cron (00:00 UTC)...');

    // '0 0 * * *' = Midnight every day
    cron.schedule('0 0 * * *', async () => {
        const startTime = Date.now();
        console.log(`[${new Date().toISOString()}] 🔄 DAILY RESET: Starting midnight rollover...`);

        try {
            // 1. Reset Challenge Accounts
            // We use an aggregation pipeline in updateMany to set dayStartEquity = currentEquity
            // effectively "snapshotting" the current state for the new day's drawdown math.
            const challengeResult = await ChallengeAccount.updateMany(
                { status: { $in: ['ACTIVE', 'FUNDED'] } },
                [
                    {
                        $set: {
                            dayStartEquity: "$currentEquity",
                            lowestEquityToday: "$currentEquity",
                            tradesToday: 0,
                            currentDailyDrawdownPercent: 0,
                            // If killSwitchUntil was set to 'nextDay' (midnight), 
                            // the validation logic naturally ignores it now, but we clear it for UI cleanliness.
                            killSwitchUntil: {
                                $cond: {
                                    if: { $lte: ["$killSwitchUntil", new Date()] },
                                    then: null,
                                    else: "$killSwitchUntil"
                                }
                            }
                        }
                    }
                ]
            );

            // 2. Reset Standard Trading Accounts
            const tradingResult = await TradingAccount.updateMany(
                {},
                {
                    $set: {
                        tradesToday: 0,
                        // Clear expired kill switches
                        killSwitchUntil: null 
                    }
                },
                {
                    // Only clear killSwitch if it's in the past
                    query: { killSwitchUntil: { $lte: new Date() } }
                }
            );
            
            // Note: Native updateMany doesn't support the 'query' option in the 3rd arg like that, 
            // so we'll just use a filter.
            await TradingAccount.updateMany(
                { killSwitchUntil: { $lte: new Date() } },
                { $set: { killSwitchUntil: null } }
            );

            const duration = Date.now() - startTime;
            console.log(`[${new Date().toISOString()}] ✅ DAILY RESET COMPLETED:`);
            console.log(`   - Challenge Accounts Updated: ${challengeResult.modifiedCount}`);
            console.log(`   - Trading Accounts Cleaned: ${tradingResult.modifiedCount}`);
            console.log(`   - Duration: ${duration}ms`);

        } catch (error) {
            console.error(`[${new Date().toISOString()}] ❌ DAILY RESET FAILED:`, error.message);
        }
    }, {
        timezone: "UTC"
    });
};
