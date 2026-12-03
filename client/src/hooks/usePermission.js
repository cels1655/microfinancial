/**
 * Phase 10: RBAC React Hooks
 *
 * Thin wrappers around AuthContext for declarative permission checks in components.
 *
 * Usage:
 *   const { can, isEmployee, role } = usePermission();
 *   if (can('APPROVE_PAYROLL')) { ... }
 */

import { useAuth } from '../context/AuthContext';
import {
  hasPermission,
  canPerformAction,
  hasModuleAccess,
  isPrivilegedRole,
  canAccessOtherEmployees,
  getRoleLabel,
  getRolePermissionSummary,
  ROLES
} from '../utils/rbac';

/**
 * Core permission hook.
 * Returns:
 * - role          : current user's role string
 * - isAdmin       : true if admin
 * - isEmployee    : true if employee
 * - isPrivileged  : true if admin/manager/officer/director
 * - roleLabel     : human-readable role label
 * - can(perm)     : checks a named PERMISSIONS key
 * - canDo(action) : checks an ACTION_CAPABILITIES key
 * - canAccess(mod): checks MODULE_PERMISSIONS
 * - canSeeOthers  : true if can view other employees' data
 * - permSummary() : full permission summary object
 */
export function usePermission() {
  const { user } = useAuth();
  const role = user?.role || null;

  return {
    role,
    user,
    isAdmin:        role === ROLES.ADMIN,
    isManager:      role === ROLES.MANAGER,
    isOfficer:      role === ROLES.OFFICER,
    isDirector:     role === ROLES.DIRECTOR,
    isEmployee:     role === ROLES.EMPLOYEE,
    isPrivileged:   isPrivilegedRole(role),
    roleLabel:      getRoleLabel(role),
    canSeeOthers:   canAccessOtherEmployees(role),

    /** Check a named permission key (Phase 10 PERMISSIONS map) */
    can: (permKey) => hasPermission(role, permKey),

    /** Check a workflow/CRUD action key (ACTION_CAPABILITIES map) */
    canDo: (actionKey) => canPerformAction(role, actionKey),

    /** Check sidebar module access */
    canAccess: (moduleId) => hasModuleAccess(role, moduleId),

    /** Full permission summary (for settings/security center) */
    permSummary: () => getRolePermissionSummary(role),

    /**
     * Returns true if the current user may access the target employee's record.
     * Privileged roles always return true; employee role only returns true if
     * targetId matches their own user/employee ID.
     */
    canAccessEmployee: (targetId) => {
      if (isPrivilegedRole(role)) return true;
      const callerId = String(user?.sub || user?.id || '');
      return callerId ? String(targetId) === callerId : false;
    }
  };
}

/**
 * Convenience hook for a single permission check.
 * Returns true/false.
 *
 * Usage: const canApprove = useHasPermission('APPROVE_PAYROLL');
 */
export function useHasPermission(permKey) {
  const { can } = usePermission();
  return can(permKey);
}

/**
 * Convenience hook for a single action capability check.
 * Returns true/false.
 *
 * Usage: const canSubmit = useCanDo('SUBMIT_FOR_REVIEW');
 */
export function useCanDo(actionKey) {
  const { canDo } = usePermission();
  return canDo(actionKey);
}
