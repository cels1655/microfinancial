import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Search,
  DollarSign,
  FileText,
  User,
  Calendar,
  ChevronDown,
  Clock
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { canPerformAction } from '../../utils/rbac';

function fmt(val) {
  const n = Number(val || 0);
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const ADJUSTMENT_TYPES = [
  { value: 'Backpay', label: 'Back Pay', desc: 'Wages owed from a previous period' },
  { value: 'Underpayment', label: 'Underpayment Correction', desc: 'Correction for underpaid salary' },
  { value: 'Deduction Refund', label: 'Deduction Refund', desc: 'Refund of an erroneous deduction' },
  { value: 'Bonus', label: 'Bonus / Incentive', desc: 'One-time bonus or performance incentive' },
  { value: 'Penalty', label: 'Penalty / Fine', desc: 'Disciplinary deduction' },
  { value: 'Reimbursement', label: 'Expense Reimbursement', desc: 'Approved out-of-pocket reimbursement' },
  { value: 'Other', label: 'Other Adjustment', desc: 'Manual post-finalization adjustment' },
];

export default function PayrollAdjustmentsModal({ isOpen, onClose, period, employees = [] }) {
  const { user } = useAuth();
  const canCreate = canPerformAction(user?.role, 'MANAGE_PAYROLL') ||
    ['admin', 'director', 'officer'].includes(user?.role);

  // List state
  const [adjustments, setAdjustments] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formEmployee, setFormEmployee] = useState('');
  const [formType, setFormType] = useState('Backpay');
  const [formAmount, setFormAmount] = useState('');
  const [formReason, setFormReason] = useState('');
  const [formPeriod, setFormPeriod] = useState(period || '');
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null); // { success, message }

  const fetchAdjustments = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const filters = {};
      if (period) filters.period = period;
      const res = await api.getPayrollAdjustments(filters);
      setAdjustments(res?.adjustments || res || []);
    } catch (err) {
      setListError(err.message || 'Failed to load adjustments');
    } finally {
      setListLoading(false);
    }
  }, [period]);

  useEffect(() => {
    if (isOpen) {
      setFormPeriod(period || '');
      fetchAdjustments();
    }
  }, [isOpen, period, fetchAdjustments]);

  const validateForm = () => {
    const errs = {};
    if (!formEmployee) errs.employee = 'Please select an employee.';
    if (!formAmount || isNaN(Number(formAmount)) || Number(formAmount) <= 0) {
      errs.amount = 'Amount must be a positive number.';
    }
    if (!formReason || formReason.trim().length < 5) {
      errs.reason = 'Reason must be at least 5 characters.';
    }
    if (!formPeriod) errs.period = 'Please specify a payroll period.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    setSubmitResult(null);
    try {
      await api.createPayrollAdjustment({
        employee_id: formEmployee,
        adjustment_type: formType,
        amount: Number(formAmount),
        reason: formReason.trim(),
        period: formPeriod,
      });
      setSubmitResult({ success: true, message: 'Adjustment recorded successfully.' });
      setFormEmployee('');
      setFormType('Backpay');
      setFormAmount('');
      setFormReason('');
      setFormErrors({});
      setShowForm(false);
      fetchAdjustments();
    } catch (err) {
      setSubmitResult({ success: false, message: err.message || 'Failed to create adjustment.' });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAdjustments = adjustments.filter(a => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (a.employee_name || '').toLowerCase().includes(q) ||
      (a.employee_code || '').toLowerCase().includes(q) ||
      (a.adjustment_type || '').toLowerCase().includes(q) ||
      (a.reason || '').toLowerCase().includes(q)
    );
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Payroll Adjustments</h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Post-finalization corrections & manual adjustments
                {period && <> · <span className="font-semibold text-slate-700">{period}</span></>}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Submit Result Banner */}
          {submitResult && (
            <div className={`flex items-center gap-3 p-3 rounded-xl border text-sm font-medium ${
              submitResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              {submitResult.success
                ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                : <AlertCircle className="w-4 h-4 shrink-0" />
              }
              {submitResult.message}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by employee, type, or reason..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-400 focus:bg-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchAdjustments}
                disabled={listLoading}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${listLoading ? 'animate-spin text-amber-500' : ''}`} />
              </button>
              {canCreate && (
                <button
                  onClick={() => { setShowForm(f => !f); setSubmitResult(null); }}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  <span>New Adjustment</span>
                </button>
              )}
            </div>
          </div>

          {/* New Adjustment Form */}
          {showForm && canCreate && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-black text-amber-900">Record New Adjustment</h3>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Employee */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <User className="w-3 h-3" /> Employee
                    </label>
                    <div className="relative">
                      <select
                        value={formEmployee}
                        onChange={e => setFormEmployee(e.target.value)}
                        className={`w-full text-xs px-3 py-2 border rounded-xl bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400 appearance-none cursor-pointer ${
                          formErrors.employee ? 'border-rose-400' : 'border-slate-200'
                        }`}
                      >
                        <option value="">Select employee...</option>
                        {employees.map(emp => (
                          <option key={emp.id || emp.employee_id} value={emp.id || emp.employee_id}>
                            {emp.full_name || emp.name} ({emp.employee_code || emp.id})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {formErrors.employee && (
                      <p className="text-[10px] text-rose-600 font-medium">{formErrors.employee}</p>
                    )}
                  </div>

                  {/* Adjustment Type */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Adjustment Type
                    </label>
                    <div className="relative">
                      <select
                        value={formType}
                        onChange={e => setFormType(e.target.value)}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400 appearance-none cursor-pointer"
                      >
                        {ADJUSTMENT_TYPES.map(t => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {ADJUSTMENT_TYPES.find(t => t.value === formType)?.desc}
                    </p>
                  </div>

                  {/* Amount */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <DollarSign className="w-3 h-3" /> Amount (₱)
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={formAmount}
                      onChange={e => setFormAmount(e.target.value)}
                      placeholder="0.00"
                      className={`w-full text-xs px-3 py-2 border rounded-xl bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400 ${
                        formErrors.amount ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {formErrors.amount && (
                      <p className="text-[10px] text-rose-600 font-medium">{formErrors.amount}</p>
                    )}
                  </div>

                  {/* Period */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Payroll Period
                    </label>
                    <input
                      type="text"
                      value={formPeriod}
                      onChange={e => setFormPeriod(e.target.value)}
                      placeholder="e.g. July 2024"
                      className={`w-full text-xs px-3 py-2 border rounded-xl bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400 ${
                        formErrors.period ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {formErrors.period && (
                      <p className="text-[10px] text-rose-600 font-medium">{formErrors.period}</p>
                    )}
                  </div>
                </div>

                {/* Reason */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Reason / Justification
                  </label>
                  <textarea
                    rows={3}
                    value={formReason}
                    onChange={e => setFormReason(e.target.value)}
                    placeholder="Minimum 5 characters. Describe the reason for this adjustment (e.g. missed overtime computation for Aug 15–31 period)..."
                    className={`w-full text-xs px-3 py-2 border rounded-xl bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400 resize-none ${
                      formErrors.reason ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  <div className="flex items-center justify-between">
                    {formErrors.reason
                      ? <p className="text-[10px] text-rose-600 font-medium">{formErrors.reason}</p>
                      : <span className="text-[10px] text-slate-400">Minimum 5 characters required</span>
                    }
                    <span className="text-[10px] text-slate-400">{formReason.length} chars</span>
                  </div>
                </div>

                {/* Warning */}
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-100 border border-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Adjustments are recorded in the audit trail and cannot be deleted. This entry will be linked to the selected period for compliance and reporting purposes.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => { setShowForm(false); setFormErrors({}); setSubmitResult(null); }}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm transition-colors disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
                  >
                    {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    {submitting ? 'Saving...' : 'Record Adjustment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Adjustments List */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Adjustment Log
              </h3>
              <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                {filteredAdjustments.length} record{filteredAdjustments.length !== 1 ? 's' : ''}
              </span>
            </div>

            {listLoading ? (
              <div className="flex items-center justify-center py-10 gap-2 text-slate-500 text-xs">
                <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                Loading adjustments...
              </div>
            ) : listError ? (
              <div className="p-4 flex items-center gap-2 text-rose-600 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {listError}
              </div>
            ) : filteredAdjustments.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                {searchQuery ? 'No adjustments match your search.' : 'No adjustments recorded for this period.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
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
                    {filteredAdjustments.map((adj, idx) => (
                      <tr key={adj.id || idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          <div>{adj.employee_name || `Employee #${adj.employee_id}`}</div>
                          {adj.employee_code && (
                            <div className="text-[10px] text-slate-400 font-mono">{adj.employee_code}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            adj.adjustment_type === 'Penalty' ? 'bg-rose-100 text-rose-700' :
                            adj.adjustment_type === 'Bonus' ? 'bg-emerald-100 text-emerald-700' :
                            adj.adjustment_type === 'Backpay' ? 'bg-blue-100 text-blue-700' :
                            'bg-amber-100 text-amber-700'
                          }`}>
                            {adj.adjustment_type || 'Other'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                          {fmt(adj.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{adj.period || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-[180px]">
                          <div className="truncate" title={adj.reason}>{adj.reason}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{adj.created_by_name || adj.created_by || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {adj.created_at
                              ? new Date(adj.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
                              : '—'
                            }
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-b-2xl">
          <p className="text-[11px] text-slate-400">
            All adjustments are immutable and audit-logged per Philippine labor compliance requirements.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
