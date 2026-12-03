import React, { useState, useEffect } from 'react';
import { 
  Plus, Trash2, Edit3, CheckCircle2, AlertCircle, X, 
  DollarSign, Users, Briefcase, Calendar, Info, RefreshCw, Layers
} from 'lucide-react';
import { api } from '../../services/api';

export default function AllowanceManagerModal({ isOpen, onClose, user, onAllowanceAssigned }) {
  const [activeTab, setActiveTab] = useState('assignments'); // 'assignments' | 'types'
  const [types, setTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState('all');
  const [empAllowances, setEmpAllowances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // New assignment form state
  const [assignForm, setAssignForm] = useState({
    employee_id: '',
    allowance_id: '',
    custom_amount: '',
    frequency: 'Monthly',
    effective_date: new Date().toISOString().split('T')[0]
  });
  const [showAssignForm, setShowAssignForm] = useState(false);

  // New type form state
  const [typeForm, setTypeForm] = useState({
    name: '',
    type: 'Non-Taxable/De Minimis',
    default_amount: '',
    frequency: 'Monthly',
    description: ''
  });
  const [showTypeForm, setShowTypeForm] = useState(false);

  const canManage = user?.role === 'admin' || user?.role === 'manager' || user?.role === 'officer';

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [typesRes, empRes] = await Promise.all([
        api.getAllowanceTypes(),
        api.getEmployees()
      ]);
      const loadedTypes = typesRes.types || [];
      const loadedEmployees = empRes.employees || [];
      setTypes(loadedTypes);
      setEmployees(loadedEmployees);

      if (loadedEmployees.length > 0) {
        setAssignForm(prev => ({
          ...prev,
          employee_id: prev.employee_id || loadedEmployees[0].id,
          allowance_id: prev.allowance_id || (loadedTypes[0]?.id || '')
        }));
      }

      // Load all employee allowances
      await loadEmployeeAllowances('all', loadedEmployees);
      setFeedback(null);
    } catch (err) {
      setFeedback({ type: 'error', message: 'Failed to load allowance data: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  const loadEmployeeAllowances = async (empId, empList = employees) => {
    try {
      if (empId === 'all') {
        const promises = empList.map(e => api.getEmployeeAllowances(e.id));
        const results = await Promise.all(promises);
        const allAssigned = [];
        results.forEach((r, idx) => {
          const emp = empList[idx];
          (r.allowances || []).forEach(a => {
            allAssigned.push({
              ...a,
              employee_name: emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown',
              employee_code: emp ? emp.employee_code : 'EMP-000',
              department: emp ? emp.department : 'General'
            });
          });
        });
        setEmpAllowances(allAssigned);
      } else {
        const res = await api.getEmployeeAllowances(empId);
        const emp = empList.find(e => e.id === Number(empId));
        const list = (res.allowances || []).map(a => ({
          ...a,
          employee_name: emp ? `${emp.first_name} ${emp.last_name}` : 'Unknown',
          employee_code: emp ? emp.employee_code : 'EMP-000',
          department: emp ? emp.department : 'General'
        }));
        setEmpAllowances(list);
      }
    } catch (err) {
      console.warn('Error loading employee allowances:', err.message);
    }
  };

  const handleFilterEmployee = (empId) => {
    setSelectedEmpId(empId);
    loadEmployeeAllowances(empId);
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    if (!assignForm.employee_id || !assignForm.allowance_id) {
      setFeedback({ type: 'error', message: 'Please select both an employee and an allowance type.' });
      return;
    }

    try {
      setSaving(true);
      await api.assignEmployeeAllowance({
        ...assignForm,
        custom_amount: assignForm.custom_amount ? Number(assignForm.custom_amount) : null
      });
      setFeedback({ type: 'success', message: 'Allowance assignment saved successfully!' });
      setShowAssignForm(false);
      setAssignForm(prev => ({ ...prev, custom_amount: '' }));
      await loadEmployeeAllowances(selectedEmpId);
      if (onAllowanceAssigned) onAllowanceAssigned();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to assign allowance' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssignment = async (id) => {
    if (!window.confirm('Are you sure you want to remove this allowance assignment?')) return;
    try {
      await api.deleteEmployeeAllowance(id);
      setFeedback({ type: 'success', message: 'Allowance assignment removed.' });
      await loadEmployeeAllowances(selectedEmpId);
      if (onAllowanceAssigned) onAllowanceAssigned();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to remove assignment' });
    }
  };

  const handleCreateType = async (e) => {
    e.preventDefault();
    if (!typeForm.name) {
      setFeedback({ type: 'error', message: 'Allowance name is required.' });
      return;
    }
    try {
      setSaving(true);
      await api.createAllowanceType(typeForm);
      setFeedback({ type: 'success', message: `Allowance type "${typeForm.name}" created!` });
      setShowTypeForm(false);
      setTypeForm({
        name: '',
        type: 'Non-Taxable/De Minimis',
        default_amount: '',
        frequency: 'Monthly',
        description: ''
      });
      const typesRes = await api.getAllowanceTypes();
      setTypes(typesRes.types || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create allowance type' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-emerald-900 via-teal-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Employee Allowance & Subsidy Management</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  Multi-Frequency Support
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Monthly, daily (attendance-based), and hourly operational field allowances with de minimis tax treatment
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

        {/* Tab navigation & Employee filter */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('assignments')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'assignments' 
                  ? 'bg-emerald-600 text-white shadow-xs' 
                  : 'bg-white border text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Employee Assignments ({empAllowances.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('types')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'types' 
                  ? 'bg-emerald-600 text-white shadow-xs' 
                  : 'bg-white border text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Allowance Types ({types.length})</span>
            </button>
          </div>

          {activeTab === 'assignments' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Filter Employee:</span>
              <select
                value={selectedEmpId}
                onChange={e => handleFilterEmployee(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-xs text-slate-700"
              >
                <option value="all">All Employees ({employees.length})</option>
                {employees.map(e => (
                  <option key={e.id} value={e.id}>{e.first_name} {e.last_name} ({e.department})</option>
                ))}
              </select>
              {canManage && (
                <button
                  onClick={() => setShowAssignForm(!showAssignForm)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign Allowance</span>
                </button>
              )}
            </div>
          )}

          {activeTab === 'types' && canManage && (
            <button
              onClick={() => setShowTypeForm(!showTypeForm)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Allowance Type</span>
            </button>
          )}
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
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {/* ASSIGN FORM SLIDEOUT */}
          {showAssignForm && (
            <form onSubmit={handleSaveAssignment} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3 animate-fade-in text-xs">
              <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                <span className="font-bold text-emerald-900 uppercase tracking-wider">Assign Allowance to Employee</span>
                <button type="button" onClick={() => setShowAssignForm(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Employee *</label>
                  <select
                    value={assignForm.employee_id}
                    onChange={e => setAssignForm({ ...assignForm, employee_id: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                    required
                  >
                    {employees.map(e => (
                      <option key={e.id} value={e.id}>{e.first_name} {e.last_name} ({e.position})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Allowance Type *</label>
                  <select
                    value={assignForm.allowance_id}
                    onChange={e => {
                      const selectedType = types.find(t => t.id === Number(e.target.value));
                      setAssignForm({ 
                        ...assignForm, 
                        allowance_id: e.target.value,
                        frequency: selectedType ? selectedType.frequency : assignForm.frequency,
                        custom_amount: selectedType ? String(selectedType.default_amount) : assignForm.custom_amount
                      });
                    }}
                    className="w-full p-2 border rounded-lg bg-white"
                    required
                  >
                    {types.map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.frequency} • ₱{Number(t.default_amount).toLocaleString()})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Frequency Rule *</label>
                  <select
                    value={assignForm.frequency}
                    onChange={e => setAssignForm({ ...assignForm, frequency: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option value="Monthly">Monthly (Allocated 50% per semi-monthly cut-off)</option>
                    <option value="Daily">Daily (Multiplied by attendance days present)</option>
                    <option value="Hourly">Hourly (Multiplied by regular hours rendered)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Custom Amount / Rate (₱)</label>
                  <input
                    type="number"
                    step="1"
                    placeholder="Leave blank to use default"
                    value={assignForm.custom_amount}
                    onChange={e => setAssignForm({ ...assignForm, custom_amount: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={assignForm.effective_date}
                    onChange={e => setAssignForm({ ...assignForm, effective_date: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full p-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                  >
                    {saving ? 'Saving...' : 'Confirm Assignment'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* CREATE TYPE FORM SLIDEOUT */}
          {showTypeForm && (
            <form onSubmit={handleCreateType} className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3 animate-fade-in text-xs">
              <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                <span className="font-bold text-blue-900 uppercase tracking-wider">Define New Allowance Type</span>
                <button type="button" onClick={() => setShowTypeForm(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Allowance Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Mobile Connectivity Subsidy"
                    value={typeForm.name}
                    onChange={e => setTypeForm({ ...typeForm, name: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Tax Classification *</label>
                  <select
                    value={typeForm.type}
                    onChange={e => setTypeForm({ ...typeForm, type: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option value="Non-Taxable/De Minimis">Non-Taxable / De Minimis (Statutory Exempt)</option>
                    <option value="Taxable">Taxable (Subject to BIR Graduated Withholding)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Calculation Frequency *</label>
                  <select
                    value={typeForm.frequency}
                    onChange={e => setTypeForm({ ...typeForm, frequency: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Daily">Daily (Per Day Worked)</option>
                    <option value="Hourly">Hourly (Per Hour Worked)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Default Amount / Rate (₱)</label>
                  <input
                    type="number"
                    step="1"
                    placeholder="e.g. 2000"
                    value={typeForm.default_amount}
                    onChange={e => setTypeForm({ ...typeForm, default_amount: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white font-mono"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Policy Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Branch inspection & field client audit transport allowance"
                    value={typeForm.description}
                    onChange={e => setTypeForm({ ...typeForm, description: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors shadow-sm"
                >
                  {saving ? 'Creating...' : 'Save Allowance Type'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 1: EMPLOYEE ASSIGNMENTS */}
          {activeTab === 'assignments' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <strong>Individual Allowance Assignments:</strong> Employees can be assigned multiple allowance types (e.g. Rice Subsidy + Transportation + Daily Meal Allowance). All assigned allowances automatically appear itemized on payslips and payroll computation sheets.
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Allowance Name</th>
                      <th className="py-2.5 px-3">Tax Status</th>
                      <th className="py-2.5 px-3">Frequency</th>
                      <th className="py-2.5 px-3 text-right">Amount / Rate</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      {canManage && <th className="py-2.5 px-3 text-center">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {empAllowances.length === 0 ? (
                      <tr>
                        <td colSpan={canManage ? 7 : 6} className="py-8 text-center text-slate-400">
                          No allowance assignments found for this filter.
                        </td>
                      </tr>
                    ) : (
                      empAllowances.map(a => {
                        const isNonTax = a.allowance_type?.includes('Non-Taxable') || a.allowance_type?.includes('De Minimis');
                        return (
                          <tr key={a.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-900">{a.employee_name}</div>
                              <div className="text-[10px] text-slate-400">{a.department} • {a.employee_code}</div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-800">{a.allowance_name}</div>
                              {a.description && <div className="text-[10px] text-slate-400">{a.description}</div>}
                            </td>
                            <td className="py-3 px-3">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isNonTax ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'
                              }`}>
                                {isNonTax ? 'Non-Taxable' : 'Taxable'}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-mono text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                {a.frequency}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                              ₱{Number(a.custom_amount !== null && a.custom_amount !== undefined ? a.custom_amount : a.default_amount).toLocaleString()}
                              {a.frequency === 'Daily' && <span className="text-[10px] font-normal text-slate-500"> /day</span>}
                              {a.frequency === 'Hourly' && <span className="text-[10px] font-normal text-slate-500"> /hr</span>}
                              {a.frequency === 'Monthly' && <span className="text-[10px] font-normal text-slate-500"> /mo</span>}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                {a.status || 'Active'}
                              </span>
                            </td>
                            {canManage && (
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => handleDeleteAssignment(a.id)}
                                  className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50"
                                  title="Remove Assignment"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: ALLOWANCE TYPES */}
          {activeTab === 'types' && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Allowance Type</th>
                      <th className="py-2.5 px-3">Tax Classification</th>
                      <th className="py-2.5 px-3">Frequency</th>
                      <th className="py-2.5 px-3 text-right">Default Amount</th>
                      <th className="py-2.5 px-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {types.map(t => {
                      const isNonTax = t.type?.includes('Non-Taxable') || t.type?.includes('De Minimis');
                      return (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3 font-semibold text-slate-900">{t.name}</td>
                          <td className="py-3 px-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isNonTax ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'
                            }`}>
                              {t.type}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">{t.frequency}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                            ₱{Number(t.default_amount).toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-slate-500 text-[11px]">{t.description || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Total Allowance Types: <strong>{types.length}</strong> • Active Assignments: <strong>{empAllowances.length}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-900 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
