/**
 * Production HTTP Security Middleware (zero external dependencies)
 * Provides OWASP security headers, IP-based rate limiting, and CORS origin validation.
 */

const KNOWN_DEV_JWT_SECRET = 'mms_super_secure_jwt_secret_2026_aes256_compliant';
const KNOWN_DEV_AES_KEY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

/**
 * Validates that production deployments do not run with weak or default dev secrets.
 * Throws in NODE_ENV=production; logs a warning in development.
 */
function validateProductionSecurityConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const issues = [];

  const jwtSecret = process.env.JWT_SECRET || '';
  if (!jwtSecret || jwtSecret === KNOWN_DEV_JWT_SECRET || jwtSecret.length < 32) {
    issues.push('JWT_SECRET must be set to a unique secret of at least 32 characters (not the dev default).');
  }

  const aesKey = process.env.AES_SECRET_KEY || '';
  if (!aesKey || aesKey === KNOWN_DEV_AES_KEY || aesKey.length < 32) {
    issues.push('AES_SECRET_KEY must be set to a unique 256-bit key of at least 32 characters (not the dev default).');
  }

  if (isProd && !process.env.ALLOWED_ORIGINS) {
    issues.push('ALLOWED_ORIGINS should be explicitly configured in production (comma-separated origins).');
  }

  if (issues.length > 0) {
    if (isProd) {
      throw new Error(`FATAL PRODUCTION SECURITY MISCONFIGURATION:\n - ${issues.join('\n - ')}`);
    } else {
      console.warn(`⚠️  Security Config Notice (development mode):\n - ${issues.join('\n - ')}`);
    }
  }
}

/**
 * Sets hardened OWASP HTTP security headers on every response.
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'"
  );

  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}

/**
 * Builds a CORS origin validator using ALLOWED_ORIGINS in production,
 * or localhost dev origins when ALLOWED_ORIGINS is not set in non-production.
 */
function buildCorsOriginValidator() {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const devDefaults = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5000',
    'http://127.0.0.1:5000',
    'http://localhost:4173'
  ];

  const allowedSet = new Set(configured.length > 0 ? configured : (process.env.NODE_ENV === 'production' ? [] : devDefaults));

  return function corsOrigin(origin, callback) {
    // Allow non-browser / same-origin requests with no Origin header
    if (!origin) return callback(null, true);
    if (allowedSet.has(origin)) return callback(null, true);
    return callback(new Error(`CORS origin "${origin}" is not allowed.`));
  };
}

/**
 * Lightweight in-memory fixed-window rate limiter per client IP.
 */
function createRateLimiter({ windowMs = 60_000, max = 120, keyPrefix = 'api', message = 'Too many requests. Please try again later.' } = {}) {
  const hits = new Map();

  // Periodic cleanup of expired entries
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits.entries()) {
      if (entry.resetAt <= now) hits.delete(k);
    }
  }, Math.max(windowMs, 30_000));
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  return function rateLimiter(req, res, next) {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: message,
        retry_after_seconds: retryAfterSec
      });
    }

    next();
  };
}

module.exports = {
  KNOWN_DEV_JWT_SECRET,
  KNOWN_DEV_AES_KEY,
  validateProductionSecurityConfig,
  securityHeaders,
  buildCorsOriginValidator,
  createRateLimiter
};
