const mongoose = require('mongoose');

const MenuItemSchema = new mongoose.Schema({
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    index: true,
  },
  description: {
    type: String,
  },
  brand: {
    type: String,
    default: '',
    index: true,
  },
  tags: {
    type: [String],
    default: [],
    index: true,
  },
  price: {
    type: Number,
    required: true,
    index: true,
  },
  image: {
    type: String,
    required: true,
  },
  isVeg: {
    type: Boolean,
    default: false,
    index: true,
  },
  isAvailable: {
    type: Boolean,
    default: true,
    index: true,
  },
  category: {
    type: String,
    enum: ['Starters', 'Burgers', 'Pizza', 'Biryani', 'Main Course', 'Desserts', 'Drinks', 'Breakfast', 'Bakery', 'Salads'],
    required: true,
    index: true,
  },
  popularity: {
    ordersCount: { type: Number, default: 25 },
    score: { type: Number, default: 50, index: true }
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

// Compound index for menu item queries within a restaurant
MenuItemSchema.index({ restaurantId: 1, isAvailable: 1, category: 1 });

module.exports = mongoose.model('MenuItem', MenuItemSchema);
