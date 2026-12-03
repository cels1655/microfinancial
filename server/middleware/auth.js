const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'mms_super_secure_jwt_secret_2026_aes256_compliant';

// ─────────────────────────────────────────────────────────────────────────────
// Phase 10: Fine-grained RBAC Permission Matrix
// Maps permission keys → roles that hold them
// ─────────────────────────────────────────────────────────────────────────────
const PERMISSION_MAP = {
  // ── Payroll Administration ──────────────────────────────────────────────
  MANAGE_PAYROLL_POLICIES:      ['admin', 'officer'],
  CONFIGURE_CONTRIBUTION_RATES: ['admin', 'officer'],
  MANAGE_ALLOWANCES:            ['admin', 'manager', 'officer'],
  REVIEW_PAYROLL:               ['admin', 'officer', 'director'],
  GENERATE_PAYROLL:             ['admin', 'officer'],
  GENERATE_REPORTS:             ['admin', 'officer', 'director', 'manager'],
  PROCESS_PAYROLL_ADJUSTMENTS:  ['admin', 'officer', 'director'],

  // ── Approver / Management ───────────────────────────────────────────────
  APPROVE_PAYROLL:              ['admin', 'director'],
  REJECT_PAYROLL:               ['admin', 'director'],
  VIEW_PAYROLL_REPORTS:         ['admin', 'officer', 'director', 'manager'],

  // ── Employee Self-Service (own data only) ───────────────────────────────
  VIEW_OWN_PAYSLIP:             ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_PAYROLL_HISTORY:     ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_DEDUCTIONS:          ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_CONTRIBUTIONS:       ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_LOAN_DEDUCTIONS:     ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_BENEFITS:            ['admin', 'officer', 'director', 'manager', 'employee'],

  // ── Employee Management ─────────────────────────────────────────────────
  VIEW_ALL_EMPLOYEES:           ['admin', 'manager', 'officer', 'director'],
  CREATE_EMPLOYEE:              ['admin', 'manager', 'officer'],
  UPDATE_EMPLOYEE:              ['admin', 'manager'],
  DELETE_EMPLOYEE:              ['admin'],
  VIEW_EMPLOYEE_DETAILS:        ['admin', 'manager', 'officer', 'director'],
  VIEW_EMPLOYEE_BIR:            ['admin', 'officer', 'director'],

  // ── Loans ───────────────────────────────────────────────────────────────
  VIEW_ALL_LOANS:               ['admin', 'manager', 'officer', 'director'],
  VIEW_OWN_LOANS:               ['admin', 'manager', 'officer', 'director', 'employee'],
  CREATE_LOAN:                  ['admin', 'manager', 'employee'],
  APPROVE_LOAN:                 ['admin', 'director'],
  VIEW_LOAN_LEDGER:             ['admin', 'manager', 'officer', 'director'],

  // ── Audit Logs ──────────────────────────────────────────────────────────
  VIEW_AUDIT_LOGS:              ['admin', 'director'],
  VIEW_OWN_AUDIT_TRAIL:         ['admin', 'manager', 'officer', 'director', 'employee'],

  // ── System / Settings ───────────────────────────────────────────────────
  MANAGE_USERS:                 ['admin'],
  VIEW_SECURITY_CENTER:         ['admin', 'director'],
  OFFBOARD_EMPLOYEE:            ['admin', 'manager', 'officer', 'director'],
};

/**
 * Verifies a Bearer JWT token.
 * Header-based role fallback (x-user-role) is strictly disabled unless BOTH:
 *   - NODE_ENV !== 'production'
 *   - ALLOW_DEV_HEADER_AUTH === 'true'
 *   - No Authorization Bearer token was supplied
 * Invalid or expired Bearer tokens ALWAYS return 403.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  const allowHeaderFallback =
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_DEV_HEADER_AUTH === 'true';

  if (!token) {
    if (allowHeaderFallback && req.headers['x-user-role']) {
      req.user = {
        role: req.headers['x-user-role'],
        name: req.headers['x-user-name'] || 'System User',
        id: req.headers['x-user-id'] || null
      };
      return next();
    }
    return res.status(401).json({ error: 'Access token required. OAuth 2.0 / Bearer scheme.' });
  }

  jwt.verify(
    token,
    JWT_SECRET,
    {
      issuer: 'https://mms.microfinancial.internal',
      audience: 'mms-hr-payroll-client'
    },
    (err, user) => {
      if (err) {
        return res.status(403).json({ error: 'Invalid or expired JWT token.' });
      }
      req.user = user;
      next();
    }
  );
}

/**
 * Middleware: Requires the caller to have one of the allowedRoles.
 * admin always passes. 'all' in the array opens the route to everyone authenticated.
 */
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    if (req.user.role === 'admin' || allowedRoles.includes('all') || allowedRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      error: `Access forbidden. Role "${req.user.role}" is not authorized. Required: ${allowedRoles.join(', ')}.`
    });
  };
}

/**
 * Middleware: Requires the caller to hold a specific named permission from PERMISSION_MAP.
 * Usage: requirePermission('APPROVE_PAYROLL')
 */
function requirePermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    const allowed = PERMISSION_MAP[permissionKey];
    if (!allowed) {
      // Unknown permission key — deny by default (fail-safe)
      return res.status(403).json({ error: `Unknown permission: ${permissionKey}.` });
    }
    if (allowed.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      error: `Permission denied. "${permissionKey}" requires one of: ${allowed.join(', ')}. Your role: ${req.user.role}.`,
      permission: permissionKey,
      required_roles: allowed,
      your_role: req.user.role
    });
  };
}

/**
 * Middleware: Allows the request only if the caller is accessing THEIR OWN resource,
 * OR if the caller has one of the allowedRoles (privileged access).
 *
 * @param {Function} getResourceOwnerId - Function that extracts the resource owner's
 *   employee/user id from req. E.g. req => req.params.id or req => req.query.employee_id
 * @param {string[]} allowedRoles - Roles that may bypass the ownership check.
 */
function requireOwnerOrRole(getResourceOwnerId, allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
    // Admin always passes
    if (req.user.role === 'admin') return next();

    // Privileged roles bypass ownership check
    if (allowedRoles.includes(req.user.role)) return next();

    // For employees (or other non-privileged): must own the resource
    const resourceOwnerId = getResourceOwnerId(req);
    const callerId = String(req.user.sub || req.user.id || '');

    if (callerId && String(resourceOwnerId) === callerId) {
      return next();
    }

    return res.status(403).json({
      error: 'Forbidden. You can only access your own records.',
      your_id: callerId,
      requested_id: String(resourceOwnerId)
    });
  };
}

/**
 * Middleware: Logs a named audit event AFTER the route handler responds.
 * Does NOT block the response — fires asynchronously.
 *
 * @param {string} action - Audit action key (e.g. 'VIEW_PAYSLIP', 'APPROVE_PAYROLL')
 * @param {Function} getEntityId - Optional fn(req) => entityId string
 */
function auditAction(action, getEntityId = null) {
  return (req, res, next) => {
    // Capture the original res.json to intercept successful responses
    const originalJson = res.json.bind(res);
    res.json = function (data) {
      // Fire audit log after response
      setImmediate(() => {
        try {
          const db = require('../db/db');
          db.addAuditLog({
            action,
            entity: action.split('_').pop(),
            entity_id: getEntityId ? String(getEntityId(req)) : (req.params?.id || 'N/A'),
            user_name: req.user?.name || req.user?.email || 'Unknown',
            user_role: req.user?.role || 'unknown',
            ip_address: req.ip || req.connection?.remoteAddress || '127.0.0.1',
            details: `${req.method} ${req.originalUrl} — HTTP ${res.statusCode}`
          }).catch(() => {});
        } catch (_) {}
      });
      return originalJson(data);
    };
    next();
  };
}

/**
 * Checks whether a role has a named permission (synchronous, for internal use).
 */
function roleHasPermission(role, permissionKey) {
  if (role === 'admin') return true;
  const allowed = PERMISSION_MAP[permissionKey];
  return Array.isArray(allowed) && allowed.includes(role);
}

module.exports = {
  authenticateToken,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
  auditAction,
  roleHasPermission,
  PERMISSION_MAP,
  JWT_SECRET
};
