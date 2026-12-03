import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, RefreshCw, ChevronRight, CheckCircle2, Circle, Clock, XCircle,
  AlertTriangle, FileText, Send, ThumbsUp, Lock, Unlock, CreditCard,
  RotateCcw, Edit3, Eye, Users, TrendingUp, TrendingDown, DollarSign,
  Calendar, User, Shield, Activity, Printer, Download, ClipboardList
} from 'lucide-react';
import { api } from '../../services/api';
import { hasPermission, canPerformAction } from '../../utils/rbac';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const parseNum = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const cleaned = Number(v.replace(/[₱,\s]/g, ''));
    return Number.isFinite(cleaned) ? cleaned : 0;
  }
  return 0;
};

const fmt = (n) => parseNum(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function computeRunTotals(run) {
  const snap = run?.computation_snapshot?.summary || {};
  const employees = run?.computation_snapshot?.employees || [];
  const empGross = employees.reduce((s, e) => s + parseNum(e.gross_salary ?? e.gross_pay), 0);
  const empDed   = employees.reduce((s, e) => s + parseNum(e.total_deductions), 0);
  const empNet   = employees.reduce((s, e) => s + parseNum(e.net_pay ?? e.net_salary), 0);

  const gross    = parseNum(snap.total_gross_pay ?? snap.total_gross_raw ?? snap.gross_salary ?? snap.total_gross) || empGross;
  const totalDed = parseNum(snap.total_deductions_raw ?? snap.total_deductions) || empDed;
  const net      = parseNum(snap.total_net_pay ?? snap.total_net_raw ?? snap.net_pay ?? snap.total_net) || empNet;
  return { empCount: employees.length, gross, totalDed, net, employees };
}

const STATUS_STYLES = {
  'Draft':            { bg: 'bg-slate-100',   text: 'text-slate-700',   border: 'border-slate-300',   dot: 'bg-slate-400'   },
  'For Review':       { bg: 'bg-amber-50',    text: 'text-amber-700',   border: 'border-amber-300',   dot: 'bg-amber-400'   },
  'Pending Approval': { bg: 'bg-orange-50',   text: 'text-orange-700',  border: 'border-orange-300',  dot: 'bg-orange-400'  },
  'Approved':         { bg: 'bg-blue-50',     text: 'text-blue-700',    border: 'border-blue-300',    dot: 'bg-blue-500'    },
  'Finalized':        { bg: 'bg-purple-50',   text: 'text-purple-700',  border: 'border-purple-300',  dot: 'bg-purple-500'  },
  'Released':         { bg: 'bg-emerald-50',  text: 'text-emerald-700', border: 'border-emerald-300', dot: 'bg-emerald-500' },
  'Reversed':         { bg: 'bg-rose-50',     text: 'text-rose-700',    border: 'border-rose-300',    dot: 'bg-rose-500'    }
};

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES['Draft'];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${s.bg} ${s.text} ${s.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

function StepIcon({ status }) {
  if (status === 'done')    return <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />;
  if (status === 'active')  return <Clock className="w-5 h-5 text-blue-500 flex-shrink-0 animate-pulse" />;
  if (status === 'skipped') return <XCircle className="w-5 h-5 text-slate-300 flex-shrink-0" />;
  return <Circle className="w-5 h-5 text-slate-300 flex-shrink-0" />;
}

// ─── New Run Modal ─────────────────────────────────────────────────────────────

function NewRunModal({ onClose, onCreated, periods }) {
  const [period, setPeriod] = useState(periods[0] || 'July 2024');
  const [cutoff, setCutoff] = useState('Full Month');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    setLoading(true);
    setError('');
    try {
      const run = await api.createPayrollRun(period, cutoff);
      onCreated(run);
      onClose();
    } catch (e) {
      setError(e.message || 'Failed to create payroll run');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Plus className="w-5 h-5 text-blue-600" /> New Payroll Run
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payroll Period</label>
            <select value={period} onChange={e => setPeriod(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {periods.length > 0
                ? periods.map((p, idx) => {
                    const val = typeof p === 'string' ? p : (p?.period_name || p?.month || p?.label || `Period-${idx}`);
                    return <option key={val} value={val}>{val}</option>;
                  })
                : <option value="July 2024">July 2024</option>}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cut-off</label>
            <select value={cutoff} onChange={e => setCutoff(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="Full Month">Full Month</option>
              <option value="1st Cut-off">1st Cut-off</option>
              <option value="2nd Cut-off">2nd Cut-off</option>
            </select>
          </div>
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 text-xs text-blue-700">
            <strong>Note:</strong> Creating this run will automatically retrieve all employee data, attendance records, overtime, allowances, government contributions, loan deductions, and compute payroll. Steps 1–11 will be marked as complete.
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800">Cancel</button>
          <button onClick={handleCreate} disabled={loading} className="px-5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
            {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
            Create Payroll Run
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Adjustment Modal ─────────────────────────────────────────────────────────

function AdjustmentModal({ run, onClose, onDone }) {
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('addition');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const employees = run.computation_snapshot?.employees || [];

  const handleSubmit = async () => {
    if (!reason.trim()) { setError('Reason is required'); return; }
    setLoading(true);
    setError('');
    try {
      await api.adjustPayrollRun(run.id, employeeId, { amount: parseFloat(amount) || 0, type }, reason);
      onDone();
      onClose();
    } catch (e) {
      setError(e.message || 'Failed to submit adjustment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-orange-500" /> Authorized Adjustment
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>}
          <div className="bg-orange-50 border border-orange-200 rounded-lg px-4 py-3 text-xs text-orange-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            This adjustment will be logged in the audit trail and cannot be undone without a reversal.
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Employee (optional)</label>
            <select value={employeeId} onChange={e => setEmployeeId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="">All Employees / General</option>
              {employees.map(e => <option key={e.employee_id} value={e.employee_id}>{e.employee_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
              <select value={type} onChange={e => setType(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="addition">Addition</option>
                <option value="deduction">Deduction</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₱)</label>
              <input type="number" value={amount} onChange={e => setAmount(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" placeholder="0.00" min="0" step="0.01" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason <span className="text-rose-500">*</span></label>
            <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm resize-none" placeholder="Describe the reason for this adjustment..." />
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800">Cancel</button>
          <button onClick={handleSubmit} disabled={loading} className="px-5 py-2 text-sm bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 flex items-center gap-2">
            {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
            Submit Adjustment
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Reversal Modal ───────────────────────────────────────────────────────────

function ReversalModal({ run, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!reason.trim()) { setError('Reason is required'); return; }
    if (confirm !== 'REVERSE') { setError('Type REVERSE to confirm'); return; }
    setLoading(true);
    setError('');
    try {
      await api.reversePayrollRun(run.id, reason);
      onDone();
      onClose();
    } catch (e) {
      setError(e.message || 'Failed to reverse payroll run');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-rose-700 flex items-center gap-2">
            <RotateCcw className="w-5 h-5" /> Reverse Payroll Run
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>}
          <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div><strong>Warning:</strong> Reversing this payroll run is a critical action. It will mark the run as Reversed and log a full audit trail entry. This action cannot be undone.</div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason for Reversal <span className="text-rose-500">*</span></label>
            <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm resize-none" placeholder="Describe the reason for reversing this payroll run..." />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Type <strong>REVERSE</strong> to confirm</label>
            <input value={confirm} onChange={e => setConfirm(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" placeholder="REVERSE" />
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800">Cancel</button>
          <button onClick={handleSubmit} disabled={loading || confirm !== 'REVERSE'} className="px-5 py-2 text-sm bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50 flex items-center gap-2">
            {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
            Confirm Reversal
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Payment Modal ────────────────────────────────────────────────────────────

function PaymentModal({ run, onClose, onDone }) {
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      await api.recordPaymentForRun(run.id, reference);
      onDone();
      onClose();
    } catch (e) {
      setError(e.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  const snap = run.computation_snapshot?.summary || {};
  const netPay = snap.total_net_pay || snap.net_pay || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" /> Record Payment
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>}
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
            <p className="text-xs text-emerald-700 font-semibold">Total Net Pay to Release</p>
            <p className="text-2xl font-bold text-emerald-700">₱{fmt(netPay)}</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Reference / ATM Batch No. (optional)</label>
            <input value={reference} onChange={e => setReference(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. ATM-20240715-001, WIRE-REF-2024-07" />
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800">Cancel</button>
          <button onClick={handleSubmit} disabled={loading} className="px-5 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-2">
            {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
            Record Payment
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Run List Item ─────────────────────────────────────────────────────────────

function RunCard({ run, selected, onClick }) {
  const { empCount, gross, net } = computeRunTotals(run);

  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-xl border cursor-pointer transition-all ${selected ? 'border-blue-500 bg-blue-50 shadow-md' : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-sm font-bold text-slate-800">{run.period}</p>
          <p className="text-xs text-slate-500">{run.cutoff} · {run.id}</p>
        </div>
        <StatusBadge status={run.status} />
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100">
        <div>
          <p className="text-xs text-slate-400">Employees</p>
          <p className="text-sm font-semibold text-slate-700">{empCount}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Gross Pay</p>
          <p className="text-sm font-semibold text-slate-700">₱{fmt(gross)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Net Pay</p>
          <p className="text-sm font-semibold text-emerald-700">₱{fmt(net)}</p>
        </div>
      </div>
      <p className="text-xs text-slate-400 mt-2">Created by {run.created_by} · {new Date(run.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
    </div>
  );
}

// ─── Workflow Stepper ──────────────────────────────────────────────────────────

function WorkflowStepper({ steps }) {
  return (
    <div className="space-y-1">
      {steps.map((step, i) => (
        <div key={step.step} className="flex items-start gap-3">
          <div className="flex flex-col items-center">
            <StepIcon status={step.status} />
            {i < steps.length - 1 && (
              <div className={`w-0.5 h-5 mt-0.5 ${step.status === 'done' ? 'bg-emerald-300' : 'bg-slate-200'}`} />
            )}
          </div>
          <div className="pb-1 flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p className={`text-sm font-medium leading-tight ${step.status === 'done' ? 'text-slate-700' : step.status === 'active' ? 'text-blue-700' : 'text-slate-400'}`}>
                <span className="text-xs font-normal text-slate-400 mr-1">Step {step.step}.</span>
                {step.label}
              </p>
              {step.status === 'done' && step.completed_at && (
                <span className="text-xs text-slate-400 ml-2 flex-shrink-0">{new Date(step.completed_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}</span>
              )}
            </div>
            {step.status === 'done' && step.completed_by && (
              <p className="text-xs text-slate-400 mt-0.5">By {step.completed_by}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Approval History ──────────────────────────────────────────────────────────

const ACTION_ICONS = {
  created:           <Activity className="w-4 h-4 text-blue-500" />,
  submit:            <Send className="w-4 h-4 text-amber-500" />,
  review:            <Eye className="w-4 h-4 text-orange-500" />,
  approve:           <ThumbsUp className="w-4 h-4 text-blue-600" />,
  reject:            <XCircle className="w-4 h-4 text-rose-500" />,
  finalize:          <Lock className="w-4 h-4 text-purple-600" />,
  release:           <Unlock className="w-4 h-4 text-emerald-600" />,
  adjustment:        <Edit3 className="w-4 h-4 text-orange-500" />,
  reversed:          <RotateCcw className="w-4 h-4 text-rose-600" />,
  payslips_generated:<FileText className="w-4 h-4 text-teal-600" />,
  payment_recorded:  <CreditCard className="w-4 h-4 text-emerald-600" />
};

const ACTION_LABELS = {
  created: 'Run Created', submit: 'Submitted for Review', review: 'Sent for Approval',
  approve: 'Approved', reject: 'Rejected / Returned to Draft', finalize: 'Finalized',
  release: 'Released', adjustment: 'Authorized Adjustment', reversed: 'Reversed',
  payslips_generated: 'Payslips Generated', payment_recorded: 'Payment Recorded'
};

function ApprovalHistory({ history }) {
  return (
    <div className="space-y-3">
      {[...history].reverse().map((h, i) => (
        <div key={i} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
          <div className="mt-0.5 flex-shrink-0">{ACTION_ICONS[h.action] || <Activity className="w-4 h-4 text-slate-400" />}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">{ACTION_LABELS[h.action] || h.action}</p>
              <span className="text-xs text-slate-400">{new Date(h.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <p className="text-xs text-slate-500">By {h.by}</p>
            {h.notes && <p className="text-xs text-slate-500 mt-1 italic">"{h.notes}"</p>}
            {h.from_status && h.to_status && (
              <p className="text-xs text-slate-400 mt-1">{h.from_status} → {h.to_status}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Employee Snapshot Table ───────────────────────────────────────────────────

function EmployeeSnapshotTable({ employees }) {
  if (!employees || employees.length === 0) {
    return <p className="text-sm text-slate-400 py-4 text-center">No employee data in this snapshot.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="bg-slate-50 border-b">
            <th className="px-3 py-2 text-left text-slate-600 font-semibold">Employee</th>
            <th className="px-3 py-2 text-right text-slate-600 font-semibold">Gross Pay</th>
            <th className="px-3 py-2 text-right text-slate-600 font-semibold">Deductions</th>
            <th className="px-3 py-2 text-right text-slate-600 font-semibold">Net Pay</th>
          </tr>
        </thead>
        <tbody>
          {employees.map((e, i) => (
            <tr key={i} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-3 py-2">
                <p className="font-medium text-slate-700">{e.employee_name || `${e.first_name || ''} ${e.last_name || ''}`.trim() || e.employee_code || 'Employee'}</p>
                <p className="text-slate-400">{e.employee_code} · {e.position}</p>
              </td>
              <td className="px-3 py-2 text-right font-medium text-slate-700">₱{fmt(e.gross_salary ?? e.gross_pay)}</td>
              <td className="px-3 py-2 text-right text-rose-600">₱{fmt(e.total_deductions)}</td>
              <td className="px-3 py-2 text-right font-bold text-emerald-700">₱{fmt(e.net_pay ?? e.net_salary)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Run Detail Panel ──────────────────────────────────────────────────────────

function RunDetailPanel({ run, userRole, onRefresh }) {
  const [activeTab, setActiveTab] = useState('workflow');
  const [modal, setModal] = useState(null); // 'adjust' | 'reverse' | 'payment'
  const [loading, setLoading] = useState({});
  const [error, setError] = useState('');

  const { empCount, gross, totalDed, net, employees } = computeRunTotals(run);

  // Phase 10: use fine-grained permission helpers instead of raw role strings
  const isAdmin   = hasPermission(userRole, 'APPROVE_PAYROLL');   // director + admin
  const isOfficer = hasPermission(userRole, 'GENERATE_PAYROLL');  // officer + admin
  const isManager = hasPermission(userRole, 'MANAGE_ALLOWANCES'); // manager + officer + admin

  const canSubmit      = run.status === 'Draft' && isOfficer;
  const canReview      = run.status === 'For Review' && isManager;
  const canApprove     = run.status === 'Pending Approval' && isAdmin;
  const canReject      = ['For Review', 'Pending Approval', 'Approved'].includes(run.status) && isAdmin;
  const canFinalize    = run.status === 'Approved' && isAdmin;
  const canRelease     = run.status === 'Finalized' && isAdmin;
  const canGenPayslips = ['Approved', 'Finalized', 'Released'].includes(run.status) && isOfficer;
  const canAdjust      = ['Finalized', 'Released'].includes(run.status) && isAdmin;
  const canReverse     = ['Finalized', 'Released'].includes(run.status) && isAdmin;

  const isLocked = ['Finalized', 'Released', 'Reversed'].includes(run.status);

  const doAction = async (action, notes) => {
    setLoading(prev => ({ ...prev, [action]: true }));
    setError('');
    try {
      await api.advancePayrollRun(run.id, action, notes);
      onRefresh();
    } catch (e) {
      setError(e.message || `Failed to ${action}`);
    } finally {
      setLoading(prev => ({ ...prev, [action]: false }));
    }
  };

  const doGenPayslips = async () => {
    setLoading(prev => ({ ...prev, payslips: true }));
    setError('');
    try {
      await api.generatePayslipsForRun(run.id);
      onRefresh();
    } catch (e) {
      setError(e.message || 'Failed to generate payslips');
    } finally {
      setLoading(prev => ({ ...prev, payslips: false }));
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-workflow');
    const cleanup = () => {
      document.body.classList.remove('printing-workflow');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const tabs = [
    { id: 'workflow',  label: 'Workflow Steps',  icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'preview',   label: 'Payroll Preview', icon: <Eye className="w-4 h-4" /> },
    { id: 'history',   label: 'Audit Trail',     icon: <Activity className="w-4 h-4" /> },
    ...(run.adjustments?.length > 0 ? [{ id: 'adjustments', label: 'Adjustments', icon: <Edit3 className="w-4 h-4" /> }] : [])
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b bg-white flex-shrink-0">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-800">{run.period} — {run.cutoff}</h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{run.id}</p>
          </div>
          <div className="flex items-center gap-2">
            {isLocked && <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Lock className="w-3 h-3" /> Locked</span>}
            <StatusBadge status={run.status} />
          </div>
        </div>
        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Employees', value: empCount, icon: <Users className="w-4 h-4 text-blue-500" />, color: 'text-blue-700' },
            { label: 'Gross Pay', value: `₱${fmt(gross)}`, icon: <TrendingUp className="w-4 h-4 text-slate-500" />, color: 'text-slate-700' },
            { label: 'Deductions', value: `₱${fmt(totalDed)}`, icon: <TrendingDown className="w-4 h-4 text-rose-500" />, color: 'text-rose-700' },
            { label: 'Net Pay', value: `₱${fmt(net)}`, icon: <DollarSign className="w-4 h-4 text-emerald-500" />, color: 'text-emerald-700' }
          ].map(c => (
            <div key={c.label} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
              <div className="flex items-center gap-1 mb-1">{c.icon}<span className="text-xs text-slate-500">{c.label}</span></div>
              <p className={`text-base font-bold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>

        {/* Error */}
        {error && <div className="mb-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {canSubmit && (
            <button onClick={() => doAction('submit', 'Submitted for review')} disabled={loading.submit} className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 disabled:opacity-50">
              {loading.submit ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Submit for Review
            </button>
          )}
          {canReview && (
            <button onClick={() => doAction('review', 'Reviewed and validated — forwarded for approval')} disabled={loading.review} className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white text-sm rounded-lg hover:bg-orange-600 disabled:opacity-50">
              {loading.review ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />} Validate & Forward
            </button>
          )}
          {canApprove && (
            <button onClick={() => doAction('approve', 'Approved by authorized approver')} disabled={loading.approve} className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading.approve ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ThumbsUp className="w-4 h-4" />} Approve
            </button>
          )}
          {canFinalize && (
            <button onClick={() => doAction('finalize', 'Payroll finalized and locked')} disabled={loading.finalize} className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 disabled:opacity-50">
              {loading.finalize ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} Finalize
            </button>
          )}
          {canRelease && (
            <button onClick={() => setModal('payment')} className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700">
              <CreditCard className="w-4 h-4" /> Release Payment
            </button>
          )}
          {canGenPayslips && !run.payslips_generated && (
            <button onClick={doGenPayslips} disabled={loading.payslips} className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 disabled:opacity-50">
              {loading.payslips ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} Generate Payslips
            </button>
          )}
          {run.payslips_generated && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-50 text-teal-700 text-sm rounded-lg border border-teal-200">
              <CheckCircle2 className="w-4 h-4" /> Payslips Generated
            </span>
          )}
          {canReject && (
            <button onClick={() => { const r = window.prompt('Reason for rejection:'); if (r) doAction('reject', r); }} className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-100 text-rose-700 text-sm rounded-lg hover:bg-rose-200 border border-rose-300">
              <XCircle className="w-4 h-4" /> Reject
            </button>
          )}
          {canAdjust && (
            <button onClick={() => setModal('adjust')} className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-100 text-orange-700 text-sm rounded-lg hover:bg-orange-200 border border-orange-300">
              <Edit3 className="w-4 h-4" /> Adjust
            </button>
          )}
          {canReverse && (
            <button onClick={() => setModal('reverse')} className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-100 text-rose-700 text-sm rounded-lg hover:bg-rose-200 border border-rose-300">
              <RotateCcw className="w-4 h-4" /> Reverse
            </button>
          )}
          <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-600 text-sm rounded-lg hover:bg-slate-200 border border-slate-200 ml-auto">
            <Printer className="w-4 h-4" /> Print
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b bg-white flex-shrink-0">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'workflow' && (
          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-500" /> 18-Step Payroll Processing Workflow
            </h4>
            <WorkflowStepper steps={run.workflow_steps} />
          </div>
        )}
        {activeTab === 'preview' && (
          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-500" /> Payroll Preview — {run.period} ({run.cutoff})
            </h4>
            {isLocked && run.computation_snapshot?._finalized_at && (
              <div className="mb-4 bg-purple-50 border border-purple-200 rounded-lg px-4 py-3 text-xs text-purple-700 flex items-center gap-2">
                <Lock className="w-4 h-4 flex-shrink-0" />
                Snapshot locked at finalization on {new Date(run.computation_snapshot._finalized_at).toLocaleString('en-PH')} by {run.computation_snapshot._finalized_by}.
              </div>
            )}
            <EmployeeSnapshotTable employees={employees} />
            {employees.length > 0 && (
              <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200 text-sm">
                <div className="flex justify-between py-1"><span className="text-slate-600">Total Gross Pay</span><span className="font-semibold text-slate-700">₱{fmt(gross)}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-600">Total Deductions</span><span className="font-semibold text-rose-600">₱{fmt(totalDed)}</span></div>
                <div className="flex justify-between py-1 border-t mt-1 pt-2"><span className="font-bold text-slate-800">Total Net Pay</span><span className="font-bold text-emerald-700 text-base">₱{fmt(net)}</span></div>
              </div>
            )}
          </div>
        )}
        {activeTab === 'history' && (
          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" /> Audit Trail
            </h4>
            <ApprovalHistory history={run.approval_history || []} />
          </div>
        )}
        {activeTab === 'adjustments' && run.adjustments?.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-orange-500" /> Authorized Adjustments
            </h4>
            <div className="space-y-3">
              {run.adjustments.map((adj, i) => (
                <div key={i} className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-mono text-orange-600">{adj.id}</span>
                    <span className="text-xs text-slate-500">{new Date(adj.adjusted_at).toLocaleString('en-PH')}</span>
                  </div>
                  <p className="text-sm text-slate-700"><strong>By:</strong> {adj.adjusted_by}</p>
                  {adj.employee_id && <p className="text-sm text-slate-700"><strong>Employee:</strong> {adj.employee_id}</p>}
                  <p className="text-sm text-slate-700"><strong>Amount:</strong> ₱{fmt(adj.adjustment_data?.amount)} ({adj.adjustment_data?.type})</p>
                  <p className="text-sm text-slate-700 mt-1"><strong>Reason:</strong> {adj.reason}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {modal === 'adjust'  && <AdjustmentModal run={run} onClose={() => setModal(null)} onDone={onRefresh} />}
      {modal === 'reverse' && <ReversalModal   run={run} onClose={() => setModal(null)} onDone={onRefresh} />}
      {modal === 'payment' && <PaymentModal    run={run} onClose={() => setModal(null)} onDone={onRefresh} />}

      {/* Dedicated Print Portal for Payroll Run Report (bypasses overflow-hidden layout) */}
      {typeof document !== 'undefined' && createPortal(
        <div id="mms-workflow-print-portal">
          <div style={{ padding: '16px', fontFamily: 'sans-serif', color: '#000', background: '#fff' }}>
            <div style={{ borderBottom: '2px solid #000', paddingBottom: '8px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 900, textTransform: 'uppercase' }}>Microfinancial Management System, Inc.</div>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>Payroll Processing Run &amp; Approval Summary</div>
                <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>Run ID: {run.id} · Status: {run.status}</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '10px' }}>
                <div><strong>Period:</strong> {run.period}</div>
                <div><strong>Cut-off:</strong> {run.cutoff}</div>
                <div><strong>Printed:</strong> {new Date().toLocaleString('en-PH')}</div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '14px', fontSize: '11px' }}>
              <tbody>
                <tr>
                  <td style={{ border: '1px solid #000', padding: '6px' }}><strong>Employees:</strong> {empCount}</td>
                  <td style={{ border: '1px solid #000', padding: '6px' }}><strong>Gross Pay:</strong> ₱{fmt(gross)}</td>
                  <td style={{ border: '1px solid #000', padding: '6px' }}><strong>Total Deductions:</strong> ₱{fmt(totalDed)}</td>
                  <td style={{ border: '1px solid #000', padding: '6px' }}><strong>Net Pay:</strong> ₱{fmt(net)}</td>
                </tr>
              </tbody>
            </table>

            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>Employee Computation Register</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', marginBottom: '14px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'left' }}>Code</th>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'left' }}>Employee</th>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'left' }}>Department</th>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'right' }}>Gross Pay</th>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'right' }}>Deductions</th>
                  <th style={{ border: '1px solid #000', padding: '5px', textAlign: 'right' }}>Net Pay</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e, i) => (
                  <tr key={i}>
                    <td style={{ border: '1px solid #000', padding: '4px', fontFamily: 'monospace' }}>{e.employee_code || '—'}</td>
                    <td style={{ border: '1px solid #000', padding: '4px', fontWeight: 600 }}>{e.employee_name || `${e.first_name || ''} ${e.last_name || ''}`.trim() || 'Employee'}</td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}>{e.department || '—'}</td>
                    <td style={{ border: '1px solid #000', padding: '4px', textAlign: 'right', fontFamily: 'monospace' }}>₱{fmt(e.gross_salary ?? e.gross_pay)}</td>
                    <td style={{ border: '1px solid #000', padding: '4px', textAlign: 'right', fontFamily: 'monospace' }}>₱{fmt(e.total_deductions)}</td>
                    <td style={{ border: '1px solid #000', padding: '4px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>₱{fmt(e.net_pay ?? e.net_salary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>Approval &amp; Audit Trail</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Action</th>
                  <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Actor</th>
                  <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'left' }}>Notes</th>
                  <th style={{ border: '1px solid #000', padding: '4px', textAlign: 'right' }}>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {(run.approval_history || []).map((h, i) => (
                  <tr key={i}>
                    <td style={{ border: '1px solid #000', padding: '4px', textTransform: 'capitalize', fontWeight: 600 }}>{h.action}</td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}>{h.by}</td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}>{h.notes || '—'}</td>
                    <td style={{ border: '1px solid #000', padding: '4px', textAlign: 'right', fontFamily: 'monospace' }}>{new Date(h.at).toLocaleString('en-PH')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <style>{`
            #mms-workflow-print-portal { display: none; }
            @media print {
              body.printing-workflow #root { display: none !important; }
              body.printing-workflow #mms-workflow-print-portal {
                display: block !important;
                position: static !important;
                width: 100% !important;
                background: #ffffff !important;
                color: #000000 !important;
              }
              body.printing-workflow #mms-workflow-print-portal * {
                color: #000000 !important;
              }
            }
          `}</style>
        </div>,
        document.body
      )}
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function PayrollWorkflowView({ currentUser }) {
  const userRole = currentUser?.role || 'employee';
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState(null);
  const [selectedRun, setSelectedRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [periods, setPeriods] = useState(['July 2024']);

  const isOfficer = hasPermission(userRole, 'GENERATE_PAYROLL'); // Phase 10: officer + admin

  const loadRuns = useCallback(async () => {
    setLoading(true);
    try {
      const filters = {};
      if (filterStatus) filters.status = filterStatus;
      if (filterPeriod) filters.period = filterPeriod;
      const data = await api.getPayrollRuns(filters);
      setRuns(Array.isArray(data) ? data : []);
    } catch (e) {
      setRuns([]);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterPeriod]);

  const loadRun = useCallback(async (id) => {
    try {
      const data = await api.getPayrollRun(id);
      setSelectedRun(data);
    } catch (e) {
      setSelectedRun(null);
    }
  }, []);

  useEffect(() => { loadRuns(); }, [loadRuns]);

  useEffect(() => {
    if (selectedRunId) loadRun(selectedRunId);
    else setSelectedRun(null);
  }, [selectedRunId, loadRun]);

  // Try to load periods from server
  useEffect(() => {
    api.getPayrollPeriods?.().then(d => {
      const list = Array.isArray(d) ? d : (Array.isArray(d?.periods) ? d.periods : []);
      if (list.length > 0) {
        const names = [...new Set(
          list.map(p => (typeof p === 'string' ? p : (p?.period_name || p?.month || p?.label || ''))).filter(Boolean)
        )];
        if (names.length > 0) setPeriods(names);
      }
    }).catch(() => {});
  }, []);

  const handleRunCreated = (run) => {
    loadRuns();
    setSelectedRunId(run.id);
  };

  const handleRefresh = () => {
    loadRuns();
    if (selectedRunId) loadRun(selectedRunId);
  };

  const statuses = ['Draft', 'For Review', 'Pending Approval', 'Approved', 'Finalized', 'Released', 'Reversed'];

  return (
    <div className="flex flex-col lg:flex-row h-full bg-slate-50 overflow-hidden">
      {/* Left Panel — Run List */}
      <div className="w-full lg:w-96 flex-shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r bg-white overflow-hidden max-h-[340px] lg:max-h-none">
        {/* Header */}
        <div className="px-4 py-4 border-b">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-blue-600" /> Payroll Runs
            </h2>
            <div className="flex items-center gap-2">
              <button onClick={handleRefresh} className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                <RefreshCw className="w-4 h-4" />
              </button>
              {isOfficer && (
                <button onClick={() => setShowNewModal(true)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
                  <Plus className="w-4 h-4" /> New Run
                </button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
              <option value="">All Statuses</option>
              {statuses.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filterPeriod} onChange={e => setFilterPeriod(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
              <option value="">All Periods</option>
              {periods.map((p, idx) => {
                const val = typeof p === 'string' ? p : (p?.period_name || p?.month || p?.label || `Period-${idx}`);
                return <option key={val} value={val}>{val}</option>;
              })}
            </select>
          </div>
        </div>

        {/* Run list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
            </div>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ClipboardList className="w-10 h-10 text-slate-200 mb-3" />
              <p className="text-sm font-semibold text-slate-500">No payroll runs found</p>
              <p className="text-xs text-slate-400 mt-1">Create a new payroll run to get started.</p>
              {isOfficer && (
                <button onClick={() => setShowNewModal(true)} className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
                  <Plus className="w-4 h-4" /> Create First Run
                </button>
              )}
            </div>
          ) : (
            runs.map(run => (
              <RunCard key={run.id} run={run} selected={run.id === selectedRunId} onClick={() => setSelectedRunId(run.id)} />
            ))
          )}
        </div>

        {/* Summary footer */}
        {runs.length > 0 && (
          <div className="px-4 py-3 border-t bg-slate-50 text-xs text-slate-500">
            {runs.length} run{runs.length !== 1 ? 's' : ''} · {runs.filter(r => r.status === 'Released').length} released
          </div>
        )}
      </div>

      {/* Right Panel — Run Detail */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {selectedRun ? (
          <RunDetailPanel run={selectedRun} userRole={userRole} onRefresh={handleRefresh} />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mb-4">
              <ClipboardList className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-2">Payroll Processing Workflow</h3>
            <p className="text-sm text-slate-500 max-w-sm mb-6">
              Select a payroll run from the list to view its 18-step workflow progress, approval history, and payroll preview. Create a new run to begin payroll processing.
            </p>
            <div className="grid grid-cols-2 gap-3 max-w-sm w-full text-left">
              {[
                { icon: <FileText className="w-4 h-4 text-slate-500" />, label: 'Draft', desc: 'Initial state, data retrieved' },
                { icon: <Send className="w-4 h-4 text-amber-500" />, label: 'For Review', desc: 'Submitted by officer' },
                { icon: <ThumbsUp className="w-4 h-4 text-orange-500" />, label: 'Pending Approval', desc: 'Validated by manager' },
                { icon: <Lock className="w-4 h-4 text-blue-500" />, label: 'Approved → Finalized', desc: 'Approved and locked' },
                { icon: <CreditCard className="w-4 h-4 text-emerald-500" />, label: 'Released', desc: 'Payment recorded' },
                { icon: <Shield className="w-4 h-4 text-purple-500" />, label: 'Audit Trail', desc: 'Every action logged' }
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2 p-3 bg-white rounded-lg border border-slate-200">
                  <div className="mt-0.5">{item.icon}</div>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">{item.label}</p>
                    <p className="text-xs text-slate-400">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showNewModal && <NewRunModal onClose={() => setShowNewModal(false)} onCreated={handleRunCreated} periods={periods} />}

      <style>{`
        @media print {
          body > *:not(.print-target) { display: none !important; }
          .print-target { display: block !important; }
        }
      `}</style>
    </div>
  );
}
