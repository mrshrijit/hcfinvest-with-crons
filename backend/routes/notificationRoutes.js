
// notificationRoutes.js

import express from "express";
import Notification from "../models/Notification.js";

const router = express.Router();

// ✅ Get notifications by user
/* router.get("/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json(notifications);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}); */

router.get("/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId || userId === 'undefined' || userId === 'null') {
       return res.status(400).json({ success: false, message: "Invalid User ID" });
    }

    console.log("📥 Fetch notifications for user:", userId);

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(10);

    console.log("📦 Notifications fetched:", notifications.length);

    res.json(notifications);
  } catch (err) {
    console.log("❌ Fetch error:", err.message);
    res.status(500).json({ message: err.message });
  }
});

// ✅ DELETE notification by ID
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const deletedNotification = await Notification.findByIdAndDelete(id);

    if (!deletedNotification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    res.json({
      success: true,
      message: "Notification deleted successfully",
    });
  } catch (err) {
    console.log("❌ Delete error:", err.message);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

export default router;

