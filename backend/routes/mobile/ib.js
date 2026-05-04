import express from "express";
import mongoose from "mongoose";
import User from "../../models/User.js";
import IBPlan from "../../modules/ib/models/IBPlan.js";
import IBCommission from "../../modules/ib/models/IBCommission.js";
import IBWallet from "../../modules/ib/models/IBWallet.js";
import ibEngine from "../../services/ibEngineNew.js";
import emailService from "../../services/emailService.js";
import { authMiddleware } from "../../middleware/auth.js";

const router = express.Router();

/**
 * @route   POST /api/mobile/v1/ib/apply
 * @desc    Apply to become an IB
 * @access  Private
 */
router.post("/apply", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await ibEngine.applyForIB(userId);

    emailService
      .sendIBStatusEmail({ user, status: "PENDING" })
      .catch((emailError) =>
        console.error("[Mobile IB] IB pending email failed:", emailError.message),
      );

    res.json({
      success: true,
      message: "IB application submitted successfully",
      user: {
        _id: user._id,
        firstName: user.firstName,
        isIB: user.isIB,
        ibStatus: user.ibStatus,
        referralCode: user.referralCode,
        ibLevel: user.ibLevel,
      },
    });
  } catch (error) {
    console.error("[Mobile IB] Error applying for IB:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/ib/register-referral
 * @desc    Register with referral code
 * @access  Private
 */
router.post("/register-referral", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { referralCode } = req.body;
    if (!referralCode) {
      return res
        .status(400)
        .json({ success: false, message: "Referral code is required" });
    }

    const result = await ibEngine.registerWithReferral(userId, referralCode);
    res.json({
      success: true,
      message: "Referral registered successfully",
      referredBy: result.referringIB.firstName,
    });
  } catch (error) {
    console.error("[Mobile IB] Error registering referral:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/mobile/v1/ib/my-profile
 * @desc    Get IB profile for authenticated user
 * @access  Private
 */
router.get("/my-profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    
    const user = await User.findById(userId).populate("ibPlanId").populate("ibLevelId");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (!user.isIB) {
      return res.json({ success: true, isIB: false });
    }

    const wallet = await IBWallet.getOrCreateWallet(userId);
    const stats = await ibEngine.getIBStats(userId);

    let levelProgress = null;
    try {
      levelProgress = await ibEngine.getIBLevelProgress(userId);
    } catch (e) {
      console.error("[Mobile IB] Error getting level progress:", e.message);
    }

    if (user.autoUpgradeEnabled) {
      await ibEngine.checkAndUpgradeLevel(userId);
    }

    res.json({
      success: true,
      data: {
        isIB: true,
        ibUser: {
          _id: user._id,
          firstName: user.firstName,
          email: user.email,
          referralCode: user.referralCode,
          ibStatus: user.ibStatus,
          ibLevel: user.ibLevel,
          ibLevelOrder: user.ibLevelOrder,
          ibLevelId: user.ibLevelId,
          autoUpgradeEnabled: user.autoUpgradeEnabled,
          ibPlan: user.ibPlanId,
        },
        wallet,
        stats: stats.stats,
        levelProgress,
        commissionProfile: await ibEngine.getCommissionProfile(user),
      }
    });
  } catch (error) {
    console.error("[Mobile IB] Error fetching IB profile:", error);
    res.status(500).json({ success: false, message: "Error fetching profile" });
  }
});

/**
 * @route   GET /api/mobile/v1/ib/my-referrals
 * @desc    Get direct referrals
 * @access  Private
 */
router.get("/my-referrals", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    
    const referrals = await User.find({ parentIBId: userId })
      .select("firstName email createdAt isIB ibStatus")
      .sort({ createdAt: -1 });

    res.json({ 
      success: true, 
      data: { referrals } 
    });
  } catch (error) {
    console.error("[Mobile IB] Error fetching referrals:", error);
    res.status(500).json({ success: false, message: "Error fetching referrals" });
  }
});

/**
 * @route   GET /api/mobile/v1/ib/my-commissions
 * @desc    Get commission history
 * @access  Private
 */
router.get("/my-commissions", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 50, offset = 0 } = req.query;

    const commissions = await IBCommission.find({ ibUserId: userId })
      .populate("traderUserId", "firstName email")
      .populate("tradeId", "tradeId symbol side")
      .sort({ createdAt: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit));

    const total = await IBCommission.countDocuments({ ibUserId: userId });

    res.json({ 
      success: true, 
      data: { commissions, total } 
    });
  } catch (error) {
    console.error("[Mobile IB] Error fetching commissions:", error);
    res.status(500).json({ success: false, message: "Error fetching commissions" });
  }
});

/**
 * @route   GET /api/mobile/v1/ib/my-downline
 * @desc    Get downline tree
 * @access  Private
 */
router.get("/my-downline", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { maxDepth = 5 } = req.query;

    const tree = await ibEngine.getIBTree(
      new mongoose.Types.ObjectId(userId),
      parseInt(maxDepth),
    );

    res.json({ 
      success: true, 
      data: { tree } 
    });
  } catch (error) {
    console.error("[Mobile IB] Error fetching downline:", error);
    res.status(500).json({ success: false, message: "Error fetching downline" });
  }
});

/**
 * @route   POST /api/mobile/v1/ib/withdraw
 * @desc    Withdraw to main wallet
 * @access  Private
 */
router.post("/withdraw", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Valid amount is required" });
    }

    const result = await ibEngine.withdrawToWallet(userId, parseFloat(amount));
    res.json({
      success: true,
      message: `Successfully withdrew $${amount} to main wallet`,
      ...result,
    });
  } catch (error) {
    console.error("[Mobile IB] Error withdrawing:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   GET /api/mobile/v1/ib/plans
 * @desc    Get all active IB plans
 * @access  Public
 */
router.get("/plans", async (req, res) => {
  try {
    const plans = await IBPlan.find({ isActive: true }).sort({ createdAt: -1 });
    res.json({ success: true, plans });
  } catch (error) {
    console.error("[Mobile IB] Error fetching plans:", error);
    res.status(500).json({ success: false, message: "Error fetching plans" });
  }
});

export default router;
