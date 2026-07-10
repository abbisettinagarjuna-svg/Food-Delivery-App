const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const logger = require('./logger');

let isMongooseConnected = false;
const dbFilePath = path.join(__dirname, '../data/db.json');

// Mongoose Models
const MongooseUser = require('../models/User');
const MongooseRestaurant = require('../models/Restaurant');
const MongooseMenuItem = require('../models/MenuItem');
const MongooseOrder = require('../models/Order');
const MongooseSettings = require('../models/Settings');
const MongooseComplaint = require('../models/Complaint');
const MongooseWithdrawalRequest = require('../models/WithdrawalRequest');
const MongooseBanner = require('../models/Banner');
const MongooseSearchHistory = require('../models/SearchHistory');
const MongooseSearchLog = require('../models/SearchLog');
const MongooseTrendingSearch = require('../models/TrendingSearch');

// Seed Data
const getSeedData = () => {
  // Hash passwords for seed users
  const salt = bcrypt.genSaltSync(10);
  const hashPassword = (pwd) => bcrypt.hashSync(pwd, salt);

  const users = [
    {
      _id: '507f1f77bcf86cd799439011',
      name: 'John Doe',
      email: 'john@quickbite.com',
      password: hashPassword('password123'),
      phone: '9876543210',
      role: 'customer',
      addresses: [
        { street: 'Nandikotkur Road', city: 'Nandikotkur', state: 'Andhra Pradesh', zip: '518401', isDefault: true },
        { street: '456 Tech Park', city: 'Bengaluru', state: 'Karnataka', zip: '560001', isDefault: false }
      ],
      createdAt: new Date('2026-05-01T10:00:00Z')
    },
    {
      _id: '507f1f77bcf86cd799439012',
      name: 'Jane Smith',
      email: 'jane@quickbite.com',
      password: hashPassword('password123'),
      phone: '8765432109',
      role: 'customer',
      addresses: [
        { street: '789 Park Ave', city: 'Delhi', state: 'Delhi', zip: '110001', isDefault: true }
      ],
      createdAt: new Date('2026-05-15T12:00:00Z')
    },
    {
      _id: '507f1f77bcf86cd799439013',
      name: 'Alex Johnson',
      email: 'alex@quickbite.com',
      password: hashPassword('password123'),
      phone: '7654321098',
      role: 'customer',
      addresses: [
        { street: '101 Bay View Rd', city: 'Goa', state: 'Goa', zip: '403001', isDefault: true }
      ],
      createdAt: new Date('2026-05-20T08:30:00Z')
    },
    {
      _id: '507f1f77bcf86cd799439014',
      name: 'Super Admin',
      email: 'admin@quickbite.com',
      password: hashPassword('admin123'),
      phone: '9998887770',
      role: 'admin',
      kycStatus: 'Approved',
      addresses: [],
      createdAt: new Date('2026-06-01T12:00:00Z')
    },
    {
      _id: '507f1f77bcf86cd799439015',
      name: 'Burger Point Owner',
      email: 'owner@quickbite.com',
      password: hashPassword('password123'),
      phone: '9888877777',
      role: 'restaurant',
      kycStatus: 'Approved',
      kycDetails: { documentType: 'GSTIN', documentNumber: '27AAAAA1111A1Z1', remarks: 'Seeded verified owner' },
      restaurantId: '607f1f77bcf86cd799439021',
      addresses: [],
      createdAt: new Date('2026-06-01T12:00:00Z')
    },
    {
      _id: '507f1f77bcf86cd799439016',
      name: 'Rider Partner',
      email: 'rider@quickbite.com',
      password: hashPassword('password123'),
      phone: '9777766666',
      role: 'delivery',
      kycStatus: 'Approved',
      kycDetails: { documentType: 'Driving License', documentNumber: 'DL-142026001234', remarks: 'Seeded verified rider' },
      deliveryDetails: {
        isAvailable: true,
        vehicleType: 'Motorcycle',
        vehicleNumber: 'MH-02-AB-1234',
        totalEarnings: 2450.00,
        walletBalance: 1450.00
      },
      addresses: [],
      createdAt: new Date('2026-06-01T12:00:00Z')
    }
  ];

  const restaurants = [
    {
      _id: '607f1f77bcf86cd799439021',
      name: 'Burger Point',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.5,
      deliveryTime: 25,
      priceRange: "$$",
      cuisineTags: ['Fast Food', 'Burgers', 'American'],
      isPureVeg: false,
      address: 'Shop 4, Linking Road, Mumbai',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439023',
      name: 'Pizza Paradiso',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.4,
      deliveryTime: 30,
      priceRange: "$$",
      cuisineTags: ['Italian', 'Pizza', 'Fast Food'],
      isPureVeg: false,
      address: 'HSR Layout, Bengaluru',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439024',
      name: 'The Green Kitchen',
      image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.6,
      deliveryTime: 20,
      priceRange: "$$",
      cuisineTags: ['Salads', 'Healthy', 'Pure Veg'],
      isPureVeg: true,
      address: 'MG Road, Pune',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439025',
      name: 'Wok & Roll',
      image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.2,
      deliveryTime: 40,
      priceRange: "$$",
      cuisineTags: ['Chinese', 'Noodles', 'Asian'],
      isPureVeg: false,
      address: 'Indiranagar, Bengaluru',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439026',
      name: 'Sushi Zen',
      image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.8,
      deliveryTime: 45,
      priceRange: "$$$",
      cuisineTags: ['Japanese', 'Sushi', 'Asian'],
      isPureVeg: false,
      address: 'Colaba, Mumbai',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439027',
      name: 'South Indian Delights',
      image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.6,
      deliveryTime: 15,
      priceRange: "$",
      cuisineTags: ['South Indian', 'Pure Veg', 'Breakfast'],
      isPureVeg: true,
      address: 'Malleshwaram, Bengaluru',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439028',
      name: 'Sweet Treat Confectionery',
      image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.3,
      deliveryTime: 20,
      priceRange: "$",
      cuisineTags: ['Desserts', 'Cakes', 'Bakery'],
      isPureVeg: true,
      address: 'Connaught Place, Delhi',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439029',
      name: 'Taco Loco',
      image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.1,
      deliveryTime: 30,
      priceRange: "$$",
      cuisineTags: ['Mexican', 'Tacos', 'Fast Food'],
      isPureVeg: false,
      address: 'Koramangala, Bengaluru',
      createdAt: new Date()
    },
    {
      _id: '607f1f77bcf86cd799439030',
      name: 'Punjab Grill Express',
      image: 'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=600&h=400&q=80',
      rating: 4.5,
      deliveryTime: 35,
      priceRange: "$$$",
      cuisineTags: ['North Indian', 'Tandoori', 'Indian'],
      isPureVeg: false,
      address: 'Sector 17, Chandigarh',
      createdAt: new Date()
    }
  ];

  const menuItems = [
    // Burger Point (607f1f77bcf86cd799439021)
    { _id: '707f1f77bcf86cd799439041', restaurantId: '607f1f77bcf86cd799439021', name: 'Classic Cheese Burger', description: 'Juicy beef/chicken patty topped with melted cheddar, lettuce, tomatoes, and house sauce.', price: 180, isVeg: false, category: 'Burgers', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439042', restaurantId: '607f1f77bcf86cd799439021', name: 'Crunchy Veg Burger', description: 'Crispy vegetable patty with fresh veggies and mayonnaise.', price: 140, isVeg: true, category: 'Burgers', image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439043', restaurantId: '607f1f77bcf86cd799439021', name: 'Golden Peri Peri Fries', description: 'Crispy potato fries sprinkled with spicy peri peri seasoning.', price: 100, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439044', restaurantId: '607f1f77bcf86cd799439021', name: 'Chocolate Lava Cake', description: 'Warm chocolate cake with a gooey, molten chocolate center.', price: 120, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439045', restaurantId: '607f1f77bcf86cd799439021', name: 'Iced Peach Tea', description: 'Refreshing brewed tea infused with sweet peach syrup.', price: 80, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=200&h=200&q=80' },


    // Pizza Paradiso (607f1f77bcf86cd799439023)
    { _id: '707f1f77bcf86cd799439061', restaurantId: '607f1f77bcf86cd799439023', name: 'Pepperoni Feast Pizza', description: 'Topped with double pepperoni and premium mozzarella cheese on fresh hand-tossed dough.', price: 340, isVeg: false, category: 'Pizza', image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439062', restaurantId: '607f1f77bcf86cd799439023', name: 'Garden Fresh Veggie Pizza', description: 'Packed with bell peppers, olives, onions, sweetcorn, and fresh tomatoes.', price: 300, isVeg: true, category: 'Pizza', image: 'https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439063', restaurantId: '607f1f77bcf86cd799439023', name: 'Stuffed Garlic Bread', description: 'Baked garlic bread filled with sweetcorn, jalapenos, and mozzarella cheese.', price: 150, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1544982503-9f984c14501a?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439064', restaurantId: '607f1f77bcf86cd799439023', name: 'Warm Tiramisu Cup', description: 'Coffee-flavoured Italian dessert with layers of whipped mascarpone cream.', price: 160, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439065', restaurantId: '607f1f77bcf86cd799439023', name: 'Classic Coca Cola', description: 'Chilled carbonated soft drink (330ml).', price: 50, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=200&h=200&q=80' },

    // The Green Kitchen (607f1f77bcf86cd799439024)
    { _id: '707f1f77bcf86cd799439071', restaurantId: '607f1f77bcf86cd799439024', name: 'Avocado Quinoa Salad', description: 'Superfood salad loaded with quinoa, avocado, fresh spinach, cherry tomatoes, and lemon-herb dressing.', price: 240, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439072', restaurantId: '607f1f77bcf86cd799439024', name: 'Mediterranean Buddha Bowl', description: 'Hummus, falafel, cucumber, chickpeas, and brown rice served with tahini sauce.', price: 260, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439073', restaurantId: '607f1f77bcf86cd799439024', name: 'Baked Sweet Potato Fries', description: 'Crispy oven-baked sweet potato wedges served with spicy avocado dip.', price: 130, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1585109649139-366815a0d713?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439074', restaurantId: '607f1f77bcf86cd799439024', name: 'Vegan Chia Pudding', description: 'Creamy coconut milk chia pudding topped with fresh berries and honey.', price: 140, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439075', restaurantId: '607f1f77bcf86cd799439024', name: 'Cold Pressed Green Juice', description: 'Freshly juiced celery, cucumber, green apple, spinach, and ginger.', price: 150, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1610970881699-44a55b4cfd87?auto=format&fit=crop&w=200&h=200&q=80' },

    // Wok & Roll (607f1f77bcf86cd799439025)
    { _id: '707f1f77bcf86cd799439081', restaurantId: '607f1f77bcf86cd799439025', name: 'Szechuan Chicken Noodles', description: 'Spicy wok-tossed noodles with chicken, bell peppers, and Szechuan chili sauce.', price: 210, isVeg: false, category: 'Main Course', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439082', restaurantId: '607f1f77bcf86cd799439025', name: 'Veg Hakka Noodles', description: 'Classic street style stir-fried noodles with crisp julienne vegetables.', price: 170, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439083', restaurantId: '607f1f77bcf86cd799439025', name: 'Crispy Spring Rolls', description: 'Golden pastry skins wrapped around seasoned vegetable stuffing, served with sweet chili sauce.', price: 120, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439084', restaurantId: '607f1f77bcf86cd799439025', name: 'Honey Chili Darsaan', description: 'Crispy fried flat noodles coated with sesame seeds and honey, served with vanilla ice cream.', price: 130, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1506084868230-bb9d95c24759?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439085', restaurantId: '607f1f77bcf86cd799439025', name: 'Ginger Mint Lemonade', description: 'Tangy lemonade with crushed ginger and cooling mint leaves.', price: 90, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=200&h=200&q=80' },

    // Add for other restaurants as well to ensure all 10 have 5 menu items each!
    // Sushi Zen (607f1f77bcf86cd799439026)
    { _id: '707f1f77bcf86cd799439091', restaurantId: '607f1f77bcf86cd799439026', name: 'Salmon Avocado Roll', description: 'Eight pieces of premium fresh salmon wrapped with creamy avocado, seasoned sushi rice, and nori.', price: 420, isVeg: false, category: 'Main Course', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439092', restaurantId: '607f1f77bcf86cd799439026', name: 'Crispy Tempura Roll', description: 'Crispy battered tempura prawns rolled with cucumber and spicy mayo.', price: 380, isVeg: false, category: 'Main Course', image: 'https://images.unsplash.com/photo-1611143669185-af224c5e3252?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439093', restaurantId: '607f1f77bcf86cd799439026', name: 'Edamame with Sea Salt', description: 'Steamed green soybean pods lightly tossed in sea salt crystals.', price: 160, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439094', restaurantId: '607f1f77bcf86cd799439026', name: 'Matcha Mochi Ice Cream', description: 'Soft pounded sticky rice dumplings stuffed with sweet Japanese green tea ice cream.', price: 180, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439095', restaurantId: '607f1f77bcf86cd799439026', name: 'Japanese Sencha Green Tea', description: 'Freshly brewed traditional warm Japanese sencha tea.', price: 90, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=200&h=200&q=80' },

    // South Indian Delights (607f1f77bcf86cd799439027)
    { _id: '707f1f77bcf86cd799439101', restaurantId: '607f1f77bcf86cd799439027', name: 'Special Masala Dosa', description: 'Thin crispy rice crepe filled with potato masala, served with sambar and fresh coconut chutney.', price: 110, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439102', restaurantId: '607f1f77bcf86cd799439027', name: 'Steamed Idli Sambar (2 Pcs)', description: 'Soft fluffy steamed rice and lentil cakes served with steaming hot lentil soup.', price: 80, isVeg: true, category: 'Breakfast', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439103', restaurantId: '607f1f77bcf86cd799439027', name: 'Crispy Medu Vada (2 Pcs)', description: 'Deep-fried savory donut-shaped lentil fritters spiced with black pepper and ginger.', price: 90, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439104', restaurantId: '607f1f77bcf86cd799439027', name: 'Sweet Rava Kesari', description: 'Semolina sweet pudding flavored with cardamom and loaded with ghee and cashew nuts.', price: 90, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1541832676-9b763b0239ab?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439105', restaurantId: '607f1f77bcf86cd799439027', name: 'Filter Coffee', description: 'Traditional aromatic chicory blend frothed with hot milk.', price: 50, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=200&h=200&q=80' },

    // Sweet Treat Confectionery (607f1f77bcf86cd799439028)
    { _id: '707f1f77bcf86cd799439111', restaurantId: '607f1f77bcf86cd799439028', name: 'Red Velvet Pastry', description: 'Fluffy slice of classic cocoa red velvet cake layered with cream cheese frosting.', price: 110, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439112', restaurantId: '607f1f77bcf86cd799439028', name: 'Chocolate Truffle Cake', description: 'Whole 500g rich dark chocolate sponge cake decorated with premium chocolate glaze.', price: 490, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439113', restaurantId: '607f1f77bcf86cd799439028', name: 'Vanilla Custard Macaron (3 Pcs)', description: 'French macaron shells filled with sweet cream and organic vanilla beans.', price: 180, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1569864358642-9d1684040f43?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439114', restaurantId: '607f1f77bcf86cd799439028', name: 'Warm Apple Pie', description: 'Baked shortcrust pastry filled with cinnamon stewed fresh apples.', price: 130, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1507226983735-a838615193b0?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439115', restaurantId: '607f1f77bcf86cd799439028', name: 'Creamy Mango Milkshake', description: 'Sweet seasonal mango pulp blended with organic ice cream.', price: 120, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=200&h=200&q=80' },

    // Taco Loco (607f1f77bcf86cd799439029)
    { _id: '707f1f77bcf86cd799439121', restaurantId: '607f1f77bcf86cd799439029', name: 'Double Cheese Chicken Quesadilla', description: 'Warm flour tortilla folded with grilled chicken breast and melted mixed Colby-Jack cheese.', price: 230, isVeg: false, category: 'Main Course', image: 'https://images.unsplash.com/photo-1615870216519-2f9fa575fa5c?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439122', restaurantId: '607f1f77bcf86cd799439029', name: 'Crispy Bean Tacos (3 Pcs)', description: 'Hard taco shells stuffed with refried pinto beans, salsa, sour cream, and shredded lettuce.', price: 190, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439123', restaurantId: '607f1f77bcf86cd799439029', name: 'Tortilla Chips & Salsa', description: 'Fresh salted corn chips served with fire-roasted tomato and jalapeno salsa.', price: 110, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439124', restaurantId: '607f1f77bcf86cd799439029', name: 'Churros with Caramel Dip', description: 'Fried dough pastry sticks dusted with cinnamon sugar, served with dulce de leche.', price: 140, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439125', restaurantId: '607f1f77bcf86cd799439029', name: 'Classic Fresh Margarita (Mocktail)', description: 'Chilled lime juice shaken with sugar syrup and orange bitters, served on ice.', price: 110, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1536935338788-846bb9981813?auto=format&fit=crop&w=200&h=200&q=80' },

    // Punjab Grill Express (607f1f77bcf86cd799439030)
    { _id: '707f1f77bcf86cd799439131', restaurantId: '607f1f77bcf86cd799439030', name: 'Butter Chicken & Butter Naan', description: 'Tender chicken tikka cooked in rich tomato gravy, served with hot leavened flatbread.', price: 320, isVeg: false, category: 'Main Course', image: 'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439132', restaurantId: '607f1f77bcf86cd799439030', name: 'Kadhai Paneer Thali', description: 'Paneer tossed with capsicum in a spicy gravy, served with dal, rice, and salad.', price: 280, isVeg: true, category: 'Main Course', image: 'https://images.unsplash.com/photo-1601050690597-df056fb4ce78?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439133', restaurantId: '607f1f77bcf86cd799439030', name: 'Tandoori Paneer Tikka', description: 'Cottage cheese chunks marinated in yogurt spices and cooked in a clay oven.', price: 210, isVeg: true, category: 'Starters', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439134', restaurantId: '607f1f77bcf86cd799439030', name: 'Zafrani Shahi Tukda', description: 'Rich Mughal bread pudding fried in ghee and soaked in rabri with pistachios.', price: 110, isVeg: true, category: 'Desserts', image: 'https://images.unsplash.com/photo-1541832676-9b763b0239ab?auto=format&fit=crop&w=200&h=200&q=80' },
    { _id: '707f1f77bcf86cd799439135', restaurantId: '607f1f77bcf86cd799439030', name: 'Amritsari Kulhad Lassi', description: 'Thick frothed sweet yogurt flavored with cardamom served in a clay cup.', price: 80, isVeg: true, category: 'Drinks', image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=200&h=200&q=80' }
  ];

  const orders = [
    {
      _id: '807f1f77bcf86cd799439141',
      userId: '507f1f77bcf86cd799439011',
      restaurantId: '607f1f77bcf86cd799439021',
      items: [
        { menuItemId: '707f1f77bcf86cd799439041', name: 'Classic Cheese Burger', quantity: 2, price: 180, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&h=200&q=80', isVeg: false },
        { menuItemId: '707f1f77bcf86cd799439043', name: 'Golden Peri Peri Fries', quantity: 1, price: 100, image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=200&h=200&q=80', isVeg: true }
      ],
      address: { street: '123 Main St', city: 'Mumbai', state: 'Maharashtra', zip: '400001' },
      paymentDetails: { method: 'Card', status: 'Paid', transactionId: 'TXN-99882211' },
      status: 'Delivered',
      subtotal: 460,
      deliveryFee: 40,
      taxes: 23,
      promoDiscount: 50,
      total: 473,
      deliveryAgent: null,
      createdAt: new Date('2026-06-01T19:30:00Z')
    }
  ];

  const restaurantMeta = {
    '607f1f77bcf86cd799439021': { lat: 19.0600, lng: 72.8347, city: 'Mumbai', area: 'Linking Road', brand: 'Burger Point', description: 'Famous for classic american burgers, peri peri fries, and thick milkshakes.', popularity: { ordersToday: 25, ordersThisWeek: 180, totalCompletedOrders: 1450, clickThroughRate: 0.18, conversionRate: 0.08, score: 92 } },
    '607f1f77bcf86cd799439023': { lat: 12.9141, lng: 77.6387, city: 'Bengaluru', area: 'HSR Layout', brand: 'Pizza Paradiso', description: 'Authentic wood-fired Italian pizzas, garlic breads, and pasta.', popularity: { ordersToday: 20, ordersThisWeek: 150, totalCompletedOrders: 1200, clickThroughRate: 0.16, conversionRate: 0.07, score: 88 } },
    '607f1f77bcf86cd799439024': { lat: 18.5196, lng: 73.8780, city: 'Pune', area: 'MG Road', brand: 'The Green Kitchen', description: 'Fresh organic salads, buddha bowls, vegan treats and cold pressed juices.', popularity: { ordersToday: 15, ordersThisWeek: 110, totalCompletedOrders: 890, clickThroughRate: 0.14, conversionRate: 0.06, score: 84 } },
    '607f1f77bcf86cd799439025': { lat: 12.9784, lng: 77.6408, city: 'Bengaluru', area: 'Indiranagar', brand: 'Wok & Roll', description: 'Spicy pan-Asian delicacies, hakka noodles, dim sums, and wok fried rice.', popularity: { ordersToday: 18, ordersThisWeek: 130, totalCompletedOrders: 980, clickThroughRate: 0.15, conversionRate: 0.06, score: 86 } },
    '607f1f77bcf86cd799439026': { lat: 18.9067, lng: 72.8311, city: 'Mumbai', area: 'Colaba', brand: 'Sushi Zen', description: 'Premium Japanese sushi rolls, sashimi, tempura, and authentic sencha tea.', popularity: { ordersToday: 12, ordersThisWeek: 90, totalCompletedOrders: 750, clickThroughRate: 0.13, conversionRate: 0.05, score: 80 } },
    '607f1f77bcf86cd799439027': { lat: 13.0031, lng: 77.5703, city: 'Bengaluru', area: 'Malleshwaram', brand: 'South Indian Delights', description: 'Crispy butter dosas, fluffy steamed idlis, medu vadas, and authentic filter coffee.', popularity: { ordersToday: 35, ordersThisWeek: 240, totalCompletedOrders: 2100, clickThroughRate: 0.22, conversionRate: 0.10, score: 96 } },
    '607f1f77bcf86cd799439028': { lat: 28.6304, lng: 77.2167, city: 'Delhi', area: 'Connaught Place', brand: 'Sweet Treat Confectionery', description: 'Freshly baked cakes, french macarons, red velvet pastries, and thick shakes.', popularity: { ordersToday: 14, ordersThisWeek: 100, totalCompletedOrders: 820, clickThroughRate: 0.14, conversionRate: 0.05, score: 82 } },
    '607f1f77bcf86cd799439029': { lat: 12.9352, lng: 77.6245, city: 'Bengaluru', area: 'Koramangala', brand: 'Taco Loco', description: 'Mexican street food, loaded nachos, cheesy quesadillas, and crunchy tacos.', popularity: { ordersToday: 16, ordersThisWeek: 120, totalCompletedOrders: 910, clickThroughRate: 0.15, conversionRate: 0.06, score: 85 } },
    '607f1f77bcf86cd799439030': { lat: 30.7333, lng: 76.7794, city: 'Chandigarh', area: 'Sector 17', brand: 'Punjab Grill Express', description: 'Rich North Indian butter chicken, tandoori tikka, dal makhani, and kulhad lassi.', popularity: { ordersToday: 22, ordersThisWeek: 160, totalCompletedOrders: 1350, clickThroughRate: 0.17, conversionRate: 0.07, score: 90 } }
  };

  const restaurantsWithClosed = restaurants.map(r => {
    let offers = [];
    if (r._id === '607f1f77bcf86cd799439021') {
      // Burger Point
      offers = [
        {
          code: 'BURGER50',
          discount: 50,
          minAmount: 150,
          applicableItemId: '707f1f77bcf86cd799439041', // Classic Cheese Burger
          applicableItemName: 'Classic Cheese Burger',
          active: true
        }
      ];
    }
    const meta = restaurantMeta[r._id] || { lat: 19.0760, lng: 72.8777, city: 'Mumbai', area: 'Central', brand: r.name, description: 'Delicious freshly prepared food.', popularity: { ordersToday: 10, ordersThisWeek: 70, totalCompletedOrders: 500, clickThroughRate: 0.15, conversionRate: 0.05, score: 70 } };
    return {
      isClosed: r._id === '607f1f77bcf86cd799439023',
      offers,
      ...r,
      ...meta,
      location: {
        type: 'Point',
        coordinates: [meta.lng, meta.lat]
      }
    };
  });

  const menuItemsWithAvailability = menuItems.map(item => {
    const rMeta = restaurantMeta[item.restaurantId] || { brand: '' };
    return {
      isAvailable: item._id !== '707f1f77bcf86cd799439043',
      brand: rMeta.brand || '',
      tags: [item.category, ...(item.name.split(' '))],
      popularity: { ordersCount: 50, score: 75 },
      ...item
    };
  });

  const settings = [
    {
      _id: 's1',
      key: 'platform',
      value: {
        commissionPercent: 15,
        deliveryBaseFee: 40,
        taxPercent: 5,
        isOpen: true
      },
      updatedAt: new Date()
    }
  ];

  const complaints = [
    {
      _id: '507f1f77bcf86cd799439031',
      userId: '507f1f77bcf86cd799439011', // John Doe
      orderId: null,
      message: 'Burger arrived cold and was delayed by 20 minutes.',
      status: 'Open',
      createdAt: new Date()
    },
    {
      _id: '507f1f77bcf86cd799439032',
      userId: '507f1f77bcf86cd799439012', // Jane Smith
      orderId: null,
      message: 'Double charged during Razorpay checkout.',
      status: 'Resolved',
      createdAt: new Date()
    }
  ];

  const withdrawalRequests = [
    { _id: 'w1', riderId: '507f1f77bcf86cd799439016', name: 'Rider Partner', amount: 500, phone: '9777766666', status: 'Pending', createdAt: new Date() }
  ];

  const banners = [
    { 
      _id: 'b1', 
      imageUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&h=400&q=80', 
      title: 'Weekend Bonanza - Free Delivery!', 
      link: '/restaurants', 
      isActive: true,
      active: true, 
      createdAt: new Date() 
    },
    { 
      _id: 'b2', 
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&h=400&q=80', 
      title: 'Savor the Spices of India', 
      link: '/restaurants?cuisine=Biryani', 
      isActive: true,
      active: true, 
      createdAt: new Date() 
    }
  ];

  const searchHistory = [
    { _id: 'sh1', userId: '507f1f77bcf86cd799439011', query: 'Biryani', normalizedQuery: 'biryani', type: 'cuisine', filters: {}, timestamp: new Date() },
    { _id: 'sh2', userId: '507f1f77bcf86cd799439011', query: 'Burger Point', normalizedQuery: 'burger point', type: 'restaurant', filters: {}, timestamp: new Date() }
  ];

  const searchLogs = [];

  const trendingSearches = [
    { _id: 't1', keyword: 'Biryani', type: 'cuisine', city: 'All', score: 95, searchCount: 150, period: 'day', updatedAt: new Date() },
    { _id: 't2', keyword: 'Burgers', type: 'category', city: 'All', score: 90, searchCount: 120, period: 'day', updatedAt: new Date() },
    { _id: 't3', keyword: 'Pizza', type: 'category', city: 'All', score: 85, searchCount: 100, period: 'day', updatedAt: new Date() },
    { _id: 't4', keyword: 'South Indian', type: 'cuisine', city: 'All', score: 80, searchCount: 80, period: 'day', updatedAt: new Date() },
    { _id: 't5', keyword: 'Chinese', type: 'cuisine', city: 'All', score: 75, searchCount: 70, period: 'day', updatedAt: new Date() },
    { _id: 't6', keyword: 'Desserts', type: 'category', city: 'All', score: 70, searchCount: 60, period: 'day', updatedAt: new Date() }
  ];

  return { users, restaurants: restaurantsWithClosed, menuItems: menuItemsWithAvailability, orders, settings, complaints, withdrawalRequests, banners, searchHistory, searchLogs, trendingSearches };
};

// Local JSON File Helper Functions
const readJsonDb = () => {
  if (!fs.existsSync(dbFilePath)) {
    const defaultData = getSeedData();
    fs.writeFileSync(dbFilePath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
  try {
    const raw = fs.readFileSync(dbFilePath, 'utf-8');
    const data = JSON.parse(raw);
    if (data && !data.settings) {
      const seed = getSeedData();
      data.settings = seed.settings;
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    if (data && !data.complaints) {
      const seed = getSeedData();
      data.complaints = seed.complaints;
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    if (data && !data.withdrawalRequests) {
      const seed = getSeedData();
      data.withdrawalRequests = seed.withdrawalRequests;
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    if (data && !data.banners) {
      const seed = getSeedData();
      data.banners = seed.banners;
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    if (data && (!data.searchHistory || !data.trendingSearches)) {
      const seed = getSeedData();
      data.searchHistory = data.searchHistory || seed.searchHistory;
      data.searchLogs = data.searchLogs || seed.searchLogs;
      data.trendingSearches = data.trendingSearches || seed.trendingSearches;
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    // Enrich existing restaurants in JSON DB if they lack coordinates or popularity
    if (data && data.restaurants && data.restaurants.length > 0 && !data.restaurants[0].location) {
      const seed = getSeedData();
      const seedRestMap = seed.restaurants.reduce((m, r) => ({ ...m, [String(r._id)]: r }), {});
      data.restaurants = data.restaurants.map(r => {
        const sr = seedRestMap[String(r._id)] || {};
        return {
          lat: sr.lat || 19.0760,
          lng: sr.lng || 72.8777,
          city: sr.city || 'Mumbai',
          area: sr.area || 'Central',
          brand: sr.brand || r.name,
          description: sr.description || 'Delicious freshly prepared food.',
          popularity: sr.popularity || { ordersToday: 10, ordersThisWeek: 70, totalCompletedOrders: 500, clickThroughRate: 0.15, conversionRate: 0.05, score: 70 },
          location: { type: 'Point', coordinates: [sr.lng || 72.8777, sr.lat || 19.0760] },
          ...r
        };
      });
      fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
    }
    return data;
  } catch (err) {
    const defaultData = getSeedData();
    fs.writeFileSync(dbFilePath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
};

const writeJsonDb = (data) => {
  fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2));
};

// Check and seed MongoDB
const seedMongo = async () => {
  try {
    const userCount = await MongooseUser.countDocuments();
    const settingsCount = await MongooseSettings.countDocuments();
    const complaintsCount = await MongooseComplaint.countDocuments();
    const withdrawalRequestsCount = await MongooseWithdrawalRequest.countDocuments();
    const bannersCount = await MongooseBanner.countDocuments();
    if (userCount === 0 || settingsCount === 0 || complaintsCount === 0 || withdrawalRequestsCount === 0 || bannersCount === 0) {
      logger.info('Seeding MongoDB default collections...');
      const seed = getSeedData();
      
      if (userCount === 0) {
        await MongooseUser.deleteMany({});
        await MongooseRestaurant.deleteMany({});
        await MongooseMenuItem.deleteMany({});
        await MongooseOrder.deleteMany({});

        await MongooseUser.insertMany(seed.users);
        await MongooseRestaurant.insertMany(seed.restaurants);
        await MongooseMenuItem.insertMany(seed.menuItems);
        await MongooseOrder.insertMany(seed.orders);
      }

      if (settingsCount === 0) {
        await MongooseSettings.deleteMany({});
        await MongooseSettings.insertMany(seed.settings);
      }

      if (complaintsCount === 0) {
        await MongooseComplaint.deleteMany({});
        await MongooseComplaint.insertMany(seed.complaints);
      }

      if (withdrawalRequestsCount === 0) {
        await MongooseWithdrawalRequest.deleteMany({});
        await MongooseWithdrawalRequest.insertMany(seed.withdrawalRequests);
      }

      if (bannersCount === 0) {
        await MongooseBanner.deleteMany({});
        await MongooseBanner.insertMany(seed.banners);
      }

      const trendingCount = await MongooseTrendingSearch.countDocuments();
      if (trendingCount === 0) {
        await MongooseTrendingSearch.deleteMany({});
        await MongooseTrendingSearch.insertMany(seed.trendingSearches);
      }
      
      logger.info('MongoDB successfully seeded!');
    }
  } catch (err) {
    logger.error('Error seeding MongoDB:', err);
  }
};

// Database Connection
const connectDB = async () => {
  try {
    const connUri = process.env.MONGODB_URI;
    if (!connUri) {
      throw new Error('No MONGODB_URI environment variable provided.');
    }
    logger.info(`Attempting to connect to MongoDB: ${connUri}`);
    await mongoose.connect(connUri, { serverSelectionTimeoutMS: 2000 });
    logger.info('MongoDB successfully connected.');
    isMongooseConnected = true;
    await seedMongo();
  } catch (err) {
    logger.warn(`Database connection failed: ${err.message}`);
    logger.warn('--- DB FALLBACK ACTIVATED ---');
    logger.warn(`Running on persistent Local JSON Database: ${dbFilePath}`);
    isMongooseConnected = false;
    
    // Create data directory if missing
    const dataDir = path.dirname(dbFilePath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    // Read JSON DB to ensure it's seeded
    readJsonDb();
  }
};

// transparent query engine
const getNestedValue = (obj, path) => {
  return path.split('.').reduce((acc, part) => {
    return acc && acc[part] !== undefined ? acc[part] : undefined;
  }, obj);
};

const filterItems = (items, filter) => {
  return items.filter(item => {
    for (const key in filter) {
      if (filter[key] === undefined) continue;
      
      const itemVal = key.includes('.') ? getNestedValue(item, key) : item[key];
      
      // Handle array contains or string matches
      if (key === 'cuisineTags') {
        const val = filter[key];
        if (Array.isArray(val)) {
          if (!val.every(tag => item.cuisineTags && item.cuisineTags.includes(tag))) return false;
        } else {
          if (!item.cuisineTags || !item.cuisineTags.includes(val)) return false;
        }
      } else if (key === '$or') {
        // Simple OR implementation
        const orConditions = filter[key];
        const anyMatch = orConditions.some(cond => {
          for (const condKey in cond) {
            const condVal = cond[condKey];
            const condItemVal = condKey.includes('.') ? getNestedValue(item, condKey) : item[condKey];
            if (condVal instanceof RegExp) {
              if (condVal.test(condItemVal)) return true;
            } else if (condItemVal === condVal) {
              return true;
            }
          }
          return false;
        });
        if (!anyMatch) return false;
      } else if (filter[key] instanceof RegExp) {
        if (!filter[key].test(itemVal)) return false;
      } else if (typeof filter[key] === 'object' && filter[key] !== null) {
        // e.g. mongoose { $in: [...], $ne: ... }
        const obj = filter[key];
        if (obj.$in !== undefined) {
          const valToCheck = itemVal === undefined ? null : itemVal;
          if (!obj.$in.includes(valToCheck)) return false;
        } else if (obj.$ne !== undefined) {
          // Use strict type-aware comparison to correctly handle booleans and numbers
          // eslint-disable-next-line eqeqeq
          if (itemVal == obj.$ne) return false;
        } else if (obj.$gte !== undefined) {
          if (itemVal < obj.$gte) return false;
        } else if (obj.$lte !== undefined) {
          if (itemVal > obj.$lte) return false;
        } else if (obj.$gt !== undefined) {
          if (itemVal <= obj.$gt) return false;
        } else if (obj.$lt !== undefined) {
          if (itemVal >= obj.$lt) return false;
        }
      } else {
        // For booleans and numbers, use type-aware comparison
        const filterVal = filter[key];
        if (typeof filterVal === 'boolean' || typeof filterVal === 'number') {
          if (itemVal !== filterVal) return false;
        } else {
          if (String(itemVal) !== String(filterVal)) return false;
        }
      }
    }
    return true;
  });
};

// Generate standard mongoose-like interfaces
const wrapModel = (modelName, mongooseModel, storeKey) => {
  return {
    find: async (query = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.find(query);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        return filterItems(items, query);
      }
    },
    findOne: async (query = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.findOne(query);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const matches = filterItems(items, query);
        const match = matches.length > 0 ? { ...matches[0] } : null;
        if (match && storeKey === 'users') {
          // Attach comparison method
          match.comparePassword = async function(enteredPassword) {
            return await bcrypt.compare(enteredPassword, this.password);
          };
          // Attach save() method for compatibility with code that modifies & saves user objects
          match.save = async function() {
            const dbData = readJsonDb();
            const items = dbData['users'] || [];
            const index = items.findIndex(item => String(item._id) === String(this._id));
            if (index !== -1) {
              const { comparePassword: _cp, save: _s, ...rest } = this;
              items[index] = { ...items[index], ...rest };
              dbData['users'] = items;
              writeJsonDb(dbData);
            }
          };
        }
        return match;
      }
    },
    findById: async (id) => {
      if (isMongooseConnected) {
        return await mongooseModel.findById(id);
      } else {
        if (id && !mongoose.Types.ObjectId.isValid(id)) {
          throw new mongoose.Error.CastError('ObjectId', id, '_id');
        }
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const match = items.find(item => String(item._id) === String(id));
        if (match && storeKey === 'users') {
          // Attach comparison method
          match.comparePassword = async function(enteredPassword) {
            return await bcrypt.compare(enteredPassword, this.password);
          };
          // Attach save() method for compatibility with code that modifies & saves user objects
          match.save = async function() {
            const dbData = readJsonDb();
            const userItems = dbData['users'] || [];
            const index = userItems.findIndex(item => String(item._id) === String(this._id));
            if (index !== -1) {
              const { comparePassword: _cp, save: _s, ...rest } = this;
              userItems[index] = { ...userItems[index], ...rest };
              dbData['users'] = userItems;
              writeJsonDb(dbData);
            }
          };
        }
        return match ? { ...match } : null;
      }
    },
    create: async (data) => {
      if (isMongooseConnected) {
        return await mongooseModel.create(data);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        
        const defaults = {};
        if (storeKey === 'restaurants') defaults.isClosed = false;
        if (storeKey === 'menuItems') defaults.isAvailable = true;

        const doc = {
          _id: new mongoose.Types.ObjectId().toString(),
          createdAt: new Date(),
          ...defaults,
          ...data
        };

        // Handle User Password hashing inside Mock
        if (storeKey === 'users' && doc.password) {
          const salt = bcrypt.genSaltSync(10);
          doc.password = bcrypt.hashSync(doc.password, salt);
        }

        items.push(doc);
        dbData[storeKey] = items;
        writeJsonDb(dbData);

        if (storeKey === 'users') {
          doc.comparePassword = async function(enteredPassword) {
            return await bcrypt.compare(enteredPassword, this.password);
          };
          doc.save = async function() {
            const dbData = readJsonDb();
            const userItems = dbData['users'] || [];
            const index = userItems.findIndex(item => String(item._id) === String(this._id));
            if (index !== -1) {
              const { comparePassword: _cp, save: _s, ...rest } = this;
              userItems[index] = { ...userItems[index], ...rest };
              dbData['users'] = userItems;
              writeJsonDb(dbData);
            }
          };
        }
        return doc;
      }
    },
    findByIdAndUpdate: async (id, update, options = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.findByIdAndUpdate(id, update, options);
      } else {
        if (id && !mongoose.Types.ObjectId.isValid(id)) {
          throw new mongoose.Error.CastError('ObjectId', id, '_id');
        }
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const index = items.findIndex(item => String(item._id) === String(id));
        if (index === -1) return null;
        
        // Flatten fields (mostly $set or simple properties)
        const current = items[index];
        const fieldsToUpdate = update.$set ? update.$set : update;
        
        items[index] = {
          ...current,
          ...fieldsToUpdate
        };

        dbData[storeKey] = items;
        writeJsonDb(dbData);
        return { ...items[index] };
      }
    },
    findOneAndUpdate: async (filter, update, options = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.findOneAndUpdate(filter, update, options);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const matches = filterItems(items, filter);
        
        let current;
        let index;
        
        if (matches.length === 0) {
          if (options.upsert) {
            current = {
              _id: new mongoose.Types.ObjectId().toString(),
              createdAt: new Date(),
              ...filter
            };
            index = items.length;
            items.push(current);
          } else {
            return null;
          }
        } else {
          const matchedItem = matches[0];
          index = items.findIndex(item => String(item._id) === String(matchedItem._id));
          if (index === -1) return null;
          current = items[index];
        }

        // Process update object. We need to handle $inc, $push, $set, and simple set
        // $set:
        if (update.$set) {
          current = { ...current, ...update.$set };
        }
        
        // $inc:
        if (update.$inc) {
          for (const key in update.$inc) {
            const incVal = Number(update.$inc[key]);
            if (key.includes('.')) {
              // Handle nested property path like 'customerWallet.balance'
              const parts = key.split('.');
              let obj = current;
              for (let i = 0; i < parts.length - 1; i++) {
                if (!obj[parts[i]]) obj[parts[i]] = {};
                obj = obj[parts[i]];
              }
              const lastPart = parts[parts.length - 1];
              obj[lastPart] = (Number(obj[lastPart]) || 0) + incVal;
            } else {
              current[key] = (Number(current[key]) || 0) + incVal;
            }
          }
        }

        // $push:
        if (update.$push) {
          for (const key in update.$push) {
            const pushVal = update.$push[key];
            if (key.includes('.')) {
              // Handle nested path like 'customerWallet.transactions'
              const parts = key.split('.');
              let obj = current;
              for (let i = 0; i < parts.length - 1; i++) {
                if (!obj[parts[i]]) obj[parts[i]] = {};
                obj = obj[parts[i]];
              }
              const lastPart = parts[parts.length - 1];
              if (!Array.isArray(obj[lastPart])) obj[lastPart] = [];
              
              const pushItem = { ...pushVal };
              if (pushItem.date === undefined && (key.endsWith('transactions') || lastPart === 'transactions')) {
                pushItem.date = new Date().toISOString();
              }
              obj[lastPart].push(pushItem);
            } else {
              if (!Array.isArray(current[key])) current[key] = [];
              current[key].push(pushVal);
            }
          }
        }

        // Handle simple update if no Mongoose operators are specified
        if (!update.$set && !update.$inc && !update.$push) {
          current = { ...current, ...update };
        }

        items[index] = current;
        dbData[storeKey] = items;
        writeJsonDb(dbData);

        // If it's a user, attach mock methods if needed
        if (storeKey === 'users') {
          current.comparePassword = async function(enteredPassword) {
            return await bcrypt.compare(enteredPassword, this.password);
          };
          current.save = async function() {
            const dbData = readJsonDb();
            const userItems = dbData['users'] || [];
            const idx = userItems.findIndex(item => String(item._id) === String(this._id));
            if (idx !== -1) {
              const { comparePassword: _cp, save: _s, ...rest } = this;
              userItems[idx] = { ...userItems[idx], ...rest };
              dbData['users'] = userItems;
              writeJsonDb(dbData);
            }
          };
        }

        return { ...current };
      }
    },
    findByIdAndDelete: async (id) => {
      if (isMongooseConnected) {
        return await mongooseModel.findByIdAndDelete(id);
      } else {
        if (id && !mongoose.Types.ObjectId.isValid(id)) {
          throw new mongoose.Error.CastError('ObjectId', id, '_id');
        }
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const index = items.findIndex(item => String(item._id) === String(id));
        if (index === -1) return null;
        const deleted = items.splice(index, 1);
        dbData[storeKey] = items;
        writeJsonDb(dbData);
        return deleted[0];
      }
    },
    deleteMany: async (filter = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.deleteMany(filter);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        const matches = filterItems(items, filter);
        const remaining = items.filter(item => !matches.some(m => String(m._id) === String(item._id)));
        dbData[storeKey] = remaining;
        writeJsonDb(dbData);
        return { deletedCount: matches.length };
      }
    },
    countDocuments: async (query = {}) => {
      if (isMongooseConnected) {
        return await mongooseModel.countDocuments(query);
      } else {
        const dbData = readJsonDb();
        const items = dbData[storeKey] || [];
        return filterItems(items, query).length;
      }
    }
  };
};

module.exports = {
  connectDB,
  getIsMongooseConnected: () => isMongooseConnected,
  User: wrapModel('User', MongooseUser, 'users'),
  Restaurant: wrapModel('Restaurant', MongooseRestaurant, 'restaurants'),
  MenuItem: wrapModel('MenuItem', MongooseMenuItem, 'menuItems'),
  Order: wrapModel('Order', MongooseOrder, 'orders'),
  Settings: wrapModel('Settings', MongooseSettings, 'settings'),
  Complaint: wrapModel('Complaint', MongooseComplaint, 'complaints'),
  WithdrawalRequest: wrapModel('WithdrawalRequest', MongooseWithdrawalRequest, 'withdrawalRequests'),
  Banner: wrapModel('Banner', MongooseBanner, 'banners'),
  SearchHistory: wrapModel('SearchHistory', MongooseSearchHistory, 'searchHistory'),
  SearchLog: wrapModel('SearchLog', MongooseSearchLog, 'searchLogs'),
  TrendingSearch: wrapModel('TrendingSearch', MongooseTrendingSearch, 'trendingSearches')
};
