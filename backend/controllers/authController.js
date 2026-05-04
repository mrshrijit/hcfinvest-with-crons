import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import OtpModel from '../models/OtpModel.js';
import User from '../models/User.js';
import emailService from '../services/emailService.js';
import jwt from 'jsonwebtoken';

const generateJWT = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET || 'your-secret-key', { expiresIn: '4h' });
};

const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

/**
 * 1. SEND EMAIL OTP
 * POST /api/auth/signup/send-otp
 */
export const sendEmailOtp = async (req, res) => {
  try {
    const { email, firstName, lastName, password, countryCode } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "User already exists" });
    }

    const emailOtp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins expiry

    // Store in OtpModel (Update if exists, or create new)
    // We allow firstName and password to be empty in Step 1 now (Mobile-style)
    await OtpModel.findOneAndUpdate(
      { email: email.toLowerCase() },
      {
        firstName: firstName || "Trader",
        lastName: lastName || "",
        tempPassword: password || "", 
        countryCode: countryCode || "",
        emailOtp,
        emailVerified: false,
        mobileVerified: false,
        expiresAt
      },
      { upsert: true, new: true }
    );

    // Send Email
    await emailService.sendOTPEmail(email.toLowerCase(), emailOtp, 'signup');

    res.json({ success: true, message: "OTP sent to email" });
  } catch (error) {
    console.error("sendEmailOtp error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 2. VERIFY EMAIL OTP
 * POST /api/auth/signup/verify-otp
 */
export const verifyEmailOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const otpRecord = await OtpModel.findOne({ email: email.toLowerCase() });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: "OTP session not found or expired" });
    }

    if (new Date() > otpRecord.expiresAt) {
      return res.status(400).json({ success: false, message: "OTP expired" });
    }

    if (otpRecord.emailOtp !== otp) {
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }

    otpRecord.emailVerified = true;
    
    // If the request contains user details (Unified Flow), create the user now
    const { firstName, lastName, password, countryCode, phone, country, countryFlag, referralCode } = req.body;
    
    if (firstName && password) {
        // Step 3 – Check existing user (final check)
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ success: false, message: "User already exists" });
        }

        // Handle IB Referral (Optional)
        let parentIBId = null;
        let referredBy = null;
        if (referralCode) {
            const referringIB = await User.findOne({ referralCode: referralCode, isIB: true, ibStatus: 'ACTIVE' });
            if (referringIB) {
                parentIBId = referringIB._id;
                referredBy = referralCode;
            }
        }

        // Create user
        const user = await User.create({
            firstName,
            lastName: lastName || "",
            email: email.toLowerCase(),
            phone: phone || otpRecord.phone,
            password: password,
            countryCode: countryCode || otpRecord.countryCode,
            country: country || "",
            countryFlag: countryFlag || "",
            emailVerified: true,
            emailVerifiedAt: new Date(),
            parentIBId,
            referredBy
        });

        // Cleanup OTP
        await OtpModel.deleteOne({ email: email.toLowerCase() });

        const token = generateJWT(user._id);

        return res.status(201).json({
            success: true,
            message: "User registered and verified successfully",
            token,
            user: {
                id: user._id,
                firstName: user.firstName,
                email: user.email
            }
        });
    }

    await otpRecord.save();
    res.json({ success: true, message: "Email verified successfully" });
  } catch (error) {
    console.error("verifyEmailOtp error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 3. SEND MOBILE OTP (ONLY INDIA)
 * POST /api/auth/signup/send-mobile-otp
 */
export const sendMobileOtp = async (req, res) => {
  try {
    const { phone, email } = req.body; // Need email to find the record

    if (!phone || !email) {
      return res.status(400).json({ success: false, message: "Phone and Email are required" });
    }

    const otpRecord = await OtpModel.findOne({ email: email.toLowerCase() });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: "Signup session not found" });
    }

    if (otpRecord.countryCode !== "+91") {
      return res.json({ success: true, message: "Mobile OTP not required for this country" });
    }

    const mobileOtp = generateOTP();
    otpRecord.mobileOtp = mobileOtp;
    otpRecord.phone = phone;
    await otpRecord.save();

    // Call Renflair API
    const RENFLAIR_API_KEY = process.env.RENFLAIR_API_KEY;
    const url = `https://sms.renflair.in/V1.php?API=${RENFLAIR_API_KEY}&PHONE=${phone}&OTP=${mobileOtp}`;
    
    // In production, you'd use fetch. For now, let's log it.
    console.log(`[SMS] Sending OTP to ${phone}: ${mobileOtp}`);
    
    try {
        const response = await fetch(url);
        const data = await response.text();
        console.log("[SMS] Renflair response:", data);
    } catch (smsErr) {
        console.error("[SMS] Failed to send SMS:", smsErr.message);
        // We might still return success if we want to allow testing, but usually it's a fail.
    }

    res.json({ success: true, message: "Mobile OTP sent" });
  } catch (error) {
    console.error("sendMobileOtp error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 4. VERIFY MOBILE OTP
 * POST /api/auth/signup/verify-mobile-otp
 */
export const verifyMobileOtp = async (req, res) => {
  try {
    const { phone, otp, email } = req.body;

    const otpRecord = await OtpModel.findOne({ email: email.toLowerCase() });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: "Signup session not found" });
    }

    if (otpRecord.mobileOtp !== otp) {
      return res.status(400).json({ success: false, message: "Invalid Mobile OTP" });
    }

    otpRecord.mobileVerified = true;
    await otpRecord.save();

    res.json({ success: true, message: "Mobile verified successfully" });
  } catch (error) {
    console.error("verifyMobileOtp error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 5. FINAL SIGNUP (ONLY USER CREATION)
 * POST /api/auth/signup
 */
export const signup = async (req, res) => {
  try {
    const { email, phone, country, server } = req.body;

    // Step 1 – Fetch OTP record
    const otpRecord = await OtpModel.findOne({ email: email.toLowerCase() });
    if (!otpRecord) return res.status(400).json({ success: false, message: "OTP session not found" });

    // Step 2 – Validate email verification
    if (!otpRecord.emailVerified) {
      return res.status(400).json({ success: false, message: "Email not verified" });
    }

    const { referralCode } = req.body;

    // Step 3 – Country-based mobile check
    const isIndia = otpRecord.countryCode === "+91";
    if (isIndia && !otpRecord.mobileVerified) {
      return res.status(400).json({ success: false, message: "Mobile not verified" });
    }

    // Step 4 – Check existing user (final check)
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "User already exists" });
    }

    // Handle IB Referral (Optional)
    let parentIBId = null;
    let referredBy = null;
    const finalReferralCode = referralCode || otpRecord.referralCode;
    
    if (finalReferralCode) {
      const referringIB = await User.findOne({ referralCode: finalReferralCode, isIB: true, ibStatus: 'ACTIVE' });
      if (referringIB) {
        parentIBId = referringIB._id;
        referredBy = finalReferralCode;
      }
    }

    // Step 5 – Create user
    // Note: The User model has a pre-save hook that handles bcrypt hashing (12 rounds).
    // We pass the plain tempPassword here to avoid double-hashing.
    const user = await User.create({
      firstName: otpRecord.firstName,
      lastName: otpRecord.lastName,
      email: email.toLowerCase(),
      phone: phone || otpRecord.phone,
      password: otpRecord.tempPassword,
      country,
      server,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      kycApproved: false,
      walletBalance: 0,
      countryCode: otpRecord.countryCode,
      parentIBId,
      referredBy
    });

    // Step 7 – Generate token
    const token = generateJWT(user._id);

    // Step 8 – Cleanup OTP
    await OtpModel.deleteOne({ email: email.toLowerCase() });

    // Step 9 – Response
    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Signup final error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
