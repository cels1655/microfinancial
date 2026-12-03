const express = require('express');
const router = express.Router();
const db = require('../db/db');
const {
  authenticateToken,
  requireRole,
  requirePermission,
  auditAction
} = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────────────────────
// GET /microloans — List microloans
// Privileged roles: see all loans.
// Employees: filtered to own loans only (backend-enforced, not just frontend).
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', authenticateToken, async (req, res) => {
  try {
    const loans = await db.getMicroloans();

    if (req.user && req.user.role === 'employee') {
      // Employees may only see their own loans — match by employee name or employee_id
      const callerId = String(req.user.sub || req.user.id || '');
      const callerName = (req.user.name || '').toLowerCase();
      const ownLoans = loans.filter(l => {
        const byId = callerId && String(l.employee_id) === callerId;
        const byName = callerName && l.employee_name && l.employee_name.toLowerCase().includes(callerName);
        return byId || byName;
      });
      return res.json({ microloans: ownLoans, count: ownLoans.length });
    }

    res.json({ microloans: loans, count: loans.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /microloans — Submit a new loan / advance request
// All authenticated users may request; employees submit for themselves.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/',
  authenticateToken,
  requirePermission('CREATE_LOAN'),
  auditAction('CREATE_LOAN', req => req.body?.employee_id || 'self'),
  async (req, res) => {
    try {
      const { principal_amount } = req.body;
      if (!principal_amount) {
        return res.status(400).json({ error: 'Principal amount is required.' });
      }

      const payload = {
        ...req.body,
        // Employees can only submit for themselves
        employee: req.user.role === 'employee' ? req.user.name : req.body.employee
      };

      const newLoan = await db.createMicroloan(payload);
      res.status(201).json({ message: 'Microfinance assistance request submitted.', microloan: newLoan });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /microloans/:id/ledger — Loan repayment ledger & payment history
// Privileged roles: see any ledger.
// Employees: may only view ledger for their own loans.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/ledger', authenticateToken, async (req, res) => {
  try {
    const ledger = db.getLoanPaymentHistory(req.params.id);
    if (!ledger) return res.status(404).json({ error: 'Microloan record not found.' });

    // Self-access enforcement for employee role
    if (req.user && req.user.role === 'employee') {
      const callerId = String(req.user.sub || req.user.id || '');
      const callerName = (req.user.name || '').toLowerCase();
      const loan = ledger.loan || ledger;
      const loanEmployeeId = String(loan.employee_id || '');
      const loanEmployeeName = (loan.employee_name || loan.employee || '').toLowerCase();

      const ownsLoan = (callerId && loanEmployeeId === callerId) ||
                       (callerName && loanEmployeeName.includes(callerName));
      if (!ownsLoan) {
        return res.status(403).json({
          error: 'Forbidden. You can only view your own loan ledger.'
        });
      }
    }

    res.json({ ledger });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /microloans/:id/status — Approve or reject loan
// Requires: admin, director only
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/:id/status',
  authenticateToken,
  requirePermission('APPROVE_LOAN'),
  auditAction('APPROVE_LOAN', req => req.params.id),
  async (req, res) => {
    try {
      const { status } = req.body;
      if (!status) return res.status(400).json({ error: 'Status is required.' });

      const approverName = req.user?.name || req.body.approver_name || 'Finance Director';
      const updated = await db.updateMicroloanStatus(req.params.id, status, approverName);
      if (!updated) return res.status(404).json({ error: 'Microloan request not found.' });

      res.json({ message: `Microloan status updated to ${status}.`, microloan: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
