// models/WithdrawableLimit.js

import mongoose from "mongoose";

const withdrawableLimitSchema = new mongoose.Schema(
  {
    minWithdrawAmount: {
      type: Number,
      default: 10,
    },
    maxWithdrawAmount: {
      type: Number,
      default: 10000,
    },
  },
  { timestamps: true }
);

export default mongoose.model("WithdrawableLimit", withdrawableLimitSchema);