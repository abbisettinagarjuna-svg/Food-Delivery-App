const AppError = require('../utils/appError');
const logger = require('../config/logger');

module.exports = (err, req, res, next) => {
  // Log all errors for auditing
  logger.error(`[ERROR] IP: ${req.ip} | ${req.method} ${req.originalUrl} | ${err.stack || err.message || err}`);

  // Preserve specific express body parser and CORS checks
  if (err.message && err.message.startsWith('CORS:')) {
    return res.status(403).json({ message: 'Cross-origin request blocked.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request payload is too large.' });
  }

  // Handle specific DB / JWT / Validation errors
  let error = { ...err };
  error.message = err.message;
  error.name = err.name;
  error.code = err.code;

  // MongoDB CastError (Invalid ID format)
  if (error.name === 'CastError') {
    const message = `Invalid ${error.path}: ${error.value}.`;
    error = new AppError(message, 400);
  }

  // MongoDB Duplicate Key (code 11000)
  if (error.code === 11000) {
    const field = error.keyValue ? Object.keys(error.keyValue)[0] : 'field';
    const message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.`;
    error = new AppError(message, 409);
  }

  // Mongoose Validation
  if (error.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(el => ({
      field: el.path,
      message: el.message
    }));
    const message = `Validation failed: ${errors.map(e => `${e.field}: ${e.message}`).join(', ')}`;
    return res.status(400).json({ message, errors });
  }

  // Zod Validation (if thrown outside validate middleware)
  if (error.name === 'ZodError') {
    const errors = err.issues.map(el => ({
      field: el.path.join('.'),
      message: el.message
    }));
    const message = `Validation failed: ${errors.map(e => `${e.field}: ${e.message}`).join(', ')}`;
    return res.status(400).json({ message, errors });
  }

  // JWT Errors
  if (error.name === 'JsonWebTokenError') {
    error = new AppError('Invalid token. Please log in again.', 401);
  }
  if (error.name === 'TokenExpiredError') {
    error = new AppError('Your token has expired. Please log in again.', 401);
  }

  error.statusCode = error.statusCode || 500;
  error.status = error.status || 'error';

  // Log critical 500 errors
  if (error.statusCode === 500) {
    logger.error('[CRITICAL UNHANDLED ERROR]:', err);
  }

  // Send Response
  if (error.isOperational) {
    return res.status(error.statusCode).json({
      message: error.message
    });
  }

  // Unknown or generic 500 errors
  return res.status(500).json({
    message: 'Something went wrong. Please try again later.'
  });
};
