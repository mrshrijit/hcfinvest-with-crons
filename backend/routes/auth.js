// auth.js (route)

import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Admin from "../models/Admin.js";
import EmailOTP from "../models/EmailOTP.js";
import emailService from "../services/emailService.js";
import crypto from "crypto";
import ibService from "../modules/ib/services/ibService.js";
import FailedLogin from "../models/FailedLogin.js";

import Notification from "../models/Notification.js";
import LoginHistory from "../models/LoginHistory.js";
import geoip from "geoip-lite";

import axios from "axios";

import { UAParser } from "ua-parser-js";

const router = express.Router();

// Helper to get JWT secret with fallback to prevent undefined during initialization
const getJwtSecret = () => process.env.JWT_SECRET || "your-secret-key";

// Helper to validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return (
    id && id !== "undefined" && id !== "null" && /^[a-fA-F0-9]{24}$/.test(id)
  );
};

// Generate JWT token with issued at timestamp
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId, iat: Math.floor(Date.now() / 1000) },
    getJwtSecret(),
    { expiresIn: "4h" },
  );
};

import * as authController from "../controllers/authController.js";

// 🔹 1. SEND EMAIL OTP
router.post("/signup/send-otp", authController.sendEmailOtp);

// 🔹 2. VERIFY EMAIL OTP
router.post("/signup/verify-otp", authController.verifyEmailOtp);

// 🔹 3. SEND MOBILE OTP (ONLY INDIA)
router.post("/signup/send-mobile-otp", authController.sendMobileOtp);

// 🔹 4. VERIFY MOBILE OTP
router.post("/signup/verify-mobile-otp", authController.verifyMobileOtp);

// 🔹 5. FINAL SIGNUP (ONLY USER CREATION)
router.post("/signup", authController.signup);

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  try {
    const {
      firstName,
      email,
      phone,
      countryCode,
      country,
      countryFlag,
      password,
      adminSlug,
      referralCode,
    } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res
        .status(400)
        .json({ message: "User already exists with this email" });
    }

    // Find admin by slug if provided
    let assignedAdmin = null;
    let adminUrlSlug = null;
    if (adminSlug) {
      const admin = await Admin.findOne({
        urlSlug: adminSlug.toLowerCase(),
        status: "ACTIVE",
      });
      if (admin) {
        assignedAdmin = admin._id;
        adminUrlSlug = admin.urlSlug;
      }
    }

    // Handle referral code - find the referring IB
    let parentIBId = null;
    let referredBy = null;
    if (referralCode) {
      const referringIB = await User.findOne({
        referralCode: referralCode,
        isIB: true,
        ibStatus: "ACTIVE",
      });
      if (referringIB) {
        parentIBId = referringIB._id;
        referredBy = referralCode;
        console.log(
          `[Signup] User ${email} referred by IB ${referringIB.firstName} (${referralCode})`,
        );
      }
    }

    // Create new user
    const user = await User.create({
      firstName,
      email,
      phone,
      countryCode,
      country,
      countryFlag,
      password,
      assignedAdmin,
      adminUrlSlug,
      parentIBId,
      referredBy,
    });

    // Update admin stats if assigned
    if (assignedAdmin) {
      await Admin.findByIdAndUpdate(assignedAdmin, {
        $inc: { "stats.totalUsers": 1 },
      });
    }

    // NEW: Process IB Referral Logic
    if (parentIBId) {
      await ibService.processNewReferral(user._id, parentIBId);
    } else if (assignedAdmin) {
      // If direct signup without referral but under an admin slug
      user.ibPath = `,${assignedAdmin},`;
      user.ibLevel = 1;
      await user.save();
    }

    // Generate token
    const token = generateToken(user._id);

    // Send welcome email asynchronously (don't wait for it)
    emailService.sendWelcomeEmail(user, password).catch((err) => {
      console.error("Failed to send welcome email:", err.message);
    });

    res.status(201).json({
      message: "User registered successfully",
      user: {
        _id: user._id,
        id: user._id,
        firstName: user.firstName,
        email: user.email,
        phone: user.phone,
        assignedAdmin,
        adminUrlSlug,

        uniqueUserId: user.uniqueUserId,
        referralCode: user.referralCode
      },
      token,
    });
  } catch (error) {
    console.error("Signup error:", error);
    res
      .status(500)
      .json({ message: "Error creating user", error: error.message });
  }
});

// POST /api/auth/signup-with-otp - OTP-based signup (Step 1: Send OTP)
router.post("/signup/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required" });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    // Generate and send OTP
    const { otp } = await EmailOTP.createOTP(email, "signup", {
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    });

    await emailService.sendOTPEmail(email, otp, "signup");

    res.json({
      success: true,
      message:
        "OTP sent to your email. Please verify to complete registration.",
      expiresIn: 600,
    });
  } catch (error) {
    console.error("Send signup OTP error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// POST /api/auth/signup-with-otp - OTP-based signup (Step 2: Verify OTP and Create User)
router.post("/signup/verify-otp", async (req, res) => {
  try {
    const {
      firstName,
      email,
      phone,
      countryCode,
      country,
      countryFlag,
      password,
      otp,
      adminSlug,
      referralCode,
    } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required",
      });
    }

    // Verify OTP first
    await EmailOTP.verifyOTP(email, otp, "signup");

    // Check if user already exists (double check)
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    // Find admin by slug if provided
    let assignedAdmin = null;
    let adminUrlSlug = null;
    if (adminSlug) {
      const admin = await Admin.findOne({
        urlSlug: adminSlug.toLowerCase(),
        status: "ACTIVE",
      });
      if (admin) {
        assignedAdmin = admin._id;
        adminUrlSlug = admin.urlSlug;
      }
    }

    // Handle referral code
    let parentIBId = null;
    let referredBy = null;
    if (referralCode) {
      const referringIB = await User.findOne({
        referralCode: referralCode,
        isIB: true,
        ibStatus: "ACTIVE",
      });
      if (referringIB) {
        parentIBId = referringIB._id;
        referredBy = referralCode;
      }
    }

    // Create new user (email is now verified)
    const user = await User.create({
      firstName,
      email: email.toLowerCase(),
      phone,
      countryCode,
      country,
      countryFlag,
      password,
      assignedAdmin,
      adminUrlSlug,
      parentIBId,
      referredBy,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });

    // Update admin stats if assigned
    if (assignedAdmin) {
      await Admin.findByIdAndUpdate(assignedAdmin, {
        $inc: { "stats.totalUsers": 1 },
      });
    }

    // NEW: Process IB Referral Logic
    if (parentIBId) {
      await ibService.processNewReferral(user._id, parentIBId);
    } else if (assignedAdmin) {
      user.ibPath = `,${assignedAdmin},`;
      user.ibLevel = 1;
      await user.save();
    }

    // Generate token
    const token = generateToken(user._id);

    // Send welcome email asynchronously
    emailService.sendWelcomeEmail(user, password).catch((err) => {
      console.error("Failed to send welcome email:", err.message);
    });

    res.status(201).json({
      success: true,
      message: "Registration successful! Welcome to HCF Invest.",
      user: {
        _id: user._id,
        id: user._id,
        firstName: user.firstName,
        email: user.email,
        phone: user.phone,
        assignedAdmin,
        adminUrlSlug,
      },
      token,
    });
  } catch (error) {
    console.error("Verify signup OTP error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Check if user is banned
    if (user.isBanned) {
      return res.status(403).json({
        message:
          "Your account has been permanently banned. Please contact support.",
        reason: user.banReason || "Account banned",
      });
    }

    // Check if user is blocked
    if (user.isBlocked) {
      return res.status(403).json({
        message:
          "Your account has been temporarily blocked. Please contact support.",
        reason: user.blockReason || "Account blocked",
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      // ===============================
      // 🔴 TRACK FAILED ATTEMPTS
      // ===============================
      let failed = await FailedLogin.findOne({ userId: user._id });

      if (!failed) {
        failed = await FailedLogin.create({
          userId: user._id,
          attempts: 1,
          ip: req.ip,
          lastAttemptAt: new Date(),
        });
      } else {
        // ⏳ Reset after 15 minutes (cooldown)
        const diff = Date.now() - new Date(failed.lastAttemptAt).getTime();

        if (diff > 15 * 60 * 1000) {
          failed.attempts = 1;
        } else {
          failed.attempts += 1;
        }

        failed.lastAttemptAt = new Date();
        failed.ip = req.ip;

        await failed.save();
      }

      // ===============================
      // 🚨 THRESHOLD CHECK
      // ===============================
      if (failed.attempts === 3) {
        const notification = await Notification.create({
          userId: user._id,
          title: "Multiple Failed Login Attempts",
          message: `There were 3 failed login attempts on your account.`,
          type: "SECURITY",
          meta: {
            ip: req.ip,
            attempts: failed.attempts,
          },
        });

        // ⚡ SOCKET EMIT
        try {
          const io = req.app.get("io");
          if (io) {
            io.to(user._id.toString()).emit("newNotification", notification);
          }
        } catch (err) {
          console.error("Socket emit error:", err.message);
        }

        console.log("🚨 Failed login attempts alert:", user.email);
      }

      return res.status(401).json({ message: "Invalid email or password" });
    }

    await FailedLogin.deleteOne({ userId: user._id });

    // =====================================
    // 🔐 DEVICE + LOCATION DETECTION
    // =====================================
    const rawIp =
      req.headers["x-forwarded-for"]?.split(",")[0] ||
      req.headers["x-real-ip"] ||
      req.socket?.remoteAddress ||
      "";

    const ip = rawIp.replace("::ffff:", "");

    const userAgent = req.headers["user-agent"] || "";

    const parser = new UAParser(userAgent);

    const browser = parser.getBrowser().name || "Unknown";
    const os = parser.getOS().name || "Unknown";
    const deviceType = parser.getDevice().type || "desktop";

    // ✅ Strong device identity
    const deviceKey = `${browser}-${os}-${deviceType}-${userAgent.slice(0, 50)}`;
    const deviceInfo = `${browser} on ${os} (${deviceType})`;

    // 🌍 GEO LOCATION (REAL API)
    let location = "Unknown";

    try {
      const response = await axios.get(`https://ipapi.co/${ip}/json/`);

      const data = response.data;

      if (data && !data.error) {
        const parts = [data.city, data.region, data.country_name].filter(
          Boolean,
        );

        if (parts.length > 0) {
          location = parts.join(", ");
        }
      }
    } catch (err) {
      console.error("Geo API error:", err.message);
    }

    // =====================================
    // 🔍 CHECK IF NEW DEVICE LOGIN
    // =====================================
    const existingLogin = await LoginHistory.findOne({
      userId: user._id,
      device: deviceKey,
    });

    const isNewLogin = !existingLogin;

    // =====================================
    // 💾 SAVE LOGIN HISTORY (UPSERT STYLE)
    // =====================================
    if (!existingLogin) {
      await LoginHistory.create({
        userId: user._id,
        ip,
        userAgent,
        device: deviceKey,
        location,
      });
    } else {
      // Update last login info instead of duplicating
      existingLogin.ip = ip;
      existingLogin.location = location;
      existingLogin.createdAt = new Date();
      await existingLogin.save();
    }

    // =====================================
    // 🚨 CREATE NOTIFICATION (ONLY ON NEW DEVICE)
    // =====================================
    if (isNewLogin) {
      const savedNotification = await Notification.create({
        userId: user._id,
        title: "New Login Detected",
        message: `New login from ${deviceInfo} in ${location}`,
        type: "SECURITY",
        meta: { ip, device: deviceInfo, location },
      });

      try {
        const io = req.app.get("io");
        if (io) {
          io.to(user._id.toString()).emit("newNotification", savedNotification);
        }
      } catch (err) {
        console.error("Socket emit error:", err.message);
      }

      console.log("🚨 New login detected:", user.email);
    }

    // Generate token
    const token = generateToken(user._id);

    res.json({
      message: "Login successful",
      user: {
        _id: user._id,
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        country: user.country,
        dateOfBirth: user.dateOfBirth,
        bankDetails: user.bankDetails,
        upiId: user.upiId,
        kycApproved: user.kycApproved,
        createdAt: user.createdAt,
        assignedAdmin: user.assignedAdmin,
        adminUrlSlug: user.adminUrlSlug,

        uniqueUserId: user.uniqueUserId,
        referralCode: user.referralCode,
      },
      token,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Error logging in", error: error.message });
  }
});

// GET /api/auth/me - Get current user
router.get("/me", async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if user is banned - force logout
    if (user.isBanned) {
      return res.status(403).json({
        message: "Your account has been permanently banned.",
        forceLogout: true,
        reason: user.banReason || "Account banned",
      });
    }

    // Check if user is blocked - force logout
    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account has been temporarily blocked.",
        forceLogout: true,
        reason: user.blockReason || "Account blocked",
      });
    }

    // Check if password was changed after token was issued
    // Add 5 second buffer to account for registration timing
    if (user.passwordChangedAt) {
      const tokenIssuedAt = decoded.iat * 1000; // Convert to milliseconds
      const passwordChangedAt = new Date(user.passwordChangedAt).getTime();
      const bufferTime = 5000; // 5 seconds buffer for new registrations
      if (passwordChangedAt > tokenIssuedAt + bufferTime) {
        return res.status(403).json({
          message: "Your password was changed. Please login again.",
          forceLogout: true,
        });
      }
    }

    res.json({ user });
  } catch (error) {
    res.status(401).json({ message: "Invalid token" });
  }
});

// POST /api/auth/favorites/toggle - Toggle instrument in user favorites
router.post("/favorites/toggle", async (req, res) => {
  try {
    const { userId, symbol } = req.body;

    if (!userId || !symbol) {
      return res
        .status(400)
        .json({ success: false, message: "User ID and symbol required" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    // Initialize array if undefined
    if (!user.favoriteInstruments) {
      user.favoriteInstruments = [];
    }

    const index = user.favoriteInstruments.indexOf(symbol);
    if (index === -1) {
      user.favoriteInstruments.push(symbol);
    } else {
      user.favoriteInstruments.splice(index, 1);
    }

    await user.save();

    res.json({
      success: true,
      favorites: user.favoriteInstruments,
      message: index === -1 ? "Added to favorites" : "Removed from favorites",
    });
  } catch (error) {
    console.error("Toggle favorite error:", error);
    res.status(500).json({
      success: false,
      message: "Error updating favorites",
      error: error.message,
    });
  }
});

// PUT /api/auth/update-profile - Update user profile
router.put("/update-profile", async (req, res) => {
  try {
    const {
      userId,
      firstName,
      lastName,
      phone,
      address,
      city,
      country,
      dateOfBirth,
      bankDetails,
      upiId,
      notificationPreferences,
    } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Update basic profile fields
    if (firstName) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (city !== undefined) user.city = city;
    if (country !== undefined) user.country = country;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;

    // Update bank details
    if (bankDetails) {
      user.bankDetails = {
        bankName: bankDetails.bankName || "",
        accountNumber: bankDetails.accountNumber || "",
        accountHolderName: bankDetails.accountHolderName || "",
        ifscCode: bankDetails.ifscCode || "",
        branchName: bankDetails.branchName || "",
      };
    }

    // Update UPI
    if (upiId !== undefined) user.upiId = upiId;

    // Update Notification Preferences
    if (notificationPreferences) {
      user.notificationPreferences = {
        ...user.notificationPreferences,
        ...notificationPreferences,
      };
    }

    await user.save();

    res.json({
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        country: user.country,
        dateOfBirth: user.dateOfBirth,
        bankDetails: user.bankDetails,
        upiId: user.upiId,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res
      .status(500)
      .json({ message: "Error updating profile", error: error.message });
  }
});

// GET /api/auth/user/:userId - Get user by ID (for admin)
router.get("/user/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ user });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching user", error: error.message });
  }
});

// POST /api/auth/forgot-password - Request password reset (admin will send new password)
// router.post('/forgot-password', async (req, res) => {
//   try {
//     const { email, newEmail } = req.body

//     if (!email) {
//       return res.status(400).json({ success: false, message: 'Email is required' })
//     }

//     // Find user by email
//     const user = await User.findOne({ email })
//     if (!user) {
//       return res.status(404).json({ success: false, message: 'No account found with this email' })
//     }

//     // Create password reset request
//     const PasswordResetRequest = (await import('../models/PasswordResetRequest.js')).default

//     // Check if there's already a pending request
//     const existingRequest = await PasswordResetRequest.findOne({
//       userId: user._id,
//       status: 'Pending'
//     })

//     if (existingRequest) {
//       return res.status(400).json({
//         success: false,
//         message: 'You already have a pending password reset request. Please wait for admin to process it.'
//       })
//     }

//     // Create new request
//     await PasswordResetRequest.create({
//       userId: user._id,
//       email: user.email,
//       newEmail: newEmail || null,
//       status: 'Pending'
//     })

//     console.log(`[Password Reset Request] User: ${user.email}, New Email: ${newEmail || 'N/A'}`)

//     res.json({
//       success: true,
//       message: 'Password reset request submitted. Admin will send a new password to your email.'
//     })
//   } catch (error) {
//     console.error('Forgot password error:', error)
//     res.status(500).json({ success: false, message: 'Error submitting request', error: error.message })
//   }
// })

router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({ email });

    // Security: always return success
    if (!user) {
      return res.json({ success: true });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Hash token before saving
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Save token + expiry
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
    await user.save();

    // Create reset URL
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    // Send email (YOU ALREADY HAVE THIS FUNCTION)
    try {
      await emailService.sendPasswordResetEmail(
        user.email,
        resetToken,
        resetUrl,
      );
      console.log("Reset email sent");
    } catch (emailError) {
      console.error("Email failed:", emailError.message);
    }

    res.json({
      success: true,
      message: "Password reset link sent to your email",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({
      success: false,
      message: "Error sending reset link",
    });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: "Token and password are required",
      });
    }

    // Hash token
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    // Update password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.passwordChangedAt = new Date();

    await user.save();

    res.json({
      success: true,
      message: "Password reset successful",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({
      success: false,
      message: "Error resetting password",
    });
  }
});

// POST /api/auth/change-password - Change user password
router.post("/change-password", async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body;

    if (!userId || !currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Current password is incorrect" });
    }

    // Update password
    // Update password
    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();

    // =====================================
    // 🔔 CREATE NOTIFICATION
    // =====================================
    const notification = await Notification.create({
      userId: user._id,
      title: "Password Changed",
      message:
        "Your password was changed successfully. If this wasn't you, contact support immediately.",
      type: "SECURITY",
      meta: {
        time: new Date(),
      },
    });

    // =====================================
    // ⚡ REALTIME SOCKET EMIT
    // =====================================
    try {
      const io = req.app.get("io");

      if (io) {
        io.to(user._id.toString()).emit("newNotification", notification);
      }
    } catch (err) {
      console.error("Socket emit error:", err.message);
    }

    res.json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Error changing password",
      error: error.message,
    });
  }
});

// GET /api/auth/login-history/:userId - Get user login history
router.get("/login-history/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    // For now, return empty array as login history tracking needs to be implemented
    // This provides the API endpoint for future implementation
    res.json({
      success: true,
      history: [],
      message: "Login history tracking coming soon",
    });
  } catch (error) {
    console.error("Login history error:", error);
    res
      .status(500)
      .json({ success: false, message: "Error fetching login history" });
  }
});

export default router;
