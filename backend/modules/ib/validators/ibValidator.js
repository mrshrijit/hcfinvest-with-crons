import Joi from 'joi';

export const createPlanSchema = Joi.object({
    name: Joi.string().required().trim(),
    type: Joi.string().valid('TRADITIONAL').default('TRADITIONAL'),
    levels: Joi.array().items(
        Joi.object({
            level: Joi.number().required(),
            type: Joi.string().valid('PER_LOT', 'PERCENT').required(),
            value: Joi.number().required()
        })
    ).min(1).required(),
    minUsers: Joi.number().min(0).default(0),
    minLot: Joi.number().min(0).default(0),
    minBalance: Joi.number().min(0).default(0),
    status: Joi.string().valid('ACTIVE', 'INACTIVE').default('ACTIVE')
});

export const updatePlanSchema = Joi.object({
    name: Joi.string().trim(),
    type: Joi.string().valid('TRADITIONAL'),
    levels: Joi.array().items(
        Joi.object({
            level: Joi.number().required(),
            type: Joi.string().valid('PER_LOT', 'PERCENT').required(),
            value: Joi.number().required()
        })
    ).min(1),
    minUsers: Joi.number().min(0),
    minLot: Joi.number().min(0),
    minBalance: Joi.number().min(0),
    status: Joi.string().valid('ACTIVE', 'INACTIVE')
});

export const approveRequestSchema = Joi.object({
    requestId: Joi.string().required(),
    selectedPlanId: Joi.string().required()
});

export const rejectRequestSchema = Joi.object({
    requestId: Joi.string().required()
});

// --- Phase 1 Step 2: Client Management ---
export const getClientsQuerySchema = Joi.object({
    page: Joi.number().min(1).default(1),
    limit: Joi.number().min(1).max(100).default(10),
    search: Joi.string().allow('').default(''),
    planId: Joi.string().allow('').default(''),
    status: Joi.string().valid('ACTIVE', 'DISABLED', '').default('')
});

export const reassignIBSchema = Joi.object({
    userId: Joi.string().required(),
    newParentId: Joi.string().required()
});

export const updateIBPlanSchema = Joi.object({
    userId: Joi.string().required(),
    planId: Joi.string().required()
});

export const updateIBStatusSchema = Joi.object({
    userId: Joi.string().required(),
    status: Joi.string().valid('ACTIVE', 'DISABLED').required()
});

