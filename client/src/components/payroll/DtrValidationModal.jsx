import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  Building,
  Check,
  AlertCircle
} from 'lucide-react';

export default function DtrValidationModal({ validation, onClose, onNavigateToTimekeeping }) {
  useEffect(() => {
    document.body.classList.add('has-payroll-modal');
    return () => {
      document.body.classList.remove('has-payroll-modal');
    };
  }, []);

  if (!validation) return null;

  const statuses = validation.employee_dtr_statuses || [];
  const incomplete = statuses.filter(s => !s.is_valid);
  const complete = statuses.filter(s => s.is_valid);

  const modal = (
    <div className="fixed inset-0 z-[9999] overflow-y-auto flex items-start justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0E1A2D] w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 flex flex-col">
        {/* Header */}
        <div className="bg-[#0B1F3A] text-white p-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/30 text-amber-300 border border-amber-400/30">
                Pre-Flight Validation Check
              </span>
              <span className="text-xs text-slate-300 font-mono">
                {validation.period_name}
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight">
              DTR &amp; Attendance Records Validation
            </h2>
            <p className="text-xs text-slate-300">
              Audit for missing clock-ins, missing clock-outs, and pending approvals before payroll execution
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overview Stats */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] uppercase font-bold text-slate-400">Total Employees</div>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
              {validation.total_employees}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
            <div className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">Complete DTR</div>
            <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 mt-0.5">
              {validation.complete_dtr_count}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
            <div className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">Incomplete DTR</div>
            <div className="text-lg font-black text-amber-700 dark:text-amber-400 mt-0.5">
              {validation.incomplete_dtr_count}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
            <div className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400">Pending Approvals</div>
            <div className="text-lg font-black text-blue-700 dark:text-blue-400 mt-0.5">
              {validation.total_pending_logs}
            </div>
          </div>
        </div>

        {/* Issues List */}
        <div className="p-5 space-y-4 overflow-y-auto max-h-[60vh]">
          {incomplete.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                All Attendance Records Validated &amp; Ready
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                No missing clock-ins, missing clock-outs, or unapproved records found for this period. Payroll computation can proceed safely.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Flagged Employees Requiring DTR Review ({incomplete.length})
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 text-[10px] uppercase font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">DTR Issues Detected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                    {incomplete.map((item) => (
                      <tr key={item.employee_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 dark:text-white">{item.employee_name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{item.employee_code}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {item.department}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            Attention Needed
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <ul className="list-disc list-inside space-y-0.5 text-rose-600 dark:text-rose-400 text-[11px] font-medium">
                            {item.issues.map((iss, i) => (
                              <li key={i}>{iss}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-900 p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {incomplete.length > 0 ? 'Resolve DTR discrepancies in Timekeeping before payroll approval' : 'Ready for processing'}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 text-white hover:bg-slate-900 font-semibold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
