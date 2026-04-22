import DynamicGroup from '../models/DynamicGroup.js';
import PrivateDeal from '../models/PrivateDeal.js';
import PrivateAssignment from '../models/PrivateAssignment.js';

class IBRuleEngine {
    constructor() {
        this.globalCache = new Map();
        this.privateCache = new Map();
        this.isInitialized = false;
    }

    /**
     * Initialize the Rule Engine by loading all active dynamic groups 
     * and private assignments into memory.
     */
    async init() {
        try {
            console.log('[IBRuleEngine] Initializing tiered rule cache...');
            
            // 1. Load Global Dynamic Groups
            const dynamicGroups = await DynamicGroup.find({ status: 'ACTIVE' });
            const newGlobalCache = new Map();
            let globalRuleCount = 0;

            dynamicGroups.forEach(groupDoc => {
                groupDoc.rules.forEach(rule => {
                    const key = `${rule.group.toUpperCase()}_${rule.symbol.toUpperCase()}_${rule.level}`;
                    newGlobalCache.set(key, {
                        type: rule.type,
                        value: rule.value,
                        source: `DYNAMIC:${groupDoc.name}`
                    });
                    globalRuleCount++;
                });
            });

            // 2. Load Private Deals & Assignments
            const assignments = await PrivateAssignment.find({ status: 'ACTIVE' }).populate('dealId');
            const newPrivateCache = new Map();
            let privateRuleCount = 0;

            assignments.forEach(assign => {
                if (assign.dealId && assign.dealId.status === 'ACTIVE') {
                    assign.dealId.rules.forEach(rule => {
                        // Key for private deals includes the userId
                        const key = `${assign.ibUserId.toString()}_${rule.group.toUpperCase()}_${rule.symbol.toUpperCase()}_${rule.level}`;
                        newPrivateCache.set(key, {
                            type: rule.type,
                            value: rule.value,
                            source: `PRIVATE:${assign.dealId.name}`
                        });
                        privateRuleCount++;
                    });
                }
            });

            this.globalCache = newGlobalCache;
            this.privateCache = newPrivateCache;
            this.isInitialized = true;
            
            console.log(`[IBRuleEngine] Cache loaded. Global: ${globalRuleCount} rules, Private: ${privateRuleCount} rules.`);
        } catch (error) {
            console.error('[IBRuleEngine] Initialization failed:', error.message);
        }
    }

    /**
     * Get commission rule based on Group, Symbol, and Level.
     * Logic Priority (O(1) Resolution):
     * 1. Check Private Deal Cache (Assigned to specific user)
     * 2. Check Global Dynamic Group Cache
     * 3. Fallback to IB Plan (Handled by the caller service)
     */
    getRule(group, symbol, level, userId = null) {
        if (!this.isInitialized) {
            console.warn('[IBRuleEngine] Accessing cache before initialization!');
        }

        // Try Private Cache first if userId is provided
        if (userId) {
            const privateKey = `${userId.toString()}_${String(group).toUpperCase()}_${String(symbol).toUpperCase()}_${level}`;
            const privateRule = this.privateCache.get(privateKey);
            if (privateRule) return privateRule;
        }

        // Fallback to Global Cache
        const globalKey = `${String(group).toUpperCase()}_${String(symbol).toUpperCase()}_${level}`;
        return this.globalCache.get(globalKey) || null;
    }

    /**
     * Refresh the cache when an admin updates dynamic rules or assignments.
     */
    async refresh() {
        await this.init();
    }
}

export default new IBRuleEngine();
