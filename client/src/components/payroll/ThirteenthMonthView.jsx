import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { canPerformAction } from '../../utils/rbac';
import {
  Calendar, Users, DollarSign, FileText, ChevronDown, ChevronUp,
  RefreshCw, CheckCircle2, Clock, AlertCircle, Download, Printer,
  X, Plus, Edit3, Shield, TrendingUp, Info, Search, Filter, Check
} from 'lucide-react';

function fmt(n) {
  const v = Number(n || 0);
  return '₱' + v.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function StatusBadge({ status }) {
  const map = {
    'Computed': 'bg-blue-100 text-blue-800 border-blue-200',
    'Approved': 'bg-emerald-100 text-emerald-800 border-emerald-200',
    'Released': 'bg-purple-100 text-purple-800 border-purple-200',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${map[status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  );
}

// ── Individual 13th Month Statement Modal ──
function StatementModal({ record, onClose, onApprove, onRelease, onAdjust, canAdmin }) {
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjLoading, setAdjLoading] = useState(false);

  if (!record) return null;

  const handleAdjust = async () => {
    if (!adjAmount || !adjReason.trim()) return;
    setAdjLoading(true);
    await onAdjust(record.employee_id, adjAmount, adjReason);
    setAdjLoading(false);
    setShowAdjust(false);
    setAdjAmount('');
    setAdjReason('');
  };

  const generatedAt = new Date().toLocaleString('en-PH', { dateStyle: 'long', timeStyle: 'short' });

  return (
    <div className="fixed inset-0 z-[9999] overflow-y-auto flex items-start justify-center p-4 pt-8 print:static print:overflow-visible print:block">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md -z-10 print:hidden" onClick={onClose} />
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 my-4 relative z-10 overflow-hidden print:m-0 print:border-none print:shadow-none print:rounded-none print:max-w-none print:static">

        {/* Action bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50 print:hidden">
          <span className="text-xs font-bold text-slate-700">13th Month Pay Statement — {record.employee_name}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl bg-[#1e3a8a] hover:bg-blue-900 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Statement
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Statement content (screen + print) */}
        <div className="p-6 space-y-5">
          {/* Company Header */}
          <div className="text-center border-b-2 border-slate-800 pb-4 print:pb-2">
            <div className="text-[11px] uppercase tracking-widest text-slate-500 font-bold">Republic of the Philippines</div>
            <div className="text-xl font-black uppercase tracking-tight text-slate-900">Microfinancial Management System, Inc.</div>
            <div className="text-sm font-bold text-slate-700 mt-0.5">13th Month Pay Statement — Calendar Year {record.calendar_year}</div>
            <div className="text-[10px] text-slate-500 italic mt-0.5">Pursuant to Presidential Decree No. 851 • TRAIN Law RA 10963 (₱90,000 Tax-Exempt Ceiling)</div>
          </div>

          {/* Employee Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 border border-slate-200 rounded-xl bg-slate-50 text-xs">
            {[
              { l: 'Employee Name', v: record.employee_name, bold: true },
              { l: 'Employee No.', v: record.employee_code, mono: true },
              { l: 'Department', v: record.department },
              { l: 'Position', v: record.position },
              { l: 'Date Hired', v: record.hire_date },
              { l: 'Pay Status', v: record.status },
            ].map(({ l, v, bold, mono }) => (
              <div key={l}>
                <div className="text-[9px] font-bold uppercase text-slate-400">{l}</div>
                <div className={`font-semibold ${bold ? 'font-extrabold' : ''} ${mono ? 'font-mono' : ''} text-slate-900`}>{v || '—'}</div>
              </div>
            ))}
          </div>

          {/* Monthly Breakdown Table */}
          <div>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Monthly Basic Salary Breakdown (Calendar Year {record.calendar_year})</h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#1e3a8a] text-white">
                  <tr>
                    <th className="py-2 px-3 text-left font-bold text-[10px] uppercase">Month</th>
                    <th className="py-2 px-3 text-right font-bold text-[10px] uppercase">Basic Salary (₱)</th>
                    <th className="py-2 px-3 text-center font-bold text-[10px] uppercase">Included</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(record.monthly_breakdown || []).map((m, i) => (
                    <tr key={i} className={`${m.is_included ? '' : 'bg-slate-50 opacity-50'} hover:bg-slate-50`}>
                      <td className="py-1.5 px-3 font-semibold text-slate-700">{m.month}</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                        {m.is_included ? fmt(m.basic_salary) : '—'}
                      </td>
                      <td className="py-1.5 px-3 text-center">
                        {m.is_included
                          ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mx-auto" />
                          : <span className="text-[9px] text-slate-400">Not Hired Yet</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Computation Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 space-y-2 text-xs">
              <div className="font-bold text-slate-700 uppercase text-[10px] tracking-wider border-b pb-1">P.D. 851 Statutory Computation</div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Basic Salary Earned:</span>
                <span className="font-mono font-bold text-slate-900">{fmt(record.total_basic_earned)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Statutory Divisor:</span>
                <span className="font-mono">÷ 12 Calendar Months</span>
              </div>
              <div className="flex justify-between font-bold text-blue-900 border-t pt-1.5">
                <span>Computed 13th Month Pay:</span>
                <span className="font-mono text-lg">{fmt(record.thirteenth_month_pay)}</span>
              </div>
              {(record.adjustments || []).length > 0 && (
                <div className="pt-1 space-y-1">
                  <div className="text-[9px] font-bold uppercase text-amber-700">Authorized Adjustments / Corrections:</div>
                  {record.adjustments.map((a, i) => (
                    <div key={i} className="flex justify-between text-[10px]">
                      <span className="text-slate-600">{a.reason}</span>
                      <span className={`font-mono font-bold ${a.adjustment_amount >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {a.adjustment_amount >= 0 ? '+' : ''}{fmt(a.adjustment_amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="font-bold text-slate-700 uppercase text-[10px] tracking-wider border-b pb-1">Tax Treatment (TRAIN Law RA 10963)</div>
              <div className="flex justify-between">
                <span className="text-slate-600">Tax-Exempt (≤ ₱90,000 Cap):</span>
                <span className="font-mono font-bold text-emerald-700">{fmt(record.tax_exempt_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Taxable Excess (&gt; ₱90,000):</span>
                <span className="font-mono font-bold text-rose-600">{fmt(record.taxable_amount)}</span>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-800 mt-2">
                <strong>Statutory Rule:</strong> Excludes overtime, holiday premium, night differential, allowances, reimbursements, and bonuses. Computed purely on basic wage earned.
              </div>
            </div>
          </div>

          {/* NET AMOUNT LEDGER BAR */}
          <div className="bg-slate-50 border border-slate-200 border-l-[3px] border-l-emerald-600 px-5 py-4 rounded-xl flex justify-between items-center">
            <div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-slate-500">13th Month Pay — Net Release Amount</div>
              <div className="text-3xl font-black font-mono tabular-nums text-emerald-700 tracking-tight mt-0.5">{fmt(record.thirteenth_month_pay)}</div>
              <div className="text-[11px] text-slate-500 font-mono">Tax-Exempt: {fmt(record.tax_exempt_amount)} · Taxable: {fmt(record.taxable_amount)}</div>
            </div>
            <StatusBadge status={record.status} />
          </div>

          {/* Adjustment Panel */}
          {canAdmin && record.status !== 'Released' && (
            <div className="border border-amber-200 rounded-xl overflow-hidden print:hidden">
              <button
                onClick={() => setShowAdjust(v => !v)}
                className="w-full flex justify-between items-center px-4 py-2.5 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <span>Authorized Adjustment / Correction</span>
                {showAdjust ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAdjust && (
                <div className="p-4 space-y-3 text-xs">
                  <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-[10px] text-amber-800">
                    Adjustments require a documented justification and are logged permanently in the audit trail.
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Adjustment Amount (₱)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={adjAmount}
                        onChange={e => setAdjAmount(e.target.value)}
                        placeholder="e.g. 500 or -500"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Reason for Adjustment *</label>
                      <input
                        type="text"
                        value={adjReason}
                        onChange={e => setAdjReason(e.target.value)}
                        placeholder="e.g. Approved salary step retroactive adjustment"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setShowAdjust(false)}
                      className="px-3 py-1.5 rounded-xl text-slate-500 hover:bg-slate-100 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAdjust}
                      disabled={!adjAmount || !adjReason.trim() || adjLoading}
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {adjLoading ? 'Saving...' : 'Apply Adjustment'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          {canAdmin && (
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 print:hidden">
              {record.status === 'Computed' && (
                <button
                  onClick={() => onApprove(record.employee_id)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve for Release
                </button>
              )}
              {record.status === 'Approved' && (
                <button
                  onClick={() => onRelease(record.employee_id)}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <DollarSign className="w-3.5 h-3.5" /> Mark as Released / Disbursed
                </button>
              )}
            </div>
          )}

          {/* Audit Info */}
          <div className="text-[9px] text-slate-400 flex flex-col sm:flex-row justify-between border-t border-slate-100 pt-2 gap-1">
            <span>Computed: {record.computed_at ? new Date(record.computed_at).toLocaleString('en-PH') : '—'} by {record.computed_by || '—'}</span>
            <span>Approved: {record.approved_at ? new Date(record.approved_at).toLocaleString('en-PH') : 'Pending'} • Released: {record.released_at ? new Date(record.released_at).toLocaleString('en-PH') : 'Pending'}</span>
          </div>

          {/* Signatures (print only) */}
          <div className="hidden print:block mt-8 pt-4 border-t-2 border-black text-[9px]">
            <div className="text-[8px] italic text-slate-500 mb-6">
              I acknowledge receipt of the 13th month pay compensation for Calendar Year {record.calendar_year} computed pursuant to Presidential Decree No. 851.
            </div>
            <div className="grid grid-cols-3 gap-6 text-center">
              <div>
                <div className="border-b border-black pb-1 mb-0.5 font-bold">{record.employee_name}</div>
                <div className="uppercase font-bold text-slate-600 text-[8px]">Employee Acknowledgement</div>
                <div className="text-[7.5px] text-slate-400 mt-0.5">Date: ___________________</div>
              </div>
              <div>
                <div className="border-b border-black pb-1 mb-0.5 font-bold">{record.computed_by || 'Marcus Chen'}</div>
                <div className="uppercase font-bold text-slate-600 text-[8px]">Prepared by: Payroll Specialist</div>
                <div className="text-[7.5px] text-slate-400 mt-0.5">Date: ___________________</div>
              </div>
              <div>
                <div className="border-b border-black pb-1 mb-0.5 font-bold">{record.approved_by || 'Diana Sterling'}</div>
                <div className="uppercase font-bold text-slate-600 text-[8px]">Authorized by: Finance Director</div>
                <div className="text-[7.5px] text-slate-400 mt-0.5">Date: ___________________</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════
// MAIN EXPORT: ThirteenthMonthView
// ══════════════════════════════════════════════════════════
export default function ThirteenthMonthView() {
  const { user } = useAuth();
  const canAdmin = canPerformAction(user?.role, 'APPROVE_PAYROLL');
  const isEmployee = user?.role === 'employee';

  const [year, setYear] = useState('2024');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const [toast, setToast] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get13thMonthRecords(year);
      setRecords(data.records || []);
    } catch { setRecords([]); }
    setLoading(false);
  }, [year]);

  useEffect(() => { load(); }, [load]);

  const handleComputeAll = async () => {
    setComputing(true);
    try {
      const data = await api.compute13thMonth(year, null);
      setRecords(data.records || []);
      setToast(`✅ 13th Month Pay computed for ${(data.records||[]).length} employee(s) — CY ${year}`);
    } catch { setToast('❌ Computation failed. Please try again.'); }
    setComputing(false);
  };

  const handleApprove = async (empId) => {
    try {
      const data = await api.approve13thMonth(empId, year);
      setRecords(prev => prev.map(r => r.employee_id === empId ? { ...r, status: 'Approved', approved_by: data.record?.approved_by, approved_at: data.record?.approved_at } : r));
      if (selectedRecord?.employee_id === empId) setSelectedRecord(prev => ({ ...prev, status: 'Approved' }));
      setToast('✅ 13th Month Pay approved!');
    } catch { setToast('❌ Approval failed.'); }
  };

  const handleRelease = async (empId) => {
    try {
      const data = await api.release13thMonth(empId, year);
      setRecords(prev => prev.map(r => r.employee_id === empId ? { ...r, status: 'Released', released_by: data.record?.released_by, released_at: data.record?.released_at } : r));
      if (selectedRecord?.employee_id === empId) setSelectedRecord(prev => ({ ...prev, status: 'Released' }));
      setToast('✅ 13th Month Pay marked as Released!');
    } catch { setToast('❌ Release update failed.'); }
  };

  const handleAdjust = async (empId, amount, reason) => {
    try {
      const data = await api.adjust13thMonth(empId, year, {
        adjustment_amount: Number(amount),
        reason,
        adjusted_by: user?.full_name || user?.name || 'Admin'
      });
      setRecords(prev => prev.map(r => r.employee_id === empId ? data.record : r));
      setSelectedRecord(data.record);
      setToast(`✅ Adjustment of ₱${Number(amount).toLocaleString()} applied.`);
    } catch { setToast('❌ Adjustment failed.'); }
  };

  /* Filter */
  const filtered = records.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !search.trim() ||
      (r.employee_name || '').toLowerCase().includes(q) ||
      (r.employee_code || '').toLowerCase().includes(q) ||
      (r.department || '').toLowerCase().includes(q);
    const matchStatus = statusFilter === 'All' || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // If employee role, only show own record
  const displayRecords = isEmployee
    ? filtered.filter(r => r.employee_id === user?.id || (user?.email && (r.email === user.email || r.employee_name?.toLowerCase().includes(user.name?.toLowerCase()))))
    : filtered;

  /* Summary KPIs */
  const totalPay = records.reduce((s, r) => s + (r.thirteenth_month_pay || 0), 0);
  const totalExempt = records.reduce((s, r) => s + (r.tax_exempt_amount || 0), 0);
  const totalTaxable = records.reduce((s, r) => s + (r.taxable_amount || 0), 0);
  const countApproved = records.filter(r => r.status === 'Approved').length;
  const countReleased = records.filter(r => r.status === 'Released').length;
  const countComputed = records.filter(r => r.status === 'Computed').length;

  /* Print consolidated report */
  const printReport = () => window.print();

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[9999] px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-2xl flex items-center gap-2 max-w-sm">
          <span className="flex-1">{toast}</span>
          <button onClick={() => setToast(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-lg bg-emerald-100 text-emerald-700"><Calendar className="w-5 h-5" /></span>
            <h1 className="text-lg font-black text-slate-900">13th Month Pay Computation</h1>
          </div>
          <p className="text-xs text-slate-500 ml-10">
            Presidential Decree No. 851 • Total Basic Salary Earned ÷ 12 • TRAIN Law ₱90,000 Tax-Exempt Ceiling
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={year}
            onChange={e => setYear(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 outline-none"
          >
            {['2024', '2023', '2022', '2021'].map(y => (
              <option key={y} value={y}>Calendar Year {y}</option>
            ))}
          </select>
          {canAdmin && (
            <button
              onClick={handleComputeAll}
              disabled={computing}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              {computing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {computing ? 'Computing...' : 'Compute All Employees'}
            </button>
          )}
          <button
            onClick={printReport}
            className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
          <button onClick={load} className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Legal Notice */}
      <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
        <div>
          <strong>P.D. 851 — 13th Month Pay Law:</strong> Every employer is required to pay all rank-and-file employees a 13th month pay not later than December 24 of every year.
          Formula: <strong>Total Basic Salary Actually Earned During the Calendar Year ÷ 12.</strong> Basic salary excludes overtime pay, premium pay, night shift differential, holiday pay, allowances, and other monetary benefits not considered part of basic pay.
          Under the TRAIN Law, the first <strong>₱90,000</strong> of 13th month pay is non-taxable.
        </div>
      </div>

      {/* KPI Cards */}
      {records.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total 13th Month Payroll', value: fmt(totalPay), sub: `${records.length} employee(s)`, color: 'text-emerald-700', icon: DollarSign },
            { label: 'Tax-Exempt Amount', value: fmt(totalExempt), sub: 'P.D. 851 non-taxable portion', color: 'text-blue-700', icon: Shield },
            { label: 'Taxable Amount', value: fmt(totalTaxable), sub: 'Excess above ₱90,000 ceiling', color: 'text-amber-700', icon: FileText },
            { label: 'Status Summary', value: `${countReleased} Released`, sub: `${countApproved} Approved • ${countComputed} Computed`, color: 'text-purple-700', icon: CheckCircle2 },
          ].map(({ label, value, sub, color, icon: Icon }) => (
            <div key={label} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-400">{label}</span>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div className={`text-lg font-black ${color}`}>{value}</div>
              <div className="text-[10px] text-slate-500">{sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">13th Month Pay Register — CY {year}</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Individual computation per employee based on actual basic salary records</p>
          </div>
          {!isEmployee && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search employee..."
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Computed">Computed</option>
                <option value="Approved">Approved</option>
                <option value="Released">Released</option>
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mb-2" />
            <span className="text-sm">Loading 13th Month Pay records...</span>
          </div>
        ) : displayRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <Calendar className="w-8 h-8 mb-3 text-slate-300" />
            <p className="text-sm font-semibold text-slate-500">No records for CY {year}</p>
            {canAdmin && (
              <button onClick={handleComputeAll} className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer">
                Compute Now
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Employee', 'Department', 'Date Hired', 'Months Included', 'Total Basic Earned', '13th Month Pay', 'Tax-Exempt', 'Taxable', 'Status', 'Actions'].map(h => (
                    <th key={h} className="py-3 px-4 text-[10px] font-bold text-slate-500 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayRecords.map(r => (
                  <tr key={r.employee_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{r.employee_name}</div>
                      <div className="text-[10px] font-mono text-slate-400">{r.employee_code}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{r.department}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">{r.hire_date}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">{r.months_included}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">{fmt(r.total_basic_earned)}</td>
                    <td className="py-3.5 px-4 font-mono font-black text-emerald-700 text-sm">{fmt(r.thirteenth_month_pay)}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-blue-700">{fmt(r.tax_exempt_amount)}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-rose-600">{fmt(r.taxable_amount)}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={r.status} /></td>
                    <td className="py-3.5 px-4 whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setSelectedRecord(r)}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                      >
                        View Statement
                      </button>
                      {canAdmin && r.status === 'Computed' && (
                        <button
                          onClick={() => handleApprove(r.employee_id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {canAdmin && r.status === 'Approved' && (
                        <button
                          onClick={() => handleRelease(r.employee_id)}
                          className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold hover:bg-purple-100 border border-purple-200 cursor-pointer"
                        >
                          Release
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                <tr>
                  <td colSpan={4} className="py-2.5 px-4 font-bold text-slate-700 text-[10px] uppercase">TOTAL ({displayRecords.length} employees)</td>
                  <td className="py-2.5 px-4 font-mono font-black text-slate-800">
                    {fmt(displayRecords.reduce((s, r) => s + (r.total_basic_earned || 0), 0))}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-black text-emerald-700 text-sm">
                    {fmt(displayRecords.reduce((s, r) => s + (r.thirteenth_month_pay || 0), 0))}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-blue-700">
                    {fmt(displayRecords.reduce((s, r) => s + (r.tax_exempt_amount || 0), 0))}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-rose-600">
                    {fmt(displayRecords.reduce((s, r) => s + (r.taxable_amount || 0), 0))}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Statement Modal */}
      {selectedRecord && (
        <StatementModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
          onApprove={handleApprove}
          onRelease={handleRelease}
          onAdjust={handleAdjust}
          canAdmin={canAdmin}
        />
      )}

      {/* Print styles */}
      <style>{`
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { size: A4 portrait; margin: 12mm; }
        }
      `}</style>
    </div>
  );
}
