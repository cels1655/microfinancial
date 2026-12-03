const express = require('express');
const router = express.Router();
const db = require('../db/db');
const {
  authenticateToken,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
  auditAction
} = require('../middleware/auth');

// =========================================================================
// 1. PAYROLL COMPUTATION & LIFECYCLE
// =========================================================================
router.get('/quick-view', authenticateToken, (req, res) => {
  try {
    const data = db.getPayrollQuickView(req.query);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/dtr-validation', authenticateToken, requirePermission('REVIEW_PAYROLL'), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const validation = db.getDtrValidationSummary(month);
    res.json(validation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/policy', (req, res) => {
  try {
    const policy = db.getCompanyPayrollPolicy();
    res.json({ policy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/policy', authenticateToken, requireRole(['admin', 'director']), async (req, res) => {
  try {
    const updatedBy = req.user?.name || req.body.updated_by || 'Administrator';
    const policy = await db.updateCompanyPayrollPolicy(req.body, updatedBy);
    res.json({ message: 'Company payroll policy updated successfully.', policy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Allowance Type Configuration & Assignments
router.get('/allowances/types', (req, res) => {
  try {
    res.json({ types: db.getAllowanceTypes() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/allowances/types', authenticateToken, requireRole(['admin', 'officer', 'manager']), async (req, res) => {
  try {
    const newType = await db.createAllowanceType(req.body);
    res.status(201).json({ message: 'Allowance type created successfully.', type: newType });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/allowances/types/:id', authenticateToken, requireRole(['admin', 'officer', 'manager']), async (req, res) => {
  try {
    const updated = await db.updateAllowanceType(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Allowance type not found.' });
    res.json({ message: 'Allowance type updated successfully.', type: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/allowances/employee/:id', (req, res) => {
  try {
    const allowances = db.getEmployeeAllowances(req.params.id);
    res.json({ employee_id: req.params.id, allowances });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/allowances/assign', authenticateToken, requireRole(['admin', 'officer', 'manager']), async (req, res) => {
  try {
    const assignment = await db.assignEmployeeAllowance(req.body);
    res.status(201).json({ message: 'Allowance assigned to employee successfully.', assignment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/allowances/assign/:id', authenticateToken, requireRole(['admin', 'officer', 'manager']), async (req, res) => {
  try {
    const removed = await db.deleteEmployeeAllowance(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Allowance assignment not found.' });
    res.json({ message: 'Allowance assignment removed successfully.', assignment: removed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Loan Payment Ledger & History
router.get('/loans/:id/ledger', authenticateToken, (req, res) => {
  try {
    const ledger = db.getLoanPaymentHistory(req.params.id);
    if (!ledger) return res.status(404).json({ error: 'Loan record not found.' });
    res.json({ ledger });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Claim Batch Reimbursement
router.post('/claims/reimburse', authenticateToken, requireRole(['admin', 'officer', 'director']), async (req, res) => {
  try {
    const { claim_ids, period_name } = req.body;
    if (!Array.isArray(claim_ids) || claim_ids.length === 0) {
      return res.status(400).json({ error: 'claim_ids array is required.' });
    }
    const updated = await db.markClaimsReimbursed(claim_ids, period_name || 'July 2024');
    res.json({ message: `${updated.length} claims marked as reimbursed in payroll.`, claims: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/computation', (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const data = db.getComputationData(month);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/compute', authenticateToken, requirePermission('GENERATE_PAYROLL'), auditAction('GENERATE_PAYROLL', req => req.body?.month || 'unknown'), async (req, res) => {
  try {
    const { month } = req.body;
    const periodName = month || 'July 2024';

    // Enforce pipeline gate: period must be in Approved status before computation
    const periods = await db.getPayrollPeriods();
    const targetPeriod = Array.isArray(periods)
      ? periods.find(p => p.period_name === periodName)
      : null;

    if (targetPeriod && !['Approved', 'Finalized', 'Paid'].includes(targetPeriod.status)) {
      return res.status(403).json({
        error: `Payroll computation requires Finance Director approval first. ` +
               `"${periodName}" is currently "${targetPeriod.status}". ` +
               `Please complete the pipeline: Draft → For Review → Approved.`
      });
    }

    const result = await db.computePayrollMonth(periodName, { user: req.user, ip: req.ip });
    res.json({ message: 'Live cross-module payroll computation executed successfully.', ...result });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, code: err.code });
  }
});

// =========================================================================
// PHASE 9: DATABASE RECORDS, GRANULAR EARNINGS, DEDUCTIONS & ADJUSTMENTS
// =========================================================================
router.get('/records', async (req, res) => {
  try {
    const records = await db.getPayrollRecords(req.query);
    res.json({ count: records.length, records });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/records/:id', async (req, res) => {
  try {
    const record = await db.getPayrollRecordById(req.params.id);
    if (!record) return res.status(404).json({ error: `Payroll record #${req.params.id} not found.` });
    res.json({ record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/records/:id/earnings', async (req, res) => {
  try {
    const earnings = await db.getPayrollRecordEarnings(req.params.id);
    res.json({ payroll_item_id: Number(req.params.id), count: earnings.length, earnings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/records/:id/deductions', async (req, res) => {
  try {
    const deductions = await db.getPayrollRecordDeductions(req.params.id);
    res.json({ payroll_item_id: Number(req.params.id), count: deductions.length, deductions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/historical/:periodName', async (req, res) => {
  try {
    const historical = await db.getHistoricalComputation(req.params.periodName);
    if (!historical) {
      return res.status(404).json({ error: `Historical payroll computation for "${req.params.periodName}" not found.` });
    }
    res.json(historical);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/government-contributions/:periodName', async (req, res) => {
  try {
    const contributions = await db.getGovernmentContributions(req.params.periodName);
    res.json({ period: req.params.periodName, count: contributions.length, contributions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/reimbursements/:periodName', async (req, res) => {
  try {
    const reimbursements = await db.getPayrollReimbursements(req.params.periodName);
    res.json({ period: req.params.periodName, count: reimbursements.length, reimbursements });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/adjustments', async (req, res) => {
  try {
    const adjustments = await db.getPayrollAdjustments(req.query);
    res.json({ count: adjustments.length, adjustments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/adjustments', authenticateToken, requireRole(['admin', 'director', 'officer']), async (req, res) => {
  try {
    const adjustment = await db.createPayrollAdjustment(req.body, req.user);
    res.status(201).json({ message: 'Authorized payroll adjustment recorded successfully.', adjustment });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});


router.get('/periods', async (req, res) => {
  try {
    const periods = await db.getPayrollPeriods();
    res.json(periods);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/period', authenticateToken, requireRole(['admin', 'officer']), async (req, res) => {
  try {
    const result = await db.createPayrollPeriod(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/period/:month/status', authenticateToken, requirePermission('REVIEW_PAYROLL'), auditAction('UPDATE_PAYROLL_STATUS', req => req.params.month), async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Status is required.' });
    }

    // Role permissions (enforcing operational role defaults with admin superuser capability):
    // 1. Preparation & Submit for review: Payroll Officer or Admin
    if (status === 'For Review' && !['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Separation of Duties: Submitting payroll for review requires Payroll Officer authorization.' });
    }

    // 2. Executive approvals & disbursements: Finance Director or Admin
    if (['Approved', 'Finalized', 'Disbursed', 'Paid'].includes(status) && !['admin', 'director'].includes(req.user.role)) {
      return res.status(403).json({ error: `Separation of Duties: Advancing payroll period to '${status}' requires Finance Director approval.` });
    }

    const updated = await db.updatePayrollPeriodStatus(req.params.month, status, req.user?.full_name || req.user?.role_label);
    if (!updated) return res.status(404).json({ error: 'Payroll period not found.' });
    res.json({ message: `Payroll period status advanced to ${status}.`, ...updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/ppa/pending', authenticateToken, (req, res) => {
  try {
    const ppa = db.getPpaPending();
    res.json(ppa);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/period/rollover', authenticateToken, requireRole(['admin', 'director']), (req, res) => {
  try {
    const { month } = req.body;
    const result = db.rolloverPeriod(month || 'July 16–31, 2024');
    if (!result) return res.status(400).json({ error: 'Could not determine next cycle for rollover.' });
    res.json({ message: 'Automated period rollover executed.', ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/employee/:id/status', (req, res) => {
  try {
    const { month, status } = req.body;
    const updated = db.updateEmployeeStatus(month || 'July 2024', req.params.id, status);
    if (!updated) return res.status(404).json({ error: 'Employee item not found.' });
    res.json({ message: 'Employee status updated.', employee: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/employee', authenticateToken, requireRole(['admin', 'manager', 'officer', 'director']), async (req, res) => {
  try {
    const { employee, month } = req.body;
    if (!employee || !employee.first_name || !employee.last_name) {
      return res.status(400).json({ error: 'First name and last name are required.' });
    }
    const created = await db.createEmployee(employee);
    if (month && db.syncPeriodComputation) {
      db.syncPeriodComputation(month, true);
    }
    res.status(201).json({ message: 'Employee registered into master record & payroll.', employee: created });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 2. TIMEKEEPING & ATTENDANCE INTEGRATION
// =========================================================================
router.get('/attendance', async (req, res) => {
  try {
    const attendance = await db.getAttendance();
    res.json({ attendance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/attendance', async (req, res) => {
  try {
    const logged = await db.logAttendance(req.body);
    res.status(201).json({ message: 'Attendance recorded successfully.', log: logged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/attendance/:id/approve', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { status, approver } = req.body;
    const approverName = approver || req.user?.name || 'HR Manager';
    const approved = await db.approveAttendance(req.params.id, status || 'Approved', approverName);
    if (!approved) return res.status(404).json({ error: 'Attendance record not found.' });
    res.json({ message: `Attendance ${status || 'Approved'}. Overtime synced to payroll.`, log: approved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 3. COMPENSATION PLANNING: STRUCTURE, ADJUSTMENTS, ALLOWANCES
// =========================================================================
router.get('/compensation', async (req, res) => {
  try {
    const compensation = await db.getCompensation();
    res.json(compensation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/compensation/adjustments', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const adjustment = await db.createSalaryAdjustment(req.body);
    res.status(201).json({ message: 'Salary adjustment submitted for review.', adjustment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/compensation/adjustments/:id/status', authenticateToken, requireRole(['admin', 'director']), async (req, res) => {
  try {
    const { status, approver } = req.body;
    const approverName = approver || req.user?.name || 'Finance Director';
    const updated = await db.updateSalaryAdjustmentStatus(req.params.id, status, approverName);
    if (!updated) return res.status(404).json({ error: 'Salary adjustment record not found.' });
    res.json({ message: `Salary adjustment updated to ${status}.`, adjustment: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/compensation/allowance/:id', authenticateToken, requireRole(['admin', 'manager', 'officer']), async (req, res) => {
  try {
    const allowanceVal = req.body.allowance !== undefined ? req.body.allowance : req.body.amount;
    const updated = await db.updateAllowance(req.params.id, allowanceVal);
    res.json({ message: 'Employee allowance updated and synced to payroll.', allowance: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 4. CLAIMS & REIMBURSEMENTS
// =========================================================================
router.get('/claims', async (req, res) => {
  try {
    const claims = await db.getClaims();
    res.json({ claims });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/claims', async (req, res) => {
  try {
    const claim = await db.createClaim(req.body);
    res.status(201).json({ message: 'Claim submitted successfully.', claim });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/claims/:id/status', authenticateToken, requireRole(['admin', 'manager', 'officer']), async (req, res) => {
  try {
    const { status, approver } = req.body;
    const approverName = approver || req.user?.name || 'Authorized Approver';
    const updated = await db.updateClaimStatus(req.params.id, status, approverName);
    if (!updated) return res.status(404).json({ error: 'Claim not found.' });
    res.json({
      message: `Claim status changed to ${status}. ${status === 'Approved' ? 'Included in payroll reimbursement.' : ''}`,
      claim: updated
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 5. HMO & BENEFITS ADMINISTRATION
// =========================================================================
router.get('/benefits', async (req, res) => {
  try {
    const benefits = await db.getBenefits();
    res.json({ benefits });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/benefits/enroll', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const enrolled = await db.enrollBenefit(req.body);
    res.status(201).json({ message: 'Employee enrolled in HMO. Deduction active in payroll.', benefit: enrolled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/benefits/:id/status', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await db.updateHMOStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: 'Benefit enrollment record not found.' });
    res.json({ message: `Benefit enrollment status updated to ${status}.`, benefit: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 6. SINGLE PAYSLIP ENDPOINT (Full Cross-Module Advice)
// =========================================================================
router.get('/payslip/:id', (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const payslip = db.getPayslip(req.params.id, month);
    if (!payslip) return res.status(404).json({ error: 'Payslip not found.' });
    res.json({ payslip });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 7. HR ANALYTICS & REPORTING
// =========================================================================
router.get('/dashboard/realtime', (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const data = db.getRealtimeDashboardData(month);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/reports/financial', authenticateToken, requireRole(['admin', 'officer', 'director']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const data = db.getFinancialReportsData(month);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// GOVERNMENT CONTRIBUTIONS & STATUTORY TAX COMPLIANCE ENDPOINTS (PHASE 3)
// =========================================================================

// GET active statutory & tax configuration (rates, brackets, effective dates)
router.get('/compliance/config', authenticateToken, (req, res) => {
  try {
    const config = db.getStatutoryConfig();
    res.json(config);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update statutory & tax configuration (Admin / Director only)
router.put('/compliance/config', authenticateToken, requireRole(['admin', 'director']), async (req, res) => {
  try {
    const adminUser = req.user?.name || req.user?.email || 'Administrator';
    const updated = db.updateStatutoryConfig(req.body, adminUser);
    
    // Add audit log for compliance update
    await db.addAuditLog({
      user_id: req.user?.id || 1,
      user_name: adminUser,
      user_role: req.user?.role || 'admin',
      action: 'UPDATE_STATUTORY_CONFIG',
      entity: 'StatutoryConfig',
      entity_id: updated.version || 'v2025',
      ip_address: req.ip || '127.0.0.1',
      details: {
        effective_date: updated.effective_date,
        version: updated.version,
        notes: req.body.notes || 'Statutory and tax parameters adjusted'
      }
    });

    res.json({ message: 'Statutory and tax configuration updated successfully', config: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET monthly government contributions summary (SSS, PhilHealth, Pag-IBIG, BIR)
router.get('/compliance/summary', authenticateToken, (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const summary = db.getMonthlyContributionsSummary(month);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET annual BIR Form 2316 tax computation records
router.get('/compliance/annual-tax', authenticateToken, requireRole(['admin', 'manager', 'officer', 'director']), (req, res) => {
  try {
    const year = Number(req.query.year) || 2024;
    const records = db.getAnnual2316TaxRecords(year);
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET employee contribution history ledger across all periods
router.get('/compliance/employee/:id/history', authenticateToken, (req, res) => {
  try {
    const requestedId = req.params.id;
    // Scoping: employees can only view their own history
    if (req.user?.role === 'employee' && String(req.user.id) !== String(requestedId)) {
      return res.status(403).json({ error: 'Access denied: You may only view your own contribution history.' });
    }
    const history = db.getEmployeeContributionHistory(requestedId);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/reports/compliance', authenticateToken, requireRole(['admin', 'manager', 'officer', 'director', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const userRole = req.user?.role;
    
    // If the caller is an employee, only return their personal statutory contributions statement!
    if (userRole === 'employee') {
      const userIdentifier = req.user.email || req.user.sub || req.user.id;
      const data = db.getEmployeePersonalComplianceData(userIdentifier, month);
      return res.json(data);
    }

    // For higher roles (admin, manager, officer, director): return full overall company compliance data
    const data = db.getComplianceReportsData(month);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/reports/sss-schedule', authenticateToken, (req, res) => {
  try {
    const data = db.getComplianceReportsData();
    res.json({ schedule: data.official_sss_schedule });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// 13TH-MONTH PAY COMPUTATION & REPORTING (P.D. 851 & TRAIN LAW)
// =========================================================================

// GET all 13th-month records for a calendar year (auto-computes if not yet present)
router.get('/thirteenth-month', authenticateToken, (req, res) => {
  try {
    const year = req.query.year || String(new Date().getFullYear());
    let records = db.get13thMonthRecords(year);
    if (!records || records.length === 0) {
      records = db.compute13thMonthAll(year, 'System (Initial)');
    }
    
    // RBAC: If employee, only return their own record
    if (req.user && req.user.role === 'employee') {
      const userIdentifier = req.user.email || req.user.sub || req.user.id;
      records = records.filter(r => r.employee_id === Number(req.user.id) || r.email === userIdentifier);
    }
    
    res.json({ records, calendar_year: year });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST compute or re-compute 13th month for all or single employee
router.post('/thirteenth-month/compute', authenticateToken, requireRole(['admin', 'director', 'manager']), (req, res) => {
  try {
    const year = req.body.year || String(new Date().getFullYear());
    const employeeId = req.body.employee_id;
    const computedBy = req.user.full_name || req.user.name || 'Administrator';
    
    let result;
    if (employeeId) {
      result = [db.compute13thMonthEmployee(employeeId, year, computedBy)];
    } else {
      result = db.compute13thMonthAll(year, computedBy);
    }
    res.json({ records: result, calendar_year: year });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single employee 13th-month statement
router.get('/thirteenth-month/:id', authenticateToken, (req, res) => {
  try {
    const employeeId = Number(req.params.id);
    const year = req.query.year || String(new Date().getFullYear());

    if (req.user && req.user.role === 'employee' && Number(req.user.id) !== employeeId) {
      return res.status(403).json({ error: 'Access denied: You can only view your own 13th-month statement.' });
    }

    let record = db.get13thMonthEmployee(employeeId, year);
    if (!record) {
      record = db.compute13thMonthEmployee(employeeId, year, 'System');
    }
    res.json({ record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST authorized correction/adjustment to 13th month pay
router.post('/thirteenth-month/adjust', authenticateToken, requireRole(['admin', 'director', 'manager']), (req, res) => {
  try {
    const { employee_id, year, adjustment_amount, reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'Reason is required for 13th-month pay adjustments.' });
    }
    const adjustedBy = req.user.full_name || req.user.name || 'Administrator';
    const record = db.adjust13thMonth(employee_id, year, {
      adjustment_amount: Number(adjustment_amount) || 0,
      reason,
      adjusted_by: adjustedBy
    });
    res.json({ record, message: 'Adjustment successfully applied.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST approve 13th month pay
router.post('/thirteenth-month/approve', authenticateToken, requirePermission('APPROVE_PAYROLL'), auditAction('APPROVE_13TH_MONTH', req => req.body?.employee_id || 'all'), (req, res) => {
  try {
    const { employee_id, year } = req.body;
    const approvedBy = req.user.full_name || req.user.name || 'Finance Director';
    const record = db.approve13thMonth(employee_id, year, approvedBy);
    res.json({ record, message: '13th-month pay approved.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST release 13th month pay
router.post('/thirteenth-month/release', authenticateToken, requirePermission('APPROVE_PAYROLL'), auditAction('RELEASE_13TH_MONTH', req => req.body?.employee_id || 'all'), (req, res) => {
  try {
    const { employee_id, year } = req.body;
    const releasedBy = req.user.full_name || req.user.name || 'Finance Director';
    const record = db.release13thMonth(employee_id, year, releasedBy);
    res.json({ record, message: '13th-month pay marked as released.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// PHASE 7: PAYROLL REPORT ROUTES
// =========================================================================

// A. Payroll Summary Report
router.get('/reports/payroll-summary', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const data = db.getPayrollSummaryReport(month);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// B. Detailed Employee Payroll Report
router.get('/reports/detailed-payroll', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getDetailedPayrollReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// C. Attendance & DTR Report
router.get('/reports/attendance-dtr', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getAttendanceDTRReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// D. Employee Loan Deduction Report
router.get('/reports/loan-deductions', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department,
      status: req.query.status
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getLoanDeductionReport(filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// E. Government Contributions Report
router.get('/reports/government-contributions', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getGovernmentContributionsReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// F. Allowance Breakdown Report
router.get('/reports/allowance-breakdown', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getAllowanceBreakdownReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// G. Reimbursement Report
router.get('/reports/reimbursements', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department,
      status: req.query.status
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getReimbursementReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// H. 13th-Month Pay Report
router.get('/reports/13th-month', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const year = req.query.year || String(new Date().getFullYear());
    let records = db.get13thMonthRecords(year);
    if (req.user && req.user.role === 'employee') {
      records = records.filter(r => r.employee_id === Number(req.user.id));
    }
    if (req.query.department) {
      records = records.filter(r => (r.department || '').toLowerCase().includes(req.query.department.toLowerCase()));
    }
    if (req.query.employee_id) {
      records = records.filter(r => r.employee_id === Number(req.query.employee_id));
    }
    res.json({ year, records });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// I. Payroll Deduction Report
router.get('/reports/payroll-deductions', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), (req, res) => {
  try {
    const month = req.query.month || 'July 2024';
    const filters = {
      employeeId: req.query.employee_id,
      department: req.query.department
    };
    if (req.user && req.user.role === 'employee') {
      filters.employeeId = req.user.id;
    }
    const data = db.getPayrollDeductionReport(month, filters);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// PHASE 8: PAYROLL WORKFLOW ROUTES
// =========================================================================

// List all payroll runs
router.get('/workflow/runs', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer']), (req, res) => {
  try {
    const filters = {};
    if (req.query.period) filters.period = req.query.period;
    if (req.query.status) filters.status = req.query.status;
    res.json(db.getPayrollRuns(filters));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new payroll run
router.post('/workflow/runs', authenticateToken, requireRole(['admin', 'director', 'officer']), (req, res) => {
  try {
    const { period, cutoff } = req.body;
    if (!period) return res.status(400).json({ error: 'period is required' });
    const createdBy = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.createPayrollRun(period, cutoff, createdBy);
    res.status(201).json(run);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get a single payroll run
router.get('/workflow/runs/:id', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer']), (req, res) => {
  try {
    const run = db.getPayrollRun(req.params.id);
    if (!run) return res.status(404).json({ error: 'Payroll run not found' });
    res.json(run);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Advance payroll run workflow (submit / review / approve / reject / finalize / release)
router.post('/workflow/runs/:id/advance', authenticateToken, requirePermission('REVIEW_PAYROLL'), auditAction('ADVANCE_PAYROLL_WORKFLOW', req => req.params.id), (req, res) => {
  try {
    const { action, notes } = req.body;
    if (!action) return res.status(400).json({ error: 'action is required' });
    const by = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.advancePayrollRun(req.params.id, action, by, notes);
    res.json(run);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Generate payslips for a run
router.post('/workflow/runs/:id/payslips', authenticateToken, requireRole(['admin', 'director', 'officer']), (req, res) => {
  try {
    const by = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.generatePayslipsForRun(req.params.id, by);
    res.json(run);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Record payment for a run
router.post('/workflow/runs/:id/payment', authenticateToken, requireRole(['admin', 'director', 'officer']), (req, res) => {
  try {
    const { reference } = req.body;
    const by = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.recordPaymentForRun(req.params.id, reference, by);
    res.json(run);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Authorized adjustment on a finalized/released run
router.post('/workflow/runs/:id/adjust', authenticateToken, requireRole(['admin', 'director']), (req, res) => {
  try {
    const { employee_id, adjustment_data, reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'reason is required for adjustments' });
    const by = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.adjustPayrollRun(req.params.id, employee_id, adjustment_data, reason, by);
    res.json(run);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Reverse a finalized/released run
router.post('/workflow/runs/:id/reverse', authenticateToken, requireRole(['admin', 'director']), (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'reason is required for reversal' });
    const by = req.user ? `${req.user.first_name || ''} ${req.user.last_name || ''}`.trim() || req.user.username : 'System';
    const run = db.reversePayrollRun(req.params.id, reason, by);
    res.json(run);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// =========================================================================
// PHASE 9: DATABASE AND BACKEND INTEGRATION ENDPOINTS
// =========================================================================

// Historical payroll computations
router.get('/backend/historical-computations', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer']), async (req, res) => {
  try {
    const filters = {
      year: req.query.year,
      period: req.query.period,
      department: req.query.department
    };
    const data = await db.getHistoricalPayrollComputations(filters);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.get('/backend/historical-computations/:period', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer']), async (req, res) => {
  try {
    const data = await db.getHistoricalComputation(req.params.period);
    if (!data) return res.status(404).json({ error: `Historical computation for "${req.params.period}" not found.` });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Employee historical payroll records
router.get('/backend/employee-history/:employeeId', authenticateToken, async (req, res) => {
  try {
    const empId = Number(req.params.employeeId);
    // Employee self-access restriction
    if (req.user && req.user.role === 'employee' && req.user.id !== empId) {
      return res.status(403).json({ error: 'Access denied: Employees can only view their own historical payroll records.' });
    }
    const year = req.query.year || '2024';
    const data = await db.getHistoricalPayrollForEmployee(empId, year);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Granular payroll earnings breakdown
router.get('/backend/earnings/:payrollItemId', authenticateToken, async (req, res) => {
  try {
    const data = await db.getPayrollRecordEarnings(req.params.payrollItemId);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Granular payroll deductions breakdown
router.get('/backend/deductions/:payrollItemId', authenticateToken, async (req, res) => {
  try {
    const data = await db.getPayrollRecordDeductions(req.params.payrollItemId);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Employee loan repayment ledger
router.get('/backend/loan-payments', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer', 'employee']), async (req, res) => {
  try {
    const filters = {
      employee_id: req.query.employee_id,
      loan_id: req.query.loan_id,
      period: req.query.period
    };
    if (req.user && req.user.role === 'employee') {
      filters.employee_id = req.user.id;
    }
    const data = await db.getEmployeeLoanPayments(filters);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Statutory contribution rates
router.get('/backend/contribution-rates', authenticateToken, (req, res) => {
  try {
    const { agency, year } = req.query;
    const data = db.getContributionRates(agency, year);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/backend/contribution-rates/:agency', authenticateToken, requirePermission('CONFIGURE_CONTRIBUTION_RATES'), (req, res) => {
  try {
    const updated = db.updateContributionRates(req.params.agency, req.body, req.user);
    res.json({ message: `Contribution rate schedule for ${req.params.agency} updated.`, data: updated });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// Company payroll policies
router.get('/backend/policies', authenticateToken, (req, res) => {
  try {
    const policy = db.getPayrollPolicies();
    res.json(policy);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/backend/policies', authenticateToken, requirePermission('MANAGE_PAYROLL_POLICIES'), (req, res) => {
  try {
    const updated = db.updatePayrollPolicies(req.body, req.user);
    res.json({ message: 'Company payroll policies updated.', data: updated });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// Post-finalization adjustments
router.get('/backend/adjustments', authenticateToken, requireRole(['admin', 'director', 'manager', 'officer']), async (req, res) => {
  try {
    const filters = {
      employee_id: req.query.employee_id,
      period: req.query.period,
      status: req.query.status
    };
    const data = await db.getPayrollAdjustments(filters);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/backend/adjustments', authenticateToken, requirePermission('PROCESS_PAYROLL_ADJUSTMENTS'), async (req, res) => {
  try {
    const adjustment = await db.createPayrollAdjustment(req.body, req.user);
    res.status(201).json({ message: 'Authorized payroll adjustment logged and applied.', data: adjustment });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

const { buildXlsxBuffer } = require('../utils/xlsxBuilder');

// ─────────────────────────────────────────────────────────────────────────────
// Phase 13: Native .xlsx, Bank Credit File, & Batch Payslip Exports
// ─────────────────────────────────────────────────────────────────────────────

function sanitizeFilenamePart(str) {
  return String(str || 'Period').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

router.get('/export/xlsx', authenticateToken, requirePermission('GENERATE_REPORTS'), async (req, res) => {
  try {
    const period = req.query.period || 'July 2024';
    const report = db.getFinancialReportsData(period);
    const emps = report.employees || [];
    const totals = report.totals || {};

    const sumCol = (fn) => emps.reduce((s, e) => s + Number(fn(e) || 0), 0);

    const summaryRows = [
      { metric: 'Payroll Period', value: report.period },
      { metric: 'Payout Date', value: report.payout_date || 'N/A' },
      { metric: 'Period Status', value: report.status || 'Draft' },
      { metric: 'Active Headcount', value: emps.length },
      { metric: 'Total Basic Pay', amount: totals.basic_salaries || 0 },
      { metric: 'Total Overtime Pay', amount: totals.overtime || 0 },
      { metric: 'Total Allowances', amount: totals.allowances || 0 },
      { metric: 'Total Reimbursements', amount: totals.reimbursements || 0 },
      { metric: 'Total Gross Payroll', amount: totals.gross || 0, __isTotal: true },
      { metric: 'Total Deductions', amount: totals.deductions || 0 },
      { metric: 'Total Net Disbursement', amount: totals.net || 0, __isTotal: true }
    ];

    const registerRows = emps.map(e => ({
      code: e.employee_code || `EMP-${e.id}`,
      name: `${e.last_name || ''}, ${e.first_name || ''}`.trim(),
      department: e.department || 'General',
      position: e.position || '',
      basic: Number(e.basic_pay || 0),
      ot: Number(e.ot_pay || 0),
      allowances: Number(e.allowances || 0),
      reimb: Number(e.reimbursements || 0),
      gross: Number(e.gross_pay || 0),
      sss: Number(e.sss_ee || 0),
      philhealth: Number(e.philhealth_ee || 0),
      pagibig: Number(e.pagibig_ee || 0),
      tax: Number(e.bir_tax || 0),
      loans: Number(e.microloan_deduction || 0),
      tardiness: Number(e.tardiness_deduction || 0),
      deductions: Number(e.total_deductions || 0),
      net: Number(e.net_pay || 0)
    }));
    registerRows.push({
      code: 'TOTAL',
      name: `${emps.length} Employee(s)`,
      department: '',
      position: '',
      basic: sumCol(e => e.basic_pay),
      ot: sumCol(e => e.ot_pay),
      allowances: sumCol(e => e.allowances),
      reimb: sumCol(e => e.reimbursements),
      gross: sumCol(e => e.gross_pay),
      sss: sumCol(e => e.sss_ee),
      philhealth: sumCol(e => e.philhealth_ee),
      pagibig: sumCol(e => e.pagibig_ee),
      tax: sumCol(e => e.bir_tax),
      loans: sumCol(e => e.microloan_deduction),
      tardiness: sumCol(e => e.tardiness_deduction),
      deductions: sumCol(e => e.total_deductions),
      net: sumCol(e => e.net_pay),
      __isTotal: true
    });

    const statutoryRows = emps.map(e => {
      const sssEe = Number(e.sss_ee || 0);
      const sssEr = Number(e.sss_er || 0);
      const phEe = Number(e.philhealth_ee || 0);
      const phEr = Number(e.philhealth_er || 0);
      const piEe = Number(e.pagibig_ee || 0);
      const piEr = Number(e.pagibig_er || 0);
      const tax = Number(e.bir_tax || 0);
      return {
        code: e.employee_code || `EMP-${e.id}`,
        name: `${e.last_name || ''}, ${e.first_name || ''}`.trim(),
        sss_ee: sssEe,
        sss_er: sssEr,
        ph_ee: phEe,
        ph_er: phEr,
        pi_ee: piEe,
        pi_er: piEr,
        bir_tax: tax,
        total_ee: sssEe + phEe + piEe + tax,
        total_er: sssEr + phEr + piEr
      };
    });
    statutoryRows.push({
      code: 'TOTAL',
      name: `${emps.length} Employee(s)`,
      sss_ee: sumCol(e => e.sss_ee),
      sss_er: sumCol(e => e.sss_er),
      ph_ee: sumCol(e => e.philhealth_ee),
      ph_er: sumCol(e => e.philhealth_er),
      pi_ee: sumCol(e => e.pagibig_ee),
      pi_er: sumCol(e => e.pagibig_er),
      bir_tax: sumCol(e => e.bir_tax),
      total_ee: sumCol(e => Number(e.sss_ee || 0) + Number(e.philhealth_ee || 0) + Number(e.pagibig_ee || 0) + Number(e.bir_tax || 0)),
      total_er: sumCol(e => Number(e.sss_er || 0) + Number(e.philhealth_er || 0) + Number(e.pagibig_er || 0)),
      __isTotal: true
    });

    const xlsxBuffer = buildXlsxBuffer([
      {
        name: 'Payroll Summary',
        title: `MMS Payroll Summary — ${report.period}`,
        columns: [
          { header: 'Metric', key: 'metric', width: 28, type: 'string' },
          { header: 'Details', key: 'value', width: 24, type: 'string' },
          { header: 'Amount (PHP)', key: 'amount', width: 20, type: 'currency' }
        ],
        rows: summaryRows
      },
      {
        name: 'Employee Register',
        title: `Employee Payroll Register — ${report.period}`,
        columns: [
          { header: 'Emp Code', key: 'code', width: 14, type: 'string' },
          { header: 'Employee Name', key: 'name', width: 26, type: 'string' },
          { header: 'Department', key: 'department', width: 18, type: 'string' },
          { header: 'Position', key: 'position', width: 22, type: 'string' },
          { header: 'Basic Pay', key: 'basic', width: 15, type: 'currency' },
          { header: 'Overtime', key: 'ot', width: 14, type: 'currency' },
          { header: 'Allowances', key: 'allowances', width: 14, type: 'currency' },
          { header: 'Reimbursements', key: 'reimb', width: 16, type: 'currency' },
          { header: 'Gross Pay', key: 'gross', width: 16, type: 'currency' },
          { header: 'SSS (EE)', key: 'sss', width: 13, type: 'currency' },
          { header: 'PhilHealth (EE)', key: 'philhealth', width: 15, type: 'currency' },
          { header: 'Pag-IBIG (EE)', key: 'pagibig', width: 14, type: 'currency' },
          { header: 'BIR Tax', key: 'tax', width: 13, type: 'currency' },
          { header: 'Loans', key: 'loans', width: 13, type: 'currency' },
          { header: 'Tardiness', key: 'tardiness', width: 13, type: 'currency' },
          { header: 'Total Deductions', key: 'deductions', width: 16, type: 'currency' },
          { header: 'Net Pay', key: 'net', width: 16, type: 'currency' }
        ],
        rows: registerRows
      },
      {
        name: 'Statutory Schedule',
        title: `Statutory Remittance Schedule — ${report.period}`,
        columns: [
          { header: 'Emp Code', key: 'code', width: 14, type: 'string' },
          { header: 'Employee Name', key: 'name', width: 26, type: 'string' },
          { header: 'SSS EE', key: 'sss_ee', width: 14, type: 'currency' },
          { header: 'SSS ER', key: 'sss_er', width: 14, type: 'currency' },
          { header: 'PhilHealth EE', key: 'ph_ee', width: 15, type: 'currency' },
          { header: 'PhilHealth ER', key: 'ph_er', width: 15, type: 'currency' },
          { header: 'Pag-IBIG EE', key: 'pi_ee', width: 14, type: 'currency' },
          { header: 'Pag-IBIG ER', key: 'pi_er', width: 14, type: 'currency' },
          { header: 'BIR Tax', key: 'bir_tax', width: 14, type: 'currency' },
          { header: 'Total EE', key: 'total_ee', width: 15, type: 'currency' },
          { header: 'Total ER', key: 'total_er', width: 15, type: 'currency' }
        ],
        rows: statutoryRows
      }
    ]);

    db.addAuditLog({
      action: 'XLSX_WORKBOOK_EXPORTED',
      entity: 'PayrollExport',
      entity_id: period,
      user_name: req.user?.name || 'System User',
      user_role: req.user?.role || 'officer',
      details: { period, employees_count: emps.length }
    }).catch(() => {});

    const filename = `MMS_Payroll_Register_${sanitizeFilenamePart(period)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(xlsxBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export/bank-file', authenticateToken, requireRole(['admin', 'officer', 'director']), async (req, res) => {
  try {
    const period = req.query.period || 'July 2024';
    const format = String(req.query.format || 'generic').toLowerCase();
    const report = db.getFinancialReportsData(period);
    const masterEmps = await db.getEmployees();
    const bankById = new Map(masterEmps.map(e => [e.id, e.plain_bank_account || '0000-0000-0000']));

    const emps = (report.employees || []).filter(e => Number(e.net_pay || 0) > 0);
    const batchRef = `MMS-${sanitizeFilenamePart(period).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const valueDate = report.payout_date || new Date().toISOString().split('T')[0];

    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    let headers;
    let rows;

    if (format === 'bdo') {
      headers = ['Record Type', 'Account Number', 'Account Name', 'Amount', 'Currency', 'Batch Reference', 'Remarks'];
      rows = emps.map(e => [
        'D',
        String(bankById.get(e.id) || '').replace(/\D/g, '') || '000000000000',
        `${e.last_name}, ${e.first_name}`,
        Number(e.net_pay || 0).toFixed(2),
        'PHP',
        batchRef,
        `PAYROLL ${period}`
      ]);
    } else if (format === 'bpi') {
      headers = ['Employee ID', 'Account Number', 'Employee Name', 'Credit Amount', 'Value Date', 'Remarks'];
      rows = emps.map(e => [
        e.employee_code || `EMP-${e.id}`,
        String(bankById.get(e.id) || '').replace(/\D/g, '') || '0000000000',
        `${e.first_name} ${e.last_name}`,
        Number(e.net_pay || 0).toFixed(2),
        valueDate,
        `BPI Payroll Credit - ${period}`
      ]);
    } else if (format === 'unionbank') {
      headers = ['Employee Code', 'Beneficiary Name', 'Account Number', 'Bank Code', 'Amount', 'Currency', 'Particulars'];
      rows = emps.map(e => [
        e.employee_code || `EMP-${e.id}`,
        `${e.first_name} ${e.last_name}`,
        String(bankById.get(e.id) || '').replace(/\D/g, '') || '000000000000',
        'UBP',
        Number(e.net_pay || 0).toFixed(2),
        'PHP',
        `Payroll ${period}`
      ]);
    } else {
      headers = ['Batch Reference', 'Value Date', 'Employee Code', 'Employee Name', 'Bank Account', 'Net Pay', 'Currency', 'Remarks'];
      rows = emps.map(e => [
        batchRef,
        valueDate,
        e.employee_code || `EMP-${e.id}`,
        `${e.last_name}, ${e.first_name}`,
        bankById.get(e.id) || '0000-0000-0000',
        Number(e.net_pay || 0).toFixed(2),
        'PHP',
        `Salary Credit (${period})`
      ]);
    }

    const totalNet = emps.reduce((s, e) => s + Number(e.net_pay || 0), 0);
    const trailer = ['TRAILER', `COUNT=${emps.length}`, `TOTAL=${totalNet.toFixed(2)}`, `BATCH=${batchRef}`];
    const csvContent = '\uFEFF' + [
      headers.map(csvEscape).join(','),
      ...rows.map(r => r.map(csvEscape).join(',')),
      trailer.map(csvEscape).join(',')
    ].join('\r\n');

    db.addAuditLog({
      action: 'BANK_CREDIT_FILE_EXPORTED',
      entity: 'BankDisbursement',
      entity_id: batchRef,
      user_name: req.user?.name || 'System User',
      user_role: req.user?.role || 'officer',
      details: { period, format, count: emps.length, total_net: totalNet }
    }).catch(() => {});

    const filename = `MMS_Bank_Credit_${format.toUpperCase()}_${sanitizeFilenamePart(period)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export/batch-payslips', authenticateToken, requirePermission('GENERATE_REPORTS'), async (req, res) => {
  try {
    const period = req.query.period || 'July 2024';
    const report = db.getFinancialReportsData(period);
    const emps = report.employees || [];

    const payslips = emps.map(e => {
      const regHours = Number(e.regular_hours ?? e.hours_worked ?? 80);
      const regOtHours = Number(e.ot_hours ?? 0);
      const nightDiffHours = Number(e.night_diff_hours ?? 0);
      const basicPay = Number(e.basic_pay || 0);
      const otPay = Number(e.ot_pay || 0);
      const nightDiffPay = Number(e.night_diff_pay || 0);
      const allowances = Number(e.allowances || 0);
      const reimbursements = Number(e.reimbursements || 0);

      return {
        employee_id: e.id,
        employee_code: e.employee_code || `EMP-${e.id}`,
        employee_name: `${e.last_name || ''}, ${e.first_name || ''}`.trim(),
        position: e.position || '',
        department: e.department || 'General',
        period: report.period,
        payout_date: report.payout_date,
        hours: {
          regular: regHours,
          reg_ot: regOtHours,
          spl_hol: Number(e.spl_hol_hours || 0),
          rdot: Number(e.rdot_hours || 0),
          leg_hol: Number(e.leg_hol_hours || 0),
          lhot: Number(e.lhot_hours || 0),
          hourly_allow: Number(e.hourly_allow_hours || 0),
          night_diff: nightDiffHours,
          shrdot: Number(e.shrdot_hours || 0),
          shot: Number(e.shot_hours || 0),
          lhrdot: Number(e.lhrdot_hours || 0)
        },
        earnings: {
          regular: basicPay,
          reg_ot: otPay,
          spl_hol: Number(e.spl_hol_pay || 0),
          rdot: Number(e.rdot_pay || 0),
          leg_hol: Number(e.leg_hol_pay || 0),
          lhot: Number(e.lhot_pay || 0),
          hourly_allow: allowances + reimbursements,
          night_diff: nightDiffPay,
          shrdot: Number(e.shrdot_pay || 0),
          shot: Number(e.shot_pay || 0),
          lhrdot: Number(e.lhrdot_pay || 0)
        },
        deductions: {
          tardiness: Number(e.tardiness_deduction || 0),
          philhealth: Number(e.philhealth_ee || 0),
          pagibig: Number(e.pagibig_ee || 0),
          sss: Number(e.sss_ee || 0),
          pagibig_loan: Number(e.pagibig_loan_deduction || 0),
          sss_loan: Number(e.sss_loan_deduction || 0),
          others: Number(e.bir_tax || 0) + Number(e.hmo_deduction || 0),
          atd: Number(e.microloan_deduction || 0)
        },
        gross_pay: Number(e.gross_pay || 0),
        total_deductions: Number(e.total_deductions || 0),
        net_pay: Number(e.net_pay || 0)
      };
    });

    res.json({
      period: report.period,
      payout_date: report.payout_date,
      status: report.status,
      count: payslips.length,
      payslips
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
