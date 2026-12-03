const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { maskString } = require('../utils/crypto');
const {
  authenticateToken,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
  auditAction
} = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────────────────────
// GET /employees — List all employees
// Requires: admin, manager, officer, director
// Employees may only retrieve their own record (see GET /:id)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/',
  authenticateToken,
  requirePermission('VIEW_ALL_EMPLOYEES'),
  async (req, res) => {
    try {
      const employees = await db.getEmployees();
      const formatted = employees.map(emp => ({
        ...emp,
        masked_bank_account: maskString(emp.plain_bank_account || '00000000', 4),
        masked_tin: maskString(emp.plain_tin || '000000000', 3)
      }));
      res.json({ employees: formatted, count: formatted.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /employees/:id — Get single employee
// Privileged roles (admin, manager, officer, director) may fetch any employee.
// Employees may only fetch their own record.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id',
  authenticateToken,
  requireOwnerOrRole(req => req.params.id, ['manager', 'officer', 'director']),
  async (req, res) => {
    try {
      const emp = await db.getEmployeeById(req.params.id);
      if (!emp) return res.status(404).json({ error: 'Employee not found' });

      // For own-record (employee role), mask sensitive fields
      const isPrivileged = ['admin', 'manager', 'officer', 'director'].includes(req.user?.role);
      res.json({
        employee: {
          ...emp,
          masked_bank_account: maskString(emp.plain_bank_account, 4),
          masked_tin: maskString(emp.plain_tin, 3),
          // Fully mask TIN for non-privileged (self-service) view
          plain_bank_account: isPrivileged ? emp.plain_bank_account : undefined,
          plain_tin: isPrivileged ? emp.plain_tin : undefined
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /employees — Create employee
// Requires: admin, manager, officer
// ─────────────────────────────────────────────────────────────────────────────
router.post('/',
  authenticateToken,
  requirePermission('CREATE_EMPLOYEE'),
  auditAction('CREATE_EMPLOYEE', req => req.body?.email || 'new'),
  async (req, res) => {
    try {
      const { first_name, last_name, email } = req.body;
      if (!first_name || !last_name || !email) {
        return res.status(400).json({ error: 'First name, last name, and email are required.' });
      }
      const newEmp = await db.createEmployee(req.body);
      res.status(201).json({ message: 'Employee created successfully with AES-256 protection.', employee: newEmp });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PUT /employees/:id — Update employee
// Requires: admin, manager
// ─────────────────────────────────────────────────────────────────────────────
router.put('/:id',
  authenticateToken,
  requirePermission('UPDATE_EMPLOYEE'),
  auditAction('UPDATE_EMPLOYEE', req => req.params.id),
  async (req, res) => {
    try {
      const updated = await db.updateEmployee(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Employee not found.' });
      res.json({ message: 'Employee updated successfully.', employee: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /employees/:id — Delete employee
// Requires: admin only
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id',
  authenticateToken,
  requirePermission('DELETE_EMPLOYEE'),
  auditAction('DELETE_EMPLOYEE', req => req.params.id),
  async (req, res) => {
    try {
      const success = await db.deleteEmployee(req.params.id);
      if (!success) return res.status(404).json({ error: 'Employee not found.' });
      res.json({ message: 'Employee record removed.' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /employees/:id/final-pay — Preview final pay / backpay
// Privileged roles may compute for any employee. Employees may compute own.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/final-pay',
  authenticateToken,
  requireOwnerOrRole(req => req.params.id, ['manager', 'officer', 'director']),
  (req, res) => {
    try {
      const { separation_date, reason, unused_leave_days } = req.query;
      const finalPay = db.computeFinalPay(req.params.id, {
        separation_date,
        reason,
        unused_leave_days: unused_leave_days !== undefined ? Number(unused_leave_days) : undefined
      });
      if (!finalPay) return res.status(404).json({ error: 'Employee not found for final pay calculation.' });
      res.json(finalPay);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /employees/:id/offboard — Execute offboarding & backpay settlement
// Requires: admin, manager, officer, director
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/offboard',
  authenticateToken,
  requirePermission('OFFBOARD_EMPLOYEE'),
  auditAction('OFFBOARD_EMPLOYEE', req => req.params.id),
  (req, res) => {
    try {
      const { separation_date, reason, unused_leave_days } = req.body;
      const record = db.offboardEmployee(req.params.id, {
        separation_date,
        reason,
        unused_leave_days: unused_leave_days !== undefined ? Number(unused_leave_days) : undefined
      });
      if (!record) return res.status(404).json({ error: 'Failed to process employee offboarding.' });
      res.json({
        message: `Employee ${record.employee_name} successfully offboarded. Backpay settlement recorded.`,
        offboarding_record: record
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /employees/:id/bir-2316 — Generate BIR Form 2316
// Privileged roles only (admin, officer, director) for any employee.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/bir-2316',
  authenticateToken,
  requirePermission('VIEW_EMPLOYEE_BIR'),
  auditAction('VIEW_EMPLOYEE_BIR', req => req.params.id),
  (req, res) => {
    try {
      const cert = db.generateBIR2316(req.params.id);
      if (!cert) return res.status(404).json({ error: 'Employee not found for BIR Form 2316 generation.' });
      res.json(cert);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
