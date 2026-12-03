import React, { useState, useEffect } from 'react';
import {
  X,
  History,
  Download,
  Printer,
  Calendar,
  Building2,
  User,
  ShieldCheck,
  CreditCard,
  TrendingUp
} from 'lucide-react';
import { api } from '../../services/api';
import { usePrivacy, isPrivacyActive, RAW_MASK } from '../../context/PrivacyContext';

function fmt(n) {
  if (isPrivacyActive()) return RAW_MASK;
  if (n === undefined || n === null || isNaN(Number(n))) return '0.00';
  return Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function EmployeeContributionHistoryModal({ isOpen, onClose, employeeId, employeeName }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && employeeId) {
      loadHistory();
    }
  }, [isOpen, employeeId]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getEmployeeContributionHistory(employeeId);
      setData(res);
    } catch (err) {
      console.error('Error fetching contribution history:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!data || !data.period_history) return;
    const headers = ['Period', 'Basic Salary', 'Gross Pay', 'SSS EE', 'SSS ER', 'SSS Loan', 'PhilHealth EE', 'PhilHealth ER', 'Pag-IBIG EE', 'Pag-IBIG ER', 'Pag-IBIG Loan', 'BIR Tax', 'Total EE Deduction', 'Total ER Share', 'Grand Remitted'];
    const rows = data.period_history.map(r => [
      r.period,
      r.basic_pay,
      r.gross_pay,
      r.sss?.ee_total || 0,
      r.sss?.er_total || 0,
      r.sss_loan || 0,
      r.philhealth?.ee_share || 0,
      r.philhealth?.er_share || 0,
      r.pagibig?.ee_share || 0,
      r.pagibig?.er_share || 0,
      r.pagibig_loan || 0,
      r.bir_tax || 0,
      r.total_ee_deduction || 0,
      r.total_er_counterpart || 0,
      r.grand_remittance || 0
    ]);

    const csvContent = [
      headers.map(h => `"${h}"`).join(','),
      ...rows.map(r => r.map(c => `"${c}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Contribution_History_${data.employee?.employee_code || employeeId}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  const emp = data?.employee || {};
  const history = data?.period_history || [];
  const ytd = data?.ytd_totals || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold text-white">Employee Contribution & Tax History Ledger</h2>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Audit Ledger
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Multi-period historical statutory remittance and loan amortization statement for {emp.full_name || employeeName}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Employee Info Header */}
        {emp.full_name && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 font-medium">Employee:</span>
              <p className="font-bold text-slate-900">{emp.full_name} ({emp.employee_code})</p>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Department / Role:</span>
              <p className="font-bold text-slate-900">{emp.department} • {emp.position}</p>
            </div>
            <div>
              <span className="text-slate-500 font-medium">TIN / SSS:</span>
              <p className="font-mono font-bold text-slate-800">{emp.tin} / {emp.sss_number}</p>
            </div>
            <div>
              <span className="text-slate-500 font-medium">PhilHealth / Pag-IBIG:</span>
              <p className="font-mono font-bold text-slate-800">{emp.philhealth_number} / {emp.pagibig_number}</p>
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-slate-500 font-semibold">Retrieving contribution ledger records...</span>
            </div>
          ) : (
            <>
              {/* YTD KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100">
                  <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">YTD SSS Contributions</span>
                  <div className="mt-1">
                    <span className="text-sm font-black text-blue-950 font-mono">₱{fmt(ytd.sss_ee)}</span>
                    <span className="text-[10px] text-blue-600 ml-1">(ER: ₱{fmt(ytd.sss_er)})</span>
                  </div>
                  {ytd.sss_loans > 0 && (
                    <div className="text-[10px] text-blue-700 font-semibold mt-0.5">
                      Loans Amortized: ₱{fmt(ytd.sss_loans)}
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">YTD PhilHealth</span>
                  <div className="mt-1">
                    <span className="text-sm font-black text-emerald-950 font-mono">₱{fmt(ytd.philhealth_ee)}</span>
                    <span className="text-[10px] text-emerald-600 ml-1">(ER: ₱{fmt(ytd.philhealth_er)})</span>
                  </div>
                  <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                    Equal 50/50 Match Remitted
                  </div>
                </div>

                <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-100">
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">YTD Pag-IBIG</span>
                  <div className="mt-1">
                    <span className="text-sm font-black text-amber-950 font-mono">₱{fmt(ytd.pagibig_ee)}</span>
                    <span className="text-[10px] text-amber-600 ml-1">(ER: ₱{fmt(ytd.pagibig_er)})</span>
                  </div>
                  {ytd.pagibig_loans > 0 && (
                    <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                      Loans Amortized: ₱{fmt(ytd.pagibig_loans)}
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-purple-50/60 rounded-xl border border-purple-100">
                  <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">YTD BIR Withholding</span>
                  <div className="mt-1">
                    <span className="text-sm font-black text-purple-950 font-mono">₱{fmt(ytd.bir_tax)}</span>
                  </div>
                  <div className="text-[10px] text-purple-700 font-semibold mt-0.5">
                    Total Net Deductions: ₱{fmt(ytd.total_ee_deductions)}
                  </div>
                </div>
              </div>

              {/* Multi-Period Historical Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Period</th>
                        <th className="py-2.5 px-3">Basic Pay</th>
                        <th className="py-2.5 px-3">SSS (EE / ER)</th>
                        <th className="py-2.5 px-3">SSS Loan</th>
                        <th className="py-2.5 px-3">PhilHealth (EE / ER)</th>
                        <th className="py-2.5 px-3">Pag-IBIG (EE / ER)</th>
                        <th className="py-2.5 px-3">Pag-IBIG Loan</th>
                        <th className="py-2.5 px-3">BIR Tax</th>
                        <th className="py-2.5 px-3 font-black text-slate-900">Total EE Deducted</th>
                        <th className="py-2.5 px-3 text-emerald-700">Company Match</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {history.map((rec, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-sans font-bold text-slate-900">{rec.period}</td>
                          <td className="py-2 px-3">₱{fmt(rec.basic_pay)}</td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-800">₱{fmt(rec.sss?.ee_total)}</span>
                            <span className="text-[10px] text-slate-400 block font-sans">ER: ₱{fmt(rec.sss?.er_total)}</span>
                          </td>
                          <td className="py-2 px-3">
                            {rec.sss_loan > 0 ? (
                              <span className="font-bold text-amber-700">₱{fmt(rec.sss_loan)}</span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-800">₱{fmt(rec.philhealth?.ee_share)}</span>
                            <span className="text-[10px] text-slate-400 block font-sans">ER: ₱{fmt(rec.philhealth?.er_share)}</span>
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-800">₱{fmt(rec.pagibig?.ee_share)}</span>
                            <span className="text-[10px] text-slate-400 block font-sans">ER: ₱{fmt(rec.pagibig?.er_share)}</span>
                          </td>
                          <td className="py-2 px-3">
                            {rec.pagibig_loan > 0 ? (
                              <span className="font-bold text-amber-700">₱{fmt(rec.pagibig_loan)}</span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-bold text-purple-700">₱{fmt(rec.bir_tax)}</td>
                          <td className="py-2 px-3 font-black text-rose-700 font-sans">₱{fmt(rec.total_ee_deduction)}</td>
                          <td className="py-2 px-3 font-bold text-emerald-700 font-sans">₱{fmt(rec.total_er_counterpart)}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 font-sans">
                              {rec.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>* Employer counterpart contributions are remitted directly to statutory bodies and not deducted from employee pay.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
