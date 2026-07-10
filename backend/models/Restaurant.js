const mongoose = require('mongoose');

const RestaurantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    index: true,
  },
  brand: {
    type: String,
    default: '',
    index: true,
  },
  description: {
    type: String,
    default: '',
  },
  image: {
    type: String,
    required: true,
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    default: 4.0,
    index: true,
  },
  deliveryTime: {
    type: Number, // in minutes
    required: true,
    index: true,
  },
  priceRange: {
    type: String, // e.g. "$", "$$", "$$$"
    required: true,
    default: "$$",
  },
  cuisineTags: {
    type: [String],
    required: true,
    index: true,
  },
  isPureVeg: {
    type: Boolean,
    default: false,
    index: true,
  },
  isClosed: {
    type: Boolean,
    default: false,
    index: true,
  },
  offers: {
    type: [{
      code: String,
      discount: Number,
      minAmount: Number,
      applicableItemId: String,
      applicableItemName: String,
      active: { type: Boolean, default: true }
    }],
    default: []
  },
  address: {
    type: String,
    required: true,
  },
  city: {
    type: String,
    default: 'Mumbai',
    index: true,
  },
  area: {
    type: String,
    default: 'Linking Road',
    index: true,
  },
  // Geospatial location for GPS distance scoring & 2dsphere indexing
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      default: [72.8777, 19.0760],
    }
  },
  lat: {
    type: Number,
    default: 19.0760,
  },
  lng: {
    type: Number,
    default: 72.8777,
  },
  // Popularity metrics for relevance ranking
  popularity: {
    ordersToday: { type: Number, default: 5 },
    ordersThisWeek: { type: Number, default: 35 },
    totalCompletedOrders: { type: Number, default: 250 },
    clickThroughRate: { type: Number, default: 0.12 }, // 12%
    conversionRate: { type: Number, default: 0.04 }, // 4%
    score: { type: Number, default: 50, index: true }
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

// Create 2dsphere geospatial index on location
RestaurantSchema.index({ location: '2dsphere' });

// Create compound index for fast filtering and sorting
RestaurantSchema.index({ isClosed: 1, isPureVeg: 1, rating: -1 });

module.exports = mongoose.model('Restaurant', RestaurantSchema);
