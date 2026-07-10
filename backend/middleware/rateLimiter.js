const rateLimit = require('express-rate-limit');

const isDev = process.env.NODE_ENV === 'development';

/**
 * Login / Register Rate Limiter
 * Max 10 attempts per 15 minutes per IP.
 * After 10 failed attempts the IP is locked out for 15 minutes.
 * This makes brute-force password attacks computationally infeasible.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDev ? 1000 : 10,
  message: {
    message: 'Too many login attempts from this IP. Please try again after 15 minutes.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,   // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,     // Disable deprecated X-RateLimit-* headers
  skipSuccessfulRequests: false,
  handler: (req, res, next, options) => {
    console.warn(`[SECURITY] Rate limit exceeded: ${req.ip} on ${req.originalUrl} at ${new Date().toISOString()}`);
    res.status(options.statusCode).json(options.message);
  }
});

/**
 * General API Rate Limiter
 * Max 200 requests per 15 minutes per IP.
 * Protects against DDoS and automated scraping.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDev ? 10000 : 200,
  message: {
    message: 'Too many requests from this IP. Please slow down.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    console.warn(`[SECURITY] API rate limit exceeded: ${req.ip} on ${req.originalUrl} at ${new Date().toISOString()}`);
    res.status(options.statusCode).json(options.message);
  }
});

/**
 * Strict Upload Rate Limiter
 * Max 20 uploads per hour per IP to prevent storage abuse.
 */
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: isDev ? 1000 : 20,
  message: {
    message: 'Too many file uploads from this IP. Please try again later.',
    retryAfter: '1 hour'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    console.warn(`[SECURITY] Upload rate limit exceeded: ${req.ip} at ${new Date().toISOString()}`);
    res.status(options.statusCode).json(options.message);
  }
});

/**
 * Search Rate Limiter
 * Max 120 requests per minute per IP to protect intensive search queries from DoS.
 */
const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: isDev ? 5000 : 120,
  message: {
    message: 'Too many search requests from this IP. Please wait a moment.',
    retryAfter: '1 minute'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    console.warn(`[SECURITY] Search rate limit exceeded: ${req.ip} on ${req.originalUrl} at ${new Date().toISOString()}`);
    res.status(options.statusCode).json(options.message);
  }
});

module.exports = { loginLimiter, apiLimiter, uploadLimiter, searchLimiter };
