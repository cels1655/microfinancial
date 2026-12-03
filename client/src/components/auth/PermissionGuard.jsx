/**
 * Phase 10: RBAC Permission Guard Components
 *
 * These components enforce frontend rendering access control based on the user's
 * role and named permission keys. They are a UI convenience layer only.
 *
 * IMPORTANT: Backend routes enforce the same permissions server-side.
 * Never treat these components as the sole security boundary.
 */

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { hasPermission, canPerformAction, hasModuleAccess } from '../../utils/rbac';
import { ShieldX } from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// <PermissionGuard permission="APPROVE_PAYROLL" fallback={<p>No access</p>}>
//   <ApproveButton />
// </PermissionGuard>
//
// Renders children only if user.role holds the named permission.
// Renders `fallback` (default: null) otherwise.
// ─────────────────────────────────────────────────────────────────────────────
export function PermissionGuard({ permission, fallback = null, children }) {
  const { user } = useAuth();
  if (hasPermission(user?.role, permission)) {
    return <>{children}</>;
  }
  return <>{fallback}</>;
}

// ─────────────────────────────────────────────────────────────────────────────
// <ActionGuard action="SUBMIT_FOR_REVIEW">
//   <SubmitButton />
// </ActionGuard>
//
// Renders children only if the user can perform the named workflow action.
// ─────────────────────────────────────────────────────────────────────────────
export function ActionGuard({ action, fallback = null, children }) {
  const { user } = useAuth();
  if (canPerformAction(user?.role, action)) {
    return <>{children}</>;
  }
  return <>{fallback}</>;
}

// ─────────────────────────────────────────────────────────────────────────────
// <RoleGuard roles={['admin', 'director']}>
//   <SensitivePanel />
// </RoleGuard>
//
// Renders children only if user.role is in the allowed list.
// ─────────────────────────────────────────────────────────────────────────────
export function RoleGuard({ roles, fallback = null, children }) {
  const { user } = useAuth();
  if (!user?.role) return <>{fallback}</>;
  if (roles.includes(user.role) || user.role === 'admin') {
    return <>{children}</>;
  }
  return <>{fallback}</>;
}

// ─────────────────────────────────────────────────────────────────────────────
// <ModuleGuard module="payroll_computation">
//   <PayrollComputationView />
// </ModuleGuard>
//
// Renders children only if user has access to the named sidebar module.
// Shows a full-panel "Access Restricted" message if denied.
// ─────────────────────────────────────────────────────────────────────────────
export function ModuleGuard({ module: moduleId, children }) {
  const { user } = useAuth();
  if (hasModuleAccess(user?.role, moduleId)) {
    return <>{children}</>;
  }
  return (
    <div className="flex flex-col items-center justify-center h-full py-24 text-center px-6">
      <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
        <ShieldX className="w-8 h-8 text-red-500" />
      </div>
      <h2 className="text-xl font-semibold text-gray-800 mb-2">Access Restricted</h2>
      <p className="text-gray-500 max-w-sm">
        Your role <span className="font-medium text-gray-700">({user?.role || 'unknown'})</span> does not
        have permission to access this module. Contact your system administrator if you need access.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// <EmployeeOnly employeeId={targetId}>
//   <PersonalRecords />
// </EmployeeOnly>
//
// For employee role: renders only if targetId matches the logged-in user's id.
// For privileged roles: always renders.
// ─────────────────────────────────────────────────────────────────────────────
export function EmployeeOnly({ employeeId, fallback = null, children }) {
  const { user, isPrivileged } = useAuth();
  if (isPrivileged) return <>{children}</>;
  const callerId = String(user?.sub || user?.id || '');
  if (callerId && String(employeeId) === callerId) {
    return <>{children}</>;
  }
  return <>{fallback}</>;
}

// ─────────────────────────────────────────────────────────────────────────────
// <PrivilegedOnly fallback={<SelfServiceView />}>
//   <AllEmployeesView />
// </PrivilegedOnly>
//
// Renders children for admin/manager/officer/director; fallback for employee.
// ─────────────────────────────────────────────────────────────────────────────
export function PrivilegedOnly({ fallback = null, children }) {
  const { isPrivileged } = useAuth();
  return isPrivileged ? <>{children}</> : <>{fallback}</>;
}
