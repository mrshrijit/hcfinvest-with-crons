import express from 'express'
import Charges from '../models/Charges.js'

const router = express.Router()

// GET /api/charges/spreads - Get spreads for all symbols currently known by the registry
router.get('/spreads', async (req, res) => {
  try {
    const { userId, accountTypeId: rawAccountTypeId, tradingAccountId } = req.query
    
    // Normalize accountTypeId (handle "null", "undefined" strings from frontend)
    const accountTypeId = (rawAccountTypeId === 'null' || rawAccountTypeId === 'undefined' || !rawAccountTypeId) ? null : rawAccountTypeId;

    console.log(`[Charges] Fetching spreads for User: ${userId}, AccountType: ${accountTypeId}, TradingAccount: ${tradingAccountId}`);

    // Get all active charges once
    const allActiveCharges = await Charges.find({ isActive: true })

    // Build query to find specific user/accountType matches if provided
    // This allows mergeCharges to see relevant documents
    const spreadMap = {}
    
    // To be most dynamic, we'll look at the union of all symbols in the current Charges DB
    // PLUS any symbols that might have GLOBAL or SEGMENT rules
    const distinctSymbols = await Charges.distinct('instrumentSymbol', { isActive: true })
    
    // Fallback common symbols to ensure they get at least GLOBAL/SEGMENT rules
    const defaultSymbols = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 'ETHUSD', 'US30', 'US100'];
    const symbolsToProcess = [...new Set([...distinctSymbols.filter(Boolean), ...defaultSymbols])];

    // Helper to normalize
    const norm = (s) => String(s || '').toUpperCase().replace(/\.I$/i, '')

    for (const sym of symbolsToProcess) {
      const normSym = norm(sym)

      // Filter charges applicable to this specific symbol + user/account
      const applicable = allActiveCharges.filter(c => {
        const cSym = c.instrumentSymbol ? norm(c.instrumentSymbol) : null
        
        // TRADING_ACCOUNT level override
        if (c.level === 'TRADING_ACCOUNT') {
          return c.tradingAccountId?.toString() === tradingAccountId && (!cSym || cSym === normSym)
        }
        // USER level override
        if (c.level === 'USER') {
          return c.userId?.toString() === userId && (!cSym || cSym === normSym)
        }
        // INSTRUMENT level (Specific Asset)
        if (c.level === 'INSTRUMENT') {
          // Must match symbol
          if (cSym !== normSym) return false;
          // If the rule has an accountTypeId, it MUST match the user's account type
          if (c.accountTypeId && c.accountTypeId.toString() !== accountTypeId) return false;
          return true;
        }
        // ACCOUNT_TYPE level (Tier wide)
        if (c.level === 'ACCOUNT_TYPE') {
          return c.accountTypeId?.toString() === accountTypeId && (!c.segment || c.segment === c.segment) // Simplified segment check
        }
        // SEGMENT level
        if (c.level === 'SEGMENT') {
          // This requires knowing the segment of the symbol. 
          // For now, if it matches normSym or is null, we check it in mergeCharges
          return true; 
        }
        // GLOBAL level
        return c.level === 'GLOBAL'
      })

      // Use logic helper from Model
      const merged = Charges.mergeCharges(applicable)
      
      // LOG for XAUUSD specifically to help debug user issues
      if (normSym === 'XAUUSD' && applicable.length > 0) {
        console.log(`[Charges] XAUUSD applicable rules: ${applicable.length}, Merged Spread: ${merged.spreadValue} (${merged.wasExplicitlySet.spread ? 'Explicit' : 'Default'})`);
      }

      spreadMap[normSym] = {
        spread: merged.spreadValue,
        spreadType: merged.spreadType,
        commission: merged.commissionValue,
        commissionType: merged.commissionType,
        swapLong: merged.swapLong,
        swapShort: merged.swapShort,
        level: merged.level
      }
    }
    
    res.json({ success: true, spreads: spreadMap })
  } catch (error) {
    console.error('Error fetching spreads:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

// GET /api/charges - Get all charges with optional filters
router.get('/', async (req, res) => {
  try {
    const { segment, level, instrumentSymbol, userId } = req.query
    
    let query = { isActive: true }
    if (segment) query.segment = segment
    if (level) query.level = level
    if (instrumentSymbol) query.instrumentSymbol = instrumentSymbol
    if (userId) query.userId = userId

    const charges = await Charges.find(query)
      .populate('userId', 'name email mobile')
      .populate('tradingAccountId', 'accountId accountName')
      .sort({ level: 1, createdAt: -1 })
    res.json({ success: true, charges })
  } catch (error) {
    console.error('Error fetching charges:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

// GET /api/charges/:id - Get single charge
router.get('/:id', async (req, res) => {
  try {
    const charge = await Charges.findById(req.params.id)
    if (!charge) {
      return res.status(404).json({ success: false, message: 'Charge not found' })
    }
    res.json({ success: true, charge })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
})

// POST /api/charges - Create new charge
router.post('/', async (req, res) => {
  try {
    const {
      level,
      userId,
      tradingAccountId,
      instrumentSymbol,
      segment,
      accountTypeId,
      spreadType,
      spreadValue,
      commissionType,
      commissionValue,
      commissionOnBuy,
      commissionOnSell,
      commissionOnClose,
      swapLong,
      swapShort,
      swapType
    } = req.body

    if (!level) {
      return res.status(400).json({ success: false, message: 'Level is required' })
    }

    // Validation
    if (spreadValue < 0) return res.status(400).json({ success: false, message: 'Spread cannot be negative' })
    if (commissionValue < 0) return res.status(400).json({ success: false, message: 'Commission cannot be negative' })

    const charge = await Charges.create({
      level,
      userId: userId || null,
      tradingAccountId: tradingAccountId || null,
      instrumentSymbol: instrumentSymbol ? String(instrumentSymbol).toUpperCase().replace(/\.I$/i, '') : null,
      segment: segment || null,
      accountTypeId: accountTypeId || null,
      spreadType: spreadType || 'FIXED',
      spreadValue: spreadValue !== undefined ? spreadValue : null,
      commissionType: commissionType || 'PER_LOT',
      commissionValue: commissionValue !== undefined ? commissionValue : null,
      commissionOnBuy: commissionOnBuy !== false,
      commissionOnSell: commissionOnSell !== false,
      commissionOnClose: commissionOnClose || false,
      swapLong: swapLong !== undefined ? swapLong : null,
      swapShort: swapShort !== undefined ? swapShort : null,
      swapType: swapType || 'POINTS',
      isActive: true
    })

    res.json({ success: true, message: 'Charge created', charge })
  } catch (error) {
    console.error('Error creating charge:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

// PUT /api/charges/:id - Update charge
router.put('/:id', async (req, res) => {
  try {
    const {
      level,
      userId,
      tradingAccountId,
      instrumentSymbol,
      segment,
      accountTypeId,
      spreadType,
      spreadValue,
      commissionType,
      commissionValue,
      commissionOnBuy,
      commissionOnSell,
      commissionOnClose,
      swapLong,
      swapShort,
      swapType,
      isActive
    } = req.body

    const charge = await Charges.findById(req.params.id)
    if (!charge) {
      return res.status(404).json({ success: false, message: 'Charge not found' })
    }

    if (level !== undefined) charge.level = level
    if (userId !== undefined) charge.userId = userId || null
    if (tradingAccountId !== undefined) charge.tradingAccountId = tradingAccountId || null
    if (instrumentSymbol !== undefined) charge.instrumentSymbol = instrumentSymbol ? String(instrumentSymbol).toUpperCase().replace(/\.I$/i, '') : null
    if (segment !== undefined) charge.segment = segment
    if (accountTypeId !== undefined) charge.accountTypeId = accountTypeId || null
    
    // Validation
    if (spreadValue !== undefined && spreadValue < 0) return res.status(400).json({ success: false, message: 'Spread cannot be negative' })
    if (commissionValue !== undefined && commissionValue < 0) return res.status(400).json({ success: false, message: 'Commission cannot be negative' })
    if (spreadType !== undefined) charge.spreadType = spreadType
    if (spreadValue !== undefined) charge.spreadValue = spreadValue
    if (commissionType !== undefined) charge.commissionType = commissionType
    if (commissionValue !== undefined) charge.commissionValue = commissionValue
    if (commissionOnBuy !== undefined) charge.commissionOnBuy = commissionOnBuy
    if (commissionOnSell !== undefined) charge.commissionOnSell = commissionOnSell
    if (commissionOnClose !== undefined) charge.commissionOnClose = commissionOnClose
    if (swapLong !== undefined) charge.swapLong = swapLong
    if (swapShort !== undefined) charge.swapShort = swapShort
    if (swapType !== undefined) charge.swapType = swapType
    if (isActive !== undefined) charge.isActive = isActive

    await charge.save()

    res.json({ success: true, message: 'Charge updated', charge })
  } catch (error) {
    console.error('Error updating charge:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

// DELETE /api/charges/:id - Delete charge
router.delete('/:id', async (req, res) => {
  try {
    const charge = await Charges.findById(req.params.id)
    if (!charge) {
      return res.status(404).json({ success: false, message: 'Charge not found' })
    }

    await Charges.findByIdAndDelete(req.params.id)
    res.json({ success: true, message: 'Charge deleted' })
  } catch (error) {
    console.error('Error deleting charge:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

export default router
