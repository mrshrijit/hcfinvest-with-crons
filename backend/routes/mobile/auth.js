import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../../models/User.js';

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

export default router;
