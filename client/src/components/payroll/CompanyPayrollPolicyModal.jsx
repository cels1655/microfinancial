import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, X, Calendar, Clock, DollarSign, AlertCircle, 
  CheckCircle2, FileText, History, Sliders, Save, Info, RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';

export default function CompanyPayrollPolicyModal({ isOpen, onClose, user, onPolicyUpdated }) {
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'overtime' | 'tardiness' | 'statutory' | 'audit'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState(null);
  const [formData, setFormData] = useState({});
  const [revisionNotes, setRevisionNotes] = useState('');
  const [feedback, setFeedback] = useState(null);

  const canEdit = user?.role === 'admin' || user?.role === 'director';

  useEffect(() => {
    if (isOpen) {
      loadPolicy();
    }
  }, [isOpen]);

  const loadPolicy = async () => {
    try {
      setLoading(true);
      const res = await api.getPayrollPolicy();
      const pol = res.policy || {};
      setPolicy(pol);
      setFormData({
        title: pol.title || 'MMS Corporate Payroll & Labor Standards Policy',
        effective_date: pol.effective_date || new Date().toISOString().split('T')[0],
        standard_monthly_work_days: pol.standard_monthly_work_days || 22,
        standard_daily_work_hours: pol.standard_daily_work_hours || 8.0,
        payroll_frequency: pol.payroll_frequency || 'Semi-Monthly',
        nsd_rate: pol.nsd_rate || 0.10,
        nsd_start_hour: pol.nsd_start_hour || '22:00',
        nsd_end_hour: pol.nsd_end_hour || '06:00',
        hourly_allowance_rate: pol.hourly_allowance_rate || 25.0,
        tardiness_grace_period_minutes: pol.tardiness_grace_period_minutes ?? 5,
        tardiness_deduction_rate: pol.tardiness_deduction_rate ?? 1.0,
        undertime_deduction_rate: pol.undertime_deduction_rate ?? 1.0,
        leave_rules: {
          paid_leave_credit_rate: pol.leave_rules?.paid_leave_credit_rate ?? 1.0,
          lwop_deduction_rate: pol.leave_rules?.lwop_deduction_rate ?? 1.0,
          max_encashable_leaves: pol.leave_rules?.max_encashable_leaves ?? 10
        },
        contribution_schedule: {
          sss_deduction_timing: pol.contribution_schedule?.sss_deduction_timing || '2nd Cut-off',
          philhealth_deduction_timing: pol.contribution_schedule?.philhealth_deduction_timing || '2nd Cut-off',
          pagibig_deduction_timing: pol.contribution_schedule?.pagibig_deduction_timing || '2nd Cut-off',
          bir_tax_timing: pol.contribution_schedule?.bir_tax_timing || 'Every Cut-off'
        },
        cutoff_schedule: {
          first_cutoff_start_day: pol.cutoff_schedule?.first_cutoff_start_day || 1,
          first_cutoff_end_day: pol.cutoff_schedule?.first_cutoff_end_day || 15,
          first_cutoff_payout_day: pol.cutoff_schedule?.first_cutoff_payout_day || 20,
          second_cutoff_start_day: pol.cutoff_schedule?.second_cutoff_start_day || 16,
          second_cutoff_end_day: pol.cutoff_schedule?.second_cutoff_end_day || 31,
          second_cutoff_payout_day: pol.cutoff_schedule?.second_cutoff_payout_day || 5
        },
        rates: pol.rates || {}
      });
      setFeedback(null);
    } catch (err) {
      setFeedback({ type: 'error', message: 'Failed to load policy: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!canEdit) {
      setFeedback({ type: 'error', message: 'Unauthorized: Only Administrator or Finance Director can modify policy.' });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        notes: revisionNotes.trim() || 'Updated company payroll policy configuration'
      };
      const res = await api.updatePayrollPolicy(payload);
      setPolicy(res.policy);
      setRevisionNotes('');
      setFeedback({ type: 'success', message: `Company Payroll Policy v${res.policy?.version} saved successfully!` });
      if (onPolicyUpdated) onPolicyUpdated(res.policy);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update policy' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-500/30">
              <Sliders className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Company Payroll Policy Configuration</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-200 font-mono font-semibold">
                  v{policy?.version || '2.0'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> PH DOLE Compliant
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Effective-dated statutory parameters, overtime rules, attendance deductions & cut-off timing
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-header navigation tabs */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold overflow-x-auto">
          {[
            { id: 'general', label: 'General & Cut-off Dates', icon: Calendar },
            { id: 'overtime', label: 'Overtime & Holiday Rules', icon: Clock },
            { id: 'tardiness', label: 'Tardiness & Leaves', icon: AlertCircle },
            { id: 'statutory', label: 'Contributions Schedule', icon: DollarSign },
            { id: 'audit', label: `Audit Trail (${policy?.audit_history?.length || 1})`, icon: History }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-all whitespace-nowrap ${
                  active 
                    ? 'border-blue-600 text-blue-700 font-bold bg-white rounded-t-lg shadow-xs' 
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Feedback alert */}
        {feedback && (
          <div className={`mx-5 mt-4 p-3 rounded-xl border flex items-center justify-between text-xs font-medium ${
            feedback.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-red-50 border-red-200 text-red-800'
          }`}>
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-red-600" />}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="hover:opacity-75">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-slate-800">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
              <p className="text-sm">Loading payroll policy rules...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: GENERAL & CUT-OFF DATES */}
              {activeTab === 'general' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <strong>Working Standards & Payout Schedules:</strong> Defined standards determine basic daily rate (Monthly Basic ÷ Work Days) and minute rate (Hourly ÷ 60). Policy adjustments trigger retroactive recalculation across all active periods.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Policy Title / Identifier</label>
                      <input 
                        type="text" 
                        disabled={!canEdit}
                        value={formData.title || ''} 
                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Effective Date</label>
                      <input 
                        type="date" 
                        disabled={!canEdit}
                        value={formData.effective_date || ''} 
                        onChange={e => setFormData({ ...formData, effective_date: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Standard Work Days per Month</label>
                      <input 
                        type="number" 
                        disabled={!canEdit}
                        value={formData.standard_monthly_work_days || 22} 
                        onChange={e => setFormData({ ...formData, standard_monthly_work_days: Number(e.target.value) })}
                        className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                      />
                      <span className="text-[10px] text-slate-400">Philippine commercial standard: 22 days (Mon-Fri) or 26 days (Mon-Sat)</span>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Standard Work Hours per Day</label>
                      <input 
                        type="number" 
                        step="0.5"
                        disabled={!canEdit}
                        value={formData.standard_daily_work_hours || 8} 
                        onChange={e => setFormData({ ...formData, standard_daily_work_hours: Number(e.target.value) })}
                        className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                      />
                      <span className="text-[10px] text-slate-400">DOLE Art. 83 statutory daily maximum: 8.0 hours</span>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Payroll Frequency</label>
                      <select 
                        disabled={!canEdit}
                        value={formData.payroll_frequency || 'Semi-Monthly'}
                        onChange={e => setFormData({ ...formData, payroll_frequency: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        <option value="Semi-Monthly">Semi-Monthly (1st & 2nd Cut-off - Philippine Standard)</option>
                        <option value="Monthly">Monthly</option>
                        <option value="Bi-Weekly">Bi-Weekly (Every 2 Weeks)</option>
                        <option value="Weekly">Weekly</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Hourly Operational Field Allowance</label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">₱</span>
                        <input 
                          type="number" 
                          step="1.0"
                          disabled={!canEdit}
                          value={formData.hourly_allowance_rate || 25} 
                          onChange={e => setFormData({ ...formData, hourly_allowance_rate: Number(e.target.value) })}
                          className="w-full pl-7 text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <span className="text-[10px] text-slate-400">Field inspection & client audit subsidy rendered per hour</span>
                    </div>
                  </div>

                  {/* Cut-off Dates Schedule Card */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      Cut-off Schedule & Payout Disbursal Calendar
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-indigo-700">1st Cut-off Period</span>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 block">Start Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.first_cutoff_start_day || 1} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, first_cutoff_start_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">End Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.first_cutoff_end_day || 15} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, first_cutoff_end_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">Payout Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.first_cutoff_payout_day || 20} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, first_cutoff_payout_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded font-bold text-emerald-700"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                        <span className="text-xs font-bold text-purple-700">2nd Cut-off Period</span>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 block">Start Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.second_cutoff_start_day || 16} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, second_cutoff_start_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">End Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.second_cutoff_end_day || 31} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, second_cutoff_end_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">Payout Day</span>
                            <input 
                              type="number" 
                              disabled={!canEdit}
                              value={formData.cutoff_schedule?.second_cutoff_payout_day || 5} 
                              onChange={e => setFormData({ 
                                ...formData, 
                                cutoff_schedule: { ...formData.cutoff_schedule, second_cutoff_payout_day: Number(e.target.value) } 
                              })}
                              className="w-full font-mono text-center py-1 border rounded font-bold text-emerald-700"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: OVERTIME & HOLIDAY MULTIPLIERS */}
              {activeTab === 'overtime' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <strong>DOLE Labor Standards Multipliers:</strong> Under Articles 86–94 of the Labor Code of the Philippines, regular overtime is paid at 125%, special non-working days at 130% (OT 169%), and regular holidays at 200% (OT 260%).
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="py-2.5 px-3">Day Classification</th>
                          <th className="py-2.5 px-3">Base Day Rate</th>
                          <th className="py-2.5 px-3">Holiday Premium</th>
                          <th className="py-2.5 px-3">Overtime Multiplier</th>
                          <th className="py-2.5 px-3">Statutory Basis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {Object.entries(formData.rates || {}).map(([dayKey, r]) => (
                          <tr key={dayKey} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{dayKey}</td>
                            <td className="py-2.5 px-3 font-mono">
                              <input 
                                type="number" 
                                step="0.05"
                                disabled={!canEdit}
                                value={r.baseRate}
                                onChange={e => {
                                  const updatedRates = { ...formData.rates };
                                  updatedRates[dayKey].baseRate = Number(e.target.value);
                                  setFormData({ ...formData, rates: updatedRates });
                                }}
                                className="w-20 px-2 py-1 border rounded font-mono text-center bg-white disabled:bg-transparent"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <input 
                                type="number" 
                                step="0.05"
                                disabled={!canEdit}
                                value={r.premiumRate}
                                onChange={e => {
                                  const updatedRates = { ...formData.rates };
                                  updatedRates[dayKey].premiumRate = Number(e.target.value);
                                  setFormData({ ...formData, rates: updatedRates });
                                }}
                                className="w-20 px-2 py-1 border rounded font-mono text-center bg-white disabled:bg-transparent"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <input 
                                type="number" 
                                step="0.01"
                                disabled={!canEdit}
                                value={r.otMultiplier}
                                onChange={e => {
                                  const updatedRates = { ...formData.rates };
                                  updatedRates[dayKey].otMultiplier = Number(e.target.value);
                                  setFormData({ ...formData, rates: updatedRates });
                                }}
                                className="w-20 px-2 py-1 border rounded font-mono text-center font-bold text-blue-700 bg-white disabled:bg-transparent"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-500">{r.label}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Night Shift Differential Configuration */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-purple-600" />
                      Night Shift Differential (NSD) — Labor Code Art. 86
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Premium Rate Multiplier</span>
                        <input 
                          type="number" 
                          step="0.01"
                          disabled={!canEdit}
                          value={formData.nsd_rate || 0.10} 
                          onChange={e => setFormData({ ...formData, nsd_rate: Number(e.target.value) })}
                          className="w-full font-mono py-1.5 px-2 border rounded font-semibold text-purple-700"
                        />
                        <span className="text-[10px] text-slate-400">Statutory minimum: 10% (0.10)</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Night Shift Window Start</span>
                        <input 
                          type="text" 
                          disabled={!canEdit}
                          value={formData.nsd_start_hour || '22:00'} 
                          onChange={e => setFormData({ ...formData, nsd_start_hour: e.target.value })}
                          className="w-full font-mono py-1.5 px-2 border rounded"
                        />
                        <span className="text-[10px] text-slate-400">Standard: 10:00 PM (22:00)</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Night Shift Window End</span>
                        <input 
                          type="text" 
                          disabled={!canEdit}
                          value={formData.nsd_end_hour || '06:00'} 
                          onChange={e => setFormData({ ...formData, nsd_end_hour: e.target.value })}
                          className="w-full font-mono py-1.5 px-2 border rounded"
                        />
                        <span className="text-[10px] text-slate-400">Standard: 06:00 AM</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: TARDINESS, UNDERTIME & LEAVES */}
              {activeTab === 'tardiness' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 text-xs text-purple-900 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
                    <div>
                      <strong>Attendance Penalty & Grace Period Rules:</strong> Grace periods forgive minor arrival delays before per-minute salary deductions begin. Leave deductions calculate against basic daily rate.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Tardiness & Undertime Parameters</h3>
                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Tardiness Grace Period (Minutes)</label>
                          <input 
                            type="number" 
                            disabled={!canEdit}
                            value={formData.tardiness_grace_period_minutes ?? 5} 
                            onChange={e => setFormData({ ...formData, tardiness_grace_period_minutes: Number(e.target.value) })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">Minutes late within this threshold incur ₱0 deduction</span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Tardiness Minute Rate Multiplier</label>
                          <input 
                            type="number" 
                            step="0.1"
                            disabled={!canEdit}
                            value={formData.tardiness_deduction_rate ?? 1.0} 
                            onChange={e => setFormData({ ...formData, tardiness_deduction_rate: Number(e.target.value) })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">1.0 = Exact 100% per-minute deduction</span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Undertime Minute Rate Multiplier</label>
                          <input 
                            type="number" 
                            step="0.1"
                            disabled={!canEdit}
                            value={formData.undertime_deduction_rate ?? 1.0} 
                            onChange={e => setFormData({ ...formData, undertime_deduction_rate: Number(e.target.value) })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">Deduction rate for early clock-outs prior to regular shift end</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Leave & Absence Policies</h3>
                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Unexcused Absence / LWOP Deduction Multiplier</label>
                          <input 
                            type="number" 
                            step="0.1"
                            disabled={!canEdit}
                            value={formData.leave_rules?.lwop_deduction_rate ?? 1.0} 
                            onChange={e => setFormData({ 
                              ...formData, 
                              leave_rules: { ...formData.leave_rules, lwop_deduction_rate: Number(e.target.value) } 
                            })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">Multiplied by daily rate (1.0 = 1 full day salary deduction per absence)</span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Paid Leave Credit Multiplier</label>
                          <input 
                            type="number" 
                            step="0.1"
                            disabled={!canEdit}
                            value={formData.leave_rules?.paid_leave_credit_rate ?? 1.0} 
                            onChange={e => setFormData({ 
                              ...formData, 
                              leave_rules: { ...formData.leave_rules, paid_leave_credit_rate: Number(e.target.value) } 
                            })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">1.0 = 100% daily rate credited on approved leaves</span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Maximum Annual Encashable Leave Credits</label>
                          <input 
                            type="number" 
                            disabled={!canEdit}
                            value={formData.leave_rules?.max_encashable_leaves ?? 10} 
                            onChange={e => setFormData({ 
                              ...formData, 
                              leave_rules: { ...formData.leave_rules, max_encashable_leaves: Number(e.target.value) } 
                            })}
                            className="w-full font-mono px-3 py-2 border rounded-lg"
                          />
                          <span className="text-[10px] text-slate-400">DOLE service incentive leave encashment ceiling</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: STATUTORY CONTRIBUTIONS SCHEDULE */}
              {activeTab === 'statutory' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <strong>Cut-off Allocation Strategy:</strong> Philippine companies standardly defer monthly statutory deductions (SSS, PhilHealth, Pag-IBIG) to the 2nd Cut-off payout, or split them 50/50 across both cut-offs. BIR Withholding tax applies every cut-off based on graduated tax tables.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                      <label className="block font-bold text-slate-800">SSS Contribution Deduction Timing</label>
                      <select 
                        disabled={!canEdit}
                        value={formData.contribution_schedule?.sss_deduction_timing || '2nd Cut-off'}
                        onChange={e => setFormData({ 
                          ...formData, 
                          contribution_schedule: { ...formData.contribution_schedule, sss_deduction_timing: e.target.value } 
                        })}
                        className="w-full px-3 py-2 border rounded-lg font-medium"
                      >
                        <option value="2nd Cut-off">2nd Cut-off (Standard Philippine Practice)</option>
                        <option value="Split 50/50">Split 50/50 Across Both Cut-offs</option>
                        <option value="1st Cut-off">1st Cut-off Only</option>
                      </select>
                      <span className="text-[10px] text-slate-400">RA 11199 Social Security System monthly contributions</span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                      <label className="block font-bold text-slate-800">PhilHealth Contribution Deduction Timing</label>
                      <select 
                        disabled={!canEdit}
                        value={formData.contribution_schedule?.philhealth_deduction_timing || '2nd Cut-off'}
                        onChange={e => setFormData({ 
                          ...formData, 
                          contribution_schedule: { ...formData.contribution_schedule, philhealth_deduction_timing: e.target.value } 
                        })}
                        className="w-full px-3 py-2 border rounded-lg font-medium"
                      >
                        <option value="2nd Cut-off">2nd Cut-off (Standard Philippine Practice)</option>
                        <option value="Split 50/50">Split 50/50 Across Both Cut-offs</option>
                        <option value="1st Cut-off">1st Cut-off Only</option>
                      </select>
                      <span className="text-[10px] text-slate-400">RA 11223 Universal Health Care premiums</span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                      <label className="block font-bold text-slate-800">Pag-IBIG / HDMF Fund Deduction Timing</label>
                      <select 
                        disabled={!canEdit}
                        value={formData.contribution_schedule?.pagibig_deduction_timing || '2nd Cut-off'}
                        onChange={e => setFormData({ 
                          ...formData, 
                          contribution_schedule: { ...formData.contribution_schedule, pagibig_deduction_timing: e.target.value } 
                        })}
                        className="w-full px-3 py-2 border rounded-lg font-medium"
                      >
                        <option value="2nd Cut-off">2nd Cut-off (Standard Philippine Practice)</option>
                        <option value="Split 50/50">Split 50/50 Across Both Cut-offs</option>
                        <option value="1st Cut-off">1st Cut-off Only</option>
                      </select>
                      <span className="text-[10px] text-slate-400">HDMF Circular No. 460 mandatory savings</span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                      <label className="block font-bold text-slate-800">BIR Withholding Tax Computation Timing</label>
                      <select 
                        disabled={!canEdit}
                        value={formData.contribution_schedule?.bir_tax_timing || 'Every Cut-off'}
                        onChange={e => setFormData({ 
                          ...formData, 
                          contribution_schedule: { ...formData.contribution_schedule, bir_tax_timing: e.target.value } 
                        })}
                        className="w-full px-3 py-2 border rounded-lg font-medium"
                      >
                        <option value="Every Cut-off">Every Cut-off (TRAIN Semi-Monthly Graduated Tax Table)</option>
                        <option value="Monthly Final Reconciliation">Monthly Final Reconciliation</option>
                      </select>
                      <span className="text-[10px] text-slate-400">NIRC / TRAIN Law Revised Withholding Tax</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: AUDIT TRAIL */}
              {activeTab === 'audit' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Policy Revisions & Modification Audit Ledger
                    </h3>
                    <span className="text-xs text-slate-500 font-mono">
                      Current Version: v{policy?.version || '2.0'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {(policy?.audit_history || []).map((audit, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
                        <div className="flex items-center justify-between border-b pb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                              v{audit.version}
                            </span>
                            <span className="font-semibold text-slate-800">{audit.notes || 'Policy Revision'}</span>
                          </div>
                          <span className="text-slate-400 font-mono text-[11px]">
                            {new Date(audit.updated_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-[11px] text-slate-500">
                          <div><strong className="text-slate-700">Modified By:</strong> {audit.updated_by}</div>
                          <div><strong className="text-slate-700">Effective Date:</strong> {audit.effective_date}</div>
                        </div>
                        {audit.changes && audit.changes.length > 0 && (
                          <div className="pt-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Adjusted Parameters:</span>
                            <ul className="list-disc pl-4 text-[11px] text-slate-600 space-y-0.5 mt-0.5">
                              {audit.changes.map((chg, cIdx) => (
                                <li key={cIdx}>{chg}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Revision note box when editing */}
              {canEdit && activeTab !== 'audit' && (
                <div className="pt-3 border-t border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Audit Revision Note <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    placeholder="E.g., Adjusted standard work hours and updated grace period per Q3 Executive Committee review"
                    value={revisionNotes}
                    onChange={e => setRevisionNotes(e.target.value)}
                    className="w-full text-xs px-3 py-2 border rounded-lg bg-slate-50 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400">Logged into tamper-evident system audit trail</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <div className="text-slate-500">
            {canEdit ? (
              <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Authorized Administrator Mode
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                <Info className="w-4 h-4" /> View-Only Access (Administrator or Director role required to modify)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
            {canEdit && (
              <button
                onClick={handleSave}
                disabled={saving || loading}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20 disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Revision...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Policy Revision</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
