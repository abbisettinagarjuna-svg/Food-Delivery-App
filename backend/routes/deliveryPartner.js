const express = require('express');
const router = express.Router();
const { User, Order, Settings, WithdrawalRequest } = require('../config/db');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { deliveryStatusUpdateSchema, withdrawSchema, availabilitySchema, servicesSchema } = require('../middleware/validationSchemas');
const asyncHandler = require('../middleware/asyncHandler');
const AppError = require('../utils/appError');
const logger = require('../config/logger');

// Middleware to protect delivery partner routes
const deliveryAuth = (req, res, next) => {
  if (!req.user || req.user.role !== 'delivery') {
    return res.status(403).json({ message: 'Access denied. Delivery Partner credentials required.' });
  }
  next();
};

// Apply auth & deliveryAuth globally to this router
router.use(auth);
router.use(deliveryAuth);

// @route   GET api/delivery-partner/profile
// @desc    Get rider profile details
router.get('/profile', asyncHandler(async (req, res) => {
  const u = req.user.toObject ? req.user.toObject() : { ...req.user };
  delete u.password;
  res.json(u);
}));

// @route   PUT api/delivery-partner/profile/availability
// @desc    Toggle online/offline status
router.put('/profile/availability', validate(availabilitySchema), asyncHandler(async (req, res) => {
  const { isAvailable } = req.body;

  const details = req.user.deliveryDetails || {
    isAvailable: false,
    vehicleType: 'Bicycle',
    vehicleNumber: 'N/A',
    totalEarnings: 0,
    walletBalance: 0
  };
  
  details.isAvailable = !!isAvailable;

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { deliveryDetails: details } },
    { new: true }
  );

  logger.info(`[DELIVERY] Availability updated for riderId=${req.user._id}: isAvailable=${!!isAvailable}`);

  const u = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser };
  delete u.password;
  res.json(u);
}));

// @route   PUT api/delivery-partner/profile/services
// @desc    Toggle active services (Food Delivery / Ride)
router.put('/profile/services', validate(servicesSchema), asyncHandler(async (req, res) => {
  const { activeFoodDelivery, activeRide } = req.body;

  const details = req.user.deliveryDetails || {
    isAvailable: false,
    vehicleType: 'Bicycle',
    vehicleNumber: 'N/A',
    totalEarnings: 0,
    walletBalance: 0
  };

  if (activeFoodDelivery !== undefined) {
    details.activeFoodDelivery = !!activeFoodDelivery;
  }
  if (activeRide !== undefined) {
    details.activeRide = !!activeRide;
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { deliveryDetails: details } },
    { new: true }
  );

  logger.info(`[DELIVERY] Active services updated for riderId=${req.user._id}: activeFoodDelivery=${activeFoodDelivery}, activeRide=${activeRide}`);

  const u = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser };
  delete u.password;
  res.json(u);
}));

// @route   GET api/delivery-partner/orders/available
// @desc    Get all orders waiting to be claimed by riders
router.get('/orders/available', asyncHandler(async (req, res) => {
  if (req.user.kycStatus !== 'Approved') {
    return res.status(403).json({ message: 'Your account is pending KYC approval.' });
  }
  if (req.user.isBlocked) {
    return res.status(403).json({ message: 'Your account has been suspended by the administrator.' });
  }

  const details = req.user.deliveryDetails || {};
  const showFood = details.activeFoodDelivery !== false; // default to true if undefined
  const showRide = details.activeRide !== false; // default to true if undefined

  const types = [];
  if (showFood) types.push('food');
  if (showRide) types.push('ride');

  if (types.length === 0) {
    return res.json([]);
  }

  // Find orders that do not have a named active agent assigned
  const allAvailable = await Order.find({
    orderType: { $in: types },
    $or: [
      { deliveryAgent: null },
      { 'deliveryAgent.phone': null },
      { 'deliveryAgent.phone': '' }
    ]
  });

  // Filter by status in-memory to be compatible with both Mongoose and local JSON DB query engines
  const available = allAvailable.filter(order => {
    if (order.orderType === 'food') {
      return ['Confirmed', 'Preparing'].includes(order.status);
    } else if (order.orderType === 'ride') {
      return ['Placed'].includes(order.status);
    }
    return false;
  });

  res.json(available);
}));

// @route   GET api/delivery-partner/orders/active
// @desc    Get orders currently claimed by this rider
router.get('/orders/active', asyncHandler(async (req, res) => {
  const active = await Order.find({
    status: { $ne: 'Delivered' },
    'deliveryAgent.phone': req.user.phone
  });

  res.json(active);
}));

// @route   GET api/delivery-partner/orders/history
// @desc    Get completed runs history for this rider
router.get('/orders/history', asyncHandler(async (req, res) => {
  const history = await Order.find({
    status: 'Delivered',
    'deliveryAgent.phone': req.user.phone
  });

  res.json(history);
}));

// @route   PUT api/delivery-partner/orders/:id/accept
// @desc    Claim an order for delivery
router.put('/orders/:id/accept', asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Check if order is already claimed by another rider
  if (order.deliveryAgent && order.deliveryAgent.phone) {
    throw new AppError('Order already claimed by another rider.', 409);
  }

  // Set delivery agent to current user
  const deliveryAgent = {
    name: req.user.name,
    phone: req.user.phone,
    rating: req.user.deliveryDetails?.rating || 5.0
  };

  const updateFields = { deliveryAgent };
  if (order.status === 'Placed') {
    updateFields.status = 'Confirmed';
  }

  // Atomically claim the order by ensuring deliveryAgent.phone is still empty/null
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      $or: [
        { deliveryAgent: null },
        { 'deliveryAgent.phone': { $in: [null, ''] } }
      ]
    },
    { $set: updateFields },
    { new: true }
  );

  if (!updatedOrder) {
    throw new AppError('Order already claimed by another rider.', 409);
  }

  // Cascade accept to all sibling orders!
  if (order.siblingOrderIds && order.siblingOrderIds.length > 0) {
    for (const sibId of order.siblingOrderIds) {
      const sibOrder = await Order.findById(sibId);
      if (sibOrder) {
        const sibUpdateFields = { deliveryAgent };
        if (sibOrder.status === 'Placed') {
          sibUpdateFields.status = 'Confirmed';
        }
        await Order.findByIdAndUpdate(sibId, { $set: sibUpdateFields });
      }
    }
  }

  logger.info(`[DELIVERY] Order accepted by riderId=${req.user._id}: orderId=${order._id}`);

  res.json(updatedOrder);
}));

// @route   PUT api/delivery-partner/orders/:id/status
// @desc    Progress the delivery status (Preparing -> Out for Delivery -> Delivered)
router.put('/orders/:id/status', validate(deliveryStatusUpdateSchema), asyncHandler(async (req, res) => {
  const { status } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Safety check: ensure calling delivery agent is actually the one assigned
  if (!order.deliveryAgent || order.deliveryAgent.phone !== req.user.phone) {
    throw new AppError('Not authorized to update status for this order', 403);
  }

  const updateFields = { status };

  // If marking as delivered, credit earnings to the rider's wallet
  if (status === 'Delivered' && order.status !== 'Delivered') {
    // Calculate earnings: delivery fee (min ₹40) + ₹20 bonus
    const earnings = (order.deliveryFee || 40) + 20;
    
    const details = req.user.deliveryDetails || {
      isAvailable: true,
      vehicleType: 'Bicycle',
      vehicleNumber: 'N/A',
      totalEarnings: 0,
      walletBalance: 0
    };

    details.totalEarnings = (details.totalEarnings || 0) + earnings;
    details.walletBalance = (details.walletBalance || 0) + earnings;

    await User.findByIdAndUpdate(
      req.user._id,
      { $set: { deliveryDetails: details } }
    );
    
    updateFields['paymentDetails.status'] = 'Paid'; // Ensure paid on delivery
  }

  const updatedOrder = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: updateFields },
    { new: true }
  );

  // Cascade status update to all sibling orders!
  if (order.siblingOrderIds && order.siblingOrderIds.length > 0) {
    for (const sibId of order.siblingOrderIds) {
      const sibOrder = await Order.findById(sibId);
      if (sibOrder) {
        const sibUpdateFields = { status };
        if (status === 'Delivered' && sibOrder.status !== 'Delivered') {
          const sibEarnings = (sibOrder.deliveryFee || 40) + 20;
          // Fetch latest user details from database to avoid overwriting wallet balance
          const latestUser = await User.findById(req.user._id);
          const userDetails = latestUser.deliveryDetails || {
            isAvailable: true,
            vehicleType: 'Bicycle',
            vehicleNumber: 'N/A',
            totalEarnings: 0,
            walletBalance: 0
          };
          userDetails.totalEarnings = (userDetails.totalEarnings || 0) + sibEarnings;
          userDetails.walletBalance = (userDetails.walletBalance || 0) + sibEarnings;
          await User.findByIdAndUpdate(req.user._id, { $set: { deliveryDetails: userDetails } });

          sibUpdateFields['paymentDetails.status'] = 'Paid';
        }
        await Order.findByIdAndUpdate(sibId, { $set: sibUpdateFields });
      }
    }
  }

  logger.info(`[DELIVERY] Status updated for orderId=${order._id} by riderId=${req.user._id} to status=${status}`);

  const io = req.app.get('io');
  if (io) {
    io.to(`order_${order._id}`).emit('statusUpdated', { status, order: updatedOrder });
    io.emit('orderStatusChanged', { orderId: order._id, status, order: updatedOrder });
    if (order.siblingOrderIds && order.siblingOrderIds.length > 0) {
      for (const sibId of order.siblingOrderIds) {
        io.to(`order_${sibId}`).emit('statusUpdated', { status });
      }
    }
  }

  res.json(updatedOrder);
}));

// @route   POST api/delivery-partner/withdraw
// @desc    Submit a withdrawal request
router.post('/withdraw', validate(withdrawSchema), asyncHandler(async (req, res) => {
  const { amount } = req.body;

  const details = req.user.deliveryDetails || {};
  const balance = details.walletBalance || 0;

  if (parseFloat(amount) > balance) {
    throw new AppError('Insufficient wallet balance', 400);
  }

  const newRequest = await WithdrawalRequest.create({
    riderId: req.user._id,
    name: req.user.name,
    amount: parseFloat(amount),
    phone: req.user.phone,
    status: 'Pending'
  });
  
  logger.info(`[DELIVERY] Withdrawal request of ₹${amount} submitted by riderId=${req.user._id}`);

  res.json({
    message: 'Withdrawal request of ₹' + amount + ' submitted successfully!',
    status: 'Pending',
    amount: parseFloat(amount),
    request: newRequest
  });
}));

module.exports = router;
