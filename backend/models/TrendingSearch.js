const mongoose = require('mongoose');

const TrendingSearchSchema = new mongoose.Schema({
  keyword: {
    type: String,
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['keyword', 'cuisine', 'category', 'restaurant'],
    default: 'keyword',
  },
  city: {
    type: String,
    default: 'All',
    index: true,
  },
  score: {
    type: Number,
    required: true,
    default: 10,
    index: true,
  },
  searchCount: {
    type: Number,
    default: 1,
  },
  period: {
    type: String,
    enum: ['day', 'week'],
    default: 'day',
    index: true,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  }
});

// Compound index for fast retrieval of trending searches by period and city
TrendingSearchSchema.index({ period: 1, city: 1, score: -1 });

module.exports = mongoose.model('TrendingSearch', TrendingSearchSchema);
