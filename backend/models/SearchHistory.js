const mongoose = require('mongoose');

const SearchHistorySchema = new mongoose.Schema({
  userId: {
    type: String, // Can be ObjectId string or device/session ID string
    required: true,
    index: true,
  },
  query: {
    type: String,
    required: true,
  },
  normalizedQuery: {
    type: String,
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['keyword', 'restaurant', 'menu_item', 'cuisine', 'category', 'brand'],
    default: 'keyword',
  },
  filters: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

// Compound index to retrieve a user's recent searches ordered by timestamp descending
SearchHistorySchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('SearchHistory', SearchHistorySchema);
