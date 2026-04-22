import { Worker } from 'bullmq';
import mongoose from 'mongoose';
import User from '../../../models/User.js';
import IBWallet from '../models/IBWallet.js';
import IBCommission from '../models/IBCommission.js';
import IBPlan from '../models/IBPlan.js';
import ibRuleEngine from './ibRuleEngine.js';
import ibRepository from '../repositories/ibRepository.js';
import redisClient from '../../../services/redisClient.js';

const REDIS_CONNECTION = {
    host: redisClient.options.host,
    port: redisClient.options.port,
    password: redisClient.options.password,
    maxRetriesPerRequest: null
};

/**
 * IB Commission Worker
 * Processes background commission payouts for closed trades.
 */
export const startIBWorker = (io) => {
    const worker = new Worker('tradeCommissionQueue', async (job) => {
        const { tradeId, userId, symbol, group, lot, volume } = job.data;
        
        console.log(`[IB Worker] Processing trade ${tradeId} for user ${userId}`);

        try {
            // 1. Get Trader and Hierarchy
            const trader = await User.findById(userId);
            if (!trader || !trader.ibPath) {
                console.log(`[IB Worker] Trader ${userId} has no IB path. Skipping.`);
                return;
            }

            // 2. Resolve Uplines (Materailized Path: ,root,p1,p2,trader,)
            const hierarchy = trader.ibPath.split(',').filter(Boolean);
            const uplines = hierarchy.reverse().slice(1); // [DirectParent, GrandParent, ...]

            if (uplines.length === 0) {
                console.log(`[IB Worker] No uplines for trader ${userId}.`);
                return;
            }

            // 3. Fetch Upline Users with Plans
            const ibUsers = await User.find({ _id: { $in: uplines } }).populate('ibPlanId');
            
            // Map for quick lookup to maintain order
            const ibMap = new Map(ibUsers.map(u => [u._id.toString(), u]));

            const walletUpdates = [];
            const commissionLogs = [];

            // 4. Process each level (1 to 5)
            for (let i = 0; i < Math.min(uplines.length, 5); i++) {
                const ibId = uplines[i];
                const ibUser = ibMap.get(ibId.toString());
                if (!ibUser || !ibUser.isIB || ibUser.ibStatus !== 'ACTIVE') continue;

                const level = i + 1;

                // Priority 1: Dynamic / Private Rule Override (O(1) Memory Cache)
                let rule = ibRuleEngine.getRule(group, symbol, level, ibId);
                let source = rule ? rule.source : 'UNKNOWN';


                // Priority 2: Standard IB Plan Fallback
                if (!rule && ibUser.ibPlanId) {
                    const planLevel = ibUser.ibPlanId.levels?.find(l => l.level === level);
                    if (planLevel) {
                        rule = {
                            type: planLevel.type || ibUser.ibPlanId.commissionType || 'PER_LOT',
                            value: planLevel.value
                        };
                        source = 'IB_PLAN';
                    }
                }

                if (!rule || rule.value <= 0) continue;

                // 5. Duplicate Check
                const exists = await IBCommission.findOne({ tradeId, ibUserId: ibId });
                if (exists) {
                    console.log(`[IB Worker] Duplicate detected for Trade:${tradeId} IB:${ibId}. Skipping.`);
                    continue;
                }

                // 6. Calculate Amount
                let commission = 0;
                if (rule.type === 'PER_LOT') {
                    commission = lot * rule.value;
                } else if (rule.type === 'PERCENT') {
                    commission = (rule.value / 100) * volume;
                }

                if (commission > 0) {
                    // Accumulate Wallet Update
                    walletUpdates.push({
                        updateOne: {
                            filter: { userId: ibId },
                            update: { 
                                $inc: { 
                                    balance: commission, 
                                    totalEarned: commission 
                                } 
                            },
                            upsert: true
                        }
                    });

                    // Accumulate Commission Log
                    commissionLogs.push({
                        tradeId,
                        traderId: userId,
                        ibUserId: ibId,
                        level,
                        amount: commission,
                        ruleType: rule.type,
                        symbol,
                        lots: lot,
                        volume,
                        status: 'PROCESSED'
                    });

                    // Real-time notification
                    if (io) {
                        io.to(ibId.toString()).emit('ib:commission', { 
                            amount: commission,
                            tradeId,
                            symbol,
                            level
                        });
                    }
                }
            }

            // 7. Bulk Execution
            if (walletUpdates.length > 0) {
                await Promise.all([
                    IBWallet.bulkWrite(walletUpdates),
                    IBCommission.insertMany(commissionLogs),
                    ibRepository.incrementTradingStatsBulk(uplines, { lot, commission: commissionLogs.reduce((sum, log) => sum + log.amount, 0) })
                ]);
                console.log(`[IB Worker] Successfully processed ${commissionLogs.length} levels for trade ${tradeId}`);
            }

        } catch (error) {
            console.error(`[IB Worker] Critical error processing job ${job.id}:`, error.message);
            throw error; // Let BullMQ handle retry
        }
    }, {
        connection: REDIS_CONNECTION,
        concurrency: 5 // Process 5 trades in parallel
    });

    worker.on('failed', (job, err) => {
        console.error(`[IB Worker] Job ${job.id} failed:`, err.message);
    });

    worker.on('completed', (job) => {
        console.log(`[IB Worker] Job ${job.id} completed successfully.`);
    });

    console.log('[IB Worker] Commission system started and listening for jobs...');
    return worker;
};
