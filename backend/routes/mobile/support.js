import express from "express";
import SupportTicket from "../../models/SupportTicket.js";
import User from "../../models/User.js";
import Notification from "../../models/Notification.js";
import emailService from "../../services/emailService.js";
import { authMiddleware } from "../../middleware/auth.js";

const router = express.Router();

// Helper to validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return (
    id && id !== "undefined" && id !== "null" && /^[a-fA-F0-9]{24}$/.test(id)
  );
};

/**
 * @route   POST /api/mobile/v1/support/create
 * @desc    Create new support ticket
 * @access  Private
 */
router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { subject, category, priority, message } = req.body;
    const userId = req.user._id;

    if (!subject || !message) {
      return res
        .status(400)
        .json({ success: false, message: "Subject and message are required" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const ticket = await SupportTicket.create({
      userId,
      subject,
      category: category || "GENERAL",
      priority: priority || "MEDIUM",
      messages: [
        {
          sender: "USER",
          senderId: userId,
          senderName: user.firstName,
          message,
        },
      ],
    });

    // CREATE NOTIFICATION
    try {
      const notification = await Notification.create({
        userId: userId,
        title: "Support Ticket Created",
        message: `Your support ticket "${subject}" has been submitted successfully`,
        type: "SYSTEM",
        meta: {
          ticketId: ticket._id,
        },
      });

      // REAL-TIME SOCKET EMIT
      const io = req.app.get("io");
      if (io) {
        io.to(userId.toString()).emit("newNotification", notification);
      }
    } catch (err) {
      console.error("[Mobile Support] Notification Error:", err.message);
    }

    emailService.sendSupportTicketEmail({
      user,
      ticket,
      updateType: 'created',
      message: 'Your support ticket has been created successfully. Our team will review it shortly.'
    }).catch((emailError) => console.error('[Mobile Support] Ticket create email failed:', emailError.message));

    res.status(201).json({
      success: true,
      message: "Support ticket created successfully",
      ticket,
    });
  } catch (error) {
    console.error("[Mobile Support] Error creating support ticket:", error);
    res.status(500).json({ success: false, message: "Error creating ticket" });
  }
});

/**
 * @route   GET /api/mobile/v1/support/my-tickets
 * @desc    Get user's tickets
 * @access  Private
 */
router.get("/my-tickets", authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { status } = req.query;

    const query = { userId };
    if (status) query.status = status;

    const tickets = await SupportTicket.find(query)
      .sort({ createdAt: -1 })
      .populate("assignedTo", "firstName email");

    res.json({ success: true, tickets });
  } catch (error) {
    console.error("[Mobile Support] Error fetching user tickets:", error);
    res.status(500).json({ success: false, message: "Error fetching tickets" });
  }
});

/**
 * @route   GET /api/mobile/v1/support/ticket/:ticketId
 * @desc    Get single ticket with messages
 * @access  Private
 */
router.get("/ticket/:ticketId", authMiddleware, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const userId = req.user._id;

    const ticket = await SupportTicket.findOne({ ticketId, userId })
      .populate("assignedTo", "firstName email");

    if (!ticket) {
      return res
        .status(404)
        .json({ success: false, message: "Ticket not found or unauthorized" });
    }

    res.json({ success: true, ticket });
  } catch (error) {
    console.error("[Mobile Support] Error fetching ticket:", error);
    res.status(500).json({ success: false, message: "Error fetching ticket" });
  }
});

/**
 * @route   POST /api/mobile/v1/support/reply/:ticketId
 * @desc    Add reply to ticket
 * @access  Private
 */
router.post("/reply/:ticketId", authMiddleware, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { message } = req.body;
    const userId = req.user._id;

    if (!message) {
      return res
        .status(400)
        .json({ success: false, message: "Message is required" });
    }

    const ticket = await SupportTicket.findOne({ ticketId, userId });
    if (!ticket) {
      return res
        .status(404)
        .json({ success: false, message: "Ticket not found or unauthorized" });
    }

    const user = await User.findById(userId);

    ticket.messages.push({
      sender: "USER",
      senderId: userId,
      senderName: user.firstName || "User",
      message,
    });

    if (ticket.status === "WAITING_USER" || ticket.status === "RESOLVED") {
      ticket.status = "IN_PROGRESS";
    }

    await ticket.save();

    const updatedTicket = await SupportTicket.findOne({ ticketId }).populate(
      "assignedTo",
      "firstName email",
    );

    res.json({
      success: true,
      message: "Reply added successfully",
      ticket: updatedTicket,
    });
  } catch (error) {
    console.error("[Mobile Support] Error adding reply:", error);
    res.status(500).json({ success: false, message: "Error adding reply" });
  }
});

export default router;
