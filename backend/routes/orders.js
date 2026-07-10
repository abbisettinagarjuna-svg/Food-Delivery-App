const express = require('express');
const router = express.Router();
const { Order, Restaurant, MenuItem, User, Settings } = require('../config/db');
const auth = require('../middleware/auth');
const mongoose = require('mongoose');
const validate = require('../middleware/validate');
const { orderSchema, orderStatusUpdateSchema, orderReviewSchema, riderReviewSchema } = require('../middleware/validationSchemas');
const asyncHandler = require('../middleware/asyncHandler');
const AppError = require('../utils/appError');
const logger = require('../config/logger');



const activeSimulations = {};

// Helper to simulate status progression
const startOrderProgression = (orderId, io, isRide = false, startStatus = 'Placed') => {
  const statuses = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];
  let currentStep = statuses.indexOf(startStatus);
  if (currentStep === -1) currentStep = 0;
  const intervalTime = isRide ? 8000 : 20000; // 8 seconds for Ride, 20 seconds for standard

  logger.info(`[ORDER] Starting real-time simulation for Order ID: ${orderId} (Status: ${startStatus}, Ride: ${isRide})`);

  const intervalId = setInterval(async () => {
    try {
      // Check if simulation was cleared by manual intervention
      if (!activeSimulations[orderId]) {
        clearInterval(intervalId);
        return;
      }

      currentStep++;
      if (currentStep >= statuses.length) {
        clearInterval(intervalId);
        delete activeSimulations[orderId];
        return;
      }

      const nextStatus = statuses[currentStep];
      logger.info(`[ORDER] Simulating Order ${orderId} -> Status: ${nextStatus}`);
      
      const updateFields = { status: nextStatus };
      if (['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Completed'].includes(nextStatus)) {
        const currentOrder = await Order.findById(orderId);
        if (!currentOrder?.deliveryAgent?.phone) {
          const dbRider = await User.findOne({ role: 'delivery' });
          updateFields.deliveryAgent = {
            name: dbRider?.name || (isRide ? 'Vikram Singh (Ride Captain)' : 'Rahul Kumar (Delivery Valet)'),
            phone: dbRider?.phone || '9876543210',
            rating: dbRider?.deliveryDetails?.rating || 4.8,
            profileImage: dbRider?.profileImage || ''
          };
        }
      }

      const updatedOrder = await Order.findByIdAndUpdate(orderId, { 
        $set: updateFields 
      }, { new: true });

      if (io) {
        io.to(`order_${orderId}`).emit('statusUpdated', { status: nextStatus, order: updatedOrder });
        io.emit('orderStatusChanged', { orderId, status: nextStatus, order: updatedOrder });
      }

    } catch (err) {
      logger.error(`[ORDER] Error in order ${orderId} progression: ${err.message}`);
      clearInterval(intervalId);
      delete activeSimulations[orderId];
    }
  }, intervalTime); // Dynamic progression speed

  activeSimulations[orderId] = intervalId;
};

// Resume simulations for active orders placed within the last 2 hours
const resumeActiveSimulations = async (io) => {
  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const orders = await Order.find({
      status: { $in: ['Placed', 'Confirmed', 'Preparing'] },
      createdAt: { $gte: twoHoursAgo }
    });

    let resumedCount = 0;
    for (const order of orders) {
      const orderId = order._id.toString();
      if (activeSimulations[orderId]) {
        continue;
      }
      const isRide = order.orderType === 'ride';
      startOrderProgression(orderId, io, isRide, order.status);
      resumedCount++;
    }
    logger.info(`Resumed ${resumedCount} order simulations`);
  } catch (err) {
    logger.error(`[ORDER] Error in resumeActiveSimulations: ${err.message}`);
  }
};

// @route   POST api/orders
// @desc    Place a new order
// @access  Private
router.post('/', auth, validate(orderSchema), asyncHandler(async (req, res) => {
  const { 
    items, 
    address, 
    paymentMethod, 
    subtotal, 
    deliveryFee, 
    taxes, 
    promoDiscount, 
    promoCode,
    total,
    orderType,
    pickupAddress,
    distance,
    instruction,
    walletAmountUsed
  } = req.body;

  const isRide = orderType === 'ride';

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Declared at outer scope so it can be accessed in subsequent split order calculations
  let verifiedPriceMap = {};

  if (isRide) {
    if (!pickupAddress || !address || !paymentMethod) {
      throw new AppError('Pickup address, destination address, and payment method are required', 400);
    }
  } else {
    if (!items || items.length === 0 || !address || !paymentMethod) {
      throw new AppError('Order items and delivery address are required', 400);
    }

    // Safety check: Is restaurant closed or owner blocked?
    const uniqueRestaurantIds = Array.from(new Set(items.map(i => i.restaurantId).filter(Boolean)));
    const restIdsToCheck = uniqueRestaurantIds.length > 0 ? uniqueRestaurantIds : [req.body.restaurantId];
    for (const rId of restIdsToCheck) {
      if (!rId) continue;
      const restaurant = await Restaurant.findById(rId);
      if (restaurant) {
        const owner = await User.findOne({ role: 'restaurant', restaurantId: rId });
        if (restaurant.isClosed || (owner && owner.isBlocked)) {
          throw new AppError(`Restaurant "${restaurant.name}" is temporarily closed. Cannot place order.`, 400);
        }
      }
    }

    // Safety check: Are any items unavailable?
    // C2 FIX: Also verify item prices against the database — client-supplied prices are NOT trusted.
    verifiedPriceMap = {}; // menuItemId -> verified DB price
    for (const item of items) {
      const dbItem = await MenuItem.findById(item.menuItemId);
      if (!dbItem) {
        throw new AppError(`Menu item "${item.name || item.menuItemId}" no longer exists.`, 400);
      }
      if (dbItem.isAvailable === false) {
        throw new AppError(`"${dbItem.name}" is currently out of stock.`, 400);
      }
      // Price tolerance: allow ±0.01 rounding difference, reject anything beyond that
      const clientPrice = parseFloat(item.price);
      const dbPrice = parseFloat(dbItem.price);
      if (isNaN(clientPrice) || Math.abs(clientPrice - dbPrice) > 0.01) {
        logger.warn(`[ORDER] Price tampering detected for item "${dbItem.name}": client sent ₹${clientPrice}, DB price is ₹${dbPrice}. User: ${req.user.email}`);
        throw new AppError(`Price mismatch for "${dbItem.name}". Please refresh and try again.`, 400);
      }
      // Store the verified DB price (source of truth)
      verifiedPriceMap[String(item.menuItemId)] = dbPrice;
    }

    // Safety check: Has the promo code been used already?
    if (promoCode) {
      if (user.usedPromos && user.usedPromos.includes(promoCode.toUpperCase())) {
        throw new AppError('You have already used this coupon code.', 400);
      }
    }
  }

  // Verify that there is at least one active rider online before allowing placement
  const query = { 
    role: 'delivery', 
    'deliveryDetails.isAvailable': true,
    kycStatus: 'Approved',
    isBlocked: { $ne: true }
  };
  
  if (isRide) {
    query['deliveryDetails.activeRide'] = { $ne: false };
  } else {
    query['deliveryDetails.activeFoodDelivery'] = { $ne: false };
  }

  const riders = await User.find(query);
  if (!riders || riders.length === 0) {
    throw new AppError('No riders are currently active/online. Please try again later.', 400);
  }

  // Set deliveryAgent to null initially so it must be claimed manually via Requests Pool
  const deliveryAgent = null;

  const createdOrders = [];
  let parentOrderId;
  let orderIds = [];
  const itemsByRest = {};

  if (isRide) {
    parentOrderId = new mongoose.Types.ObjectId().toString();
    orderIds = [parentOrderId];
  } else {
    // Group items by restaurant ID
    items.forEach(item => {
      const rId = item.restaurantId || req.body.restaurantId || 'unknown';
      if (!itemsByRest[rId]) {
        itemsByRest[rId] = [];
      }
      itemsByRest[rId].push(item);
    });

    const restIds = Object.keys(itemsByRest);
    // Generate order ObjectIds upfront so we can reference them as siblings
    orderIds = restIds.map(() => new mongoose.Types.ObjectId().toString());
    parentOrderId = orderIds[0];
  }

  // Atomic Wallet Debit (Do this BEFORE creating any orders)
  if (walletAmountUsed && walletAmountUsed > 0) {
    const amountToDebit = Number(walletAmountUsed);
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        'customerWallet.balance': { $gte: amountToDebit }
      },
      {
        $inc: { 'customerWallet.balance': -amountToDebit },
        $push: {
          'customerWallet.transactions': {
            amount: amountToDebit,
            type: 'debit',
            description: `Used for order ${parentOrderId}`,
            date: new Date()
          }
        }
      },
      { new: true }
    );

    if (!updatedUser) {
      throw new AppError('Insufficient wallet balance', 400);
    }
  }

  if (isRide) {
    // Create the ride order
    const order = await Order.create({
      _id: parentOrderId,
      userId: req.user._id,
      restaurantId: null,
      items: [],
      address,
      pickupAddress: pickupAddress,
      orderType: 'ride',
      distance: distance || 2.0,
      paymentDetails: {
        method: paymentMethod,
        status: paymentMethod === 'COD' ? 'Pending' : 'Paid',
        transactionId: paymentMethod === 'COD' ? '' : 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase()
      },
      status: 'Placed',
      subtotal: total,
      deliveryFee: 0,
      taxes: 0,
      promoDiscount: 0,
      promoCode: '',
      total,
      deliveryAgent,
      instruction: instruction || '',
      messages: []
    });
    createdOrders.push(order);
  } else {
    const restIds = Object.keys(itemsByRest);
    
    const settingsDoc = await Settings.findOne({ key: 'platform' });
    const deliveryBaseFee = settingsDoc?.value?.deliveryBaseFee !== undefined ? settingsDoc.value.deliveryBaseFee : 40;

    // Calculate custom delivery fees for each restaurant to be absolutely precise
    const restFees = {};
    for (const rId of restIds) {
      let fee = deliveryBaseFee; // default base fee
      const rest = await Restaurant.findById(rId);
      if (rest) {
        const deliveryTime = rest.deliveryTime || 30;
        fee = deliveryBaseFee + Math.floor(deliveryTime / 10) * 5;
      }
      restFees[rId] = fee;
    }

    // C2 FIX: Use server-verified prices for all financial calculations — never trust client prices
    const totalSubtotal = items.reduce((sum, item) => {
      const verifiedPrice = verifiedPriceMap[String(item.menuItemId)] ?? parseFloat(item.price);
      return sum + (verifiedPrice * item.quantity);
    }, 0);

    // Create each split order document
    for (let i = 0; i < restIds.length; i++) {
      const rId = restIds[i];
      const splitItems = itemsByRest[rId];
      // C2 FIX: Compute splitSubtotal using verified DB prices
      const splitSubtotal = splitItems.reduce((sum, item) => {
        const verifiedPrice = verifiedPriceMap[String(item.menuItemId)] ?? parseFloat(item.price);
        return sum + (verifiedPrice * item.quantity);
      }, 0);
      const splitDeliveryFee = restFees[rId];
      const splitTaxes = Math.round(splitSubtotal * 0.05 * 100) / 100;
      
      let splitPromoDiscount = 0;
      if (promoDiscount > 0 && totalSubtotal > 0) {
        splitPromoDiscount = Math.round((splitSubtotal / totalSubtotal) * promoDiscount);
      }
      
      const splitTotal = Math.max(0, splitSubtotal + splitDeliveryFee + splitTaxes - splitPromoDiscount);
      const transactionId = paymentMethod === 'COD' ? '' : 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase();

      const orderData = {
        _id: orderIds[i],
        userId: req.user._id,
        restaurantId: rId,
        items: splitItems.map(i => ({
          menuItemId: i.menuItemId,
          name: i.name,
          quantity: i.quantity,
          // C2 FIX: Always store the server-verified price on the order, never the client value
          price: verifiedPriceMap[String(i.menuItemId)] ?? parseFloat(i.price),
          image: i.image,
          isVeg: i.isVeg
        })),
        address,
        orderType: 'food',
        distance: distance || 2.0,
        paymentDetails: {
          method: paymentMethod,
          status: paymentMethod === 'COD' ? 'Pending' : 'Paid',
          transactionId
        },
        status: 'Placed',
        subtotal: splitSubtotal,
        deliveryFee: splitDeliveryFee,
        taxes: splitTaxes,
        promoDiscount: splitPromoDiscount,
        promoCode: promoCode || '',
        total: splitTotal,
        deliveryAgent,
        instruction: instruction || '',
        parentOrderId,
        siblingOrderIds: orderIds.filter(id => id !== orderIds[i]),
        messages: []
      };

      const order = await Order.create(orderData);
      createdOrders.push(order);
    }
  }

  // Update usedPromos and cashback credit atomically
  if (!isRide && promoCode) {
    const promoCodeUpper = promoCode.toUpperCase();
    const userUpdate = {
      $push: {
        usedPromos: promoCodeUpper
      }
    };

    if (promoCodeUpper === 'CASHBACK50') {
      const cashbackAmount = 50;
      userUpdate.$inc = { 'customerWallet.balance': cashbackAmount };
      userUpdate.$push['customerWallet.transactions'] = {
        amount: cashbackAmount,
        type: 'credit',
        description: `Cashback from promo code ${promoCode}`,
        date: new Date()
      };
    }

    await User.findByIdAndUpdate(req.user._id, userUpdate);
  }

  const io = req.app.get('io');
  createdOrders.forEach(o => {
    logger.info(`[ORDER] New order placed: id=${o._id}, type=${o.orderType}, total=${o.total}, user=${user.email}`);
    // startOrderProgression(o._id, io, isRide); // Disabled automated timer progression
  });

  res.status(201).json(createdOrders[0]);
}));

// @route   GET api/orders/delivery/all
// @desc    Get all orders for delivery agent dashboard
// @access  Private (delivery partners)
router.get('/delivery/all', auth, asyncHandler(async (req, res) => {
  let query = {};
  if (req.user.role !== 'admin') {
    if (req.user.role !== 'delivery') {
      throw new AppError('Access denied. Delivery Partner credentials required.', 403);
    }
    query = { 'deliveryAgent.phone': req.user.phone };
  }
  const orders = await Order.find(query);
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(orders);
}));

// @route   GET api/orders/riders/check
// @desc    Check if there are online/available riders
// @access  Public
router.get('/riders/check', asyncHandler(async (req, res) => {
  const { type } = req.query;
  const isRide = type === 'ride';
  const query = { 
    role: 'delivery', 
    'deliveryDetails.isAvailable': true,
    kycStatus: 'Approved',
    isBlocked: { $ne: true }
  };
  
  if (isRide) {
    query['deliveryDetails.activeRide'] = { $ne: false };
  } else {
    query['deliveryDetails.activeFoodDelivery'] = { $ne: false };
  }

  const riders = await User.find(query);
  res.json({ available: riders && riders.length > 0 });
}));

// @route   PUT api/orders/:id/status
// @desc    Update order status manually (Delivery Person Mode)
// @access  Private
router.put('/:id/status', auth, validate(orderStatusUpdateSchema), asyncHandler(async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Completed', 'Cancelled'];

  const orderId = req.params.id;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Role-based auth check
  const isOwner = String(order.userId) === String(req.user._id);
  const isRider = req.user.role === 'delivery' && order.deliveryAgent && order.deliveryAgent.phone === req.user.phone;
  const isRest = req.user.role === 'restaurant' && order.restaurantId && String(order.restaurantId) === String(req.user.restaurantId);
  const isAdmin = req.user.role === 'admin';

  // A customer can only set status to Cancelled if it's currently Placed.
  const isCustomerCancel = isOwner && status === 'Cancelled' && order.status === 'Placed';

  if (!isAdmin && !isRider && !isRest && !isCustomerCancel) {
    throw new AppError('Not authorized to update this order status', 403);
  }

  if (!validStatuses.includes(status)) {
    throw new AppError('Invalid status value', 400);
  }

  // Clear active simulation if it's running
  if (activeSimulations[orderId]) {
    logger.info(`[ORDER] Clearing automated simulation for Order ${orderId} due to manual action`);
    clearInterval(activeSimulations[orderId]);
    delete activeSimulations[orderId];
  }

  const updatedOrder = await Order.findByIdAndUpdate(
    orderId,
    { $set: { status } },
    { new: true }
  );

  logger.info(`[ORDER] Status manually updated for order: id=${order._id}, status=${status}, byUser=${req.user.email}`);

  const io = req.app.get('io');
  if (io) {
    io.to(`order_${orderId}`).emit('statusUpdated', { status, order: updatedOrder });
    io.emit('orderStatusChanged', { orderId, status, order: updatedOrder });
  }

  res.json(updatedOrder);
}));

// @route   GET api/orders
// @desc    Get user's past orders
// @access  Private
router.get('/', auth, asyncHandler(async (req, res) => {
  let orders = await Order.find({ userId: req.user._id });
  
  // Resolve restaurant details for each order manually (compatible with both mongoose and mock fallback JSON DB)
  const restaurants = await Restaurant.find();
  const restaurantMap = restaurants.reduce((map, r) => {
    map[String(r._id)] = r;
    return map;
  }, {});

  const ordersWithRestaurant = orders.map(order => {
    const orderObj = order.toObject ? order.toObject() : order;
    const rest = restaurantMap[String(order.restaurantId)] || null;
    return {
      ...orderObj,
      restaurant: rest
    };
  });

  ordersWithRestaurant.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(ordersWithRestaurant);
}));

// @route   GET api/orders/:id
// @desc    Get single order tracking info
// @access  Private
router.get('/:id', auth, asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Ensure order belongs to current user
  if (String(order.userId) !== String(req.user._id)) {
    throw new AppError('Not authorized to view this order', 401);
  }

  const orderObj = order.toObject ? order.toObject() : order;

  if (order.restaurantId) {
    const restaurant = await Restaurant.findById(order.restaurantId);
    orderObj.restaurant = restaurant;
  }

  // Automatically attach delivery valet if status is Confirmed+ and none assigned yet
  if (['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'].includes(order.status) && (!order.deliveryAgent || !order.deliveryAgent.phone)) {
    const dbRider = await User.findOne({ role: 'delivery' });
    const isRide = order.orderType === 'ride';
    orderObj.deliveryAgent = {
      name: dbRider?.name || (isRide ? 'Vikram Singh (Ride Captain)' : 'Rahul Kumar (Delivery Valet)'),
      phone: dbRider?.phone || '9876543210',
      rating: dbRider?.deliveryDetails?.rating || 4.8,
      profileImage: dbRider?.profileImage || ''
    };
    await Order.findByIdAndUpdate(order._id, { $set: { deliveryAgent: orderObj.deliveryAgent } });
  }

  res.json(orderObj);
}));

// @route   POST api/orders/:id/messages
// @desc    Send a message for an order/ride
// @access  Private
router.post('/:id/messages', auth, asyncHandler(async (req, res) => {
  const { text } = req.body;
  if (!text) {
    throw new AppError('Text is required', 400);
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Role-based auth check
  const isCustomer = String(order.userId) === String(req.user._id);
  const isRider = req.user.role === 'delivery' && order.deliveryAgent && order.deliveryAgent.phone === req.user.phone;
  const isRest = req.user.role === 'restaurant' && order.restaurantId && String(order.restaurantId) === String(req.user.restaurantId);
  const isAdmin = req.user.role === 'admin';

  if (!isAdmin && !isCustomer && !isRider && !isRest) {
    throw new AppError('Not authorized to send messages for this order', 403);
  }

  let sender = 'customer';
  if (isRider) sender = 'rider';
  else if (isRest) sender = 'restaurant';
  else if (isAdmin) sender = 'system';

  const messages = order.messages || [];
  const newMessage = {
    sender,
    text,
    createdAt: new Date()
  };
  messages.push(newMessage);

  const updatedOrder = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: { messages } },
    { new: true }
  );

  res.status(201).json(updatedOrder);
}));

// @route   PUT api/orders/:id/review
// @desc    Submit user feedback/review for a completed order
// @access  Private
router.put('/:id/review', auth, validate(orderReviewSchema), asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;

  const numericRating = parseInt(rating);
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Ensure order belongs to current user
  if (String(order.userId) !== String(req.user._id)) {
    throw new AppError('Not authorized to review this order', 401);
  }

  if (order.status !== 'Delivered') {
    throw new AppError('Cannot review an order that is not delivered yet', 400);
  }

  if (order.review && order.review.rating) {
    throw new AppError('You have already reviewed this order.', 400);
  }

  const review = {
    rating: numericRating,
    comment: comment || '',
    createdAt: new Date()
  };

  const updatedOrder = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: { review } },
    { new: true }
  );

  logger.info(`[ORDER] Review submitted for order: id=${order._id}, rating=${numericRating}, customer=${req.user.email}`);

  res.json(updatedOrder);
}));

// @route   PUT api/orders/:id/rider-review
// @desc    Submit rider review & tip for a completed order
// @access  Private
router.put('/:id/rider-review', auth, validate(riderReviewSchema), asyncHandler(async (req, res) => {
  const { rating, comment, tipAmount } = req.body;

  const numericRating = parseInt(rating);
  const numericTip = parseFloat(tipAmount) || 0;

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  // Ensure order belongs to current user
  if (String(order.userId) !== String(req.user._id)) {
    throw new AppError('Not authorized to review this order', 401);
  }

  if (order.status !== 'Delivered') {
    throw new AppError('Cannot review a rider for an order that is not delivered yet', 400);
  }

  // Update rider details in User collection if a valid phone exists
  if (order.deliveryAgent && order.deliveryAgent.phone) {
    // Find delivery partner
    const rider = await User.findOne({ phone: order.deliveryAgent.phone, role: 'delivery' });
    if (rider) {
      const details = rider.deliveryDetails || {
        isAvailable: true,
        vehicleType: 'Bicycle',
        vehicleNumber: 'N/A',
        totalEarnings: 0,
        walletBalance: 0,
        rating: 5.0,
        ratingCount: 0
      };

      // Update earnings with tip
      if (numericTip > 0) {
        details.totalEarnings = (details.totalEarnings || 0) + numericTip;
        details.walletBalance = (details.walletBalance || 0) + numericTip;
      }

      // Recalculate average rating
      const currentRating = details.rating !== undefined ? details.rating : 5.0;
      const count = details.ratingCount !== undefined ? details.ratingCount : 0;
      const newRating = ((currentRating * count) + numericRating) / (count + 1);
      
      details.rating = Math.round(newRating * 10) / 10;
      details.ratingCount = count + 1;

      await User.findByIdAndUpdate(
        rider._id,
        { $set: { deliveryDetails: details } }
      );
    }
  }

  // Update order with riderReview
  const riderReview = {
    rating: numericRating,
    comment: comment || '',
    tipAmount: numericTip,
    createdAt: new Date()
  };

  const updatedOrder = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: { riderReview } },
    { new: true }
  );

  logger.info(`[ORDER] Rider review/tip submitted: id=${order._id}, rating=${numericRating}, tip=${numericTip}, customer=${req.user.email}`);

  res.json(updatedOrder);
}));

router.resumeActiveSimulations = resumeActiveSimulations;
module.exports = router;
