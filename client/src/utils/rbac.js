/**
 * Role-Based Access Control (RBAC) & CRUD Permission Matrix
 * Phase 10 — Enhanced with fine-grained permission keys matching backend PERMISSION_MAP.
 *
 * Roles:
 * - admin:    System Administrator (Full 100% CRUD — IT superuser)
 * - manager:  HR Manager (People, attendance, claims, benefits enrollment)
 * - officer:  Payroll Officer (Payroll calc, payslips, tax/statutory, compliance)
 * - director: Finance Director (Executive approvals, budget, disbursements)
 * - employee: Employee Self-Service (Own payslips, attendance, claims, benefits only)
 *
 * IMPORTANT: Frontend RBAC controls UI rendering only.
 * All sensitive data access is ALSO enforced server-side via backend PERMISSION_MAP.
 * Never rely solely on hidden buttons — the backend rejects unauthorized calls.
 */

export const ROLES = {
  ADMIN:    'admin',
  MANAGER:  'manager',
  OFFICER:  'officer',
  DIRECTOR: 'director',
  EMPLOYEE: 'employee'
};

// ─────────────────────────────────────────────────────────────────────────────
// Phase 10: Fine-grained permission keys (mirrors server/middleware/auth.js)
// ─────────────────────────────────────────────────────────────────────────────
export const PERMISSIONS = {
  // Payroll Administration
  MANAGE_PAYROLL_POLICIES:      ['admin', 'officer'],
  CONFIGURE_CONTRIBUTION_RATES: ['admin', 'officer'],
  MANAGE_ALLOWANCES:            ['admin', 'manager', 'officer'],
  REVIEW_PAYROLL:               ['admin', 'officer', 'director'],
  GENERATE_PAYROLL:             ['admin', 'officer'],
  GENERATE_REPORTS:             ['admin', 'officer', 'director', 'manager'],
  PROCESS_PAYROLL_ADJUSTMENTS:  ['admin', 'officer', 'director'],

  // Approver / Management
  APPROVE_PAYROLL:              ['admin', 'director'],
  REJECT_PAYROLL:               ['admin', 'director'],
  VIEW_PAYROLL_REPORTS:         ['admin', 'officer', 'director', 'manager'],

  // Employee Self-Service (own data only — backend enforces the "own" restriction)
  VIEW_OWN_PAYSLIP:             ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_PAYROLL_HISTORY:     ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_DEDUCTIONS:          ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_CONTRIBUTIONS:       ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_LOAN_DEDUCTIONS:     ['admin', 'officer', 'director', 'manager', 'employee'],
  VIEW_OWN_BENEFITS:            ['admin', 'officer', 'director', 'manager', 'employee'],

  // Employee Management
  VIEW_ALL_EMPLOYEES:           ['admin', 'manager', 'officer', 'director'],
  CREATE_EMPLOYEE:              ['admin', 'manager', 'officer'],
  UPDATE_EMPLOYEE:              ['admin', 'manager'],
  DELETE_EMPLOYEE:              ['admin'],
  VIEW_EMPLOYEE_DETAILS:        ['admin', 'manager', 'officer', 'director'],
  VIEW_EMPLOYEE_BIR:            ['admin', 'officer', 'director'],

  // Loans
  VIEW_ALL_LOANS:               ['admin', 'manager', 'officer', 'director'],
  VIEW_OWN_LOANS:               ['admin', 'manager', 'officer', 'director', 'employee'],
  CREATE_LOAN:                  ['admin', 'manager', 'employee'],
  APPROVE_LOAN:                 ['admin', 'director'],
  VIEW_LOAN_LEDGER:             ['admin', 'manager', 'officer', 'director'],

  // Audit Logs
  VIEW_AUDIT_LOGS:              ['admin', 'director'],
  VIEW_OWN_AUDIT_TRAIL:         ['admin', 'manager', 'officer', 'director', 'employee'],

  // System / Settings
  MANAGE_USERS:                 ['admin'],
  VIEW_SECURITY_CENTER:         ['admin', 'director'],
  OFFBOARD_EMPLOYEE:            ['admin', 'manager', 'officer', 'director'],
};

// ─────────────────────────────────────────────────────────────────────────────
// Module accessibility map (controls Sidebar rendering)
// ─────────────────────────────────────────────────────────────────────────────
export const MODULE_PERMISSIONS = {
  // Payroll Management
  payroll_computation:   ['admin', 'officer', 'director'],
  timekeeping:           ['admin', 'manager', 'officer', 'employee'],
  payslips:              ['admin', 'officer', 'employee'],

  // Compensation Planning
  salary_structure:      ['admin', 'manager', 'director'],
  allowances:            ['admin', 'manager', 'officer'],
  salary_adjustment:     ['admin', 'manager', 'director'],

  // Claims & Reimbursement
  claim_filing:          ['admin', 'employee'],
  claim_verification:    ['admin', 'manager', 'officer'],
  reimbursement:         ['admin', 'officer', 'director'],
  microloans:            ['admin', 'manager', 'officer', 'director', 'employee'],

  // HMO & Benefits Administration
  benefits_enrollment:   ['admin', 'manager'],
  hmo_contribution:      ['admin', 'officer', 'director'],
  benefits_monitoring:   ['admin', 'manager', 'employee'],

  // HR Analytics Dashboard
  realtime_dashboard:    ['admin', 'manager', 'officer', 'director'],
  financial_reporting:   ['admin', 'manager', 'officer', 'director', 'employee'],
  government_compliance: ['admin', 'manager', 'officer', 'director', 'employee'],

  // System Administration & Self-Service
  audit_logs:            ['admin', 'director'],
  settings:              ['admin', 'manager', 'officer', 'director', 'employee']
};

// Default landing module per role
export const DEFAULT_MODULE_PER_ROLE = {
  admin:    'payroll_computation',
  manager:  'timekeeping',
  officer:  'payroll_computation',
  director: 'payroll_computation',
  employee: 'payslips'
};

// ─────────────────────────────────────────────────────────────────────────────
// Workflow action capabilities (SoD gates)
// ─────────────────────────────────────────────────────────────────────────────
export const STRICT_SOD_ACTIONS = [
  'SUBMIT_FOR_REVIEW',
  'APPROVE_PAYROLL',
  'FINALIZE_AND_LOCK',
  'DISBURSE_PAYROLL'
];

export const ACTION_CAPABILITIES = {
  // Payroll Computation Actions
  COMPUTE_PAYROLL:            ['admin', 'officer', 'director'],
  SUBMIT_FOR_REVIEW:          ['admin', 'officer'],
  APPROVE_PAYROLL:            ['admin', 'director'],
  FINALIZE_AND_LOCK:          ['admin', 'director'],
  DISBURSE_PAYROLL:           ['admin', 'director'],

  // Timekeeping Actions
  APPROVE_OVERTIME:           ['admin', 'manager'],
  LOG_ATTENDANCE_ANY:         ['admin', 'manager'],
  LOG_ATTENDANCE_SELF:        ['admin', 'manager', 'officer', 'director', 'employee'],

  // Compensation Actions
  EDIT_ALLOWANCES:            ['admin', 'manager', 'officer'],
  PROPOSE_SALARY_ADJUSTMENT:  ['admin', 'manager'],
  APPROVE_SALARY_ADJUSTMENT:  ['admin', 'director'],

  // Claims & Reimbursement Actions
  FILE_CLAIM_ANY:             ['admin', 'manager'],
  FILE_CLAIM_SELF:            ['admin', 'manager', 'officer', 'director', 'employee'],
  VERIFY_CLAIM:               ['admin', 'manager', 'officer'],
  DISBURSE_REIMBURSEMENT:     ['admin', 'director', 'officer'],
  REQUEST_MICROLOAN:          ['admin', 'manager', 'employee'],
  APPROVE_MICROLOAN:          ['admin', 'director'],

  // HMO & Benefits Actions
  ENROLL_BENEFIT_MEMBER:      ['admin', 'manager'],
  MANAGE_HMO_MATRIX:          ['admin', 'officer'],
  TOGGLE_CARD_STATUS:         ['admin', 'manager'],

  // Reporting Actions
  EXPORT_FINANCIAL_LEDGER:         ['admin', 'officer', 'director'],
  EXPORT_GOVERNMENT_COMPLIANCE:    ['admin', 'manager', 'officer', 'director', 'employee'],

  // Phase 10 — Payroll policy & configuration actions
  EDIT_PAYROLL_POLICIES:      ['admin', 'officer'],
  EDIT_CONTRIBUTION_RATES:    ['admin', 'officer'],
  PROCESS_ADJUSTMENT:         ['admin', 'officer', 'director'],

  // Employee Lifecycle & Offboarding Actions
  ENROLL_EMPLOYEE:            ['admin', 'manager', 'officer', 'director'],
  OFFBOARD_EMPLOYEE:          ['admin', 'manager', 'officer', 'director']
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Check module-level sidebar access
// ─────────────────────────────────────────────────────────────────────────────
export function hasModuleAccess(role, moduleId) {
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  const allowed = MODULE_PERMISSIONS[moduleId];
  return Array.isArray(allowed) && allowed.includes(role);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Check named fine-grained permission (Phase 10)
// ─────────────────────────────────────────────────────────────────────────────
export function hasPermission(role, permissionKey) {
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  const allowed = PERMISSIONS[permissionKey];
  return Array.isArray(allowed) && allowed.includes(role);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Check workflow action capability (SoD-aware)
// ─────────────────────────────────────────────────────────────────────────────
export function canPerformAction(role, actionKey) {
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  const allowed = ACTION_CAPABILITIES[actionKey];
  return Array.isArray(allowed) && allowed.includes(role);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Returns the default module for the role
// ─────────────────────────────────────────────────────────────────────────────
export function getDefaultModule(role) {
  return DEFAULT_MODULE_PER_ROLE[role] || 'payroll_computation';
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Returns array of accessible module IDs for the role
// ─────────────────────────────────────────────────────────────────────────────
export function getAllowedModules(role) {
  if (!role) return [];
  if (role === ROLES.ADMIN) return Object.keys(MODULE_PERMISSIONS);
  return Object.keys(MODULE_PERMISSIONS).filter(m => MODULE_PERMISSIONS[m].includes(role));
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Returns whether a role is a privileged (non-employee) role
// ─────────────────────────────────────────────────────────────────────────────
export function isPrivilegedRole(role) {
  return ['admin', 'manager', 'officer', 'director'].includes(role);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Returns whether a role can access another employee's data
// (Used by components to decide whether to show cross-employee selectors)
// ─────────────────────────────────────────────────────────────────────────────
export function canAccessOtherEmployees(role) {
  return isPrivilegedRole(role);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Human-readable role label
// ─────────────────────────────────────────────────────────────────────────────
export function getRoleLabel(role) {
  const labels = {
    admin:    'System Administrator',
    manager:  'HR Manager',
    officer:  'Payroll Officer',
    director: 'Finance Director',
    employee: 'Employee'
  };
  return labels[role] || role;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: Returns the full permission summary for a role (for security center)
// ─────────────────────────────────────────────────────────────────────────────
export function getRolePermissionSummary(role) {
  if (!role) return {};
  const granted = {};
  const denied = {};
  for (const [key, roles] of Object.entries(PERMISSIONS)) {
    if (roles.includes(role) || role === ROLES.ADMIN) {
      granted[key] = true;
    } else {
      denied[key] = false;
    }
  }
  return { role, granted, denied, grantedCount: Object.keys(granted).length, deniedCount: Object.keys(denied).length };
}
