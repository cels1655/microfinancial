import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { usePrivacy, isPrivacyActive } from '../../context/PrivacyContext';
import {
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Building,
  Clock,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  FileText,
  Eye,
  Calendar,
  Layers,
  ChevronDown,
  Loader2,
  AlertCircle
} from 'lucide-react';
import AttendanceBreakdownModal from './AttendanceBreakdownModal';
import DtrValidationModal from './DtrValidationModal';
import PayslipModal from '../payslips/PayslipModal';

function fmt(n) {
  if (isPrivacyActive()) return '₱••••••';
  const val = Number(n || 0);
  return '₱' + val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PayrollQuickViewDashboard({ 
  currentMonth = 'July 2024',
  allPeriods = [],
  onPeriodChange 
}) {
  const [selectedPeriod, setSelectedPeriod] = useState(currentMonth);
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [quickViewData, setQuickViewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [breakdownEmployee, setBreakdownEmployee] = useState(null);
  const [showDtrModal, setShowDtrModal] = useState(false);
  const [selectedPayslipId, setSelectedPayslipId] = useState(null);

  // Sync selected period if parent changes it
  useEffect(() => {
    if (currentMonth && currentMonth !== selectedPeriod) {
      setSelectedPeriod(currentMonth);
    }
  }, [currentMonth]);

  const loadQuickView = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getPayrollQuickView({
        month: selectedPeriod,
        department: selectedDept,
        employment_status: selectedStatus,
        search: searchTerm
      });
      if (data && !data.error) {
        setQuickViewData(data);
      }
    } catch (err) {
      console.error('Error fetching payroll quick view:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod, selectedDept, selectedStatus, searchTerm]);

  useEffect(() => {
    loadQuickView();
  }, [loadQuickView]);

  const handlePeriodSelect = (p) => {
    setSelectedPeriod(p);
    if (onPeriodChange) onPeriodChange(p);
  };

  const metrics = quickViewData?.metrics || {
    total_employees: 0,
    total_gross_salary: 0,
    total_government_contributions: 0,
    total_other_deductions: 0,
    total_allowances: 0,
    total_net_payroll: 0,
    pending_records: 0,
    approved_records: 0,
    released_records: 0
  };

  const dtrVal = quickViewData?.dtr_validation;
  const records = quickViewData?.records || [];

  const departments = ['All', 'Engineering', 'Finance', 'Human Resources', 'Operations', 'Product', 'Design', 'Facilities', 'Client Services'];
  const employmentStatuses = ['All', 'Active', 'On-Leave', 'Full-time', 'Part-time', 'Contractual'];

  return (
    <div className="space-y-6">
      {/* Quick View Filter Toolbar */}
      <div className="bg-white dark:bg-[#0E1A2D] p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <div className="w-1.5 h-5 bg-[#2E6BE6] rounded-full" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>Payroll Quick View Dashboard</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-[#2E6BE6] border border-blue-200">
                Live Database Telemetry
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Period Status:</span>
            <span className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
              quickViewData?.period_status === 'Paid' || quickViewData?.period_status === 'Finalized'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : quickViewData?.period_status === 'Approved'
                ? 'bg-blue-50 text-[#2E6BE6] border border-blue-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}>
              {quickViewData?.period_status || 'Draft'}
            </span>
          </div>
        </div>

        {/* 4 Interactive Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {/* 1. Payroll Period Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Payroll Period
            </label>
            <div className="relative">
              <select
                value={selectedPeriod}
                onChange={(e) => handlePeriodSelect(e.target.value)}
                className="w-full appearance-none bg-slate-50/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 px-3 py-2 pr-8 rounded-xl outline-none focus:border-[#2E6BE6] cursor-pointer shadow-xs"
              >
                {allPeriods.length > 0 ? (
                  allPeriods.map(p => (
                    <option key={p.period_name} value={p.period_name}>
                      {p.period_name} ({p.status || 'Draft'})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="September 16–30, 2026">September 16–30, 2026 (2nd Cut-off)</option>
                    <option value="September 1–15, 2026">September 1–15, 2026 (1st Cut-off)</option>
                    <option value="July 2024">July 2024 (Monthly)</option>
                    <option value="July 1–15, 2024">July 1–15, 2024 (1st Cut-off)</option>
                    <option value="July 16–31, 2024">July 16–31, 2024 (2nd Cut-off)</option>
                  </>
                )}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
            </div>
          </div>

          {/* 2. Employee Search Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Employee Search
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search name, code, position..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-slate-50/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 rounded-xl outline-none focus:border-[#2E6BE6] shadow-xs"
              />
            </div>
          </div>

          {/* 3. Department Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Department
            </label>
            <div className="relative">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full appearance-none bg-slate-50/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 px-3 py-2 pr-8 rounded-xl outline-none focus:border-[#2E6BE6] cursor-pointer shadow-xs"
              >
                {departments.map(d => (
                  <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
            </div>
          </div>

          {/* 4. Employment Status Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Employment Status
            </label>
            <div className="relative">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full appearance-none bg-slate-50/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 px-3 py-2 pr-8 rounded-xl outline-none focus:border-[#2E6BE6] cursor-pointer shadow-xs"
              >
                {employmentStatuses.map(s => (
                  <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* DTR Pre-Flight Validation Alert Banner */}
      {dtrVal && (
        <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs ${
          dtrVal.can_process
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950 dark:bg-emerald-950/20 dark:border-emerald-800/40 dark:text-emerald-300'
            : 'bg-amber-50 border-amber-200 text-amber-950 dark:bg-amber-950/20 dark:border-amber-800/40 dark:text-amber-300'
        }`}>
          <div className="flex items-center gap-3">
            {dtrVal.can_process ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 animate-pulse" />
            )}
            <div>
              <span className="font-extrabold">DTR Attendance Integration Validation:</span>{' '}
              {dtrVal.can_process ? (
                <span>All {dtrVal.total_employees} employee attendance records are complete, approved, and reconciled.</span>
              ) : (
                <span>
                  <strong>{dtrVal.incomplete_dtr_count} employee(s)</strong> have DTR discrepancies ({dtrVal.total_missing_punches} missing punch(es), {dtrVal.total_pending_logs} pending approval).
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDtrModal(true)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 font-bold text-xs text-slate-800 dark:text-slate-100 shadow-xs cursor-pointer shrink-0"
          >
            {dtrVal.can_process ? 'View DTR Audit Status' : 'Review Incomplete DTRs'}
          </button>
        </div>
      )}

      {/* Unified Financial Ledger Summary Strip */}
      <div className="bg-white dark:bg-[#0E1A2D] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          {/* 1. Headcount */}
          <div className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Employees in Payroll</span>
              <Users className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : metrics.total_employees}
            </div>
            <div className="text-[11px] text-slate-400">Active roster count</div>
          </div>

          {/* 2. Gross Salary */}
          <div className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Total Gross Salary</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : fmt(metrics.total_gross_salary)}
            </div>
            <div className="text-[11px] text-slate-400">Basic + OT + Premiums + Allowances</div>
          </div>

          {/* 3. Total Statutory & Other Deductions */}
          <div className="p-4 space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Statutory &amp; Other Deductions</span>
              <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 font-mono tabular-nums">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : fmt((metrics.total_government_contributions || 0) + (metrics.total_other_deductions || 0))}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              Gov&apos;t: {fmt(metrics.total_government_contributions)} · Other: {fmt(metrics.total_other_deductions)}
            </div>
          </div>

          {/* 4. Net Payroll (accent left-border highlight) */}
          <div className="p-4 space-y-1 border-l-0 lg:border-l-[3px] lg:border-l-[#2E6BE6] bg-slate-50/60 dark:bg-slate-900/40">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E6BE6] uppercase tracking-wider">
              <span>Total Net Payroll</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#2E6BE6]" />
            </div>
            <div className="text-2xl font-black text-[#2E6BE6] dark:text-blue-400 font-mono tabular-nums">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : fmt(metrics.total_net_payroll)}
            </div>
            <div className="text-[11px] text-slate-500">Net disbursement after deductions</div>
          </div>
        </div>

        {/* Secondary Compact Status & Allowance Strip */}
        <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-semibold">Total Allowances:</span>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {loading ? '—' : fmt(metrics.total_allowances)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Pending: <strong className="font-mono">{metrics.pending_records}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E6BE6]" />
              Approved: <strong className="font-mono">{metrics.approved_records}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Released: <strong className="font-mono">{metrics.released_records}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Quick View Employee Records Table */}
      <div className="bg-white dark:bg-[#0E1A2D] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Employee Payroll Computation Register
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Showing {records.length} records retrieved from actual database calculations
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#2E6BE6]" />
            <p className="text-xs mt-2">Loading live database records...</p>
          </div>
        ) : records.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No employee records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 text-[10px] uppercase font-bold">
                <tr>
                  <th className="py-3 px-3.5">Employee</th>
                  <th className="py-3 px-3.5">Department</th>
                  <th className="py-3 px-3 text-right">Basic Pay</th>
                  <th className="py-3 px-3 text-center">Reg Hrs</th>
                  <th className="py-3 px-3 text-right">Overtime</th>
                  <th className="py-3 px-3 text-right">Holiday</th>
                  <th className="py-3 px-3 text-right">Allowances</th>
                  <th className="py-3 px-3 text-right font-black">Gross Pay</th>
                  <th className="py-3 px-3 text-right">Gov't Contrib</th>
                  <th className="py-3 px-3 text-right">Other Ded</th>
                  <th className="py-3 px-3.5 text-right font-black text-[#2E6BE6]">Net Salary</th>
                  <th className="py-3 px-3 text-center">DTR Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                {records.map((emp) => {
                  const hasDtrIssues = emp.dtr_validation && !emp.dtr_validation.is_valid;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {emp.first_name} {emp.last_name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {emp.employee_code} • {emp.position}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 dark:text-slate-300">
                        {emp.department}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {fmt(emp.basic_salary || emp.basic_pay)}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-slate-600 dark:text-slate-400">
                        {emp.regular_working_hours || emp.regular_hours || 0}h
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-blue-600 font-medium">
                        {Number(emp.ot_pay || emp.regular_overtime) > 0 ? fmt(emp.ot_pay || emp.regular_overtime) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-amber-700 font-medium">
                        {Number(emp.holiday_pay || emp.special_holiday_pay || emp.regular_holiday_pay) > 0 
                          ? fmt(emp.holiday_pay || emp.special_holiday_pay || emp.regular_holiday_pay) 
                          : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700 font-medium">
                        {Number(emp.total_allowances || emp.allowances) > 0 ? fmt(emp.total_allowances || emp.allowances) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {fmt(emp.gross_salary || emp.gross_pay)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600 font-medium">
                        -{fmt(emp.total_government_contributions || (Number(emp.sss || 0) + Number(emp.philhealth || 0) + Number(emp.pagibig || 0)))}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-amber-800 dark:text-amber-400 font-medium">
                        -{fmt(emp.total_other_deductions)}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono font-black text-[#2E6BE6] dark:text-blue-400">
                        {fmt(emp.net_salary || emp.net_pay)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {hasDtrIssues ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            Flagged
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Reconciled
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setBreakdownEmployee(emp)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2E6BE6] font-bold text-[11px] border border-blue-200 shadow-2xs transition-colors cursor-pointer"
                        >
                          Breakdown
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPayslipId(emp.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] border border-slate-200 shadow-2xs transition-colors cursor-pointer"
                        >
                          Payslip
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Attendance & Salary Computation Breakdown Modal */}
      {breakdownEmployee && (
        <AttendanceBreakdownModal
          employee={breakdownEmployee}
          period={quickViewData}
          onClose={() => setBreakdownEmployee(null)}
        />
      )}

      {/* DTR Pre-Flight Validation Modal */}
      {showDtrModal && dtrVal && (
        <DtrValidationModal
          validation={dtrVal}
          onClose={() => setShowDtrModal(false)}
        />
      )}

      {/* Digital Payslip Modal */}
      {selectedPayslipId && (
        <PayslipModal
          employeeId={selectedPayslipId}
          selectedMonth={selectedPeriod}
          onClose={() => setSelectedPayslipId(null)}
        />
      )}
    </div>
  );
}
