const jwt = require('jsonwebtoken');
const { User } = require('../config/db');

/**
 * Authentication Middleware
 *
 * Validates the JWT Bearer token on every protected route.
 * Security hardening:
 *  - Checks token from Authorization header OR HttpOnly cookies (accessToken)
 *  - Distinguishes between expired tokens and tampered tokens
 *  - Blocks suspended (isBlocked) accounts immediately
 *  - Never leaks internal error details to the client
 */
const auth = async (req, res, next) => {
  try {
    // 1. Ensure JWT_SECRET is configured
    if (!process.env.JWT_SECRET) {
      console.error('[SECURITY] FATAL: JWT_SECRET is not set in environment variables!');
      return res.status(500).json({ message: 'Server configuration error.' });
    }

    // 2. Extract token from Authorization header or HttpOnly cookie
    let token = null;
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const tokenValue = authHeader.split(' ')[1];
      if (tokenValue !== 'cookie-auth-active') {
        token = tokenValue;
      }
    }

    if (!token && req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    // Reject obviously malformed tokens early
    if (token.length < 10) {
      return res.status(401).json({ message: 'Access denied. Invalid token format.' });
    }

    // 3. Verify the token signature and expiry
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Session expired. Please log in again.' });
      }
      if (jwtErr.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Invalid token. Please log in again.' });
      }
      return res.status(401).json({ message: 'Token verification failed.' });
    }

    // 4. Validate that the user still exists in the database
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Access denied. User not found.' });
    }

    // 5. Block suspended accounts
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been suspended by the administrator.' });
    }

    // 6. Attach user to request for downstream handlers
    req.user = user;
    next();
  } catch (err) {
    console.error('[AUTH] Middleware error:', err.message);
    res.status(500).json({ message: 'An internal error occurred.' });
  }
};

/**
 * Role Verification Middleware Helper
 */
auth.checkRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. You do not have the required permissions.' });
    }
    next();
  };
};

module.exports = auth;
