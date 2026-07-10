const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  password: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['customer', 'restaurant', 'delivery', 'admin'],
    default: 'customer',
    index: true,
  },
  isBlocked: {
    type: Boolean,
    default: false,
  },
  refreshTokens: {
    type: [String],
    default: [],
  },
  kycStatus: {
    type: String,
    enum: ['Not Submitted', 'Pending', 'Approved', 'Rejected'],
    default: 'Not Submitted',
  },
  kycDetails: {
    documentType: String,
    documentNumber: String,
    remarks: String,
  },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    index: true,
  },
  deliveryDetails: {
    isAvailable: {
      type: Boolean,
      default: false,
    },
    vehicleType: {
      type: String,
      default: 'Bicycle',
    },
    vehicleNumber: String,
    totalEarnings: {
      type: Number,
      default: 0,
    },
    walletBalance: {
      type: Number,
      default: 0,
    },
    rating: {
      type: Number,
      default: 5.0,
    },
    ratingCount: {
      type: Number,
      default: 0,
    },
  },
  addresses: [{
    street: String,
    city: String,
    state: String,
    zip: String,
    lat: {
      type: Number,
      default: null
    },
    lng: {
      type: Number,
      default: null
    },
    isDefault: {
      type: Boolean,
      default: false
    }
  }],
  usedPromos: {
    type: [String],
    default: []
  },
  customerWallet: {
    balance: {
      type: Number,
      default: 0
    },
    transactions: [{
      amount: Number,
      type: { type: String, enum: ['credit', 'debit'] },
      description: String,
      date: { type: Date, default: Date.now }
    }]
  },
  profileImage: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  }
});

// Hash password before saving
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password
UserSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Speeds up matching active delivery riders based on role and availability status
UserSchema.index({ role: 1, 'deliveryDetails.isAvailable': 1 });

module.exports = mongoose.model('User', UserSchema);

