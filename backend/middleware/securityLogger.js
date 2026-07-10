/**
 * Security Audit Logger Middleware
 *
 * Logs all incoming requests with IP, method, URL, user-agent.
 * Detects and flags suspicious patterns such as:
 *  - SQL/NoSQL injection attempts in URL or body
 *  - XSS payloads in request data
 *  - Suspicious user agents (scanners, crawlers)
 *  - Attempts to access sensitive paths
 */
const logger = require('../config/logger');

// Patterns that indicate malicious intent
const SUSPICIOUS_URL_PATTERNS = [
  /(\$where|\$gt|\$lt|\$ne|\$in|\$or|\$and|\$regex|\$exists)/i, // MongoDB injection
  /(union|select|insert|drop|delete|update|exec|xp_)/i,         // SQL injection
  /(<script|javascript:|onerror=|onload=|alert\()/i,             // XSS
  /(\.\.\/|\.\.\\|%2e%2e)/i,                                     // Path traversal
  /(\/etc\/passwd|\/etc\/shadow|\/proc\/)/i,                     // Linux path probing
  /(cmd=|shell=|exec=|eval\()/i,                                 // Remote code execution
];

const SUSPICIOUS_AGENTS = [
  /sqlmap/i, /nikto/i, /nmap/i, /masscan/i, /zgrab/i,
  /python-requests/i, /curl\/7/i, /libwww-perl/i,
  /scrapy/i, /wget/i, /dirbuster/i, /gobuster/i
];

const SENSITIVE_PATHS = [
  '/.env', '/config', '/etc/passwd', '/.git',
  '/wp-admin', '/phpinfo', '/admin.php', '/shell'
];

const securityLogger = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.get('user-agent') || 'unknown';
  const method = req.method;
  const url = req.originalUrl;
  const timestamp = new Date().toISOString();

  // Build a string representation of request data for pattern scanning
  const requestData = JSON.stringify({
    url,
    query: req.query,
    body: req.body || {}
  });

  let isSuspicious = false;
  let suspicionReason = [];

  // Check URL / body for injection patterns
  const decodedUrl = decodeURIComponent(url);
  for (const pattern of SUSPICIOUS_URL_PATTERNS) {
    if (pattern.test(requestData) || pattern.test(decodedUrl) || pattern.test(url)) {
      isSuspicious = true;
      suspicionReason.push(`Injection pattern detected: ${pattern}`);
      break;
    }
  }

  // Check for suspicious user agents
  for (const agentPattern of SUSPICIOUS_AGENTS) {
    if (agentPattern.test(userAgent)) {
      isSuspicious = true;
      suspicionReason.push(`Suspicious user agent: ${userAgent}`);
      break;
    }
  }

  // Check for probing of sensitive paths
  for (const sensitivePath of SENSITIVE_PATHS) {
    if (url.toLowerCase().includes(sensitivePath)) {
      isSuspicious = true;
      suspicionReason.push(`Sensitive path probing: ${url}`);
      break;
    }
  }

  // Log suspicious requests prominently
  if (isSuspicious) {
    logger.error(
      `[SECURITY ALERT] IP: ${ip} | ${method} ${url} | Agent: ${userAgent} | Reason: ${suspicionReason.join('; ')}`
    );
  } else {
    // Standard access log (only for non-static assets to reduce noise)
    if (!url.startsWith('/uploads/')) {
      logger.info(`[ACCESS] IP: ${ip} | ${method} ${url}`);
    }
  }

  // Attach security info to request for downstream use
  req.securityContext = { ip, isSuspicious, suspicionReason };

  next();
};

module.exports = securityLogger;
