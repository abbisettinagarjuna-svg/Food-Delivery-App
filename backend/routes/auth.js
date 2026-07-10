const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { User, Restaurant, Settings } = require('../config/db');
const auth = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema, updateProfileSchema, updateKycSchema } = require('../middleware/validationSchemas');
const asyncHandler = require('../middleware/asyncHandler');
const AppError = require('../utils/appError');
const logger = require('../config/logger');

// Helper to generate Access Token (expires in 15 minutes)
const generateAccessToken = (userId) => {
  return jwt.sign(
    { id: userId, tokenType: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
};

// Helper to generate Refresh Token (expires in 7 days)
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId, tokenType: 'refresh' },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Helper to set HttpOnly, Secure, SameSite cookies on the response
const setAuthCookies = (res, accessToken, refreshToken) => {
  const isProduction = process.env.NODE_ENV === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 15 * 60 * 1000 // 15 minutes
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
};

// Helper to clear cookies
const clearAuthCookies = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';

  res.clearCookie('accessToken', {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict'
  });

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict'
  });
};

// @route   POST api/auth/register
// @desc    Register a user
// @access  Public (rate limited)
router.post('/register', loginLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('User already exists', 400);
  }

  const userFields = {
    name,
    email,
    password,
    phone,
    role: role || 'customer',
    kycStatus: (role && role !== 'customer') ? 'Pending' : 'Not Submitted',
    addresses: [],
    refreshTokens: []
  };

  if (role === 'restaurant') {
    const restaurant = await Restaurant.create({
      name: req.body.restaurantName || (name + "'s Kitchen"),
      image: req.body.restaurantImage || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&h=400&q=80',
      deliveryTime: 30,
      cuisineTags: ['Fast Food'],
      isPureVeg: false,
      address: req.body.restaurantAddress || 'To be updated',
      rating: 4.0,
      isClosed: true
    });
    userFields.restaurantId = restaurant._id;
    userFields.kycDetails = {
      documentType: req.body.documentType || 'GSTIN',
      documentNumber: req.body.documentNumber || 'Pending Upload',
      remarks: 'Registered restaurant partner'
    };
  } else if (role === 'delivery') {
    userFields.kycDetails = {
      documentType: req.body.documentType || 'Driving License',
      documentNumber: req.body.documentNumber || 'Pending Upload',
      remarks: 'Registered delivery partner'
    };
    userFields.deliveryDetails = {
      isAvailable: false,
      vehicleType: req.body.vehicleType || 'Motorcycle',
      vehicleNumber: req.body.vehicleNumber || 'N/A',
      totalEarnings: 0,
      walletBalance: 0
    };
    userFields.profileImage = req.body.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&h=200&q=80';
  }

  const user = await User.create(userFields);

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  user.refreshTokens = [...(user.refreshTokens || []), refreshToken];
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);

  logger.info(`[AUTH] User registered successfully: email=${user.email}, role=${user.role}, id=${user._id}`);

  const userObj = user.toObject ? user.toObject() : user;
  const userResponse = { ...userObj };
  delete userResponse.password;
  delete userResponse.refreshTokens;

  res.status(201).json({
    user: userResponse,
    token: accessToken,
    refreshToken
  });
}));

// @route   POST api/auth/login
// @desc    Authenticate user & set tokens
// @access  Public (rate limited)
router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('Invalid credentials', 400);
  }

  if (user.isBlocked) {
    throw new AppError('Your account has been suspended by the administrator.', 403);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid credentials', 400);
  }

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  user.refreshTokens = [...(user.refreshTokens || []), refreshToken];
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);

  logger.info(`[AUTH] User logged in successfully: email=${user.email}, role=${user.role}, id=${user._id}`);

  const userObj = user.toObject ? user.toObject() : user;
  const userResponse = { ...userObj };
  delete userResponse.password;
  delete userResponse.refreshTokens;

  res.json({
    user: userResponse,
    token: accessToken,
    refreshToken
  });
}));

// @route   POST api/auth/refresh
// @desc    Refresh access token & rotate tokens
// @access  Public (reads cookie or body)
router.post('/refresh', asyncHandler(async (req, res) => {
  let refreshToken = req.body.refreshToken || req.cookies.refreshToken || req.headers['x-refresh-token'];
  if (!refreshToken) {
    throw new AppError('Access denied. No refresh token provided.', 401);
  }

  const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
  if (decoded.tokenType !== 'refresh') {
    throw new AppError('Invalid token type.', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user || user.isBlocked) {
    throw new AppError('Invalid session or user suspended.', 401);
  }

  if (!user.refreshTokens || !user.refreshTokens.includes(refreshToken)) {
    clearAuthCookies(res);
    throw new AppError('Session invalid/expired.', 401);
  }

  const newAccessToken = generateAccessToken(user._id);
  const newRefreshToken = generateRefreshToken(user._id);

  user.refreshTokens = user.refreshTokens.filter(t => t !== refreshToken);
  user.refreshTokens.push(newRefreshToken);
  await user.save();

  setAuthCookies(res, newAccessToken, newRefreshToken);
  logger.info(`[AUTH] Tokens refreshed successfully: id=${user._id}`);
  res.json({ success: true, token: newAccessToken, refreshToken: newRefreshToken });
}));

// @route   POST api/auth/logout
// @desc    Log out user & clear cookies
// @access  Private (auth middleware)
router.post('/logout', auth, asyncHandler(async (req, res) => {
  const refreshToken = req.body.refreshToken || req.cookies.refreshToken;

  if (refreshToken && req.user) {
    req.user.refreshTokens = (req.user.refreshTokens || []).filter(t => t !== refreshToken);
    await req.user.save();
  }

  clearAuthCookies(res);
  logger.info(`[AUTH] User logged out successfully: id=${req.user ? req.user._id : 'unknown'}`);
  res.json({ success: true, message: 'Logged out successfully' });
}));

// @route   GET api/auth/me
// @desc    Get logged in user
// @access  Private
router.get('/me', auth, asyncHandler(async (req, res) => {
  const userObj = req.user.toObject ? req.user.toObject() : req.user;
  const user = { ...userObj };
  delete user.password;
  delete user.refreshTokens;
  res.json(user);
}));

// @route   PUT api/auth/profile
// @desc    Update user profile & addresses
// @access  Private
router.put('/profile', auth, validate(updateProfileSchema), asyncHandler(async (req, res) => {
  const { name, phone, addresses } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (phone) updateData.phone = phone;
  if (addresses) updateData.addresses = addresses;

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updateData },
    { new: true }
  );

  const userObj = updatedUser.toObject ? updatedUser.toObject() : updatedUser;
  const userResponse = { ...userObj };
  delete userResponse.password;
  delete userResponse.refreshTokens;

  res.json(userResponse);
}));

// @route   PUT api/auth/kyc
// @desc    Submit or update partner KYC verification documents
// @access  Private
router.put('/kyc', auth, validate(updateKycSchema), asyncHandler(async (req, res) => {
  const { documentType, documentNumber } = req.body;

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        kycStatus: 'Pending',
        kycDetails: {
          documentType,
          documentNumber,
          remarks: 'Submitted for Admin verification'
        }
      }
    },
    { new: true }
  );

  const userObj = updatedUser.toObject ? updatedUser.toObject() : updatedUser;
  const userResponse = { ...userObj };
  delete userResponse.password;
  delete userResponse.refreshTokens;

  res.json(userResponse);
}));

// @route   GET api/auth/driver-availability
// @desc    Check if food delivery and ride partners are available
// @access  Public
router.get('/driver-availability', asyncHandler(async (req, res) => {
  const riders = await User.find({ 
    role: 'delivery',
    kycStatus: 'Approved',
    isBlocked: { $ne: true }
  });
  const foodAvailable = riders.some(r => 
    r.deliveryDetails?.isAvailable === true && 
    r.deliveryDetails?.activeFoodDelivery !== false
  );
  const rideAvailable = riders.some(r => 
    r.deliveryDetails?.isAvailable === true && 
    r.deliveryDetails?.activeRide !== false
  );
  res.json({ foodAvailable, rideAvailable });
}));

// @route   GET api/auth/platform-settings
// @desc    Get current global platform settings
// @access  Public
router.get('/platform-settings', asyncHandler(async (req, res) => {
  const settingsDoc = await Settings.findOne({ key: 'platform' });
  const settings = settingsDoc ? settingsDoc.value : {
    commissionPercent: 15,
    deliveryBaseFee: 40,
    taxPercent: 5,
    isOpen: true
  };
  res.json(settings);
}));

// @route   GET api/auth/wallet
// @desc    Get customer digital wallet balance and history
// @access  Private
router.get('/wallet', auth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }
  const wallet = user.customerWallet || { balance: 0, transactions: [] };
  wallet.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(wallet);
}));

// ──────────────────────────────────────────────────────────
// @route   DELETE api/auth/account
// @desc    Permanently delete user account and all associated data
// @access  Private
// @compliance  Required by Google Play Store Developer Policy
//              (Apps that allow account creation must allow deletion)
// ──────────────────────────────────────────────────────────
router.delete('/account', auth, asyncHandler(async (req, res) => {
  const { password } = req.body;

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Verify password before deletion for security
  if (password) {
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new AppError('Incorrect password. Please try again.', 401);
    }
  }

  // Log the deletion for compliance audit trail
  logger.info(`[ACCOUNT_DELETION] User ${user._id} (${user.email}, role: ${user.role}) requested account deletion.`);

  // Anonymize orders associated with this user (preserve for restaurant/delivery records)
  try {
    const { Order } = require('../config/db');
    if (Order) {
      await Order.updateMany(
        { customer: user._id },
        {
          $set: {
            customerEmail: '[deleted]',
            customerName: '[Deleted User]',
            deliveryAddress: { street: '[deleted]', city: '[deleted]' }
          }
        }
      );
    }
  } catch (err) {
    logger.warn(`[ACCOUNT_DELETION] Could not anonymize orders for user ${user._id}: ${err.message}`);
  }

  // Delete the user document (cascades addresses, wallet, profile data)
  await User.findByIdAndDelete(req.user._id);

  logger.info(`[ACCOUNT_DELETION] User ${req.user._id} account successfully deleted.`);
  res.json({ message: 'Your account and all associated data have been permanently deleted.' });
}));

module.exports = router;
