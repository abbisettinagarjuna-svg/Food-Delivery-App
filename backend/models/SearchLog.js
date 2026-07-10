const mongoose = require('mongoose');

const SearchLogSchema = new mongoose.Schema({
  query: {
    type: String,
    required: true,
  },
  normalizedQuery: {
    type: String,
    required: true,
    index: true,
  },
  responseTimeMs: {
    type: Number,
    required: true,
  },
  resultsCount: {
    type: Number,
    required: true,
  },
  isFailed: {
    type: Boolean,
    default: false,
    index: true,
  },
  clickedResultId: {
    type: String,
    default: null,
  },
  clickedResultType: {
    type: String, // e.g. 'restaurant', 'menu_item'
    default: null,
  },
  orderId: {
    type: String,
    default: null,
  },
  userLat: {
    type: Number,
    default: null,
  },
  userLng: {
    type: Number,
    default: null,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

// Index for popularity analytics and trending keyword extraction
SearchLogSchema.index({ normalizedQuery: 1, timestamp: -1 });

module.exports = mongoose.model('SearchLog', SearchLogSchema);
