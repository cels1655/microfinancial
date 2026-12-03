import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { canPerformAction } from '../../utils/rbac';
import {
  FileText,
  Download,
  Printer,
  RefreshCw,
  Search,
  Filter,
  DollarSign,
  Users,
  Calendar,
  Building,
  Shield,
  CreditCard,
  Clock,
  Award,
  Receipt,
  PieChart,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Info,
  X,
  Database,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Layers
} from 'lucide-react';

function fmt(val) {
  const n = Number(val || 0);
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtNum(val) {
  const n = Number(val || 0);
  return n.toLocaleString('en-PH', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function downloadCSV(filename, headers, rows) {
  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF'
    + [headers.join(','), ...rows.map(r => r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function PayrollReportsView() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('summary');
  const [govSubTab, setGovSubTab] = useState('all'); // all, sss, philhealth, pagibig, bir
  const [month, setMonth] = useState('July 2024');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Report datasets
  const [summaryData, setSummaryData] = useState(null);
  const [detailedData, setDetailedData] = useState(null);
  const [dtrData, setDtrData] = useState(null);
  const [loansData, setLoansData] = useState(null);
  const [govData, setGovData] = useState(null);
  const [allowanceData, setAllowanceData] = useState(null);
  const [reimbData, setReimbData] = useState(null);
  const [thirteenthData, setThirteenthData] = useState(null);
  const [deductionsData, setDeductionsData] = useState(null);

  // Modal for loan ledger inspection
  const [selectedLoanHistory, setSelectedLoanHistory] = useState(null);

  // Phase 9: DB-backed payroll records & adjustments
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [payrollRecordsLoading, setPayrollRecordsLoading] = useState(false);
  const [payrollAdjustments, setPayrollAdjustments] = useState([]);
  const [payrollAdjustmentsLoading, setPayrollAdjustmentsLoading] = useState(false);
  const [expandedRecordId, setExpandedRecordId] = useState(null);
  const [recordEarnings, setRecordEarnings] = useState({});
  const [recordDeductions, setRecordDeductions] = useState({});
  const [recordDetailLoading, setRecordDetailLoading] = useState({});

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters = {};
      if (selectedDept !== 'ALL') filters.department = selectedDept;

      const [sum, det, dtr, lns, gov, alw, rmb, tht, ded] = await Promise.all([
        api.getPayrollSummaryReport(month),
        api.getDetailedPayrollReport(month, filters),
        api.getAttendanceDTRReport(month, filters),
        api.getLoanDeductionReport(filters),
        api.getGovernmentContributionsReport(month, filters),
        api.getAllowanceBreakdownReport(month, filters),
        api.getReimbursementReport(month, filters),
        api.get13thMonthReport(month.split(' ')[1] || '2024', filters),
        api.getPayrollDeductionReport(month, filters)
      ]);

      setSummaryData(sum);
      setDetailedData(det);
      setDtrData(dtr);
      setLoansData(lns);
      setGovData(gov);
      setAllowanceData(alw);
      setReimbData(rmb);
      setThirteenthData(tht);
      setDeductionsData(ded);
    } catch (err) {
      setError(err.message || 'Failed to fetch payroll reports');
    } finally {
      setLoading(false);
    }
  }, [month, selectedDept]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Phase 9: Fetch DB-backed payroll records
  const fetchPayrollRecords = useCallback(async () => {
    setPayrollRecordsLoading(true);
    try {
      const filters = { period: month };
      if (selectedDept !== 'ALL') filters.department = selectedDept;
      const res = await api.getPayrollRecords(filters);
      setPayrollRecords(res?.records || res || []);
    } catch (err) {
      console.error('Failed to fetch payroll records:', err);
      setPayrollRecords([]);
    } finally {
      setPayrollRecordsLoading(false);
    }
  }, [month, selectedDept]);

  // Phase 9: Fetch adjustments
  const fetchPayrollAdjustments = useCallback(async () => {
    setPayrollAdjustmentsLoading(true);
    try {
      const res = await api.getPayrollAdjustments({ period: month });
      setPayrollAdjustments(res?.adjustments || res || []);
    } catch (err) {
      console.error('Failed to fetch adjustments:', err);
      setPayrollAdjustments([]);
    } finally {
      setPayrollAdjustmentsLoading(false);
    }
  }, [month]);

  // Phase 9: Load earnings/deductions for expanded record row
  const loadRecordDetail = useCallback(async (recordId) => {
    if (recordEarnings[recordId] || recordDetailLoading[recordId]) return;
    setRecordDetailLoading(prev => ({ ...prev, [recordId]: true }));
    try {
      const [earn, ded] = await Promise.all([
        api.getPayrollRecordEarnings(recordId),
        api.getPayrollRecordDeductions(recordId),
      ]);
      setRecordEarnings(prev => ({ ...prev, [recordId]: earn?.earnings || earn || [] }));
      setRecordDeductions(prev => ({ ...prev, [recordId]: ded?.deductions || ded || [] }));
    } catch (err) {
      console.error('Failed to load record detail:', err);
    } finally {
      setRecordDetailLoading(prev => ({ ...prev, [recordId]: false }));
    }
  }, [recordEarnings, recordDetailLoading]);

  useEffect(() => {
    if (activeTab === 'records') fetchPayrollRecords();
    if (activeTab === 'adjustments_log') fetchPayrollAdjustments();
  }, [activeTab, fetchPayrollRecords, fetchPayrollAdjustments]);

  // Department options derived from datasets
  const departmentList = useMemo(() => {
    const set = new Set();
    if (detailedData?.employees) detailedData.employees.forEach(e => e.department && set.add(e.department));
    if (summaryData?.department_breakdown) summaryData.department_breakdown.forEach(d => d.department && set.add(d.department));
    return ['ALL', ...Array.from(set).sort()];
  }, [detailedData, summaryData]);

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // CSV Export dispatcher
  const handleExportCSV = () => {
    const timestamp = new Date().toISOString().split('T')[0];
    const cleanMonth = month.replace(' ', '_');

    if (activeTab === 'summary') {
      if (!summaryData?.department_breakdown) return;
      const headers = ['Department', 'Headcount', 'Gross Salary Expense', 'Total Deductions', 'Total Employer Burden', 'Net Payroll Payout'];
      const rows = summaryData.department_breakdown.map(d => [
        d.department,
        d.headcount,
        d.gross,
        d.deductions,
        d.employer_burden,
        d.net
      ]);
      rows.push(['TOTAL COMPANY', summaryData.total_employees, summaryData.total_gross, summaryData.total_deductions, summaryData.total_employer_contributions, summaryData.total_net]);
      downloadCSV(`Payroll_Summary_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'detailed') {
      if (!detailedData?.employees) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Position', 'Regular Hrs', 'OT Hrs', 'Basic Pay', 'OT Pay', 'Allowances', 'Reimbursements', 'Gross Pay', 'BIR Tax', 'SSS EE', 'PhilHealth EE', 'Pag-IBIG EE', 'Loans', 'Total Deductions', 'Net Pay'];
      const rows = filteredDetailed.map(e => [
        e.employee_code,
        e.full_name,
        e.department,
        e.position,
        e.regular_hours,
        e.regular_ot_hours,
        e.basic_pay,
        e.ot_pay,
        e.allowances,
        e.reimbursements,
        e.gross_pay,
        e.bir_tax,
        e.sss,
        e.philhealth,
        e.pagibig,
        e.microloan_deduction,
        e.total_deductions,
        e.net_pay
      ]);
      downloadCSV(`Detailed_Payroll_Report_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'dtr') {
      if (!dtrData?.records) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Date', 'Day Type', 'Time In', 'Time Out', 'Regular Hrs', 'Overtime Hrs', 'Late (Mins)', 'Undertime (Mins)', 'Status', 'Approval'];
      const rows = filteredDTR.map(r => [
        r.employee_code,
        r.full_name,
        r.department,
        r.date,
        r.day_type,
        r.time_in || '—',
        r.time_out || '—',
        r.regular_hours,
        r.overtime_hours,
        r.late_minutes,
        r.undertime_minutes,
        r.attendance_status,
        r.approval_status
      ]);
      downloadCSV(`Attendance_DTR_Report_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'loans') {
      if (!loansData?.loans) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Loan Code', 'Loan Type', 'Disbursed Date', 'Principal Amount', 'Monthly Deduction', 'Start Date', 'Remaining Balance', 'Installments Left', 'Status'];
      const rows = filteredLoans.map(l => [
        l.employee_code,
        l.full_name,
        l.department,
        l.loan_code,
        l.loan_type,
        l.disbursed_date || '—',
        l.principal_amount,
        l.monthly_deduction,
        l.start_deduction_date || '—',
        l.balance_amount,
        l.installments_left,
        l.status
      ]);
      downloadCSV(`Employee_Loans_Report_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'gov') {
      if (!govData?.employees) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Basic Salary', 'SSS EE', 'SSS ER', 'SSS Total', 'PhilHealth EE', 'PhilHealth ER', 'PhilHealth Total', 'Pag-IBIG EE', 'Pag-IBIG ER', 'Pag-IBIG Total', 'BIR Tax', 'Total EE Withheld', 'Total ER Burden'];
      const rows = filteredGov.map(e => [
        e.employee_code,
        e.full_name,
        e.department,
        e.basic_salary,
        e.sss_ee,
        e.sss_er,
        e.sss_total,
        e.philhealth_ee,
        e.philhealth_er,
        e.philhealth_total,
        e.pagibig_ee,
        e.pagibig_er,
        e.pagibig_total,
        e.bir_tax,
        e.total_ee_deductions,
        e.total_er_burden
      ]);
      downloadCSV(`Government_Contributions_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'allowances') {
      if (!allowanceData?.allowances) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Allowance Type', 'Category', 'Frequency', 'Amount', 'Effective Date', 'Period'];
      const rows = filteredAllowances.map(a => [
        a.employee_code,
        a.full_name,
        a.department,
        a.allowance_type,
        a.allowance_category,
        a.frequency,
        a.amount,
        a.effective_date,
        a.period
      ]);
      downloadCSV(`Allowance_Breakdown_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'reimbursements') {
      if (!reimbData?.claims) return;
      const headers = ['Claim Code', 'Employee Code', 'Full Name', 'Department', 'Claim Type', 'Description', 'Date Filed', 'Requested Amount', 'Approved Amount', 'Status', 'Reimbursement Status', 'Approved By'];
      const rows = filteredReimbursements.map(c => [
        c.claim_code,
        c.employee_code,
        c.full_name,
        c.department,
        c.claim_type,
        c.description,
        c.date_filed,
        c.amount,
        c.approved_amount,
        c.status,
        c.reimbursement_status,
        c.approved_by || '—'
      ]);
      downloadCSV(`Reimbursement_Claims_Report_${cleanMonth}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'thirteenth') {
      if (!thirteenthData?.records) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'Hire Date', 'Months Rendered', 'Total Basic Earned', 'Computed 13th-Month', 'Adjustments', 'Final Amount', 'Status'];
      const rows = filteredThirteenth.map(r => [
        r.employee_code,
        r.employee_name || r.full_name,
        r.department,
        r.hire_date || '—',
        r.months_included || r.months_rendered || 12,
        r.total_basic_earned,
        r.thirteenth_month_pay || r.computed_amount,
        (r.adjustments?.reduce((s, a) => s + (Number(a.adjustment_amount) || 0), 0)) || r.adjustment_amount || 0,
        r.thirteenth_month_pay || r.final_amount,
        r.status
      ]);
      downloadCSV(`13th_Month_Pay_Report_${thirteenthData.year || '2024'}_${timestamp}.csv`, headers, rows);
    } else if (activeTab === 'deductions') {
      if (!deductionsData?.employees) return;
      const headers = ['Employee Code', 'Full Name', 'Department', 'SSS', 'PhilHealth', 'Pag-IBIG', 'BIR Tax', 'Tardiness', 'Undertime', 'Absences', 'Loan Deductions', 'HMO Deduction', 'Total Deductions'];
      const rows = filteredDeductions.map(e => [
        e.employee_code,
        e.full_name,
        e.department,
        e.sss,
        e.philhealth,
        e.pagibig,
        e.bir_tax,
        e.tardiness_deduction,
        e.undertime_deduction,
        e.absence_deduction,
        e.microloan_deduction,
        e.hmo_deduction,
        e.total_deductions
      ]);
      downloadCSV(`Payroll_Deductions_Report_${cleanMonth}_${timestamp}.csv`, headers, rows);
    }
  };

  // Search filtering helpers
  const filterBySearchAndDept = (list, searchFields = ['full_name', 'employee_code']) => {
    if (!list) return [];
    return list.filter(item => {
      if (selectedDept !== 'ALL' && item.department && item.department !== selectedDept) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return searchFields.some(field => (item[field] || '').toLowerCase().includes(term));
    });
  };

  const filteredDetailed = useMemo(() => filterBySearchAndDept(detailedData?.employees), [detailedData, selectedDept, searchTerm]);
  
  const filteredDTR = useMemo(() => {
    let list = dtrData?.records || [];
    if (selectedDept !== 'ALL') list = list.filter(r => r.department === selectedDept);
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      list = list.filter(r => (r.full_name || '').toLowerCase().includes(term) || (r.employee_code || '').toLowerCase().includes(term));
    }
    if (startDate) list = list.filter(r => r.date >= startDate);
    if (endDate) list = list.filter(r => r.date <= endDate);
    return list;
  }, [dtrData, selectedDept, searchTerm, startDate, endDate]);

  const filteredLoans = useMemo(() => filterBySearchAndDept(loansData?.loans, ['full_name', 'employee_code', 'loan_code', 'loan_type']), [loansData, selectedDept, searchTerm]);
  const filteredGov = useMemo(() => filterBySearchAndDept(govData?.employees), [govData, selectedDept, searchTerm]);
  const filteredAllowances = useMemo(() => filterBySearchAndDept(allowanceData?.allowances, ['full_name', 'employee_code', 'allowance_type']), [allowanceData, selectedDept, searchTerm]);
  const filteredReimbursements = useMemo(() => filterBySearchAndDept(reimbData?.claims, ['full_name', 'employee_code', 'claim_code', 'claim_type']), [reimbData, selectedDept, searchTerm]);
  const filteredThirteenth = useMemo(() => filterBySearchAndDept(thirteenthData?.records, ['employee_name', 'full_name', 'employee_code']), [thirteenthData, selectedDept, searchTerm]);
  const filteredDeductions = useMemo(() => filterBySearchAndDept(deductionsData?.employees), [deductionsData, selectedDept, searchTerm]);

  const tabs = [
    { id: 'summary', label: 'Summary', icon: PieChart, tag: 'Report A' },
    { id: 'detailed', label: 'Detailed Payroll', icon: FileText, tag: 'Report B' },
    { id: 'dtr', label: 'Attendance & DTR', icon: Clock, tag: 'Report C' },
    { id: 'loans', label: 'Loan Deductions', icon: CreditCard, tag: 'Report D' },
    { id: 'gov', label: 'Gov Contributions', icon: Shield, tag: 'Report E' },
    { id: 'allowances', label: 'Allowances', icon: DollarSign, tag: 'Report F' },
    { id: 'reimbursements', label: 'Reimbursements', icon: Receipt, tag: 'Report G' },
    { id: 'thirteenth', label: '13th-Month Pay', icon: Award, tag: 'Report H' },
    { id: 'deductions', label: 'All Deductions', icon: TrendingDown, tag: 'Report I' },
    { id: 'records', label: 'Payroll Records DB', icon: Database, tag: 'Report J' },
    { id: 'adjustments_log', label: 'Adjustments Log', icon: SlidersHorizontal, tag: 'Report K' },
  ];

  return (
    <div className="space-y-6 print:space-y-4 print:p-0">
      {/* Print Specific Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">Microfinance Management System (MMS)</h1>
            <p className="text-xs font-semibold text-slate-600">Official Philippine Payroll & Compliance Intelligence Suite</p>
            <p className="text-xs font-mono text-slate-500 mt-1">Generated: {new Date().toLocaleString('en-PH')} | Period: {month} | Dept: {selectedDept}</p>
          </div>
          <div className="text-right">
            <span className="text-sm font-bold text-slate-800 uppercase px-3 py-1 bg-slate-100 rounded border border-slate-300">
              {tabs.find(t => t.id === activeTab)?.tag}: {tabs.find(t => t.id === activeTab)?.label}
            </span>
          </div>
        </div>
      </div>

      {/* Screen Header & Action Bar */}
      <div className="print:hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span className="text-[#2E6BE6]">MMS Ledger Suite</span>
            <span>•</span>
            <span>DOLE • BIR • SSS • PhilHealth • Pag-IBIG</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 mt-1 tracking-tight">Payroll Reporting &amp; Statutory Ledgers</h1>
          <p className="text-xs text-slate-500">Audit-ready compliance schedules, general ledgers, DTR logs, and loan amortization statements</p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month selector */}
          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm">
            <Calendar className="w-4 h-4 text-slate-400 mr-2" />
            <select
              value={month}
              onChange={e => setMonth(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
            >
              <option value="July 2024">July 2024</option>
              <option value="June 2024">June 2024</option>
              <option value="August 2024">August 2024</option>
            </select>
          </div>

          {/* Department filter (admin/management/officer only) */}
          {user?.role !== 'employee' && (
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm">
              <Building className="w-4 h-4 text-slate-400 mr-2" />
              <select
                value={selectedDept}
                onChange={e => setSelectedDept(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                {departmentList.map(dept => (
                  <option key={dept} value={dept}>{dept === 'ALL' ? 'All Departments' : dept}</option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={fetchReports}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>

          <button
            onClick={() => api.exportPayrollXlsx(month)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            title="Download native multi-sheet Excel (.xlsx) workbook"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .xlsx</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrint}
            className="px-3.5 py-2 rounded-xl bg-[#2E6BE6] hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report (PDF)</span>
          </button>
        </div>
      </div>

      {/* Employee Self-Service Scope Notice (Screen Only) */}
      {user?.role === 'employee' && (
        <div className="print:hidden flex items-center gap-3 px-4 py-2.5 rounded-xl bg-blue-50/80 border border-blue-200 text-xs text-blue-800">
          <Shield className="w-4 h-4 text-[#2E6BE6] shrink-0" />
          <span>
            <strong className="font-bold">Personal Self-Service View:</strong> Showing your own verified payroll, DTR, statutory contribution, and loan records only.
          </span>
        </div>
      )}

      {/* Search & Date Filter Bar (Screen Only) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by employee name, employee ID, or loan/claim code..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {activeTab === 'dtr' && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">Date Range:</span>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-700 bg-slate-50"
            />
            <span className="text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-700 bg-slate-50"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => { setStartDate(''); setEndDate(''); }}
                className="text-[10px] text-rose-600 hover:underline font-semibold"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs Navigation (Screen Only — Institutional Ledger Underline Bar) */}
      <div className="print:hidden bg-white rounded-t-xl border border-b-0 border-slate-200 px-3 pt-1.5 overflow-x-auto">
        <nav className="flex space-x-1 border-b border-slate-200">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 py-2.5 px-3 text-xs font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#2E6BE6] text-[#2E6BE6] font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#2E6BE6]' : 'text-slate-400'}`} />
                <span className="font-mono text-[10px] opacity-60">{tab.tag.split(' ')[1]}.</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 shadow-sm">
          <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-600">Retrieving live database records and calculating statutory payroll metrics...</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-700 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* REPORT CONTENT PANELS */}
      {!loading && (
        <div className="space-y-6">
          {/* =========================================================================
              REPORT A: PAYROLL SUMMARY REPORT
             ========================================================================= */}
          {activeTab === 'summary' && summaryData && (
            <div className="space-y-6">
              {/* Stat Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Staff Enrolled</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">{summaryData.total_employees} Active Staff</div>
                  <div className="text-[11px] text-slate-500 font-medium">Headcount in active payroll</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Gross Salary</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">{fmt(summaryData.total_gross)}</div>
                  <div className="text-[11px] text-slate-500 font-medium">Basic + OT + Allowances</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Employee Deductions</span>
                  <div className="text-2xl font-black text-rose-600 mt-1">{fmt(summaryData.total_deductions)}</div>
                  <div className="text-[11px] text-slate-500 font-medium">Taxes, Statutories & Loans</div>
                </div>

                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Total Net Payroll Payout</span>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{fmt(summaryData.total_net)}</div>
                  <div className="text-[11px] text-emerald-700 font-medium">Corporate bank disbursement</div>
                </div>
              </div>

              {/* Employer Burden Card */}
              <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Total Employer Statutory Burden (SSS ER + PhilHealth ER + Pag-IBIG ER)</h3>
                    <p className="text-xs text-slate-600 font-medium">Corporate employer counterpart contributions not deducted from employee pay</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-black text-[#2E6BE6]">{fmt(summaryData.total_employer_contributions)}</div>
                  <div className="text-[11px] text-slate-500">Fully loaded labor burden</div>
                </div>
              </div>

              {/* Department Breakdown Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Cost Center & Department Summary Breakdown</h2>
                    <p className="text-[11px] text-slate-500">Gross salaries, deductions, net payout and corporate statutory burden by business unit</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                    Period: {summaryData.period}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Department / Unit</th>
                        <th className="py-3 px-4 text-center">Staff Count</th>
                        <th className="py-3 px-4 text-right">Gross Salary Expense</th>
                        <th className="py-3 px-4 text-right">Total Deductions</th>
                        <th className="py-3 px-4 text-right">Employer Burden</th>
                        <th className="py-3 px-4 text-right">Net Payout</th>
                        <th className="py-3 px-4 text-right">Total Labor Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {(summaryData.department_breakdown || []).map(dept => (
                        <tr key={dept.department} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-900">{dept.department}</td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="px-2 py-0.5 bg-slate-100 rounded-full font-mono text-[11px] font-bold text-slate-700">
                              {dept.headcount}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-slate-800">{fmt(dept.gross)}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-rose-600">-{fmt(dept.deductions)}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-[#2E6BE6]">{fmt(dept.employer_burden)}</td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">{fmt(dept.net)}</td>
                          <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900">{fmt(dept.gross + dept.employer_burden)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td className="py-3.5 px-4 uppercase text-[11px]">Total Company Summary</td>
                        <td className="py-3.5 px-4 text-center font-mono">{summaryData.total_employees}</td>
                        <td className="py-3.5 px-4 text-right font-mono">{fmt(summaryData.total_gross)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-rose-600">-{fmt(summaryData.total_deductions)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#2E6BE6]">{fmt(summaryData.total_employer_contributions)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-emerald-700">{fmt(summaryData.total_net)}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-900">{fmt(summaryData.total_gross + summaryData.total_employer_contributions)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT B: DETAILED EMPLOYEE PAYROLL REPORT
             ========================================================================= */}
          {activeTab === 'detailed' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Detailed Individual Employee Payroll Journal</h2>
                  <p className="text-[11px] text-slate-500">Complete itemized earnings, statutory withholdings, loan amortizations, and net pay per employee</p>
                </div>
                <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                  {filteredDetailed.length} Record(s) Found
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-3">Emp ID</th>
                      <th className="py-3 px-3">Full Name</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3 text-right">Reg Hrs</th>
                      <th className="py-3 px-3 text-right">OT Hrs</th>
                      <th className="py-3 px-3 text-right">Basic Pay</th>
                      <th className="py-3 px-3 text-right">OT Pay</th>
                      <th className="py-3 px-3 text-right">Allowances</th>
                      <th className="py-3 px-3 text-right">Gross Pay</th>
                      <th className="py-3 px-3 text-right">BIR Tax</th>
                      <th className="py-3 px-3 text-right">SSS EE</th>
                      <th className="py-3 px-3 text-right">PhilHealth EE</th>
                      <th className="py-3 px-3 text-right">Pag-IBIG EE</th>
                      <th className="py-3 px-3 text-right">Loans</th>
                      <th className="py-3 px-3 text-right">Total Ded.</th>
                      <th className="py-3 px-3 text-right font-black text-emerald-800">Net Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredDetailed.map(e => (
                      <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-slate-700">{e.employee_code}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{e.full_name}</td>
                        <td className="py-3 px-3 text-slate-600">{e.department}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">{fmtNum(e.regular_hours)}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">{fmtNum(e.regular_ot_hours)}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-800">{fmt(e.basic_pay)}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-800">{fmt(e.ot_pay)}</td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-700">{fmt(e.allowances)}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">{fmt(e.gross_pay)}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.bir_tax)}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.sss)}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.philhealth)}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.pagibig)}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.microloan_deduction)}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-rose-700 bg-rose-50/40">{fmt(e.total_deductions)}</td>
                        <td className="py-3 px-3 text-right font-mono font-black text-emerald-700 bg-emerald-50/50">{fmt(e.net_pay)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                    <tr>
                      <td colSpan={5} className="py-3 px-3 uppercase text-[10px]">Total for Selected Criteria</td>
                      <td className="py-3 px-3 text-right font-mono">{fmt(filteredDetailed.reduce((s, e) => s + e.basic_pay, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono">{fmt(filteredDetailed.reduce((s, e) => s + e.ot_pay, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700">{fmt(filteredDetailed.reduce((s, e) => s + e.allowances, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono bg-slate-200/50">{fmt(filteredDetailed.reduce((s, e) => s + e.gross_pay, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredDetailed.reduce((s, e) => s + e.bir_tax, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredDetailed.reduce((s, e) => s + e.sss, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredDetailed.reduce((s, e) => s + e.philhealth, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredDetailed.reduce((s, e) => s + e.pagibig, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredDetailed.reduce((s, e) => s + e.microloan_deduction, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-rose-700 bg-rose-100/50">{fmt(filteredDetailed.reduce((s, e) => s + e.total_deductions, 0))}</td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700 bg-emerald-100/50">{fmt(filteredDetailed.reduce((s, e) => s + e.net_pay, 0))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT C: ATTENDANCE AND DTR REPORT
             ========================================================================= */}
          {activeTab === 'dtr' && (
            <div className="space-y-6">
              {/* DTR Employee Summary Cards */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">Attendance & Hours Aggregate Summary</h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Total DTR Logs</span>
                    <div className="text-xl font-black text-slate-900 mt-0.5">{filteredDTR.length} Logs</div>
                  </div>
                  <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-200">
                    <span className="text-[10px] uppercase font-bold text-emerald-800">Regular Working Hours</span>
                    <div className="text-xl font-black text-emerald-700 mt-0.5">
                      {fmtNum(filteredDTR.reduce((s, r) => s + (Number(r.regular_hours) || 0), 0))} hrs
                    </div>
                  </div>
                  <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-200">
                    <span className="text-[10px] uppercase font-bold text-blue-800">Approved Overtime</span>
                    <div className="text-xl font-black text-[#2E6BE6] mt-0.5">
                      {fmtNum(filteredDTR.reduce((s, r) => s + (Number(r.overtime_hours) || 0), 0))} hrs
                    </div>
                  </div>
                  <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-200">
                    <span className="text-[10px] uppercase font-bold text-amber-800">Total Tardiness</span>
                    <div className="text-xl font-black text-amber-700 mt-0.5">
                      {filteredDTR.reduce((s, r) => s + (Number(r.late_minutes) || 0), 0)} mins
                    </div>
                  </div>
                  <div className="p-3 bg-rose-50/60 rounded-lg border border-rose-200">
                    <span className="text-[10px] uppercase font-bold text-rose-800">Undertime Deductions</span>
                    <div className="text-xl font-black text-rose-700 mt-0.5">
                      {filteredDTR.reduce((s, r) => s + (Number(r.undertime_minutes) || 0), 0)} mins
                    </div>
                  </div>
                </div>
              </div>

              {/* DTR Detailed Log Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Daily Time Record (DTR) Verification Log</h2>
                    <p className="text-[11px] text-slate-500">Official biometric clock-in / clock-out times, rest days, holidays & supervisory approvals</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    {filteredDTR.length} Timecard Entries
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Day Classification</th>
                        <th className="py-3 px-3">Time In</th>
                        <th className="py-3 px-3">Time Out</th>
                        <th className="py-3 px-3 text-right">Regular Hrs</th>
                        <th className="py-3 px-3 text-right">OT Hrs</th>
                        <th className="py-3 px-3 text-right">Late</th>
                        <th className="py-3 px-3 text-right">Undertime</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-3 text-center">Approval</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredDTR.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{r.date}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{r.full_name}</span>
                            <span className="block text-[10px] font-mono text-slate-400">{r.employee_code}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{r.department}</td>
                          <td className="py-3 px-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              r.day_type.includes('Holiday') ? 'bg-amber-100 text-amber-800 border-amber-200' :
                              r.day_type.includes('Rest') ? 'bg-purple-100 text-purple-800 border-purple-200' :
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {r.day_type}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-700">{r.time_in || '—'}</td>
                          <td className="py-3 px-3 font-mono text-slate-700">{r.time_out || '—'}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmtNum(r.regular_hours)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#2E6BE6]">{fmtNum(r.overtime_hours)}</td>
                          <td className="py-3 px-3 text-right font-mono text-amber-700">{r.late_minutes ? `${r.late_minutes}m` : '—'}</td>
                          <td className="py-3 px-3 text-right font-mono text-rose-700">{r.undertime_minutes ? `${r.undertime_minutes}m` : '—'}</td>
                          <td className="py-3 px-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              r.attendance_status === 'Present' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                              r.attendance_status === 'Late' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                              'bg-rose-100 text-rose-800 border-rose-200'
                            }`}>
                              {r.attendance_status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              r.approval_status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              {r.approval_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT D: EMPLOYEE LOAN DEDUCTION REPORT
             ========================================================================= */}
          {activeTab === 'loans' && (
            <div className="space-y-6">
              {/* Loan Metric Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Company & Gov Loans</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {filteredLoans.filter(l => l.status === 'Active').length} Active Accounts
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">Under active payroll deduction schedule</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Outstanding Balance</span>
                  <div className="text-2xl font-black text-rose-600 mt-1">
                    {fmt(filteredLoans.reduce((s, l) => s + (Number(l.balance_amount) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">Total unrecovered principal balance</div>
                </div>

                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Monthly Payroll Deduction Run</span>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {fmt(filteredLoans.filter(l => l.status === 'Active').reduce((s, l) => s + (Number(l.monthly_deduction) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-medium">Deducted per monthly cycle</div>
                </div>
              </div>

              {/* Loans Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Employee Loan Amortization & Deduction Ledger</h2>
                    <p className="text-[11px] text-slate-500">SSS salary loans, Pag-IBIG multi-purpose loans, emergency salary advances & payment histories</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    {filteredLoans.length} Loans Registered
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Loan Code</th>
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Loan Type / Description</th>
                        <th className="py-3 px-3">Disbursed Date</th>
                        <th className="py-3 px-3 text-right">Principal</th>
                        <th className="py-3 px-3 text-right">Deduction / Mo</th>
                        <th className="py-3 px-3">Start Date</th>
                        <th className="py-3 px-3 text-right">Remaining Bal</th>
                        <th className="py-3 px-3 text-center">Installments</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-3 text-center print:hidden">Ledger</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredLoans.map(l => (
                        <tr key={l.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{l.loan_code}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{l.full_name}</span>
                            <span className="block text-[10px] text-slate-400 font-mono">{l.employee_code} • {l.department}</span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-semibold text-slate-800">{l.loan_type}</span>
                            <span className="block text-[10px] text-slate-400 max-w-[200px] truncate">{l.description}</span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">{l.disbursed_date || '—'}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(l.principal_amount)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">{fmt(l.monthly_deduction)}</td>
                          <td className="py-3 px-3 font-mono text-slate-600">{l.start_deduction_date || '—'}</td>
                          <td className="py-3 px-3 text-right font-mono font-black text-rose-700">{fmt(l.balance_amount)}</td>
                          <td className="py-3 px-3 text-center">
                            <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {l.installments_left ?? l.remaining_installments ?? 0} left
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              l.status === 'Active' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                              l.status === 'Settled' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                              'bg-amber-100 text-amber-800 border-amber-200'
                            }`}>
                              {l.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center print:hidden">
                            <button
                              onClick={() => setSelectedLoanHistory(l)}
                              className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline flex items-center justify-center gap-1 mx-auto"
                            >
                              <span>View ({l.payment_history?.length || 0})</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td colSpan={4} className="py-3 px-3 uppercase text-[10px]">Total Active Amortization Liability</td>
                        <td className="py-3 px-3 text-right font-mono">{fmt(filteredLoans.reduce((s, l) => s + (Number(l.principal_amount) || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredLoans.filter(l => l.status === 'Active').reduce((s, l) => s + (Number(l.monthly_deduction) || 0), 0))}</td>
                        <td></td>
                        <td className="py-3 px-3 text-right font-mono text-rose-700">{fmt(filteredLoans.reduce((s, l) => s + (Number(l.balance_amount) || 0), 0))}</td>
                        <td colSpan={3}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Payment History Modal */}
              {selectedLoanHistory && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">Loan Payment Ledger: {selectedLoanHistory.loan_code}</h3>
                        <p className="text-xs text-slate-500">{selectedLoanHistory.full_name} • {selectedLoanHistory.loan_type}</p>
                      </div>
                      <button onClick={() => setSelectedLoanHistory(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">Amortization Payment History:</div>
                      {(!selectedLoanHistory.payment_history || selectedLoanHistory.payment_history.length === 0) ? (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                          No payroll deductions logged yet. Deductions start on {selectedLoanHistory.start_deduction_date || 'next cutoff'}.
                        </div>
                      ) : (
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-600">
                              <tr>
                                <th className="p-2">#</th>
                                <th className="p-2">Period</th>
                                <th className="p-2 text-right">Deducted</th>
                                <th className="p-2 text-right">Remaining</th>
                                <th className="p-2 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono">
                              {selectedLoanHistory.payment_history.map(p => (
                                <tr key={p.installment_no}>
                                  <td className="p-2 font-bold">{p.installment_no}</td>
                                  <td className="p-2">{p.period}</td>
                                  <td className="p-2 text-right text-rose-600 font-bold">{fmt(p.deduction_amount)}</td>
                                  <td className="p-2 text-right text-slate-700">{fmt(p.balance_after)}</td>
                                  <td className="p-2 text-center">
                                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-sans font-bold">
                                      {p.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => setSelectedLoanHistory(null)}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                      >
                        Close Ledger
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              REPORT E: GOVERNMENT CONTRIBUTIONS REPORT
             ========================================================================= */}
          {activeTab === 'gov' && (
            <div className="space-y-6">
              {/* Statutory Sub-Navigation */}
              <div className="flex flex-wrap items-center gap-2 print:hidden border-b border-slate-200 pb-2">
                {[
                  { id: 'all', label: 'Consolidated Remittance' },
                  { id: 'sss', label: 'SSS (Social Security R-3)' },
                  { id: 'philhealth', label: 'PhilHealth (RF-1 Schedule)' },
                  { id: 'pagibig', label: 'Pag-IBIG (MCRF Remittance)' },
                  { id: 'bir', label: 'BIR (1601-C Withholding Tax)' }
                ].map(s => (
                  <button
                    key={s.id}
                    onClick={() => setGovSubTab(s.id)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      govSubTab === s.id ? 'bg-[#2E6BE6] text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Statutory Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total SSS Remittance</span>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmt(govData?.totals?.sss_total || filteredGov.reduce((s, e) => s + e.sss_total, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">EE: {fmt(govData?.totals?.sss_ee)} | ER: {fmt(govData?.totals?.sss_er)}</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total PhilHealth Remittance</span>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmt(govData?.totals?.philhealth_total || filteredGov.reduce((s, e) => s + e.philhealth_total, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">EE: {fmt(govData?.totals?.philhealth_ee)} | ER: {fmt(govData?.totals?.philhealth_er)}</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Pag-IBIG Remittance</span>
                  <div className="text-xl font-black text-slate-900 mt-1">
                    {fmt(govData?.totals?.pagibig_total || filteredGov.reduce((s, e) => s + e.pagibig_total, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">EE: {fmt(govData?.totals?.pagibig_ee)} | ER: {fmt(govData?.totals?.pagibig_er)}</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total BIR Tax Withheld</span>
                  <div className="text-xl font-black text-rose-600 mt-1">
                    {fmt(govData?.totals?.bir_tax || filteredGov.reduce((s, e) => s + e.bir_tax, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">TRAIN Law Withholding Tax</div>
                </div>
              </div>

              {/* Master Remittance Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {govSubTab === 'sss' ? 'Social Security System (SSS) R-3 Contribution Schedule' :
                       govSubTab === 'philhealth' ? 'Philippine Health Insurance Corporation (PhilHealth) RF-1 Schedule' :
                       govSubTab === 'pagibig' ? 'Home Development Mutual Fund (Pag-IBIG / HDMF) MCRF Schedule' :
                       govSubTab === 'bir' ? 'Bureau of Internal Revenue (BIR) Form 1601-C Withholding Tax Schedule' :
                       'Consolidated Philippine Government Statutory Contributions & Taxes'}
                    </h2>
                    <p className="text-[11px] text-slate-500">2025 Revised Statutory Contribution Rates (RA 11199, UHC Act RA 11223, HDMF Circular 460)</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    Period: {govData?.period || month}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Emp ID</th>
                        <th className="py-3 px-3">Employee Name</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3 text-right">Basic Salary</th>

                        {(govSubTab === 'all' || govSubTab === 'sss') && (
                          <>
                            <th className="py-3 px-3 text-right text-rose-700">SSS EE</th>
                            <th className="py-3 px-3 text-right text-blue-700">SSS ER</th>
                            <th className="py-3 px-3 text-right font-bold">SSS Total</th>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'philhealth') && (
                          <>
                            <th className="py-3 px-3 text-right text-rose-700">PhilHealth EE</th>
                            <th className="py-3 px-3 text-right text-blue-700">PhilHealth ER</th>
                            <th className="py-3 px-3 text-right font-bold">PhilHealth Total</th>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'pagibig') && (
                          <>
                            <th className="py-3 px-3 text-right text-rose-700">Pag-IBIG EE</th>
                            <th className="py-3 px-3 text-right text-blue-700">Pag-IBIG ER</th>
                            <th className="py-3 px-3 text-right font-bold">Pag-IBIG Total</th>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'bir') && (
                          <th className="py-3 px-3 text-right text-rose-700 font-bold">BIR Tax Withheld</th>
                        )}

                        {govSubTab === 'all' && (
                          <>
                            <th className="py-3 px-3 text-right font-bold text-rose-700">Total EE Withheld</th>
                            <th className="py-3 px-3 text-right font-bold text-blue-700">Total ER Burden</th>
                            <th className="py-3 px-3 text-right font-black text-slate-900">Total Remittance</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredGov.map(e => (
                        <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{e.employee_code}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{e.full_name}</td>
                          <td className="py-3 px-3 text-slate-600">{e.department}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-800">{fmt(e.basic_salary)}</td>

                          {(govSubTab === 'all' || govSubTab === 'sss') && (
                            <>
                              <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.sss_ee)}</td>
                              <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(e.sss_er)}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(e.sss_total)}</td>
                            </>
                          )}

                          {(govSubTab === 'all' || govSubTab === 'philhealth') && (
                            <>
                              <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.philhealth_ee)}</td>
                              <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(e.philhealth_er)}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(e.philhealth_total)}</td>
                            </>
                          )}

                          {(govSubTab === 'all' || govSubTab === 'pagibig') && (
                            <>
                              <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(e.pagibig_ee)}</td>
                              <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(e.pagibig_er)}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(e.pagibig_total)}</td>
                            </>
                          )}

                          {(govSubTab === 'all' || govSubTab === 'bir') && (
                            <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">{fmt(e.bir_tax)}</td>
                          )}

                          {govSubTab === 'all' && (
                            <>
                              <td className="py-3 px-3 text-right font-mono font-bold text-rose-700 bg-rose-50/40">{fmt(e.total_ee_deductions)}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-blue-700 bg-blue-50/40">{fmt(e.total_er_burden)}</td>
                              <td className="py-3 px-3 text-right font-mono font-black text-slate-900 bg-slate-100/60">{fmt(e.total_ee_deductions + e.total_er_burden)}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td colSpan={3} className="py-3 px-3 uppercase text-[10px]">Total Remittance Liability</td>
                        <td className="py-3 px-3 text-right font-mono">{fmt(filteredGov.reduce((s, e) => s + e.basic_salary, 0))}</td>

                        {(govSubTab === 'all' || govSubTab === 'sss') && (
                          <>
                            <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredGov.reduce((s, e) => s + e.sss_ee, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(filteredGov.reduce((s, e) => s + e.sss_er, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono">{fmt(filteredGov.reduce((s, e) => s + e.sss_total, 0))}</td>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'philhealth') && (
                          <>
                            <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredGov.reduce((s, e) => s + e.philhealth_ee, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(filteredGov.reduce((s, e) => s + e.philhealth_er, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono">{fmt(filteredGov.reduce((s, e) => s + e.philhealth_total, 0))}</td>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'pagibig') && (
                          <>
                            <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredGov.reduce((s, e) => s + e.pagibig_ee, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono text-blue-600">{fmt(filteredGov.reduce((s, e) => s + e.pagibig_er, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono">{fmt(filteredGov.reduce((s, e) => s + e.pagibig_total, 0))}</td>
                          </>
                        )}

                        {(govSubTab === 'all' || govSubTab === 'bir') && (
                          <td className="py-3 px-3 text-right font-mono text-rose-600">{fmt(filteredGov.reduce((s, e) => s + e.bir_tax, 0))}</td>
                        )}

                        {govSubTab === 'all' && (
                          <>
                            <td className="py-3 px-3 text-right font-mono text-rose-700 bg-rose-100/50">{fmt(filteredGov.reduce((s, e) => s + e.total_ee_deductions, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono text-blue-700 bg-blue-100/50">{fmt(filteredGov.reduce((s, e) => s + e.total_er_burden, 0))}</td>
                            <td className="py-3 px-3 text-right font-mono text-slate-900 bg-slate-200/60">{fmt(filteredGov.reduce((s, e) => s + (e.total_ee_deductions + e.total_er_burden), 0))}</td>
                          </>
                        )}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT F: ALLOWANCE BREAKDOWN REPORT
             ========================================================================= */}
          {activeTab === 'allowances' && (
            <div className="space-y-6">
              {/* Allowance Totals Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Allowances Disbursed</span>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {fmt(filteredAllowances.reduce((s, a) => s + a.amount, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Across {filteredAllowances.length} assigned allowances</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">De Minimis / Non-Taxable</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {fmt(filteredAllowances.filter(a => a.allowance_category?.includes('Non-Taxable') || a.allowance_category?.includes('De Minimis')).reduce((s, a) => s + a.amount, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Exempt from BIR withholding tax</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Taxable Allowances</span>
                  <div className="text-2xl font-black text-amber-700 mt-1">
                    {fmt(filteredAllowances.filter(a => a.allowance_category === 'Taxable').reduce((s, a) => s + a.amount, 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Subject to standard withholding tax</div>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Detailed Employee Allowance Register</h2>
                    <p className="text-[11px] text-slate-500">Transportation, rice subsidy, meal subsidies, communication allowances & de minimis benefits</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    {filteredAllowances.length} Allowances Assigned
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Emp ID</th>
                        <th className="py-3 px-3">Employee Name</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Allowance Type</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Frequency</th>
                        <th className="py-3 px-3">Effective Date</th>
                        <th className="py-3 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredAllowances.map((a, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{a.employee_code}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{a.full_name}</td>
                          <td className="py-3 px-3 text-slate-600">{a.department}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{a.allowance_type}</td>
                          <td className="py-3 px-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              a.allowance_category?.includes('Non-Taxable') || a.allowance_category?.includes('De Minimis')
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200'
                            }`}>
                              {a.allowance_category || 'Standard'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">{a.frequency}</td>
                          <td className="py-3 px-3 font-mono text-slate-600">{a.effective_date}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">{fmt(a.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td colSpan={7} className="py-3 px-3 uppercase text-[10px]">Total Allowances in Payroll Run</td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-700">{fmt(filteredAllowances.reduce((s, a) => s + a.amount, 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT G: REIMBURSEMENT REPORT
             ========================================================================= */}
          {activeTab === 'reimbursements' && (
            <div className="space-y-6">
              {/* Claims Metric Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Claims Filed</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">{filteredReimbursements.length} Claims</div>
                  <div className="text-[11px] text-slate-500 font-medium">Recorded claims in system</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Requested Amount</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {fmt(filteredReimbursements.reduce((s, c) => s + (Number(c.amount) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">Total gross claim submissions</div>
                </div>

                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Approved for Reimbursement</span>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {fmt(filteredReimbursements.filter(c => c.status === 'Approved').reduce((s, c) => s + (Number(c.amount) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-medium">Cleared for payout inclusion</div>
                </div>

                <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Pending Review</span>
                  <div className="text-2xl font-black text-amber-700 mt-1">
                    {filteredReimbursements.filter(c => c.status === 'Submitted' || c.status === 'Pending').length} Pending
                  </div>
                  <div className="text-[11px] text-amber-700 font-medium">Awaiting director authorization</div>
                </div>
              </div>

              {/* Claims Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Non-Taxable Employee Expense Reimbursements & Claims Ledger</h2>
                    <p className="text-[11px] text-slate-500">Client travel, prescription medical claims, communication expenses & branch operations</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    {filteredReimbursements.length} Claims Logged
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Claim Code</th>
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Claim Category</th>
                        <th className="py-3 px-3">Description</th>
                        <th className="py-3 px-3">Date Filed</th>
                        <th className="py-3 px-3 text-right">Requested</th>
                        <th className="py-3 px-3 text-right">Approved</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-3">Approved By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredReimbursements.map(c => (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{c.claim_code}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{c.full_name}</span>
                            <span className="block text-[10px] text-slate-400 font-mono">{c.employee_code}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{c.department}</td>
                          <td className="py-3 px-3 font-semibold text-slate-800">{c.claim_type}</td>
                          <td className="py-3 px-3 text-slate-600 max-w-[200px] truncate" title={c.description}>{c.description}</td>
                          <td className="py-3 px-3 font-mono text-slate-600">{c.date_filed}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(c.amount)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">{fmt(c.approved_amount)}</td>
                          <td className="py-3 px-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              c.status === 'Approved' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                              c.status === 'Rejected' ? 'bg-rose-100 text-rose-800 border-rose-200' :
                              'bg-amber-100 text-amber-800 border-amber-200'
                            }`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{c.approved_by || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td colSpan={6} className="py-3 px-3 uppercase text-[10px]">Total Approved for Payroll Reimbursement</td>
                        <td className="py-3 px-3 text-right font-mono">{fmt(filteredReimbursements.reduce((s, c) => s + (Number(c.amount) || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-700">{fmt(filteredReimbursements.reduce((s, c) => s + (Number(c.approved_amount) || 0), 0))}</td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT H: 13TH-MONTH PAY REPORT
             ========================================================================= */}
          {activeTab === 'thirteenth' && (
            <div className="space-y-6">
              {/* 13th-Month Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Statutory 13th-Month</span>
                  <div className="text-2xl font-black text-purple-700 mt-1">
                    {fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.thirteenth_month_pay || r.final_amount) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">P.D. 851 Total Annual Liability</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Basic Wages Earned</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.total_basic_earned) || 0), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">Annualized basic salary sum</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Average Payout / Head</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">
                    {filteredThirteenth.length > 0
                      ? fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.thirteenth_month_pay || r.final_amount) || 0), 0) / filteredThirteenth.length)
                      : '₱0.00'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">Per eligible staff member</div>
                </div>

                <div className="bg-purple-50/70 p-4 rounded-xl border border-purple-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800">TRAIN Law Tax Exemption</span>
                  <div className="text-2xl font-black text-purple-700 mt-1">100% Tax-Exempt</div>
                  <div className="text-[11px] text-purple-700 font-medium">Below statutory ₱90,000 threshold</div>
                </div>
              </div>

              {/* 13th-Month Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Consolidated Presidential Decree 851 (13th-Month Pay) Statement</h2>
                    <p className="text-[11px] text-slate-500">Formula: Total Basic Salary Earned / 12 months • Mandated disbursement before December 24</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    Calendar Year {thirteenthData?.year || '2024'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Emp ID</th>
                        <th className="py-3 px-3">Employee Name</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Hire Date</th>
                        <th className="py-3 px-3 text-center">Service Months</th>
                        <th className="py-3 px-3 text-right">Total Basic Salary Earned</th>
                        <th className="py-3 px-3 text-right">Computed 13th-Month</th>
                        <th className="py-3 px-3 text-right">Adjustments</th>
                        <th className="py-3 px-3 text-right font-black text-purple-800">Final Net 13th-Month</th>
                        <th className="py-3 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredThirteenth.map(r => (
                        <tr key={r.id || r.employee_id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{r.employee_code}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{r.employee_name || r.full_name}</td>
                          <td className="py-3 px-3 text-slate-600">{r.department}</td>
                          <td className="py-3 px-3 font-mono text-slate-600">{r.hire_date || '—'}</td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">{r.months_included || r.months_rendered || 12} mos</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(r.total_basic_earned)}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-800">{fmt(r.thirteenth_month_pay || r.computed_amount)}</td>
                          <td className="py-3 px-3 text-right font-mono text-amber-700">
                            {r.adjustments?.length > 0 ? fmt(r.adjustments.reduce((s, a) => s + (Number(a.adjustment_amount) || 0), 0)) : (r.adjustment_amount ? fmt(r.adjustment_amount) : '₱0.00')}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-black text-purple-700 bg-purple-50/50">{fmt(r.thirteenth_month_pay || r.final_amount)}</td>
                          <td className="py-3 px-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              r.status === 'Released' ? 'bg-purple-100 text-purple-800 border-purple-200' :
                              r.status === 'Approved' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                              'bg-blue-100 text-blue-800 border-blue-200'
                            }`}>
                              {r.status || 'Computed'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900">
                      <tr>
                        <td colSpan={5} className="py-3 px-3 uppercase text-[10px]">Total Corporate 13th-Month Outlay</td>
                        <td className="py-3 px-3 text-right font-mono">{fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.total_basic_earned) || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono">{fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.thirteenth_month_pay || r.computed_amount) || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono text-amber-700">
                          {fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.adjustments?.reduce((acc, a) => acc + (Number(a.adjustment_amount) || 0), 0)) || Number(r.adjustment_amount) || 0), 0))}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-purple-700 bg-purple-100/50">{fmt(filteredThirteenth.reduce((s, r) => s + (Number(r.thirteenth_month_pay || r.final_amount) || 0), 0))}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT I: PAYROLL DEDUCTION REPORT
             ========================================================================= */}
          {activeTab === 'deductions' && (
            <div className="space-y-6">
              {/* Deduction Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Statutory Deductions</span>
                  <div className="text-xl font-black text-rose-600 mt-1">
                    {fmt(filteredDeductions.reduce((s, e) => s + (e.sss + e.philhealth + e.pagibig + e.bir_tax), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">SSS + PhilHealth + Pag-IBIG + BIR</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Loan Deductions</span>
                  <div className="text-xl font-black text-rose-600 mt-1">
                    {fmt(filteredDeductions.reduce((s, e) => s + (e.microloan_deduction || 0), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Salary Advances & Gov Loans</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Attendance Penalties</span>
                  <div className="text-xl font-black text-rose-600 mt-1">
                    {fmt(filteredDeductions.reduce((s, e) => s + ((e.tardiness_deduction || 0) + (e.absence_deduction || 0) + (e.undertime_deduction || 0)), 0))}
                  </div>
                  <div className="text-[11px] text-slate-500">Tardiness, Undertime & Absences</div>
                </div>

                <div className="bg-rose-50/70 p-4 rounded-xl border border-rose-200 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">Total Payroll Deductions</span>
                  <div className="text-xl font-black text-rose-700 mt-1">
                    {fmt(filteredDeductions.reduce((s, e) => s + e.total_deductions, 0))}
                  </div>
                  <div className="text-[11px] text-rose-700">Total withholdings from payroll</div>
                </div>
              </div>

              {/* Deductions Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Consolidated Employee Payroll Deductions Schedule</h2>
                    <p className="text-[11px] text-slate-500">Transparent audit of all government withholdings, microloans, and company policy deductions</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                    {filteredDeductions.length} Employees Withheld
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-3">Emp ID</th>
                        <th className="py-3 px-3">Full Name</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3 text-right">SSS</th>
                        <th className="py-3 px-3 text-right">PhilHealth</th>
                        <th className="py-3 px-3 text-right">Pag-IBIG</th>
                        <th className="py-3 px-3 text-right">BIR Tax</th>
                        <th className="py-3 px-3 text-right">Tardiness</th>
                        <th className="py-3 px-3 text-right">Undertime</th>
                        <th className="py-3 px-3 text-right">Absences</th>
                        <th className="py-3 px-3 text-right">Loans</th>
                        <th className="py-3 px-3 text-right">HMO</th>
                        <th className="py-3 px-3 text-right font-black text-rose-800">Total Deductions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium font-mono">
                      {filteredDeductions.map(e => (
                        <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3 font-bold text-slate-700">{e.employee_code}</td>
                          <td className="py-3 px-3 font-sans font-bold text-slate-900">{e.full_name}</td>
                          <td className="py-3 px-3 font-sans text-slate-600">{e.department}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.sss)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.philhealth)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.pagibig)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.bir_tax)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.tardiness_deduction)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.undertime_deduction)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.absence_deduction)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.microloan_deduction)}</td>
                          <td className="py-3 px-3 text-right text-rose-600">{fmt(e.hmo_deduction)}</td>
                          <td className="py-3 px-3 text-right font-black text-rose-700 bg-rose-50/40">{fmt(e.total_deductions)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-bold text-slate-900 font-mono">
                      <tr>
                        <td colSpan={3} className="py-3 px-3 uppercase text-[10px] font-sans">Total Deductions Summary</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.sss, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.philhealth, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.pagibig, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.bir_tax, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.tardiness_deduction, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.undertime_deduction, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.absence_deduction, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.microloan_deduction, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-600">{fmt(filteredDeductions.reduce((s, e) => s + e.hmo_deduction, 0))}</td>
                        <td className="py-3 px-3 text-right text-rose-700 bg-rose-100/50">{fmt(filteredDeductions.reduce((s, e) => s + e.total_deductions, 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              REPORT J: PAYROLL RECORDS LEDGER
             ========================================================================= */}
          {activeTab === 'records' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-slate-900">Payroll Records — Database View</h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Backend-computed payroll items with granular earnings & deduction breakdown
                  </p>
                </div>
                <button
                  onClick={fetchPayrollRecords}
                  disabled={payrollRecordsLoading}
                  className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-500 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${payrollRecordsLoading ? 'animate-spin text-emerald-500' : ''}`} />
                </button>
              </div>

              {payrollRecordsLoading ? (
                <div className="flex items-center justify-center py-12 gap-2 text-slate-500 text-xs">
                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                  Loading database records...
                </div>
              ) : payrollRecords.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <Database className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  No payroll records found for {month}. Compute payroll first to generate records.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Employee</th>
                        <th className="py-2.5 px-3 text-right font-bold text-slate-500 uppercase tracking-wider">Gross Pay</th>
                        <th className="py-2.5 px-3 text-right font-bold text-slate-500 uppercase tracking-wider">Deductions</th>
                        <th className="py-2.5 px-3 text-right font-bold text-slate-500 uppercase tracking-wider">Net Pay</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Status</th>
                        <th className="py-2.5 px-3 text-center font-bold text-slate-500 uppercase tracking-wider">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payrollRecords
                        .filter(r => {
                          if (!searchTerm) return true;
                          const q = searchTerm.toLowerCase();
                          return (r.full_name || r.employee_name || '').toLowerCase().includes(q) ||
                                 (r.employee_code || '').toLowerCase().includes(q) ||
                                 (r.department || '').toLowerCase().includes(q);
                        })
                        .map((r, idx) => {
                          const rid = r.id || r.payroll_item_id || idx + 1;
                          const isExpanded = expandedRecordId === rid;
                          return (
                            <React.Fragment key={rid}>
                              <tr className="hover:bg-slate-50/60 transition-colors">
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-slate-800">{r.full_name || r.employee_name || `Employee #${r.employee_id}`}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">{r.employee_code} · {r.department}</div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-700">{fmt(r.gross_pay)}</td>
                                <td className="py-2.5 px-3 text-right font-mono text-rose-600">{fmt(r.total_deductions)}</td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">{fmt(r.net_pay)}</td>
                                <td className="py-2.5 px-3">
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    r.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' :
                                    r.status === 'Finalized' ? 'bg-blue-100 text-blue-700' :
                                    r.status === 'Approved' ? 'bg-indigo-100 text-indigo-700' :
                                    'bg-slate-100 text-slate-600'
                                  }`}>{r.status || 'Draft'}</span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    onClick={() => {
                                      if (isExpanded) {
                                        setExpandedRecordId(null);
                                      } else {
                                        setExpandedRecordId(rid);
                                        loadRecordDetail(rid);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer transition-colors"
                                    title={isExpanded ? 'Collapse' : 'View earnings & deductions'}
                                  >
                                    {recordDetailLoading[rid]
                                      ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      : isExpanded
                                        ? <ChevronUp className="w-3.5 h-3.5" />
                                        : <ChevronDown className="w-3.5 h-3.5" />
                                    }
                                  </button>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan={6} className="bg-slate-50 px-3 py-3 border-b border-slate-100">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      {/* Earnings */}
                                      <div className="space-y-1">
                                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                                          <Layers className="w-3 h-3" /> Earnings Breakdown
                                        </div>
                                        {(recordEarnings[rid] || []).length === 0 ? (
                                          <p className="text-[11px] text-slate-400 italic">No earnings detail available.</p>
                                        ) : (
                                          <div className="space-y-0.5">
                                            {(recordEarnings[rid] || []).map((e, i) => (
                                              <div key={i} className="flex justify-between text-[11px]">
                                                <span className="text-slate-600">{e.earning_type || e.type}</span>
                                                <span className="font-mono text-slate-800">{fmt(e.amount)}</span>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                      {/* Deductions */}
                                      <div className="space-y-1">
                                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                                          <TrendingDown className="w-3 h-3" /> Deductions Breakdown
                                        </div>
                                        {(recordDeductions[rid] || []).length === 0 ? (
                                          <p className="text-[11px] text-slate-400 italic">No deductions detail available.</p>
                                        ) : (
                                          <div className="space-y-0.5">
                                            {(recordDeductions[rid] || []).map((d, i) => (
                                              <div key={i} className="flex justify-between text-[11px]">
                                                <span className="text-slate-600">{d.deduction_type || d.type}</span>
                                                <span className="font-mono text-rose-600">{fmt(d.amount)}</span>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      }
                    </tbody>
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50">
                      <tr>
                        <td className="py-3 px-3 font-black text-slate-800 text-xs">TOTAL ({payrollRecords.length} records)</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">{fmt(payrollRecords.reduce((s, r) => s + Number(r.gross_pay || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">{fmt(payrollRecords.reduce((s, r) => s + Number(r.total_deductions || 0), 0))}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">{fmt(payrollRecords.reduce((s, r) => s + Number(r.net_pay || 0), 0))}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              REPORT K: ADJUSTMENTS AUDIT LOG
             ========================================================================= */}
          {activeTab === 'adjustments_log' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-slate-900">Payroll Adjustments Log</h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Post-finalization corrections, back pay entries, and manual adjustments audit trail
                  </p>
                </div>
                <button
                  onClick={fetchPayrollAdjustments}
                  disabled={payrollAdjustmentsLoading}
                  className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-500 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${payrollAdjustmentsLoading ? 'animate-spin text-amber-500' : ''}`} />
                </button>
              </div>

              {payrollAdjustmentsLoading ? (
                <div className="flex items-center justify-center py-12 gap-2 text-slate-500 text-xs">
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                  Loading adjustments...
                </div>
              ) : payrollAdjustments.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <SlidersHorizontal className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  No adjustments recorded for {month}.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Employee</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Type</th>
                        <th className="py-2.5 px-3 text-right font-bold text-slate-500 uppercase tracking-wider">Amount</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Period</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Reason</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Created By</th>
                        <th className="py-2.5 px-3 text-left font-bold text-slate-500 uppercase tracking-wider">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payrollAdjustments
                        .filter(a => {
                          if (!searchTerm) return true;
                          const q = searchTerm.toLowerCase();
                          return (a.employee_name || '').toLowerCase().includes(q) ||
                                 (a.adjustment_type || '').toLowerCase().includes(q) ||
                                 (a.reason || '').toLowerCase().includes(q);
                        })
                        .map((adj, idx) => (
                          <tr key={adj.id || idx} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-slate-800">
                              <div>{adj.employee_name || `Employee #${adj.employee_id}`}</div>
                              {adj.employee_code && <div className="text-[10px] text-slate-400 font-mono">{adj.employee_code}</div>}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                adj.adjustment_type === 'Penalty' ? 'bg-rose-100 text-rose-700' :
                                adj.adjustment_type === 'Bonus' ? 'bg-emerald-100 text-emerald-700' :
                                adj.adjustment_type === 'Backpay' ? 'bg-blue-100 text-blue-700' :
                                'bg-amber-100 text-amber-700'
                              }`}>{adj.adjustment_type || 'Other'}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">{fmt(adj.amount)}</td>
                            <td className="py-2.5 px-3 text-slate-600">{adj.period || '—'}</td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-[200px]">
                              <div className="truncate" title={adj.reason}>{adj.reason}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{adj.created_by_name || adj.created_by || '—'}</td>
                            <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                              {adj.created_at ? new Date(adj.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                            </td>
                          </tr>
                        ))
                      }
                    </tbody>
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50">
                      <tr>
                        <td className="py-3 px-3 font-black text-slate-800 text-xs" colSpan={2}>
                          TOTAL ({payrollAdjustments.length} adjustments)
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                          {fmt(payrollAdjustments.reduce((s, a) => s + Number(a.amount || 0), 0))}
                        </td>
                        <td colSpan={4} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Print Signature Section */}
          <div className="hidden print:block pt-8 border-t border-slate-300 mt-8">
            <div className="grid grid-cols-3 gap-8 text-center text-xs">
              <div>
                <p className="text-slate-500 mb-8">Prepared By:</p>
                <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                  {user?.full_name || 'Liza Gomez (HR Manager)'}
                </div>
                <p className="text-[10px] text-slate-500">HR & Payroll Specialist</p>
              </div>

              <div>
                <p className="text-slate-500 mb-8">Audited By:</p>
                <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                  Gabriel Tan
                </div>
                <p className="text-[10px] text-slate-500">Senior Financial Controller</p>
              </div>

              <div>
                <p className="text-slate-500 mb-8">Approved For Release:</p>
                <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                  Diana Sterling
                </div>
                <p className="text-[10px] text-slate-500">Finance & Managing Director</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { size: landscape; margin: 10mm 12mm; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}
