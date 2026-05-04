import express from 'express';
import User from '../../models/User.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    // Explicitly select profile fields to exclude IB data and sensitive info
    const profile = await User.findById(req.user._id).select('-password -ibPath -parentIBId -ibLevelId -ibPlanId -ibCommissionOverride');
    
    res.json({
      success: true,
      profile
    });
  } catch (error) {
    console.error('[Mobile Profile] Get Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching profile' });
  }
});

/**
 * @route   PUT /api/mobile/v1/profile/update
 * @desc    Update basic profile information
 * @access  Private
 */
router.put('/update', authMiddleware, async (req, res) => {
  try {
    const { firstName, lastName, phone, address, city, country, dateOfBirth, countryCode, countryFlag } = req.body;
    
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (firstName) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (city !== undefined) user.city = city;
    if (country !== undefined) user.country = country;
    if (countryCode !== undefined) user.countryCode = countryCode;
    if (countryFlag !== undefined) user.countryFlag = countryFlag;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      profile: {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        country: user.country,
        dateOfBirth: user.dateOfBirth,
        referralCode: user.referralCode
      }
    });
  } catch (error) {
    console.error('[Mobile Profile] Update Error:', error);
    res.status(500).json({ success: false, message: 'Error updating profile' });
  }
});

/**
 * @route   PUT /api/mobile/v1/profile/bank-details
 * @desc    Update bank and payment details
 * @access  Private
 */
router.put('/bank-details', authMiddleware, async (req, res) => {
  try {
    const { bankDetails, upiId } = req.body;
    
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (bankDetails) {
      user.bankDetails = {
        bankName: bankDetails.bankName || user.bankDetails.bankName,
        accountNumber: bankDetails.accountNumber || user.bankDetails.accountNumber,
        accountHolderName: bankDetails.accountHolderName || user.bankDetails.accountHolderName,
        ifscCode: bankDetails.ifscCode || user.bankDetails.ifscCode,
        branchName: bankDetails.branchName || user.bankDetails.branchName
      };
    }

    if (upiId !== undefined) user.upiId = upiId;

    await user.save();

    res.json({
      success: true,
      message: 'Payment details updated successfully',
      bankDetails: user.bankDetails,
      upiId: user.upiId
    });
  } catch (error) {
    console.error('[Mobile Profile] Bank Update Error:', error);
    res.status(500).json({ success: false, message: 'Error updating payment details' });
  }
});

/**
 * @route   PATCH /api/mobile/v1/profile/change-password
 * @desc    Change user password
 * @access  Private
 */
router.patch('/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Both current and new passwords are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user._id);
    // Note: authMiddleware already excludes password, so we need to fetch it to compare
    const userWithPass = await User.findById(req.user._id); 
    
    const isMatch = await userWithPass.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    userWithPass.password = newPassword;
    userWithPass.passwordChangedAt = new Date();
    await userWithPass.save();

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('[Mobile Profile] Password Change Error:', error);
    res.status(500).json({ success: false, message: 'Error changing password' });
  }
});

/**
 * @route   PUT /api/mobile/v1/profile/trading-settings
 * @desc    Update user trading preferences
 * @access  Private
 */
router.put('/trading-settings', authMiddleware, async (req, res) => {
  try {
    const { defaultLotSize, defaultStopLoss, defaultTakeProfit, oneClickTrading } = req.body;
    
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.tradingSettings = {
      defaultLotSize: defaultLotSize !== undefined ? parseFloat(defaultLotSize) : user.tradingSettings.defaultLotSize,
      defaultStopLoss: defaultStopLoss !== undefined ? parseFloat(defaultStopLoss) : user.tradingSettings.defaultStopLoss,
      defaultTakeProfit: defaultTakeProfit !== undefined ? parseFloat(defaultTakeProfit) : user.tradingSettings.defaultTakeProfit,
      oneClickTrading: oneClickTrading !== undefined ? !!oneClickTrading : user.tradingSettings.oneClickTrading
    };

    await user.save();

    res.json({
      success: true,
      message: 'Trading settings updated successfully',
      tradingSettings: user.tradingSettings
    });
  } catch (error) {
    console.error('[Mobile Profile] Trading Settings Error:', error);
    res.status(500).json({ success: false, message: 'Error updating trading settings' });
  }
});

export default router;
