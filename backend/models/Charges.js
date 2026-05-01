import mongoose from 'mongoose'

const chargesSchema = new mongoose.Schema({
  // Hierarchy level - higher priority overrides lower
  // Priority: USER > INSTRUMENT > SEGMENT > ACCOUNT_TYPE > GLOBAL
  level: {
    type: String,
    enum: ['TRADING_ACCOUNT', 'USER', 'INSTRUMENT', 'SEGMENT', 'ACCOUNT_TYPE', 'GLOBAL'],
    required: true
  },
  // Reference IDs based on level
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  tradingAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TradingAccount',
    default: null
  },
  instrumentSymbol: {
    type: String,
    default: null
  },
  segment: {
    type: String,
    enum: ['Forex', 'Crypto', 'Commodities', 'Indices', 'Metals', null],
    default: null
  },
  accountTypeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AccountType',
    default: null
  },
  
  // ============ SPREAD SETTINGS ============
  // Spread is added to the price (BUY gets higher price, SELL gets lower price)
  // For Forex: Value in PIPS (e.g., 1.5 = 1.5 pips = 0.00015 for EURUSD, 0.015 for USDJPY)
  // For Metals: Value in cents (e.g., 50 = $0.50 for XAUUSD)
  // For Crypto: Value in USD (e.g., 10 = $10 spread)
  spreadType: {
    type: String,
    enum: ['FIXED', 'PERCENTAGE'],
    default: 'FIXED'
  },
  spreadValue: {
    type: Number,
    default: null
  },
  
  // ============ COMMISSION SETTINGS ============
  // Commission charged per lot on each execution (buy/sell/close)
  commissionType: {
    type: String,
    enum: ['PER_LOT', 'PER_TRADE', 'PERCENTAGE'],
    default: 'PER_LOT'
  },
  commissionValue: {
    type: Number,
    default: null
  },
  // When to charge commission
  commissionOnBuy: {
    type: Boolean,
    default: true
  },
  commissionOnSell: {
    type: Boolean,
    default: true
  },
  commissionOnClose: {
    type: Boolean,
    default: false
  },
  
  // ============ SWAP SETTINGS ============
  // Overnight fees (charged daily at rollover time)
  swapLong: {
    type: Number,
    default: null
  },
  swapShort: {
    type: Number,
    default: null
  },
  swapType: {
    type: String,
    enum: ['POINTS', 'PERCENTAGE'],
    default: 'POINTS'
  },
  
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true })

// Compound index for efficient lookups
chargesSchema.index({ level: 1, tradingAccountId: 1, userId: 1, instrumentSymbol: 1, segment: 1, accountTypeId: 1 })

// Static method to get applicable charges for a trade
// Priority: TRADING_ACCOUNT > USER > INSTRUMENT > ACCOUNT_TYPE > SEGMENT > GLOBAL
chargesSchema.statics.getChargesForTrade = async function(userId, symbol, segment, accountTypeId, tradingAccountId = null, preloadedData = null) {
  const normSymbol = String(symbol || '').toUpperCase().replace(/\.I$/i, '')
  
  // Build query to find all potentially applicable charges (use cache if provided)
  const allCharges = preloadedData?.allCharges || await this.find({ isActive: true }).sort({ createdAt: -1 })
  
  // Filter and Return merged results
  const applicable = allCharges.filter(charge => {
    const chargeSymbol = charge.instrumentSymbol ? String(charge.instrumentSymbol).toUpperCase().replace(/\.I$/i, '') : null

    if (charge.level === 'TRADING_ACCOUNT') {
      if (!charge.tradingAccountId || charge.tradingAccountId.toString() !== tradingAccountId?.toString()) return false
      if (chargeSymbol && chargeSymbol !== normSymbol) return false
      return true
    }

    if (charge.level === 'USER') {
      if (!charge.userId || charge.userId.toString() !== userId?.toString()) return false
      if (chargeSymbol && chargeSymbol !== normSymbol) return false
      return true
    }
    
    if (charge.level === 'INSTRUMENT') {
      if (chargeSymbol !== normSymbol) return false
      if (charge.accountTypeId && charge.accountTypeId.toString() !== accountTypeId?.toString()) return false
      return true
    }
    
    if (charge.level === 'ACCOUNT_TYPE') {
      if (!charge.accountTypeId || charge.accountTypeId.toString() !== accountTypeId?.toString()) return false
      if (charge.segment && charge.segment !== segment) return false
      return true
    }
    
    if (charge.level === 'SEGMENT') {
      return (charge.segment === segment)
    }
    
    return charge.level === 'GLOBAL'
  })

  // Use the helper to merge
  const result = this.mergeCharges(applicable)

  // Fallback to AccountType defaults (only if not explicitly overridden by higher levels)
  if (accountTypeId) {
    const accountType = preloadedData?.accountTypes?.find(a => a._id.toString() === accountTypeId?.toString()) 
                       || await mongoose.model('AccountType').findById(accountTypeId)
    if (accountType) {
      if (!result.wasExplicitlySet.spread && result.spreadValue === 0 && accountType.minSpread > 0) {
        result.spreadValue = accountType.minSpread
        result.spreadType = 'FIXED'
      }
      if (!result.wasExplicitlySet.commission && result.commissionValue === 0 && accountType.commission > 0) {
        result.commissionValue = accountType.commission
        result.commissionType = 'PER_LOT'
      }
    }
  }
  
  return result
}

// Logic Helper - Can be called directly for simulation/frontend-spread-lists
chargesSchema.statics.mergeCharges = function(applicableCharges) {
  const priorityOrder = { 'GLOBAL': 1, 'SEGMENT': 2, 'ACCOUNT_TYPE': 3, 'INSTRUMENT': 4, 'USER': 5, 'TRADING_ACCOUNT': 6 }
  
  // Sort least specific first so higher priority overwrites
  const sorted = [...applicableCharges].sort((a, b) => priorityOrder[a.level] - priorityOrder[b.level])

  const result = {
    spreadType: 'FIXED', spreadValue: 0,
    commissionType: 'PER_LOT', commissionValue: 0,
    commissionOnBuy: true, commissionOnSell: true, commissionOnClose: false,
    swapLong: 0, swapShort: 0, swapType: 'POINTS',
    // ELITE: Track if values were explicitly set by a higher-priority level
    wasExplicitlySet: { spread: false, commission: false, swap: false }
  }
  
  const levelsSet = { spread: 0, commission: 0, swap: 0 }

  for (const charge of sorted) {
    const p = priorityOrder[charge.level]

    if (charge.spreadValue !== undefined && charge.spreadValue !== null) {
      if (p > levelsSet.spread) {
        result.spreadValue = charge.spreadValue
        result.spreadType = charge.spreadType
        levelsSet.spread = p
        result.wasExplicitlySet.spread = (p > 1) // GLOBAL (1) is not considered an 'explicit override'
      }
    }

    if (charge.commissionValue !== undefined && charge.commissionValue !== null) {
      if (p > levelsSet.commission) {
        result.commissionValue = charge.commissionValue
        result.commissionType = charge.commissionType
        result.commissionOnBuy = charge.commissionOnBuy
        result.commissionOnSell = charge.commissionOnSell
        result.commissionOnClose = charge.commissionOnClose
        levelsSet.commission = p
        result.wasExplicitlySet.commission = (p > 1)
      }
    }

    if ((charge.swapLong !== undefined && charge.swapLong !== null) || (charge.swapShort !== undefined && charge.swapShort !== null)) {
      if (p > levelsSet.swap) {
        result.swapLong = charge.swapLong || 0
        result.swapShort = charge.swapShort || 0
        result.swapType = charge.swapType
        levelsSet.swap = p
        result.wasExplicitlySet.swap = (p > 1)
      }
    }
  }

  return result
}

export default mongoose.model('Charges', chargesSchema)
