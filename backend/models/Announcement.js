
// Announcement.js
/* 
import mongoose from "mongoose";

const announcementSchema = new mongoose.Schema({
  title: String,
  description: String,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model("Announcement", announcementSchema);
 */


// Announcement.js

import mongoose from "mongoose";

const announcementSchema = new mongoose.Schema(
  {
    title: String,
    description: String,

    // ✅ NEW FIELD
    priority: {
      type: String,
      enum: ["high", "medium", "low"],
      default: "low",
    }
  },
  { timestamps: true }
);

export default mongoose.model("Announcement", announcementSchema);