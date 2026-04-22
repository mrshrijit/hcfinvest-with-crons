import { Queue } from 'bullmq';
import redisClient from '../../../services/redisClient.js';

/**
 * IB Commission Queue Service
 * Decouples trade closure from commission logic to maintain institutional-grade execution speed.
 */

const REDIS_CONNECTION = {
    host: redisClient.options.host,
    port: redisClient.options.port,
    password: redisClient.options.password,
    maxRetriesPerRequest: null // Required by BullMQ
};

const commissionQueue = new Queue('tradeCommissionQueue', {
    connection: REDIS_CONNECTION,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: false
    }
});

/**
 * Adds a trade to the commission processing queue.
 * @param {Object} tradeData - { tradeId, userId, symbol, group, lot, volume }
 */
export const addCommissionJob = async (tradeData) => {
    try {
        await commissionQueue.add('PROCESS_COMMISSION', tradeData, {
            jobId: `comm_${tradeData.tradeId}` // Deduplication at queue level
        });
        console.log(`[IB Queue] Enqueued commission job for trade: ${tradeData.tradeId}`);
    } catch (err) {
        console.error(`[IB Queue] Failed to enqueue job for trade ${tradeData.tradeId}:`, err.message);
    }
};

export default commissionQueue;
