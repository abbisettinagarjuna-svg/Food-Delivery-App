const express = require('express');
const router = express.Router();
const { Restaurant, MenuItem, User, Settings, Banner } = require('../config/db');
const SearchService = require('../services/search/searchService');
const { spellCorrector } = require('../services/search/spellCorrector');

// @route   GET api/restaurants/banners
// @desc    Get all active dynamic promo banners
// @access  Public
router.get('/banners', async (req, res) => {
  const banners = await Banner.find();
  const activeBanners = (banners || []).filter(b => b.active || b.isActive);
  res.json(activeBanners);
});

// @route   GET api/restaurants
// @desc    Get all restaurants with search, sort and filters
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { search, cuisine, veg, sort } = req.query;
    let restaurants = await Restaurant.find();

    // Consolidate User queries
    const owners = await User.find({ role: 'restaurant' });
    const blockedRestaurantIds = new Set(
      owners.filter(u => u.isBlocked).map(u => String(u.restaurantId))
    );
    const approvedRestaurantIds = new Set(
      owners.filter(u => u.kycStatus === 'Approved').map(u => String(u.restaurantId))
    );
    const allOwnerRestaurantIds = new Set(
      owners.map(u => String(u.restaurantId))
    );

    restaurants = restaurants.map(r => {
      const restObj = r.toObject ? r.toObject() : r;
      if (blockedRestaurantIds.has(String(r._id))) {
        restObj.isClosed = true;
      }
      return restObj;
    });

    restaurants = restaurants.filter(r => {
      if (!allOwnerRestaurantIds.has(String(r._id))) return true; // Seeded restaurant
      return approvedRestaurantIds.has(String(r._id)); // Owner must be approved
    });

    // Default sort by creation date descending (newest first) so newly approved hotels are visible at the top
    restaurants.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // 1. Intelligent Search filter (with spell correction, relevance ranking, and multi-field matching)
    if (search) {
      const searchRes = await SearchService.search({
        query: search,
        filters: { cuisine, isPureVeg: veg === 'true' },
        sortBy: sort || 'relevance',
        limit: 100,
        db: { Restaurant, MenuItem, User }
      });
      return res.json(searchRes.data);
    }

    // 2. Cuisine tag filter
    if (cuisine) {
      const cuisineLower = cuisine.toLowerCase();
      restaurants = restaurants.filter(r => 
        r.cuisineTags.some(tag => tag.toLowerCase() === cuisineLower)
      );
    }

    // 3. Pure Veg filter
    if (veg === 'true') {
      restaurants = restaurants.filter(r => r.isPureVeg === true);
    }

    // 4. Sorting logic
    if (sort) {
      if (sort === 'rating') {
        restaurants.sort((a, b) => b.rating - a.rating); // descending
      } else if (sort === 'deliveryTime') {
        restaurants.sort((a, b) => a.deliveryTime - b.deliveryTime); // ascending
      } else if (sort === 'costAsc') {
        // Approximate cost based on price range: $ = 1, $$ = 2, $$$ = 3
        const getCostWeight = (range) => range.length;
        restaurants.sort((a, b) => getCostWeight(a.priceRange) - getCostWeight(b.priceRange));
      } else if (sort === 'costDesc') {
        const getCostWeight = (range) => range.length;
        restaurants.sort((a, b) => getCostWeight(b.priceRange) - getCostWeight(a.priceRange));
      }
    }

    res.json(restaurants);
  } catch (err) {
    console.error('Fetch restaurants error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/restaurants/dishes/search
// @desc    Get all dishes/menu-items matching filters (cuisine, search, veg)
// @access  Public
router.get('/dishes/search', async (req, res) => {
  try {
    const { cuisine, search, veg } = req.query;
    let items = await MenuItem.find();

    // Resolve restaurant details for each item first
    const restaurants = await Restaurant.find();
    const owners = await User.find({ role: 'restaurant' });
    const blockedRestaurantIds = new Set(
      owners.filter(u => u.isBlocked).map(u => String(u.restaurantId))
    );
    const approvedRestaurantIds = new Set(
      owners.filter(u => u.kycStatus === 'Approved').map(u => String(u.restaurantId))
    );
    const allOwnerRestaurantIds = new Set(
      owners.map(u => String(u.restaurantId))
    );

    const restaurantMap = restaurants.reduce((map, r) => {
      const restObj = r.toObject ? r.toObject() : r;
      if (blockedRestaurantIds.has(String(r._id))) {
        restObj.isClosed = true;
      }
      map[String(r._id)] = restObj;
      return map;
    }, {});

    // Filter items: exclude dishes belonging to unapproved restaurants
    items = items.filter(item => {
      const rId = String(item.restaurantId);
      if (!allOwnerRestaurantIds.has(rId)) return true; // Seeded restaurant
      return approvedRestaurantIds.has(rId); // Owner must be approved
    });

    // Filter by cuisine/category, matching item category, item name/description, or parent restaurant cuisineTags
    if (cuisine && cuisine !== 'All') {
      const cuisineLower = cuisine.toLowerCase();
      items = items.filter(item => {
        const rest = restaurantMap[String(item.restaurantId)] || {};
        const cuisineTags = rest.cuisineTags || [];
        
        // 1. Match exact/plural category or string in category
        if (item.category && (
            item.category.toLowerCase() === cuisineLower || 
            item.category.toLowerCase() + 's' === cuisineLower ||
            item.category.toLowerCase() === cuisineLower + 's')) {
          return true;
        }
        
        // 2. Match string in item name or description
        if (item.name.toLowerCase().includes(cuisineLower) || 
            (item.description && item.description.toLowerCase().includes(cuisineLower))) {
          return true;
        }

        // 3. Match cuisineTags of the parent restaurant
        if (cuisineTags.some(tag => tag.toLowerCase() === cuisineLower || 
                                    tag.toLowerCase() + 's' === cuisineLower ||
                                    tag.toLowerCase() === cuisineLower + 's')) {
          return true;
        }

        // 4. Singular match fallback
        let cuisineSingular = cuisineLower;
        if (cuisineLower.endsWith('s')) {
          cuisineSingular = cuisineLower.slice(0, -1);
        }
        return item.name.toLowerCase().includes(cuisineSingular) ||
               (item.category && item.category.toLowerCase().includes(cuisineSingular)) ||
               cuisineTags.some(tag => tag.toLowerCase().includes(cuisineSingular));
      });
    }

    // Filter by intelligent search query (matching item name, category, brand, description, or parent restaurant name with fuzzy support)
    if (search) {
      await spellCorrector.buildDictionary({ Restaurant, MenuItem });
      const corrected = spellCorrector.correctQuery(search).correctedQuery || search;
      const searchLower = corrected.toLowerCase();
      items = items.filter(item => {
        const rest = restaurantMap[String(item.restaurantId)] || {};
        return (item.name && item.name.toLowerCase().includes(searchLower)) ||
               (item.category && item.category.toLowerCase().includes(searchLower)) ||
               (item.description && item.description.toLowerCase().includes(searchLower)) ||
               (rest.name && rest.name.toLowerCase().includes(searchLower)) ||
               (rest.brand && rest.brand.toLowerCase().includes(searchLower));
      });
    }

    // Filter by veg
    if (veg === 'true') {
      items = items.filter(item => item.isVeg === true);
    }

    const itemsWithRestaurant = items.map(item => {
      const itemObj = item.toObject ? item.toObject() : item;
      const rest = restaurantMap[String(item.restaurantId)] || null;
      return {
        ...itemObj,
        restaurant: rest
      };
    });

    res.json(itemsWithRestaurant);
  } catch (err) {
    console.error('Fetch dishes error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET api/restaurants/:id
// @desc    Get restaurant detail and menu items
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    // Check if owner is approved (if the restaurant has an owner user)
    const owner = await User.findOne({ role: 'restaurant', restaurantId: req.params.id });
    if (owner && owner.kycStatus !== 'Approved') {
      return res.status(403).json({ message: 'Restaurant is not verified/approved yet.' });
    }

    // Fetch menu items for this restaurant
    const menuItems = await MenuItem.find({ restaurantId: req.params.id });

    // Return restaurant details expanded with menu (safe for both Mongoose and local JSON DB)
    const restaurantObj = restaurant.toObject ? restaurant.toObject() : restaurant;

    // Check if owner is blocked
    if (owner && owner.isBlocked) {
      restaurantObj.isClosed = true;
    }

    res.json({
      ...restaurantObj,
      menu: menuItems
    });
  } catch (err) {
    console.error('Fetch restaurant detail error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
