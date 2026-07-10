const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    index: true,
  },
  items: [{
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
    },
    image: {
      type: String,
      required: false,
    },
    isVeg: {
      type: Boolean,
      default: false,
    }
  }],
  address: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zip: { type: String, required: true },
  },
  paymentDetails: {
    method: {
      type: String,
      enum: ['UPI', 'Card', 'COD'],
      required: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Paid'],
      default: 'Pending',
    },
    transactionId: String,
  },
  status: {
    type: String,
    enum: ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Completed', 'Cancelled'],
    default: 'Placed',
    index: true,
  },
  subtotal: {
    type: Number,
    required: true,
  },
  deliveryFee: {
    type: Number,
    required: true,
  },
  taxes: {
    type: Number,
    required: true,
  },
  promoDiscount: {
    type: Number,
    default: 0,
  },
  promoCode: {
    type: String,
    default: '',
  },
  total: {
    type: Number,
    required: true,
  },
  deliveryAgent: {
    name: String,
    phone: String,
    rating: Number,
  },
  orderType: {
    type: String,
    enum: ['food', 'ride'],
    default: 'food'
  },
  pickupAddress: {
    street: String,
    city: String,
    state: String,
    zip: String
  },
  distance: {
    type: Number,
    default: 2.0
  },
  instruction: {
    type: String,
    default: ''
  },
  messages: [{
    sender: {
      type: String,
      enum: ['customer', 'rider', 'system'],
      required: true
    },
    text: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  review: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      default: ''
    },
    createdAt: {
      type: Date
    }
  },
  riderReview: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      default: ''
    },
    tipAmount: {
      type: Number,
      default: 0
    },
    createdAt: {
      type: Date
    }
  },
  parentOrderId: {
    type: String,
    default: ''
  },
  siblingOrderIds: {
    type: [String],
    default: []
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

OrderSchema.index({ 'deliveryAgent.phone': 1 });

// Speeds up queries for a user's order history, sorted by newest first
OrderSchema.index({ userId: 1, createdAt: -1 });

// Speeds up dashboard queries for active restaurant orders
OrderSchema.index({ restaurantId: 1, status: 1 });

module.exports = mongoose.model('Order', OrderSchema);

