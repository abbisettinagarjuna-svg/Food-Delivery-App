const express = require('express');
const router = express.Router();
const { User, Restaurant, MenuItem, Order, Settings } = require('../config/db');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createMenuItemSchema, updateMenuItemSchema, restaurantProfileSchema } = require('../middleware/validationSchemas');
const asyncHandler = require('../middleware/asyncHandler');
const AppError = require('../utils/appError');
const logger = require('../config/logger');

// Middleware to protect restaurant partner routes
const restaurantAuth = (req, res, next) => {
  if (!req.user || req.user.role !== 'restaurant' || !req.user.restaurantId) {
    return res.status(403).json({ message: 'Access denied. Restaurant Partner privileges required.' });
  }
  next();
};

// Apply auth & restaurantAuth globally to this router
router.use(auth);
router.use(restaurantAuth);

// @route   GET api/restaurant-partner/analytics
// @desc    Get dashboard metrics for this restaurant
// @access  Private
router.get('/analytics', asyncHandler(async (req, res) => {
  const restaurantId = req.user.restaurantId;

  const orders = await Order.find({ restaurantId });
  const menuItemsCount = await MenuItem.countDocuments({ restaurantId });

  // Financial calculations — only count revenue from actually Delivered or Completed orders
  const deliveredOrders = orders.filter(o => ['Delivered', 'Completed'].includes(o.status));
  const totalSales = deliveredOrders.reduce((sum, order) => sum + (order.total || 0), 0);
  const settingsDoc = await Settings.findOne({ key: 'platform' });
  const settings = settingsDoc ? settingsDoc.value : { commissionPercent: 15 };
  const commissionPercent = settings.commissionPercent !== undefined ? settings.commissionPercent : 15;
  const commissionPaid = totalSales * (commissionPercent / 100);
  const netEarnings = totalSales - commissionPaid;

  const completedOrders = deliveredOrders.length;
  // Active = orders that are in progress (exclude Delivered, Completed, and Cancelled)
  const activeOrders = orders.filter(o => !['Delivered', 'Completed', 'Cancelled'].includes(o.status)).length;

  // H12 FIX: Build REAL weekly sales data from actual orders in the past 7 days
  // Initialise a slot for each of the last 7 days (oldest → newest)
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const now = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i)); // day 0 = 6 days ago, day 6 = today
    return {
      date: d.toDateString(),           // used for matching order dates
      day: dayLabels[d.getDay()],       // e.g. 'Mon'
      sales: 0
    };
  });

  // Accumulate revenue from delivered orders that fall within the last 7 days
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  for (const order of orders) {
    if (!['Delivered', 'Completed'].includes(order.status)) continue;
    const orderDate = new Date(order.createdAt);
    if (orderDate < sevenDaysAgo) continue;
    const slot = last7Days.find(d => d.date === orderDate.toDateString());
    if (slot) {
      slot.sales += order.total || 0;
    }
  }

  // Round sales values and strip the internal date field before sending
  const weeklySales = last7Days.map(({ day, sales }) => ({
    day,
    sales: Math.round(sales)
  }));

  res.json({
    metrics: {
      totalSales,
      commissionPaid,
      netEarnings,
      ordersCount: orders.length,
      completedOrders,
      activeOrders,
      menuItemsCount
    },
    weeklySales
  });
}));

// @route   GET api/restaurant-partner/menu
// @desc    Get all menu items for this restaurant
router.get('/menu', asyncHandler(async (req, res) => {
  const items = await MenuItem.find({ restaurantId: req.user.restaurantId });
  res.json(items);
}));

// @route   POST api/restaurant-partner/menu
// @desc    Create a new menu item
router.post('/menu', validate(createMenuItemSchema), asyncHandler(async (req, res) => {
  const { name, description, price, image, isVeg, category, isAvailable } = req.body;

  const newItem = await MenuItem.create({
    restaurantId: req.user.restaurantId,
    name,
    description: description || '',
    price: parseFloat(price),
    image,
    isVeg: !!isVeg,
    isAvailable: isAvailable !== undefined ? !!isAvailable : true,
    category
  });

  // Auto-sync category to restaurant's cuisineTags if not already there
  const restaurant = await Restaurant.findById(req.user.restaurantId);
  if (restaurant) {
    const cuisineTags = restaurant.cuisineTags || [];
    const hasTag = cuisineTags.some(tag => tag.toLowerCase() === category.toLowerCase());
    if (!hasTag) {
      cuisineTags.push(category);
      await Restaurant.findByIdAndUpdate(req.user.restaurantId, { cuisineTags });
    }
  }

  logger.info(`[RESTAURANT] Menu item created successfully: id=${newItem._id}, name="${newItem.name}", restaurantId=${req.user.restaurantId}`);

  res.status(201).json(newItem);
}));

// @route   PUT api/restaurant-partner/menu/:id
// @desc    Update a menu item
router.put('/menu/:id', validate(updateMenuItemSchema), asyncHandler(async (req, res) => {
  const { name, description, price, image, isVeg, category, isAvailable } = req.body;

  const item = await MenuItem.findById(req.params.id);
  if (!item) {
    throw new AppError('Menu item not found', 404);
  }
  
  // Safety check
  if (String(item.restaurantId) !== String(req.user.restaurantId)) {
    throw new AppError('Not authorized to edit this menu item', 401);
  }

  const updateFields = {};
  if (name) updateFields.name = name;
  if (description !== undefined) updateFields.description = description;
  if (price !== undefined) {
    updateFields.price = parseFloat(price);
  }
  if (image) updateFields.image = image;
  if (isVeg !== undefined) updateFields.isVeg = !!isVeg;
  if (category) updateFields.category = category;
  if (isAvailable !== undefined) updateFields.isAvailable = !!isAvailable;

  const updatedItem = await MenuItem.findByIdAndUpdate(
    req.params.id,
    { $set: updateFields },
    { new: true }
  );

  // Auto-sync category to restaurant's cuisineTags if not already there
  if (category) {
    const restaurant = await Restaurant.findById(req.user.restaurantId);
    if (restaurant) {
      const cuisineTags = restaurant.cuisineTags || [];
      const hasTag = cuisineTags.some(tag => tag.toLowerCase() === category.toLowerCase());
      if (!hasTag) {
        cuisineTags.push(category);
        await Restaurant.findByIdAndUpdate(req.user.restaurantId, { cuisineTags });
      }
    }
  }

  logger.info(`[RESTAURANT] Menu item updated successfully: id=${updatedItem._id}, name="${updatedItem.name}", restaurantId=${req.user.restaurantId}`);

  res.json(updatedItem);
}));

// @route   DELETE api/restaurant-partner/menu/:id
// @desc    Delete a menu item
router.delete('/menu/:id', asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) {
    throw new AppError('Menu item not found', 404);
  }

  // Safety check
  if (String(item.restaurantId) !== String(req.user.restaurantId)) {
    throw new AppError('Not authorized to delete this menu item', 401);
  }

  await MenuItem.findByIdAndDelete(req.params.id);
  logger.info(`[RESTAURANT] Menu item deleted successfully: id=${req.params.id}, restaurantId=${req.user.restaurantId}`);
  res.json({ message: 'Item deleted successfully', id: req.params.id });
}));

// @route   GET api/restaurant-partner/orders
// @desc    Get all orders placed at this restaurant
router.get('/orders', asyncHandler(async (req, res) => {
  const orders = await Order.find({ restaurantId: req.user.restaurantId });
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(orders);
}));

// @route   GET api/restaurant-partner/profile
// @desc    Get linked restaurant profile
router.get('/profile', asyncHandler(async (req, res) => {
  const restaurant = await Restaurant.findById(req.user.restaurantId);
  if (!restaurant) {
    throw new AppError('Restaurant not found', 404);
  }
  res.json(restaurant);
}));

// @route   PUT api/restaurant-partner/profile
// @desc    Update restaurant profile parameters
router.put('/profile', validate(restaurantProfileSchema), asyncHandler(async (req, res) => {
  const { name, image, address, cuisineTags, isPureVeg, deliveryTime, isClosed, offers } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (image) updateData.image = image;
  if (address) updateData.address = address;
  if (cuisineTags) updateData.cuisineTags = cuisineTags;
  if (isPureVeg !== undefined) updateData.isPureVeg = !!isPureVeg;
  if (deliveryTime !== undefined) {
    updateData.deliveryTime = parseInt(deliveryTime);
  }
  if (isClosed !== undefined) updateData.isClosed = !!isClosed;
  if (offers !== undefined) updateData.offers = offers;

  const updatedRestaurant = await Restaurant.findByIdAndUpdate(
    req.user.restaurantId,
    { $set: updateData },
    { new: true }
  );

  logger.info(`[RESTAURANT] Profile updated successfully for restaurantId=${req.user.restaurantId}`);

  res.json(updatedRestaurant);
}));

module.exports = router;
