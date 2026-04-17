// deleteTradingAccountRoute.js

import express from "express";
import TradingAccount from "../models/TradingAccount.js";
import colors from "colors";

const router = express.Router();

router.delete("/delete-account/:accountId", async (req, res) => {
  console.log("🚀 STEP 1: DELETE ACCOUNT API HIT".bgRed);

  const { accountId } = req.params;
  const { userId } = req.body; // same style as your internal transfer

  console.log("📦 STEP 2: Request Data:".bgRed, {
    accountId,
    userId,
  });

  try {
    if (!accountId || !userId) {
      throw new Error("accountId or userId missing");
    }

    /* ========================
       FETCH ACCOUNT
    ======================== */

    const account = await TradingAccount.findById(accountId);

    if (!account) {
      throw new Error("Account not found");
    }

    // 🔐 SECURITY CHECK
    if (account.userId.toString() !== userId) {
      throw new Error("Unauthorized access");
    }

    console.log("🔍 STEP 3: ACCOUNT DATA".bgYellow, {
      isDemo: account.isDemo,
      balance: account.balance,
      credit: account.credit,
    });

    /* ========================
       CONDITIONS
    ======================== */

    // ❌ REAL ACCOUNT WITH BALANCE
    if (!account.isDemo && (account.balance > 0 || account.credit > 0)) {
      throw new Error("Cannot delete real account with balance");
    }

    // ✅ DEMO OR ZERO BALANCE → DELETE
    await TradingAccount.findByIdAndDelete(accountId);

    console.log("✅ STEP 4: ACCOUNT DELETED".bgGreen);

    res.json({
      success: true,
      message: "Account deleted successfully",
    });
  } catch (err) {
    console.error(`🔥 ERROR: ${err.message}`.bgRed);

    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
});

export default router;