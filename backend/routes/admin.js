// MIGRATION NOTE: Existing global state settings will not be migrated automatically.
// On first deployment of this change, platform settings will reset to default values.
// This is expected, safe, and acceptable in development and staging environments.

const express = require('express');
const router = express.Router();
const { User, Restaurant, Order, Settings, Complaint, WithdrawalRequest, Banner } = require('../config/db');
const auth = require('../middleware/auth');

// Middleware to protect admin routes
const adminAuth = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Super Admin privileges required.' });
  }
  next();
};

// Apply auth & adminAuth globally to this router
router.use(auth);
router.use(adminAuth);

// @route   GET api/admin/analytics
// @desc    Get dashboard metrics & trends
router.get('/analytics', async (req, res) => {
  try {
    const orders = await Order.find();
    const userCount = await User.countDocuments({ role: 'customer' });
    const driverCount = await User.countDocuments({ role: 'delivery' });
    const restaurantCount = await Restaurant.countDocuments();

    // Financial sums
    const totalSales = orders.reduce((sum, order) => sum + (order.total || 0), 0);
    const completedOrders = orders.filter(o => ['Delivered', 'Completed'].includes(o.status)).length;
    
    // Fetch settings atomically, fallback to defaults
    let settingsDoc = await Settings.findOne({ key: 'platform' });
    if (!settingsDoc) {
      settingsDoc = await Settings.findOneAndUpdate(
        { key: 'platform' },
        { $set: { value: { commissionPercent: 15, deliveryBaseFee: 40, taxPercent: 5, isOpen: true } } },
        { upsert: true, new: true }
      );
    }
    const platformSettings = settingsDoc.value;

    // Commission earnings (e.g. 15% of total sales)
    const platformRevenue = totalSales * (platformSettings.commissionPercent / 100);

    res.json({
      metrics: {
        totalSales,
        platformRevenue,
        ordersCount: orders.length,
        completedOrders,
        userCount,
        driverCount,
        restaurantCount
      },
      settings: platformSettings
    });
  } catch (err) {
    console.error('Admin analytics error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/users
// @desc    Get list of all platform accounts
router.get('/users', async (req, res) => {
  try {
    const users = await User.find();
    // Exclude passwords
    const sanitizedUsers = users.map(user => {
      const u = user.toObject ? user.toObject() : { ...user };
      delete u.password;
      return u;
    });
    res.json(sanitizedUsers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/users/:id/block
// @desc    Block or unblock a user/partner
router.put('/users/:id/block', async (req, res) => {
  try {
    // In our simplified database, we will update a dynamic "isBlocked" state
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const newBlockedState = !user.isBlocked;
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { isBlocked: newBlockedState } },
      { new: true }
    );

    // If the user is a restaurant partner, synchronize the restaurant's operational status
    if (user.role === 'restaurant' && user.restaurantId) {
      await Restaurant.findByIdAndUpdate(
        user.restaurantId,
        { $set: { isClosed: newBlockedState } }
      );
    }

    const u = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser };
    delete u.password;
    res.json(u);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE api/admin/users/:id
// @desc    Delete a user and associated restaurant/menu items if applicable
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Super Admin accounts cannot be deleted.' });
    }

    // Clean up restaurant and its menu items if user is a restaurant owner
    if (user.role === 'restaurant' && user.restaurantId) {
      await Restaurant.findByIdAndDelete(user.restaurantId);
      const { MenuItem } = require('../config/db');
      await MenuItem.deleteMany({ restaurantId: user.restaurantId });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: 'User and all associated records deleted successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/kyc/pending
// @desc    Get users with pending KYC validation
router.get('/kyc/pending', async (req, res) => {
  try {
    const users = await User.find({ kycStatus: 'Pending' });
    const sanitized = users.map(user => {
      const u = user.toObject ? user.toObject() : { ...user };
      delete u.password;
      return u;
    });
    res.json(sanitized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/kyc/:id/status
// @desc    Approve or Reject partner KYC verification
router.put('/kyc/:id/status', async (req, res) => {
  const { status, remarks } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Partner not found' });

    const kycDetails = user.kycDetails || {};
    kycDetails.remarks = remarks || `Verified by Super Admin`;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { 
        $set: { 
          kycStatus: status,
          kycDetails
        } 
      },
      { new: true }
    );

    // If approved and is a restaurant owner, we set the restaurant as active (isClosed: false)
    // If rejected and is a restaurant owner, we set the restaurant as closed (isClosed: true)
    if (updatedUser.role === 'restaurant' && updatedUser.restaurantId) {
      await Restaurant.findByIdAndUpdate(updatedUser.restaurantId, {
        $set: { isClosed: status !== 'Approved' }
      });
    }

    const u = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser };
    delete u.password;
    res.json(u);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/withdrawals
// @desc    Get all wallet withdrawal requests from riders
router.get('/withdrawals', async (req, res) => {
  try {
    const requests = await WithdrawalRequest.find();
    res.json(requests || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/withdrawals/:id/approve
// @desc    Approve and mark withdrawal request as completed
router.put('/withdrawals/:id/approve', async (req, res) => {
  const reqId = req.params.id;
  try {
    const request = await WithdrawalRequest.findById(reqId);
    if (!request) return res.status(404).json({ message: 'Request not found' });

    // Deduct from the driver's mock wallet balance in DB
    const driver = await User.findById(request.riderId);
    if (driver && driver.deliveryDetails) {
      const balance = driver.deliveryDetails.walletBalance || 0;
      const updatedBalance = Math.max(0, balance - request.amount);
      
      const deliveryDetails = { ...driver.deliveryDetails, walletBalance: updatedBalance };
      await User.findByIdAndUpdate(request.riderId, { $set: { deliveryDetails } });
    }
    
    // Save updated request status
    const updatedRequest = await WithdrawalRequest.findByIdAndUpdate(
      reqId,
      { $set: { status: 'Completed' } },
      { new: true }
    );

    res.json({ message: 'Withdrawal approved successfully', request: updatedRequest });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST api/admin/withdrawals/create
// @desc    Create a mock request (helper for testing)
router.post('/withdrawals/create', async (req, res) => {
  const { riderId, amount, phone, name } = req.body;
  try {
    const newRequest = await WithdrawalRequest.create({
      riderId,
      name,
      amount: parseFloat(amount),
      phone,
      status: 'Pending'
    });
    res.json(newRequest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/complaints
// @desc    Get mock user complaints list
router.get('/complaints', async (req, res) => {
  try {
    const complaints = await Complaint.find();
    
    // Resolve user details manually (safe for Mongoose and mock JSON DB)
    const users = await User.find();
    const userMap = users.reduce((map, u) => {
      map[String(u._id)] = u;
      return map;
    }, {});

    const complaintsWithUser = complaints.map(c => {
      const cObj = c.toObject ? c.toObject() : { ...c };
      const user = userMap[String(c.userId)] || null;
      return {
        ...cObj,
        customerName: user ? user.name : 'Unknown User',
        email: user ? user.email : 'N/A'
      };
    });

    res.json(complaintsWithUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/complaints/:id/resolve
// @desc    Mark complaint ticket as resolved
router.put('/complaints/:id/resolve', async (req, res) => {
  try {
    const ticket = await Complaint.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'Resolved' } },
      { new: true }
    );
    if (ticket) {
      return res.json(ticket);
    }
    res.status(404).json({ message: 'Complaint not found' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/settings
// @desc    Update platform parameters
router.put('/settings', async (req, res) => {
  const { commissionPercent, deliveryBaseFee, taxPercent, isOpen } = req.body;
  try {
    let settingsDoc = await Settings.findOne({ key: 'platform' });
    if (!settingsDoc) {
      settingsDoc = await Settings.findOneAndUpdate(
        { key: 'platform' },
        { $set: { value: { commissionPercent: 15, deliveryBaseFee: 40, taxPercent: 5, isOpen: true } } },
        { upsert: true, new: true }
      );
    }
    const platformSettings = settingsDoc.value;

    if (commissionPercent !== undefined) platformSettings.commissionPercent = parseFloat(commissionPercent);
    if (deliveryBaseFee !== undefined) platformSettings.deliveryBaseFee = parseFloat(deliveryBaseFee);
    if (taxPercent !== undefined) platformSettings.taxPercent = parseFloat(taxPercent);
    if (isOpen !== undefined) platformSettings.isOpen = !!isOpen;

    await Settings.findOneAndUpdate(
      { key: 'platform' },
      { $set: { value: platformSettings, updatedAt: new Date() } },
      { upsert: true }
    );

    res.json(platformSettings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/users/:id/delivery-details
// @desc    Update delivery details of a rider (vehicle type or availability)
router.put('/users/:id/delivery-details', async (req, res) => {
    const { isAvailable, vehicleType, vehicleNumber, activeFoodDelivery, activeRide } = req.body;
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      if (user.role !== 'delivery') return res.status(400).json({ message: 'User is not a delivery partner' });

      const deliveryDetails = user.deliveryDetails || {};
      if (isAvailable !== undefined) deliveryDetails.isAvailable = !!isAvailable;
      if (vehicleType !== undefined) deliveryDetails.vehicleType = vehicleType;
      if (vehicleNumber !== undefined) deliveryDetails.vehicleNumber = vehicleNumber;
      if (activeFoodDelivery !== undefined) deliveryDetails.activeFoodDelivery = !!activeFoodDelivery;
      if (activeRide !== undefined) deliveryDetails.activeRide = !!activeRide;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { deliveryDetails } },
      { new: true }
    );

    const u = updatedUser.toObject ? updatedUser.toObject() : { ...updatedUser };
    delete u.password;
    res.json(u);
  } catch (err) {
    console.error('Update rider delivery-details error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/banners
// @desc    Get all dynamic banners
router.get('/banners', async (req, res) => {
  try {
    const banners = await Banner.find();
    res.json(banners || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST api/admin/banners
// @desc    Create a new dynamic banner
router.post('/banners', async (req, res) => {
  const { imageUrl, title, link } = req.body;
  if (!imageUrl || !title) {
    return res.status(400).json({ message: 'Image URL and Title are required' });
  }
  
  try {
    const newBanner = await Banner.create({
      imageUrl,
      title,
      link: link || '/restaurants',
      isActive: true,
      active: true
    });
    res.json(newBanner);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT api/admin/banners/:id/toggle
// @desc    Toggle banner visibility
router.put('/banners/:id/toggle', async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) return res.status(404).json({ message: 'Banner not found' });
    
    const nextActive = !banner.active;
    const updatedBanner = await Banner.findByIdAndUpdate(
      req.params.id,
      { $set: { active: nextActive, isActive: nextActive } },
      { new: true }
    );
    res.json(updatedBanner);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE api/admin/banners/:id
// @desc    Delete a banner
router.delete('/banners/:id', async (req, res) => {
  try {
    const deletedBanner = await Banner.findByIdAndDelete(req.params.id);
    if (!deletedBanner) return res.status(404).json({ message: 'Banner not found' });
    res.json({ message: 'Banner deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/admin/orders
// @desc    Get all platform orders (history) for admin
router.get('/orders', async (req, res) => {
  try {
    const orders = await Order.find();
    
    // Resolve user details and restaurant details for each order manually (safe for Mongoose and mock JSON DB)
    const users = await User.find();
    const userMap = users.reduce((map, u) => {
      map[String(u._id)] = u;
      return map;
    }, {});

    const restaurants = await Restaurant.find();
    const restaurantMap = restaurants.reduce((map, r) => {
      map[String(r._id)] = r;
      return map;
    }, {});

    const ordersExtended = orders.map(order => {
      const orderObj = order.toObject ? order.toObject() : order;
      const rest = restaurantMap[String(order.restaurantId)] || null;
      const usr = userMap[String(order.userId)] || null;
      return {
        ...orderObj,
        restaurant: rest,
        customerName: usr ? usr.name : 'Unknown Customer',
        customerEmail: usr ? usr.email : 'Unknown Email'
      };
    });

    // Sort manually by date descending
    ordersExtended.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(ordersExtended);
  } catch (err) {
    console.error('Admin fetch orders error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
