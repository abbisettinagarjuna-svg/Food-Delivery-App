const express = require('express');
const AppError = require('../utils/appError');
const logger = require('../config/logger');
const router = express.Router();
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { verifyPaymentSchema } = require('../middleware/validationSchemas');
const asyncHandler = require('../middleware/asyncHandler');

// @route   POST api/payments/verify
// @desc    Mock Razorpay/Card/UPI Payment Verification
// @access  Private
router.post('/verify', auth, validate(verifyPaymentSchema), asyncHandler(async (req, res) => {
  const { paymentId, orderId, method } = req.body;

  logger.info(`[PAYMENT] Verifying payment for Method: ${method}, TransactionId: ${paymentId || 'MOCK_TXN'}`);

  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Return success
  res.json({
    success: true,
    message: 'Payment verified successfully',
    transactionId: 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase()
  });
}));

module.exports = router;
