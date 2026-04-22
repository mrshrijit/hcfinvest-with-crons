import express from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../../models/User.js';
import Admin from '../../models/Admin.js';
import EmailOTP from '../../models/EmailOTP.js';
import emailService from '../../services/emailService.js';
import ibService from '../../modules/ib/services/ibService.js';


const router = express.Router();

// Helper to get JWT secret
const getJwtSecret = () => process.env.JWT_SECRET || 'your-secret-key';

// Generate long-lived JWT for mobile (365 days)
const generateMobileToken = (userId) => {
  return jwt.sign(
    { id: userId, iat: Math.floor(Date.now() / 1000) }, 
    getJwtSecret(), 
    { expiresIn: '365d' }
  );
};

/**
 * @route   POST /api/mobile/v1/auth/login
 * @desc    Login for React Native mobile app (returns 365d token)
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check security status
    if (user.isBanned) return res.status(403).json({ success: false, message: 'Account banned' });
    if (user.isBlocked) return res.status(403).json({ success: false, message: 'Account blocked' });

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate token
    const token = generateMobileToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        kycApproved: user.kycApproved,
        phone: user.phone
      }
    });

  } catch (error) {
    console.error('[Mobile Auth] Login Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

/**
 * @route   GET /api/mobile/v1/auth/me
 * @desc    Get current user profile
 */
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());
    
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    res.json({ success: true, user });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/signup/send-otp
 * @desc    Send OTP to email for native mobile signup
 */
router.post('/signup/send-otp', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    const { otp } = await EmailOTP.createOTP(email, 'signup', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await emailService.sendOTPEmail(email, otp, 'signup');

    res.json({ 
      success: true, 
      message: 'OTP sent to your email. Please verify to complete registration.',
      expiresIn: 600
    });

  } catch (error) {
    console.error('[Mobile Auth] Send OTP Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/signup/verify-otp
 * @desc    Verify OTP and register mobile user
 */
router.post('/signup/verify-otp', async (req, res) => {
  try {
    const { firstName, email, phone, countryCode, country, countryFlag, password, otp, adminSlug, referralCode } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    await EmailOTP.verifyOTP(email, otp, 'signup');

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    let assignedAdmin = null;
    let adminUrlSlug = null;
    if (adminSlug) {
      const admin = await Admin.findOne({ urlSlug: adminSlug.toLowerCase(), status: 'ACTIVE' });
      if (admin) {
        assignedAdmin = admin._id;
        adminUrlSlug = admin.urlSlug;
      }
    }

    let parentIBId = null;
    let referredBy = null;
    if (referralCode) {
      const referringIB = await User.findOne({ referralCode: referralCode, isIB: true, ibStatus: 'ACTIVE' });
      if (referringIB) {
        parentIBId = referringIB._id;
        referredBy = referralCode;
      }
    }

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
      emailVerifiedAt: new Date()
    });

    if (assignedAdmin) {
      await Admin.findByIdAndUpdate(assignedAdmin, { $inc: { 'stats.totalUsers': 1 } });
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

    const token = generateMobileToken(user._id);

    emailService.sendWelcomeEmail(user, password).catch(err => {
      console.error('Failed to send welcome email:', err.message);
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful! Welcome to HCF Invest.',
      user: {
        id: user._id,
        firstName: user.firstName,
        email: user.email,
        phone: user.phone,
        assignedAdmin,
        adminUrlSlug
      },
      token
    });

  } catch (error) {
    console.error('[Mobile Auth] Verify OTP Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/signup
 * @desc    Direct mobile signup (fallback flow)
 */
router.post('/signup', async (req, res) => {
  try {
    const { firstName, email, phone, countryCode, country, countryFlag, password, adminSlug, referralCode } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User already exists with this email' });
    }

    let assignedAdmin = null;
    let adminUrlSlug = null;
    if (adminSlug) {
      const admin = await Admin.findOne({ urlSlug: adminSlug.toLowerCase(), status: 'ACTIVE' });
      if (admin) {
        assignedAdmin = admin._id;
        adminUrlSlug = admin.urlSlug;
      }
    }

    let parentIBId = null;
    let referredBy = null;
    if (referralCode) {
      const referringIB = await User.findOne({ referralCode: referralCode, isIB: true, ibStatus: 'ACTIVE' });
      if (referringIB) {
        parentIBId = referringIB._id;
        referredBy = referralCode;
      }
    }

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
      referredBy
    });

    if (assignedAdmin) {
      await Admin.findByIdAndUpdate(assignedAdmin, { $inc: { 'stats.totalUsers': 1 } });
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

    const token = generateMobileToken(user._id);

    emailService.sendWelcomeEmail(user, password).catch(err => {
      console.error('Failed to send welcome email:', err.message);
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user._id,
        firstName: user.firstName,
        email: user.email,
        phone: user.phone,
        assignedAdmin,
        adminUrlSlug
      },
      token
    });
  } catch (error) {
    console.error('[Mobile Auth] Signup Error:', error);
    res.status(500).json({ success: false, message: 'Error creating user', error: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/forgot-password/send-otp
 * @desc    Production-grade Mobile Native flow: send a 6-digit OTP instead of a URL link.
 */
router.post('/forgot-password/send-otp', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // Always return success for security to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: 'If the email is registered, an OTP has been sent.' });
    }

    // Generate robust 6-digit OTP via EmailOTP
    const { otp } = await EmailOTP.createOTP(email, 'password_reset', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    try {
      await emailService.sendOTPEmail(user.email, otp, 'password_reset');
    } catch (emailError) {
      console.error('[Mobile Auth] OTP Email failed:', emailError.message);
    }

    res.json({ success: true, message: 'If the email is registered, an OTP has been sent.' });

  } catch (error) {
    console.error('[Mobile Auth] Forgot Password error:', error);
    res.status(500).json({ success: false, message: 'Error sending reset OTP' });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/reset-password-with-otp
 * @desc    Verify the reset OTP from the email and securely update the user's password natively
 */
router.post('/reset-password-with-otp', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, OTP, and new password are required' });
    }

    // Verify the OTP directly
    await EmailOTP.verifyOTP(email, otp, 'password_reset');

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();

    res.json({ success: true, message: 'Password reset successful. You can now login.' });

  } catch (error) {
    console.error('[Mobile Auth] Reset Password error:', error);
    // Forward the error message from the OTP Verification engine (e.g., 'OTP Expired' or 'Invalid OTP')
    res.status(400).json({ success: false, message: error.message || 'Error resetting password' });
  }
});

/**
 * @route   POST /api/mobile/v1/auth/change-password
 * @desc    Change logged-in user password
 */
router.post('/change-password', async (req, res) => {
  try {
    // Extract userId from token or let client pass it mapping correctly
    const { userId, currentPassword, newPassword } = req.body;

    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password' });
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('[Mobile Auth] Change password error:', error);
    res.status(500).json({ success: false, message: 'Error changing password', error: error.message });
  }
});

export default router;
