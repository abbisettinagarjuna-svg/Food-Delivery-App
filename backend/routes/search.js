const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const SearchService = require('../services/search/searchService');
const SearchLogger = require('../services/search/searchLogger');
const { searchLimiter } = require('../middleware/rateLimiter');
const { searchQuerySchema } = require('../middleware/validationSchemas');

// Helper to optionally extract userId from JWT or x-device-id or query param
const getOptionalUserId = (req) => {
  if (req.query && req.query.userId) return String(req.query.userId);
  if (req.headers && req.headers['x-device-id']) return String(req.headers['x-device-id']);
  
  try {
    const authHeader = req.header('Authorization');
    let token = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }
    if (token && token !== 'cookie-auth-active' && process.env.JWT_SECRET) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded && (decoded.id || decoded._id || decoded.userId)) {
        return String(decoded.id || decoded._id || decoded.userId);
      }
    }
  } catch (err) {
    // Ignore invalid token on public search endpoints
  }
  return null;
};

// @route   GET /api/search
// @desc    Intelligent multi-attribute search with ranking, spelling correction, and pagination
// @access  Public
router.get('/', searchLimiter, async (req, res) => {
  try {
    // Validate & sanitize input parameters with fallback
    let validated = { ...req.query };
    try {
      validated = searchQuerySchema.parse(req.query);
    } catch (valErr) {
      // If validation fails, use raw parameters safely
    }

    const queryText = validated.q !== undefined ? validated.q : (req.query.search || '');
    const userId = getOptionalUserId(req);

    const filters = {
      isPureVeg: validated.isPureVeg !== undefined ? validated.isPureVeg : (req.query.veg === 'true' || req.query.isPureVeg === 'true'),
      isOpen: validated.isOpen !== undefined ? validated.isOpen : (req.query.openNow === 'true' || req.query.isOpen === 'true'),
      minRating: validated.minRating || req.query.minRating,
      maxDeliveryTime: validated.maxDeliveryTime || req.query.maxDeliveryTime,
      priceRange: validated.priceRange || req.query.priceRange,
      cuisine: validated.cuisine || req.query.cuisine,
      city: validated.city || req.query.city,
      area: validated.area || req.query.area,
      hasOffers: req.query.hasOffers === 'true' || req.query.offersOnly === 'true'
    };

    const result = await SearchService.search({
      query: queryText,
      filters,
      sortBy: validated.sortBy || req.query.sort || 'relevance',
      page: validated.page || req.query.page || 1,
      limit: validated.limit || req.query.limit || 20,
      userLat: validated.lat !== undefined && validated.lat !== null ? validated.lat : req.query.lat,
      userLng: validated.lng !== undefined && validated.lng !== null ? validated.lng : req.query.lng,
      userId,
      db
    });

    res.json(result);
  } catch (err) {
    console.error('Error in GET /api/search:', err);
    res.status(500).json({ success: false, message: 'Server error during search execution.' });
  }
});

// @route   GET /api/search/suggestions
// @desc    Fast autocomplete suggestions (<100ms) sorted by popularity, prefix, and history
// @access  Public
router.get('/suggestions', async (req, res) => {
  try {
    const queryText = req.query.q !== undefined ? req.query.q : (req.query.search || '');
    const userId = getOptionalUserId(req);

    const result = await SearchService.getSuggestions({
      query: queryText,
      userId,
      db
    });

    res.json(result);
  } catch (err) {
    console.error('Error in GET /api/search/suggestions:', err);
    res.status(500).json({ success: false, suggestions: [], message: 'Error generating suggestions.' });
  }
});

// @route   GET /api/search/popular
// @desc    Get top popular search keywords and dishes
// @access  Public
router.get('/popular', async (req, res) => {
  try {
    const popularDishes = await db.MenuItem.find({ isAvailable: true });
    const topDishes = (popularDishes || [])
      .sort((a, b) => (b.popularity?.score || 50) - (a.popularity?.score || 50))
      .slice(0, 8)
      .map(d => ({ _id: d._id, name: d.name, category: d.category, price: d.price, image: d.image, score: d.popularity?.score || 50 }));

    let trendingKeywords = [];
    if (db.TrendingSearch) {
      const trending = await db.TrendingSearch.find({ period: 'day' });
      trendingKeywords = (trending || [])
        .sort((a, b) => b.score - a.score)
        .slice(0, 8)
        .map(t => ({ keyword: t.keyword, type: t.type, score: t.score }));
    }

    res.json({
      success: true,
      popularDishes: topDishes,
      trendingKeywords: trendingKeywords.length > 0 ? trendingKeywords : [
        { keyword: 'Biryani', type: 'cuisine' },
        { keyword: 'Burgers', type: 'category' },
        { keyword: 'Pizza', type: 'category' },
        { keyword: 'South Indian', type: 'cuisine' },
        { keyword: 'Desserts', type: 'category' }
      ]
    });
  } catch (err) {
    console.error('Error in GET /api/search/popular:', err);
    res.status(500).json({ success: false, message: 'Error retrieving popular items.' });
  }
});

// @route   GET /api/search/history
// @desc    Get recent search history for user
// @access  Public (with optional auth or userId param)
router.get('/history', async (req, res) => {
  try {
    const userId = getOptionalUserId(req);
    if (!userId || !db.SearchHistory) {
      return res.json({ success: true, history: [] });
    }

    const history = await db.SearchHistory.find({ userId: String(userId) });
    const sorted = (history || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 20);
    
    res.json({ success: true, history: sorted });
  } catch (err) {
    console.error('Error in GET /api/search/history:', err);
    res.status(500).json({ success: false, history: [], message: 'Error retrieving search history.' });
  }
});

// @route   DELETE /api/search/history/:id
// @desc    Delete a specific search history item
// @access  Public (with optional auth or userId param)
router.delete('/history/:id', async (req, res) => {
  try {
    if (!db.SearchHistory) {
      return res.json({ success: true });
    }
    const { id } = req.params;
    if (db.SearchHistory.findByIdAndDelete) {
      await db.SearchHistory.findByIdAndDelete(id);
    }
    res.json({ success: true, message: 'History item deleted.' });
  } catch (err) {
    console.error('Error in DELETE /api/search/history/:id:', err);
    res.status(500).json({ success: false, message: 'Error deleting history item.' });
  }
});

// @route   DELETE /api/search/history
// @desc    Clear all search history for user
// @access  Public (with optional auth or userId param)
router.delete('/history', async (req, res) => {
  try {
    const userId = getOptionalUserId(req);
    if (!userId || !db.SearchHistory) {
      return res.json({ success: true });
    }
    if (db.SearchHistory.deleteMany) {
      await db.SearchHistory.deleteMany({ userId: String(userId) });
    }
    res.json({ success: true, message: 'All search history cleared.' });
  } catch (err) {
    console.error('Error in DELETE /api/search/history:', err);
    res.status(500).json({ success: false, message: 'Error clearing search history.' });
  }
});

// @route   GET /api/search/trending
// @desc    Get trending searches aggregated by location/day/week
// @access  Public
router.get('/trending', async (req, res) => {
  try {
    if (!db.TrendingSearch) {
      return res.json({ success: true, trending: [] });
    }
    const period = req.query.period || 'day';
    const city = req.query.city || 'All';

    let trending = await db.TrendingSearch.find({ period, city });
    if (!trending || trending.length === 0) {
      trending = await db.TrendingSearch.find({ period: 'day' });
    }

    const sorted = (trending || []).sort((a, b) => b.score - a.score).slice(0, 15);
    res.json({ success: true, trending: sorted });
  } catch (err) {
    console.error('Error in GET /api/search/trending:', err);
    res.status(500).json({ success: false, trending: [], message: 'Error retrieving trending searches.' });
  }
});

// @route   POST /api/search/log/click
// @desc    Log a search result click event for analytics and CTR tracking
// @access  Public
router.post('/log/click', async (req, res) => {
  try {
    const { query, clickedResultId, clickedResultType } = req.body;
    SearchLogger.logClick({ query, clickedResultId, clickedResultType, db });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

// @route   POST /api/search/log/order
// @desc    Log an order generated from search for conversion tracking
// @access  Public
router.post('/log/order', async (req, res) => {
  try {
    const { query, orderId } = req.body;
    SearchLogger.logOrder({ query, orderId, db });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

module.exports = router;
