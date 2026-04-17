// withdrawableLimitRoute.js

import express from "express";
import WithdrawableLimit from "../models/WithdrawableLimit.js";

const router = express.Router();

/**
 * GET /api/withdraw-limit
 * Get current withdraw limits
 */
router.get("/", async (req, res) => {
  try {
    let settings = await WithdrawableLimit.findOne();

    // create default if not exists
    if (!settings) {
      settings = await WithdrawableLimit.create({});
    }

    res.json({ settings });
  } catch (error) {
    console.error("[WithdrawLimit] Fetch error:", error.message);
    res.status(500).json({ message: "Error fetching withdraw limits" });
  }
});

/**
 * POST /api/withdraw-limit
 * Create withdraw limit (only first time)
 */
router.post("/", async (req, res) => {
  try {
    const { minWithdrawAmount, maxWithdrawAmount } = req.body;

    const exists = await WithdrawableLimit.findOne();

    if (exists) {
      return res.status(400).json({
        message: "Withdraw limit already exists. Use PUT to update.",
      });
    }

    const newSettings = await WithdrawableLimit.create({
      minWithdrawAmount,
      maxWithdrawAmount,
    });

    res.json({ success: true, settings: newSettings });
  } catch (error) {
    console.error("[WithdrawLimit] Create error:", error.message);
    res.status(500).json({ message: "Error creating withdraw limits" });
  }
});

/**
 * PUT /api/withdraw-limit
 * Update withdraw limits
 */
router.put("/", async (req, res) => {
  try {
    const { minWithdrawAmount, maxWithdrawAmount } = req.body;

    let settings = await WithdrawableLimit.findOne();

    if (!settings) {
      settings = new WithdrawableLimit();
    }

    if (minWithdrawAmount !== undefined) {
      settings.minWithdrawAmount = minWithdrawAmount;
    }

    if (maxWithdrawAmount !== undefined) {
      settings.maxWithdrawAmount = maxWithdrawAmount;
    }

    await settings.save();

    res.json({
      success: true,
      message: "Withdraw limits updated",
      settings,
    });
  } catch (error) {
    console.error("[WithdrawLimit] Update error:", error.message);
    res.status(500).json({ message: "Error updating withdraw limits" });
  }
});

export default router;