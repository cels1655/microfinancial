import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Save,
  RotateCcw,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Sliders,
  FileText,
  Clock,
  Info
} from 'lucide-react';
import { api } from '../../services/api';

export default function StatutoryConfigModal({ isOpen, onClose, onConfigSaved }) {
  const [activeTab, setActiveTab] = useState('sss'); // 'sss' | 'philhealth' | 'pagibig' | 'bir' | 'audit'
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadConfig();
    }
  }, [isOpen]);

  const loadConfig = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const data = await api.getStatutoryConfig();
      setConfig(data);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load statutory configuration.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...config,
        notes: notes || 'Admin configuration update via Statutory Management Console'
      };
      const res = await api.updateStatutoryConfig(payload);
      setConfig(res.config);
      setFeedback({ type: 'success', message: 'Statutory tables and tax rules updated successfully!' });
      if (onConfigSaved) onConfigSaved(res.config);
      setTimeout(() => {
        setFeedback(null);
      }, 3500);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save statutory configuration.' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold text-white">Statutory & Tax Configuration Console</h2>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Effective Dated
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Configure SSS, PhilHealth, Pag-IBIG rates, salary ceilings, and BIR TRAIN tax brackets without code changes.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Metadata Bar */}
        {config && (
          <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-1.5 text-slate-600">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-500">Effective Date:</span>
                <input
                  type="date"
                  value={config.effective_date || '2025-01-01'}
                  onChange={e => setConfig({ ...config, effective_date: e.target.value })}
                  className="px-2 py-1 bg-white border border-slate-300 rounded font-semibold text-slate-800 outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center space-x-1.5 text-slate-600">
                <span className="font-semibold text-slate-500">Version:</span>
                <span className="font-mono font-bold text-slate-800">{config.version}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              <span>Last updated: {new Date(config.updated_at).toLocaleDateString()} by <strong className="text-slate-700">{config.updated_by}</strong></span>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-100/70 px-6 pt-2">
          {[
            { id: 'sss', label: 'SSS (RA 11199)' },
            { id: 'philhealth', label: 'PhilHealth (RA 11223)' },
            { id: 'pagibig', label: 'Pag-IBIG (Circular 460)' },
            { id: 'bir', label: 'BIR Tax (TRAIN Law)' },
            { id: 'audit', label: 'Version Audit Trail' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 -mb-[1px] ${
                activeTab === tab.id
                  ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Feedback Message */}
        {feedback && (
          <div className={`mx-6 mt-4 p-3 rounded-xl flex items-center space-x-2 text-xs font-semibold ${
            feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" /> : <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading || !config ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-slate-500 font-semibold">Loading statutory settings...</span>
            </div>
          ) : (
            <div>
              {/* SSS TAB */}
              {activeTab === 'sss' && (
                <div className="space-y-6">
                  <div className="flex items-start justify-between bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                    <div className="flex space-x-3">
                      <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-blue-900">Social Security System (SSS) Schedule Rules</h4>
                        <p className="text-xs text-blue-700 mt-0.5">
                          Governed by RA 11199 (Social Security Act of 2018). Default schedule uses 15% contribution (10% ER, 5% EE) with Regular MSC capped at ₱20,000 and Mandatory Provident Fund (MPF/WISP) up to ₱35,000.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Regular Social Security (SS)</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Employee Share Rate</label>
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            step="0.005"
                            value={config.sss.regular_rate_ee}
                            onChange={e => setConfig({ ...config, sss: { ...config.sss, regular_rate_ee: Number(e.target.value) } })}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                          />
                          <span className="text-xs font-bold text-slate-500">({(config.sss.regular_rate_ee * 100).toFixed(1)}%)</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Employer Share Rate</label>
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            step="0.005"
                            value={config.sss.regular_rate_er}
                            onChange={e => setConfig({ ...config, sss: { ...config.sss, regular_rate_er: Number(e.target.value) } })}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                          />
                          <span className="text-xs font-bold text-slate-500">({(config.sss.regular_rate_er * 100).toFixed(1)}%)</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">MSC Floor (Minimum MSC)</label>
                        <input
                          type="number"
                          step="500"
                          value={config.sss.msc_floor}
                          onChange={e => setConfig({ ...config, sss: { ...config.sss, msc_floor: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Regular MSC Ceiling Cap</label>
                        <input
                          type="number"
                          step="500"
                          value={config.sss.msc_regular_cap}
                          onChange={e => setConfig({ ...config, sss: { ...config.sss, msc_regular_cap: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Mandatory Provident Fund (MPF / WISP)</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">MPF MSC Maximum Cap</label>
                        <input
                          type="number"
                          step="500"
                          value={config.sss.mpf_cap}
                          onChange={e => setConfig({ ...config, sss: { ...config.sss, mpf_cap: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                        <span className="text-[11px] text-slate-500">Combined regular + MPF max ceiling (e.g. ₱35,000)</span>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">EC (Employees' Compensation) Low</label>
                        <input
                          type="number"
                          step="5"
                          value={config.sss.ec_low}
                          onChange={e => setConfig({ ...config, sss: { ...config.sss, ec_low: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">EC High (&gt;= ₱15,000 MSC)</label>
                        <input
                          type="number"
                          step="5"
                          value={config.sss.ec_high}
                          onChange={e => setConfig({ ...config, sss: { ...config.sss, ec_high: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PHILHEALTH TAB */}
              {activeTab === 'philhealth' && (
                <div className="space-y-6">
                  <div className="flex items-start justify-between bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
                    <div className="flex space-x-3">
                      <Info className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-emerald-900">PhilHealth Premium Schedule (RA 11223)</h4>
                        <p className="text-xs text-emerald-700 mt-0.5">
                          Universal Health Care Act mandate. The premium rate is shared equally (50% employee, 50% employer) between a statutory floor and ceiling.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Premium Calculation Rules</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Total Premium Rate</label>
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            step="0.0025"
                            value={config.philhealth.premium_rate}
                            onChange={e => setConfig({ ...config, philhealth: { ...config.philhealth, premium_rate: Number(e.target.value) } })}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                          />
                          <span className="text-xs font-bold text-slate-500">({(config.philhealth.premium_rate * 100).toFixed(1)}%)</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Employee Share Ratio</label>
                        <input
                          type="number"
                          step="0.05"
                          value={config.philhealth.ee_share_ratio}
                          onChange={e => setConfig({ ...config, philhealth: { ...config.philhealth, ee_share_ratio: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                        <span className="text-[11px] text-slate-500">Default 0.50 (50% split)</span>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Income Floor & Ceiling</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Salary Floor (₱)</label>
                        <input
                          type="number"
                          step="1000"
                          value={config.philhealth.salary_floor}
                          onChange={e => setConfig({ ...config, philhealth: { ...config.philhealth, salary_floor: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                        <span className="text-[11px] text-slate-500">Minimum base compensation for premium assessment</span>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Salary Ceiling (₱)</label>
                        <input
                          type="number"
                          step="5000"
                          value={config.philhealth.salary_ceiling}
                          onChange={e => setConfig({ ...config, philhealth: { ...config.philhealth, salary_ceiling: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                        <span className="text-[11px] text-slate-500">Maximum base compensation (e.g. ₱100,000)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PAG-IBIG TAB */}
              {activeTab === 'pagibig' && (
                <div className="space-y-6">
                  <div className="flex items-start justify-between bg-amber-50/50 p-4 rounded-xl border border-amber-100">
                    <div className="flex space-x-3">
                      <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-amber-900">Home Development Mutual Fund (Pag-IBIG) Circular 460</h4>
                        <p className="text-xs text-amber-700 mt-0.5">
                          Standard monthly contribution cap is set at ₱200 for Employee and ₱200 for Employer (total ₱400 monthly savings) for compensation above ₱5,000.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Monthly Mandatory Caps</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Mandatory Employee Monthly Cap (₱)</label>
                        <input
                          type="number"
                          step="50"
                          value={config.pagibig.mandatory_ee_max}
                          onChange={e => setConfig({ ...config, pagibig: { ...config.pagibig, mandatory_ee_max: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Mandatory Employer Monthly Cap (₱)</label>
                        <input
                          type="number"
                          step="50"
                          value={config.pagibig.mandatory_er_max}
                          onChange={e => setConfig({ ...config, pagibig: { ...config.pagibig, mandatory_er_max: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Sub-Threshold Compensation</h5>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Low Salary Threshold (₱)</label>
                        <input
                          type="number"
                          step="100"
                          value={config.pagibig.low_salary_threshold}
                          onChange={e => setConfig({ ...config, pagibig: { ...config.pagibig, low_salary_threshold: Number(e.target.value) } })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                        />
                        <span className="text-[11px] text-slate-500">Salaries below this threshold use reduced rates</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* BIR TAB */}
              {activeTab === 'bir' && (
                <div className="space-y-6">
                  <div className="flex items-start justify-between bg-purple-50/50 p-4 rounded-xl border border-purple-100">
                    <div className="flex space-x-3">
                      <Info className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-purple-900">BIR Withholding Tax & Annual Form 2316 Rules (RA 10963 TRAIN Law)</h4>
                        <p className="text-xs text-purple-700 mt-0.5">
                          Taxable compensation is calculated after statutory exemptions (SSS, PhilHealth, Pag-IBIG employee contributions) and non-taxable allowances/de minimis.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                    <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Non-Taxable Benefits & Exemption Limits</h5>
                    <div className="max-w-md">
                      <label className="block text-xs font-bold text-slate-600 mb-1">Annual 13th Month & Other Benefits Exemption Cap (₱)</label>
                      <input
                        type="number"
                        step="5000"
                        value={config.bir.de_minimis_threshold}
                        onChange={e => setConfig({ ...config, bir: { ...config.bir, de_minimis_threshold: Number(e.target.value) } })}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                      />
                      <span className="text-[11px] text-slate-500">Statutory cap under TRAIN Law is ₱90,000.00</span>
                    </div>

                    <div className="mt-4">
                      <h6 className="text-xs font-bold text-slate-700 mb-2">Graduated Monthly Withholding Brackets</h6>
                      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-3">Bracket Max Income</th>
                              <th className="py-2 px-3">Base Tax (₱)</th>
                              <th className="py-2 px-3">Excess Rate</th>
                              <th className="py-2 px-3">Threshold (₱)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {config.bir.monthly_brackets.map((b, i) => (
                              <tr key={i} className="hover:bg-slate-50">
                                <td className="py-2 px-3 font-mono">{b.max_income === Infinity ? 'Over ₱666,667' : `Up to ₱${b.max_income.toLocaleString()}`}</td>
                                <td className="py-2 px-3 font-mono">₱{b.base_tax.toLocaleString()}</td>
                                <td className="py-2 px-3 font-mono font-bold text-emerald-600">{(b.excess_rate * 100).toFixed(0)}%</td>
                                <td className="py-2 px-3 font-mono">₱{(b.threshold || 0).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AUDIT TRAIL TAB */}
              {activeTab === 'audit' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-black uppercase text-slate-700 tracking-wider">Statutory Configuration Change History</h5>
                    <span className="text-xs text-slate-500">Total revisions: {(config.audit_history || []).length + 1}</span>
                  </div>

                  <div className="space-y-3">
                    <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 text-xs">
                      <div className="flex items-center justify-between font-bold text-emerald-900">
                        <span>Current Version: {config.version} (Active)</span>
                        <span>{new Date(config.updated_at).toLocaleString()}</span>
                      </div>
                      <p className="text-emerald-700 mt-1">Updated by: <strong>{config.updated_by}</strong></p>
                      <p className="text-slate-600 mt-0.5">Effective Date: <strong>{config.effective_date}</strong></p>
                    </div>

                    {(config.audit_history || []).map((hist, idx) => (
                      <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                        <div className="flex items-center justify-between font-semibold text-slate-800">
                          <span>Revision Version: {hist.version}</span>
                          <span>{new Date(hist.updated_at).toLocaleString()}</span>
                        </div>
                        <p className="mt-1">Modified by: {hist.updated_by}</p>
                        <p className="text-slate-500">Notes: {hist.notes}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Change Notes Input */}
              {activeTab !== 'audit' && (
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Audit Log Description / Regulatory Reference
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="e.g., Updated PhilHealth floor as per Circular 2025-001"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={loadConfig}
            disabled={saving}
            className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Changes</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 border border-slate-300 text-xs font-bold text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading}
              className="flex items-center space-x-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Applying Tables...' : 'Save & Enforce Tables'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
