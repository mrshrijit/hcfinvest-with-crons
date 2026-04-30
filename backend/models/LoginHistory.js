// LoginHistory.js (model)

import mongoose from "mongoose";

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  ip: String,
  device: { type: String, index: true },
  userAgent: String,
  location: String,
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("LoginHistory", schema);