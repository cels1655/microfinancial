import React, { useState, useEffect } from 'react';
import { 
  X, CreditCard, Calendar, CheckCircle2, AlertCircle, 
  DollarSign, FileText, ArrowRight, ShieldCheck, RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';

export default function LoanLedgerModal({ isOpen, onClose, loanId, loanData }) {
  const [loading, setLoading] = useState(false);
  const [ledger, setLedger] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && (loanId || loanData?.id)) {
      loadLedger(loanId || loanData.id);
    }
  }, [isOpen, loanId, loanData]);

  const loadLedger = async (id) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getLoanLedger(id);
      if (res.ledger) {
        setLedger(res.ledger);
      } else if (loanData) {
        setLedger({
          ...loanData,
          payment_history: loanData.payment_history || []
        });
      }
    } catch (err) {
      if (loanData) {
        setLedger({
          ...loanData,
          payment_history: loanData.payment_history || []
        });
      } else {
        setError('Failed to load loan ledger: ' + err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const principal = Number(ledger?.principal_amount || loanData?.principal_amount || 0);
  const balance = Number(ledger?.balance_amount || loanData?.balance_amount || 0);
  const paidTotal = Math.max(0, principal - balance);
  const progressPct = principal > 0 ? Math.min(100, Math.round((paidTotal / principal) * 100)) : 0;
  const history = ledger?.payment_history || loanData?.payment_history || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-500/30">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Loan Amortization & Repayment Ledger</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-200 font-mono font-bold">
                  {ledger?.loan_code || loanData?.loan_code || 'LN-2024'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {ledger?.loan_type || loanData?.loan_type || 'Salary Advance'} • {ledger?.employee_name || loanData?.employee_name || 'Employee Loan'}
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

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-slate-800 text-xs">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
              <p className="text-sm">Loading loan payment ledger...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Principal Amount</span>
                  <div className="text-base font-black text-slate-900 mt-0.5 font-mono">
                    ₱{principal.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 block">Total Repaid</span>
                  <div className="text-base font-black text-emerald-700 mt-0.5 font-mono">
                    ₱{paidTotal.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
                  <span className="text-[10px] uppercase font-bold text-amber-700 block">Remaining Balance</span>
                  <div className="text-base font-black text-amber-700 mt-0.5 font-mono">
                    ₱{balance.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-purple-50/60 border border-purple-200">
                  <span className="text-[10px] uppercase font-bold text-purple-700 block">Monthly Deduction</span>
                  <div className="text-base font-black text-purple-700 mt-0.5 font-mono">
                    ₱{Number(ledger?.monthly_deduction || loanData?.monthly_deduction || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Repayment Progress Bar */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">Amortization Progress: {progressPct}% Settled</span>
                  <span className="font-mono text-slate-500">
                    {ledger?.remaining_installments ?? loanData?.remaining_installments ?? 0} installments remaining
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-600 to-emerald-600 rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Deduction Limits & Net Pay Floor Notice */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <strong>Automatic Installment & Deduction Floor Protection:</strong> Deductions occur automatically based on approved loan schedule (<strong>{ledger?.deduction_schedule || '2nd Cut-off'}</strong>) and are strictly capped so they cannot exceed remaining balance (<code>Math.min(monthly_deduction, balance)</code>) or drive take-home pay negative.
                </div>
              </div>

              {/* Payment History Table */}
              <div className="space-y-2">
                <h3 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center justify-between">
                  <span>Repayment History Ledger</span>
                  <span className="text-slate-400 font-normal">{history.length} settled payments</span>
                </h3>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Inst #</th>
                        <th className="py-2 px-3">Payroll Period</th>
                        <th className="py-2 px-3 text-right">Deduction</th>
                        <th className="py-2 px-3 text-right">Balance Before</th>
                        <th className="py-2 px-3 text-right">Balance After</th>
                        <th className="py-2 px-3">Paid Date</th>
                        <th className="py-2 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {history.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400">
                            No installments deducted yet. First deduction starts on {ledger?.start_deduction_date || 'next cut-off'}.
                          </td>
                        </tr>
                      ) : (
                        history.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-600">
                              #{item.installment_no || idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {item.period}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-red-600">
                              -₱{Number(item.deduction_amount).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                              ₱{Number(item.balance_before).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                              ₱{Number(item.balance_after).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                              {item.paid_date}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                {item.status || 'Settled'}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Deduction Schedule: <strong>{ledger?.deduction_schedule || '2nd Cut-off'}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-900 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
