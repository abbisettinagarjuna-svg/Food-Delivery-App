require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const compression = require('compression');
const { connectDB } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const securityLogger = require('./middleware/securityLogger');
const cookieParser = require('cookie-parser');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./config/logger');

// ─────────────────────────────────────────────
// Validate required environment variables at startup
// ─────────────────────────────────────────────
const requiredEnv = ['JWT_SECRET', 'MONGODB_URI', 'FRONTEND_ORIGIN', 'PORT', 'NODE_ENV'];
const missingEnv = requiredEnv.filter(key => !process.env[key]);

if (missingEnv.length > 0) {
  logger.error(`[SECURITY] FATAL: Missing required environment variables: ${missingEnv.join(', ')} — refusing to start.`);
  process.exit(1);
}

// Enforce JWT_SECRET strength
if (process.env.JWT_SECRET.length < 32) {
  logger.error('[SECURITY] FATAL: JWT_SECRET must be at least 32 characters long for cryptographic strength.');
  process.exit(1);
}

// Validate MONGODB_URI format
const mongoUri = process.env.MONGODB_URI;
if (!mongoUri.startsWith('mongodb://') && !mongoUri.startsWith('mongodb+srv://')) {
  logger.error('[SECURITY] FATAL: MONGODB_URI must be a valid connection string (starting with mongodb:// or mongodb+srv://).');
  process.exit(1);
}

// Validate FRONTEND_ORIGIN URL format
try {
  new URL(process.env.FRONTEND_ORIGIN);
} catch (e) {
  logger.error('[SECURITY] FATAL: FRONTEND_ORIGIN must be a valid URL.');
  process.exit(1);
}

// Validate PORT range
const portNum = parseInt(process.env.PORT, 10);
if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
  logger.error('[SECURITY] FATAL: PORT must be a valid integer between 1 and 65535.');
  process.exit(1);
}

// Validate NODE_ENV
const allowedEnvs = ['development', 'production', 'test'];
if (!allowedEnvs.includes(process.env.NODE_ENV)) {
  logger.error(`[SECURITY] FATAL: NODE_ENV must be one of: ${allowedEnvs.join(', ')}`);
  process.exit(1);
}

const app = express();
app.use(cookieParser());

// ══════════════════════════════════════════════
//  LAYER 1: Compression — gzip/brotli responses
//  Reduces bandwidth by 60-80% on JSON responses
// ══════════════════════════════════════════════
app.use(compression({
  level: 6,          // Balance between speed and compression ratio
  threshold: 1024,   // Only compress responses > 1KB
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));

// ══════════════════════════════════════════════
//  LAYER 2: Helmet — HTTP Security Headers
// ══════════════════════════════════════════════
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https://images.unsplash.com', 'https://res.cloudinary.com', 'blob:', 'http://localhost:5000', 'https://*.tile.openstreetmap.org', 'https://unpkg.com'],
      connectSrc: ["'self'", process.env.FRONTEND_ORIGIN || 'http://localhost:5173', 'https://nominatim.openstreetmap.org'],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// ══════════════════════════════════════════════
//  LAYER 3: CORS — Strict Origin Whitelisting
// ══════════════════════════════════════════════
const corsOptions = {
  origin: (origin, callback) => {
    const allowed = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
    if (!origin || origin === allowed) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: Origin '${origin}' is not allowed.`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// ══════════════════════════════════════════════
//  LAYER 4: Request Body Size Limiting
// ══════════════════════════════════════════════
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ══════════════════════════════════════════════
//  LAYER 5: NoSQL Injection Sanitization
// ══════════════════════════════════════════════
app.use(mongoSanitize({
  replaceWith: '_',
  onSanitize: ({ req, key }) => {
    logger.warn(`[SECURITY] NoSQL injection attempt sanitized | IP: ${req.ip} | Field: ${key}`);
  }
}));

// ══════════════════════════════════════════════
//  LAYER 6: HTTP Parameter Pollution Prevention
// ══════════════════════════════════════════════
app.use(hpp());

// ══════════════════════════════════════════════
//  LAYER 7: Security Audit Logger
// ══════════════════════════════════════════════
app.use(securityLogger);

// ══════════════════════════════════════════════
//  LAYER 8: General API Rate Limiter
// ══════════════════════════════════════════════
app.use('/api/', apiLimiter);

// ══════════════════════════════════════════════
//  Static Files — Uploads
// ══════════════════════════════════════════════
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '1d',
  etag: false
}));

// ══════════════════════════════════════════════
//  Import & Register Routes
// ══════════════════════════════════════════════
const authRoutes = require('./routes/auth');
const restaurantRoutes = require('./routes/restaurants');
const orderRoutes = require('./routes/orders');
const paymentRoutes = require('./routes/payments');
const adminRoutes = require('./routes/admin');
const restaurantPartnerRoutes = require('./routes/restaurantPartner');
const deliveryPartnerRoutes = require('./routes/deliveryPartner');
const uploadRoutes = require('./routes/upload');
const searchRoutes = require('./routes/search');

app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/restaurant-partner', restaurantPartnerRoutes);
app.use('/api/delivery-partner', deliveryPartnerRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/search', searchRoutes);
app.use('/search', searchRoutes);

// ══════════════════════════════════════════════
//  Health Check — clean, safe response
// ══════════════════════════════════════════════
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    env: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// ══════════════════════════════════════════════
//  404 Handler — catch all unmatched routes
// ══════════════════════════════════════════════
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// ══════════════════════════════════════════════
//  Global Error Handler — never leaks internals
// ══════════════════════════════════════════════
app.use(errorHandler);

// ══════════════════════════════════════════════
//  Start Server + Graceful Shutdown
// ══════════════════════════════════════════════
const PORT = process.env.PORT || 5000;
let server;

const startServer = async () => {
  try {
    await connectDB();
    const http = require('http');
    const socketIO = require('socket.io');

    const httpServer = http.createServer(app);
    const io = socketIO(httpServer, {
      cors: {
        origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true
      }
    });

    app.set('io', io);

    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (!token) {
          return next(new Error('Auth required'));
        }
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { User } = require('./config/db');
        const user = await User.findById(decoded.id).select('-password').lean();
        if (!user) return next(new Error('User not found'));
        socket.user = user;
        next();
      } catch (err) {
        next(new Error('Auth required'));
      }
    });

    io.on('connection', (socket) => {
      logger.info(`[SOCKET] Client connected: ${socket.id}`);

      socket.on('joinOrder', (orderId) => {
        socket.join(`order_${orderId}`);
        logger.info(`[SOCKET] Client ${socket.id} joined room: order_${orderId}`);
      });

      socket.on('updateLocation', async ({ orderId, lat, lng }) => {
        try {
          if (!socket.user || socket.user.role !== 'delivery') {
            return;
          }
          const { Order } = require('./config/db');
          const order = await Order.findById(orderId);
          if (!order) {
            return;
          }
          if (order.deliveryAgent?.phone !== socket.user.phone) {
            return;
          }
          logger.info(`[SOCKET] Live location stream for order ${orderId}: lat=${lat}, lng=${lng}`);
          // Broadcast location update to everyone in the room (e.g. the tracking customer)
          io.to(`order_${orderId}`).emit('locationUpdated', { lat, lng });
        } catch (err) {
          // Silently return
        }
      });

      socket.on('disconnect', () => {
        logger.info(`[SOCKET] Client disconnected: ${socket.id}`);
      });
    });

    // Resume active order simulations on startup
    const { resumeActiveSimulations } = require('./routes/orders');
    // await resumeActiveSimulations(io); // Disabled automated timer simulation

    server = httpServer.listen(PORT, () => {
      logger.info(`Corior REST API starting in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
      logger.info(`Health check available at http://localhost:${PORT}/health`);
    });
  } catch (err) {
    logger.error(`Failed to start server: ${err.message}`);
    process.exit(1);
  }
};

// ══════════════════════════════════════════════
//  Graceful Shutdown Handler
//  Ensures in-flight requests complete before exit.
//  Critical for zero-downtime deployments (PM2, Docker).
// ══════════════════════════════════════════════
const gracefulShutdown = (signal) => {
  logger.info(`[SHUTDOWN] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(() => {
      logger.info('[SHUTDOWN] All active connections closed. Process exiting cleanly.');
      process.exit(0);
    });

    // Force kill after 10 seconds if connections hang
    setTimeout(() => {
      logger.error('[SHUTDOWN] Forced shutdown after timeout.');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM')); // Docker / PM2 stop
process.on('SIGINT',  () => gracefulShutdown('SIGINT'));  // Ctrl+C

// Handle unhandled promise rejections — prevent crash without logging
process.on('unhandledRejection', (reason, promise) => {
  logger.error(`[CRITICAL] Unhandled Promise Rejection: ${reason}`);
});

// Handle uncaught exceptions — log and exit cleanly
process.on('uncaughtException', (err) => {
  logger.error(`[CRITICAL] Uncaught Exception: ${err.stack || err.message}`);
  gracefulShutdown('uncaughtException');
});

startServer();
