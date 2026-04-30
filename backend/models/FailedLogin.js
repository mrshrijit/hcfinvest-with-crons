// FailedLogin.js

import mongoose from "mongoose";

const failedLoginSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  attempts: { type: Number, default: 0 },
  ip: String,
  lastAttemptAt: Date,
});

export default mongoose.model("FailedLogin", failedLoginSchema);
