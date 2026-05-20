// import { Worker } from 'bullmq';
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
    console.log('[IB Worker Mock] Commission system bypassed (Redis disabled)');
    return null;
};
