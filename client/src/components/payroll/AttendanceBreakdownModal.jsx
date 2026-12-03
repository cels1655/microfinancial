import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Clock,
  DollarSign,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  FileText,
  Building,
  User,
  Zap,
  Info
} from 'lucide-react';
import { usePrivacy, isPrivacyActive } from '../../context/PrivacyContext';

function fmt(n) {
  if (isPrivacyActive()) return '₱••••••';
  const val = Number(n || 0);
  if (val < 0) {
    return '-₱' + Math.abs(val).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return '₱' + val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function AttendanceBreakdownModal({ employee, period, onClose }) {
  useEffect(() => {
    document.body.classList.add('has-payroll-modal');
    return () => {
      document.body.classList.remove('has-payroll-modal');
    };
  }, []);

  if (!employee) return null;

  const att = employee.attendance_breakdown || {};
  const logs = att.clock_in_out_records || [];
  const dtrVal = employee.dtr_validation || { is_valid: true, issues: [] };

  const content = (
    <div className="fixed inset-0 z-[9999] overflow-y-auto flex items-start justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0E1A2D] w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 flex flex-col">
        {/* Header */}
        <div className="bg-[#0B1F3A] text-white p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/30 text-blue-300 border border-blue-400/30">
                Attendance-Based Payroll Breakdown
              </span>
              <span className="text-xs text-slate-300 font-mono">
                {period?.period_name || employee.cut_off_type || 'Payroll Cycle'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {employee.first_name} {employee.last_name}
            </h2>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
              <span>ID: <strong className="text-white font-mono">{employee.employee_code}</strong></span>
              <span>Dept: <strong className="text-white">{employee.department}</strong></span>
              <span>Position: <strong className="text-white">{employee.position}</strong></span>
              <span>Status: <strong className="text-emerald-400">{employee.employment_status || 'Active'}</strong></span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto max-h-[75vh]">
          {/* Rate Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Monthly Base</div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {fmt(employee.monthly_base_salary)}
              </div>
              <div className="text-[10px] text-slate-400">Allocated: {fmt(employee.basic_salary)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Daily Rate</div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {fmt(employee.daily_rate)}
              </div>
              <div className="text-[10px] text-slate-400">Formula: Base / 22 days</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hourly Rate</div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {fmt(employee.hourly_rate)}
              </div>
              <div className="text-[10px] text-slate-400">Minute: {fmt(employee.minute_rate)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Net Take-Home</div>
              <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {fmt(employee.net_salary || employee.net_pay)}
              </div>
              <div className="text-[10px] text-slate-400">Gross: {fmt(employee.gross_salary || employee.gross_pay)}</div>
            </div>
          </div>

          {/* DTR Pre-flight Validation Status */}
          {!dtrVal.is_valid && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">DTR Validation Warning for this Employee:</span>
                <ul className="list-disc list-inside mt-1 space-y-0.5 text-amber-800">
                  {dtrVal.issues.map((iss, i) => (
                    <li key={i}>{iss}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* DTR Attendance Punch Logs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2E6BE6]" />
                <span>Cut-off Daily Time Record (DTR) &amp; Clock-in/out Logs</span>
              </h3>
              <span className="text-[11px] text-slate-500">
                {logs.length} punch log(s) found
              </span>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Day Classification</th>
                      <th className="py-2.5 px-3 whitespace-nowrap font-mono">Clock In</th>
                      <th className="py-2.5 px-3 whitespace-nowrap font-mono">Clock Out</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Reg Hrs</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Overtime</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Late</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Undertime</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-center">Night Diff</th>
                      <th className="py-2.5 px-3 whitespace-nowrap text-right">Approval</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-400 text-xs">
                          No punch logs recorded for this employee in the selected cut-off period.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {log.date}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200">
                              {log.day_type}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">
                            {log.time_in ? (
                              <span className="text-slate-900 dark:text-slate-100 font-semibold">{log.time_in}</span>
                            ) : (
                              <span className="text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Missing</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">
                            {log.time_out ? (
                              <span className="text-slate-900 dark:text-slate-100 font-semibold">{log.time_out}</span>
                            ) : (
                              <span className="text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Missing</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono">
                            {log.regular_hours || 8.0}h
                          </td>
                          <td className="py-2 px-3 text-center font-mono">
                            {Number(log.overtime_hours) > 0 ? (
                              <span className="text-[#2E6BE6] font-bold">+{log.overtime_hours}h</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono">
                            {Number(log.late_minutes) > 0 ? (
                              <span className="text-amber-600 font-semibold">-{log.late_minutes}m</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono">
                            {Number(log.undertime_minutes) > 0 ? (
                              <span className="text-amber-700 font-semibold">-{log.undertime_minutes}m</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono">
                            {Number(log.night_diff_hours) > 0 ? (
                              <span className="text-indigo-600 font-semibold">{log.night_diff_hours}h</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {log.approval_status === 'Approved' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Approved</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                <span>Pending</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Detailed Earnings Computation Breakdown */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              <span>1. Itemized Earnings &amp; Premium Calculations (Philippine Labor Code)</span>
            </h3>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {/* Basic Salary */}
              <div className="p-3 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">Basic Salary for Period</div>
                  <div className="text-[11px] text-slate-500">
                    {employee.is_semi_monthly ? 'Semi-Monthly cut-off allocation (Basic / 2)' : 'Full monthly base pay'}
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-slate-900 dark:text-white">
                  {fmt(employee.basic_salary)}
                </div>
              </div>

              {/* Regular Overtime */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Regular Overtime (Ordinary Working Day)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {employee.regular_ot_hours || 0} hrs &times; {fmt(employee.hourly_rate)}/hr &times; 125% (DOLE Art. 87)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-[#2E6BE6]">
                  +{fmt(employee.regular_ot_pay || employee.regular_overtime)}
                </div>
              </div>

              {/* Special Holiday Pay & OT */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Special Holiday Pay &amp; Overtime
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Premium: {employee.special_holiday_hours || 0} hrs (+30%) • OT: {employee.special_holiday_ot_hours || 0} hrs (169%) (DOLE Art. 93)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-amber-700">
                  +{fmt((Number(employee.special_holiday_pay) || 0) + (Number(employee.special_holiday_ot_pay) || 0))}
                </div>
              </div>

              {/* Regular Holiday Pay & OT */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Regular Holiday Pay &amp; Overtime (Double Pay)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Premium: {employee.regular_holiday_hours || 0} hrs (+100%) • OT: {employee.regular_holiday_ot_hours || 0} hrs (260%) (DOLE Art. 94)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-blue-700">
                  +{fmt((Number(employee.regular_holiday_pay) || 0) + (Number(employee.regular_holiday_ot_pay) || 0))}
                </div>
              </div>

              {/* Rest Day Overtime */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Rest Day Overtime
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {employee.rest_day_ot_hours || 0} hrs &times; 169% multiplier (DOLE Art. 93)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                  +{fmt(employee.rest_day_ot_pay || employee.rest_day_overtime)}
                </div>
              </div>

              {/* Night Shift Differential */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Night Shift Differential (NSD)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {employee.night_diff_hours || 0} hrs &times; 10% premium rate between 10:00 PM – 6:00 AM (DOLE Art. 86)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-indigo-700">
                  +{fmt(employee.night_diff_pay || employee.night_differential)}
                </div>
              </div>

              {/* Hourly Allowance */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Hourly Operational Field Allowance
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {employee.hourly_allowance_hours || employee.regular_hours || 0} regular hours &times; ₱25.00/hr (Configurable Policy)
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-emerald-700">
                  +{fmt(employee.hourly_allowance_pay || employee.hourly_allowance)}
                </div>
              </div>

              {/* Other Applicable Allowances */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Other Applicable Allowances (De Minimis &amp; Taxable)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Rice subsidy, clothing &amp; transport incentives allocated for period
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-emerald-700">
                  +{fmt(employee.other_allowances)}
                </div>
              </div>

              {/* Gross Total */}
              <div className="p-3.5 flex items-center justify-between bg-slate-100/70 dark:bg-slate-800/80 font-bold">
                <span className="text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Total Gross Salary
                </span>
                <span className="font-mono text-base text-slate-900 dark:text-white">
                  {fmt(employee.gross_salary || employee.gross_pay)}
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Deductions Breakdown */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
              <span>2. Itemized Deductions &amp; Statutory Contributions</span>
            </h3>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {/* Tardiness */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">Tardiness / Late Arrival Penalty</div>
                  <div className="text-[11px] text-slate-500">
                    {employee.late_minutes || 0} minutes &times; {fmt(employee.minute_rate)}/min
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  {employee.late_minutes > 0 ? `-${fmt(employee.tardiness_deduction)}` : '₱0.00'}
                </div>
              </div>

              {/* Undertime */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">Undertime Penalty</div>
                  <div className="text-[11px] text-slate-500">
                    {employee.undertime_minutes || 0} minutes &times; {fmt(employee.minute_rate)}/min
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  {employee.undertime_minutes > 0 ? `-${fmt(employee.undertime_deduction)}` : '₱0.00'}
                </div>
              </div>

              {/* Absences (LWOP) */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">Absences (Leave Without Pay)</div>
                  <div className="text-[11px] text-slate-500">
                    {employee.absent_days || 0} day(s) &times; {fmt(employee.daily_rate)}/day
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  {employee.absent_days > 0 ? `-${fmt(employee.absence_deduction)}` : '₱0.00'}
                </div>
              </div>

              {/* Government Contributions Header */}
              <div className="p-3 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Total Government Contributions (SSS, PhilHealth, Pag-IBIG)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    SSS: {fmt(employee.sss)} • PhilHealth: {fmt(employee.philhealth)} • Pag-IBIG: {fmt(employee.pagibig)}
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  -{fmt(employee.total_government_contributions || (Number(employee.sss || 0) + Number(employee.philhealth || 0) + Number(employee.pagibig || 0)))}
                </div>
              </div>

              {/* Withholding Tax */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">BIR Withholding Tax</div>
                  <div className="text-[11px] text-slate-500">RA 10963 TRAIN Law graduated withholding bracket</div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  -{fmt(employee.bir_tax)}
                </div>
              </div>

              {/* HMO */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">HMO Healthcare Premium (Employee Share)</div>
                  <div className="text-[11px] text-slate-500">Plan: {employee.hmo_plan || 'Company HMO'}</div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  -{fmt(employee.hmo_deduction)}
                </div>
              </div>

              {/* Microloans */}
              <div className="p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">Microloans &amp; Salary Advances</div>
                  <div className="text-[11px] text-slate-500">
                    {employee.loans_breakdown?.length > 0 
                      ? `${employee.loans_breakdown.length} active installment(s)` 
                      : (employee.loan_type || 'None')}
                  </div>
                </div>
                <div className="text-right font-mono font-bold text-rose-600">
                  -{fmt(employee.microloan_deduction)}
                </div>
              </div>

              {/* Total Deductions Footer */}
              <div className="p-3.5 flex items-center justify-between bg-rose-50/70 dark:bg-rose-950/20 font-bold">
                <span className="text-rose-900 dark:text-rose-300 uppercase tracking-wider text-[11px]">
                  Total Deductions
                </span>
                <span className="font-mono text-base text-rose-700 dark:text-rose-400">
                  -{fmt(employee.total_deductions)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 dark:bg-slate-900 p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Computed under DOLE Labor Standards &amp; BIR TRAIN Law
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 text-white hover:bg-slate-900 font-semibold text-xs transition-colors cursor-pointer"
          >
            Close Breakdown
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
