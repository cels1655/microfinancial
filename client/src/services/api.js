const rawApiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE_URL = rawApiUrl ? `${rawApiUrl}/api` : '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('mms_access_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

export function dispatchTaskRefresh() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mms:refresh-tasks'));
  }
}

async function safeJson(res) {
  try {
    const text = await res.text();
    if (!text || !text.trim()) {
      return res.ok ? { success: true } : { error: `Server returned empty response (${res.status} ${res.statusText})` };
    }
    return JSON.parse(text);
  } catch (err) {
    return { error: `Failed to parse response: ${err.message}` };
  }
}

async function requestWithRefresh(url, options) {
  try {
    const res = await fetch(url, options);
    const data = await safeJson(res);
    if (!data?.error) {
      dispatchTaskRefresh();
    }
    return data;
  } catch (netErr) {
    console.warn('Network request failed:', netErr.message);
    return { error: `Network connection failed: ${netErr.message}` };
  }
}

async function fetchSafe(url, options = {}) {
  try {
    const res = await fetch(url, options);
    return await safeJson(res);
  } catch (err) {
    console.warn('Request failed:', err.message);
    return { error: `Network error: ${err.message}` };
  }
}

export const api = {
  // Auth
  async getPersonas() {
    return fetchSafe(`${BASE_URL}/auth/personas`);
  },

  async login(payload) {
    return fetchSafe(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  async verify2FALogin(payload) {
    return fetchSafe(`${BASE_URL}/auth/login/2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  async get2FAStatus() {
    return fetchSafe(`${BASE_URL}/auth/2fa/status`, { headers: getAuthHeaders() });
  },

  async setup2FA() {
    return fetchSafe(`${BASE_URL}/auth/2fa/setup`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
  },

  async activate2FA(secret, totp_code) {
    return fetchSafe(`${BASE_URL}/auth/2fa/activate`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ secret, totp_code })
    });
  },

  async disable2FA() {
    return fetchSafe(`${BASE_URL}/auth/2fa/disable`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
  },

  async updateProfile(data) {
    return requestWithRefresh(`${BASE_URL}/auth/profile`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },

  async changePassword(data) {
    return requestWithRefresh(`${BASE_URL}/auth/password`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },

  // Employees Master CRUD
  async getEmployees() {
    const res = await fetch(`${BASE_URL}/employees`, { headers: getAuthHeaders() });
    return res.json();
  },
  async getEmployeeById(id) {
    const res = await fetch(`${BASE_URL}/employees/${id}`, { headers: getAuthHeaders() });
    return res.json();
  },
  async createEmployee(data) {
    return requestWithRefresh(`${BASE_URL}/employees`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async updateEmployee(id, data) {
    return requestWithRefresh(`${BASE_URL}/employees/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async deleteEmployee(id) {
    return requestWithRefresh(`${BASE_URL}/employees/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
  },

  // Payroll Computation & Lifecycle
  async getPayrollPeriods() {
    return fetchSafe(`${BASE_URL}/payroll/periods`, { headers: getAuthHeaders() });
  },
  async createPayrollPeriod(periodData) {
    return requestWithRefresh(`${BASE_URL}/payroll/period`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(periodData)
    });
  },
  async getPayrollComputation(month = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/computation?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
  },
  async getPayrollQuickView(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return fetchSafe(`${BASE_URL}/payroll/quick-view?${qs}`, {
      headers: getAuthHeaders()
    });
  },
  async getDtrValidation(month = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/dtr-validation?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
  },
  async getPayrollPolicy() {
    return fetchSafe(`${BASE_URL}/payroll/policy`, {
      headers: getAuthHeaders()
    });
  },
  async updatePayrollPolicy(policyData) {
    return requestWithRefresh(`${BASE_URL}/payroll/policy`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(policyData)
    });
  },
  async getAllowanceTypes() {
    return fetchSafe(`${BASE_URL}/payroll/allowances/types`, {
      headers: getAuthHeaders()
    });
  },
  async createAllowanceType(typeData) {
    return requestWithRefresh(`${BASE_URL}/payroll/allowances/types`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(typeData)
    });
  },
  async updateAllowanceType(id, typeData) {
    return requestWithRefresh(`${BASE_URL}/payroll/allowances/types/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(typeData)
    });
  },
  async getEmployeeAllowances(employeeId) {
    return fetchSafe(`${BASE_URL}/payroll/allowances/employee/${encodeURIComponent(employeeId)}`, {
      headers: getAuthHeaders()
    });
  },
  async assignEmployeeAllowance(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/allowances/assign`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async deleteEmployeeAllowance(id) {
    return requestWithRefresh(`${BASE_URL}/payroll/allowances/assign/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
  },
  async getLoanLedger(loanId) {
    return fetchSafe(`${BASE_URL}/payroll/loans/${encodeURIComponent(loanId)}/ledger`, {
      headers: getAuthHeaders()
    });
  },
  async reimburseClaims(claimIds, periodName = 'July 2024') {
    return requestWithRefresh(`${BASE_URL}/payroll/claims/reimburse`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ claim_ids: claimIds, period_name: periodName })
    });
  },
  async computePayrollMonth(month = 'July 2024') {
    return requestWithRefresh(`${BASE_URL}/payroll/compute`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ month })
    });
  },
  async updatePayrollPeriodStatus(month = 'July 2024', status) {
    return requestWithRefresh(`${BASE_URL}/payroll/period/${encodeURIComponent(month)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status })
    });
  },
  async updateEmployeePayrollStatus(employeeId, status, month = 'July 2024') {
    return requestWithRefresh(`${BASE_URL}/payroll/employee/${employeeId}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, month })
    });
  },
  async addEmployeeToPayroll(employee, month = 'July 2024') {
    return requestWithRefresh(`${BASE_URL}/payroll/employee`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ employee, month })
    });
  },
  async getPayslip(employeeId, month = 'July 2024') {
    const res = await fetch(`${BASE_URL}/payroll/payslip/${employeeId}?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },

  // Timekeeping & Attendance Integration
  async getAttendance() {
    const res = await fetch(`${BASE_URL}/payroll/attendance`, { headers: getAuthHeaders() });
    return res.json();
  },
  async logAttendance(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/attendance`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async approveAttendance(id, status = 'Approved', approver) {
    return requestWithRefresh(`${BASE_URL}/payroll/attendance/${id}/approve`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, approver })
    });
  },

  // Compensation Planning & Adjustments
  async getCompensation() {
    const res = await fetch(`${BASE_URL}/payroll/compensation`, { headers: getAuthHeaders() });
    return res.json();
  },
  async updateAllowance(id, data) {
    return requestWithRefresh(`${BASE_URL}/payroll/compensation/allowance/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async createSalaryAdjustment(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/compensation/adjustments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async updateSalaryAdjustmentStatus(id, status, approver) {
    return requestWithRefresh(`${BASE_URL}/payroll/compensation/adjustments/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, approver })
    });
  },

  // Claims & Reimbursement
  async getClaims() {
    const res = await fetch(`${BASE_URL}/payroll/claims`, { headers: getAuthHeaders() });
    return res.json();
  },
  async createClaim(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/claims`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async updateClaimStatus(id, status, approver) {
    return requestWithRefresh(`${BASE_URL}/payroll/claims/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, approver })
    });
  },

  // HMO & Benefits Administration
  async getBenefits() {
    const res = await fetch(`${BASE_URL}/payroll/benefits`, { headers: getAuthHeaders() });
    return res.json();
  },
  async enrollBenefit(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/benefits/enroll`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async updateHMOStatus(id, status) {
    return requestWithRefresh(`${BASE_URL}/payroll/benefits/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status })
    });
  },

  // HR Analytics, Financial & Compliance Reports
  async getRealtimeDashboard(month = 'July 2024') {
    const res = await fetch(`${BASE_URL}/payroll/dashboard/realtime?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async getFinancialReports(month = 'July 2024') {
    const res = await fetch(`${BASE_URL}/payroll/reports/financial?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async getComplianceReports(month = 'July 2024') {
    const res = await fetch(`${BASE_URL}/payroll/reports/compliance?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async getStatutoryConfig() {
    const res = await fetch(`${BASE_URL}/payroll/compliance/config`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async updateStatutoryConfig(configData) {
    return requestWithRefresh(`${BASE_URL}/payroll/compliance/config`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(configData)
    });
  },
  async getMonthlyContributionsSummary(month = 'July 2024') {
    const res = await fetch(`${BASE_URL}/payroll/compliance/summary?month=${encodeURIComponent(month)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async getAnnualTaxRecords(year = 2024) {
    const res = await fetch(`${BASE_URL}/payroll/compliance/annual-tax?year=${encodeURIComponent(year)}`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },
  async getEmployeeContributionHistory(employeeId) {
    const res = await fetch(`${BASE_URL}/payroll/compliance/employee/${encodeURIComponent(employeeId)}/history`, {
      headers: getAuthHeaders()
    });
    return res.json();
  },

  // Microloans
  async getMicroloans() {
    const res = await fetch(`${BASE_URL}/microloans`, { headers: getAuthHeaders() });
    return res.json();
  },
  async createMicroloan(data) {
    return requestWithRefresh(`${BASE_URL}/microloans`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async updateMicroloanStatus(id, status, approverName) {
    return requestWithRefresh(`${BASE_URL}/microloans/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, approver_name: approverName })
    });
  },

  // Security
  async encryptText(text) {
    const res = await fetch(`${BASE_URL}/security/encrypt`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text })
    });
    return res.json();
  },
  async decryptPayload(encrypted_payload) {
    const res = await fetch(`${BASE_URL}/security/decrypt`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ encrypted_payload })
    });
    return res.json();
  },
  async getAuditLogs(params = {}) {
    const cleanParams = {};
    Object.keys(params).forEach(k => {
      if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
        cleanParams[k] = params[k];
      }
    });
    const q = new URLSearchParams(cleanParams).toString();
    const res = await fetch(`${BASE_URL}/security/audit-logs${q ? `?${q}` : ''}`, { headers: getAuthHeaders() });
    return res.json();
  },
  async getSecurityStatus() {
    const res = await fetch(`${BASE_URL}/security/status`, { headers: getAuthHeaders() });
    return res.json();
  },

  // --- Notifications ---
  async getNotifications() {
    const res = await fetch(`${BASE_URL}/notifications`, { headers: getAuthHeaders() });
    return res.json();
  },
  async markNotificationRead(id) {
    return requestWithRefresh(`${BASE_URL}/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders()
    });
  },
  async markAllNotificationsRead() {
    return requestWithRefresh(`${BASE_URL}/notifications/read-all`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
  },
  async getTaskQueueCounts() {
    const res = await fetch(`${BASE_URL}/notifications/task-queue`, { headers: getAuthHeaders() });
    return res.json();
  },

  // --- Retroactivity & Period Rollover ---
  async getPpaPending() {
    const res = await fetch(`${BASE_URL}/payroll/ppa/pending`, { headers: getAuthHeaders() });
    return res.json();
  },
  async rolloverPeriod(month) {
    return requestWithRefresh(`${BASE_URL}/payroll/period/rollover`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ month })
    });
  },

  // --- Employee Lifecycle & Offboarding ---
  async getFinalPay(employeeId, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${BASE_URL}/employees/${employeeId}/final-pay${q ? `?${q}` : ''}`, { headers: getAuthHeaders() });
    return res.json();
  },
  async offboardEmployee(employeeId, data) {
    return requestWithRefresh(`${BASE_URL}/employees/${employeeId}/offboard`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async getBIR2316(employeeId) {
    const res = await fetch(`${BASE_URL}/employees/${employeeId}/bir-2316`, { headers: getAuthHeaders() });
    return res.json();
  },

  // --- 13th-Month Pay (P.D. 851 & TRAIN Law) ---
  async get13thMonthRecords(year = '2024') {
    return fetchSafe(`${BASE_URL}/payroll/thirteenth-month?year=${encodeURIComponent(year)}`, { headers: getAuthHeaders() });
  },
  async compute13thMonth(year, employeeId = null) {
    return requestWithRefresh(`${BASE_URL}/payroll/thirteenth-month/compute`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ year, employee_id: employeeId })
    });
  },
  async get13thMonthEmployee(employeeId, year = '2024') {
    return fetchSafe(`${BASE_URL}/payroll/thirteenth-month/${employeeId}?year=${encodeURIComponent(year)}`, { headers: getAuthHeaders() });
  },
  async adjust13thMonth(employeeId, year, data) {
    return requestWithRefresh(`${BASE_URL}/payroll/thirteenth-month/adjust`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ employee_id: employeeId, year, ...data })
    });
  },
  async approve13thMonth(employeeId, year) {
    return requestWithRefresh(`${BASE_URL}/payroll/thirteenth-month/approve`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ employee_id: employeeId, year })
    });
  },
  async release13thMonth(employeeId, year) {
    return requestWithRefresh(`${BASE_URL}/payroll/thirteenth-month/release`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ employee_id: employeeId, year })
    });
  },

  // --- Phase 7: Payroll Reports ---
  async getPayrollSummaryReport(month = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/reports/payroll-summary?month=${encodeURIComponent(month)}`, { headers: getAuthHeaders() });
  },
  async getDetailedPayrollReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/detailed-payroll?${params}`, { headers: getAuthHeaders() });
  },
  async getAttendanceDTRReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/attendance-dtr?${params}`, { headers: getAuthHeaders() });
  },
  async getLoanDeductionReport(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/loan-deductions?${params}`, { headers: getAuthHeaders() });
  },
  async getGovernmentContributionsReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/government-contributions?${params}`, { headers: getAuthHeaders() });
  },
  async getAllowanceBreakdownReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/allowance-breakdown?${params}`, { headers: getAuthHeaders() });
  },
  async getReimbursementReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/reimbursements?${params}`, { headers: getAuthHeaders() });
  },
  async get13thMonthReport(year, filters = {}) {
    const params = new URLSearchParams({ year: year || String(new Date().getFullYear()), ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/13th-month?${params}`, { headers: getAuthHeaders() });
  },
  async getPayrollDeductionReport(month = 'July 2024', filters = {}) {
    const params = new URLSearchParams({ month, ...filters }).toString();
    return fetchSafe(`${BASE_URL}/payroll/reports/payroll-deductions?${params}`, { headers: getAuthHeaders() });
  },

  // --- Phase 8: Payroll Workflow ---
  async getPayrollRuns(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/workflow/runs${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async createPayrollRun(period, cutoff) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ period, cutoff })
    });
  },
  async getPayrollRun(id) {
    return fetchSafe(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
  },
  async advancePayrollRun(id, action, notes) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}/advance`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ action, notes })
    });
  },
  async generatePayslipsForRun(id) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}/payslips`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({})
    });
  },
  async recordPaymentForRun(id, reference) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}/payment`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reference })
    });
  },
  async adjustPayrollRun(id, employeeId, adjustmentData, reason) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}/adjust`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ employee_id: employeeId, adjustment_data: adjustmentData, reason })
    });
  },
  async reversePayrollRun(id, reason) {
    return requestWithRefresh(`${BASE_URL}/payroll/workflow/runs/${encodeURIComponent(id)}/reverse`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reason })
    });
  },

  // --- Phase 9: Database & Backend Integration Services ---
  async getPayrollRecords(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/records${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async getPayrollRecord(id) {
    return fetchSafe(`${BASE_URL}/payroll/records/${encodeURIComponent(id)}`, { headers: getAuthHeaders() });
  },
  async getPayrollRecordEarnings(id) {
    return fetchSafe(`${BASE_URL}/payroll/records/${encodeURIComponent(id)}/earnings`, { headers: getAuthHeaders() });
  },
  async getPayrollRecordDeductions(id) {
    return fetchSafe(`${BASE_URL}/payroll/records/${encodeURIComponent(id)}/deductions`, { headers: getAuthHeaders() });
  },
  async getHistoricalPayroll(periodName = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/historical/${encodeURIComponent(periodName)}`, { headers: getAuthHeaders() });
  },
  async getGovernmentContributions(periodName = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/government-contributions/${encodeURIComponent(periodName)}`, { headers: getAuthHeaders() });
  },
  async getPayrollReimbursements(periodName = 'July 2024') {
    return fetchSafe(`${BASE_URL}/payroll/reimbursements/${encodeURIComponent(periodName)}`, { headers: getAuthHeaders() });
  },
  async getPayrollAdjustments(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/adjustments${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async createPayrollAdjustment(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/adjustments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async getHistoricalPayrollComputations(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/backend/historical-computations${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async getEmployeeHistoricalPayroll(employeeId, year = '2024') {
    return fetchSafe(`${BASE_URL}/payroll/backend/employee-history/${encodeURIComponent(employeeId)}?year=${encodeURIComponent(year)}`, { headers: getAuthHeaders() });
  },
  async getEmployeeLoanPayments(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return fetchSafe(`${BASE_URL}/payroll/backend/loan-payments${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async getContributionRates(agency, year) {
    const params = new URLSearchParams({ ...(agency ? { agency } : {}), ...(year ? { year } : {}) }).toString();
    return fetchSafe(`${BASE_URL}/payroll/backend/contribution-rates${params ? '?' + params : ''}`, { headers: getAuthHeaders() });
  },
  async updateContributionRates(agency, data) {
    return requestWithRefresh(`${BASE_URL}/payroll/backend/contribution-rates/${encodeURIComponent(agency)}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async getBackendPayrollPolicies() {
    return fetchSafe(`${BASE_URL}/payroll/backend/policies`, { headers: getAuthHeaders() });
  },
  async updateBackendPayrollPolicies(data) {
    return requestWithRefresh(`${BASE_URL}/payroll/backend/policies`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  },
  async downloadAuthenticatedFile(url, fallbackFilename) {
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) {
      const errJson = await safeJson(res);
      throw new Error(errJson?.error || `Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename="?([^"]+)"?/i.exec(disposition);
    const filename = match ? match[1] : fallbackFilename;
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return { success: true, filename };
  },
  async exportPayrollXlsx(period) {
    const url = `${BASE_URL}/payroll/export/xlsx?period=${encodeURIComponent(period || 'July 2024')}`;
    return this.downloadAuthenticatedFile(url, `MMS_Payroll_Register.xlsx`);
  },
  async exportBankFile(period, format = 'generic') {
    const url = `${BASE_URL}/payroll/export/bank-file?period=${encodeURIComponent(period || 'July 2024')}&format=${encodeURIComponent(format)}`;
    return this.downloadAuthenticatedFile(url, `MMS_Bank_Credit_${format.toUpperCase()}.csv`);
  },
  async getBatchPayslips(period) {
    return fetchSafe(`${BASE_URL}/payroll/export/batch-payslips?period=${encodeURIComponent(period || 'July 2024')}`, {
      headers: getAuthHeaders()
    });
  }
};

