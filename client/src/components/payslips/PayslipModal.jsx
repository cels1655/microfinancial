import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../services/api';
import { Printer, X, Lock, ChevronDown, ChevronUp } from 'lucide-react';

/* ─────────────────────────── helpers ─────────────────────────── */
function fmtNum(n, dashIfZero = false) {
  const v = Number(n || 0);
  if (v === 0 && dashIfZero) return '-';
  return v.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function peso(n) {
  const v = Number(n || 0);
  if (v === 0) return '0.00';
  return v.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ─────────────────────── Payslip Document (Reference Ledger Grid) ────────────────────── */
function PayslipDocument({ payslip, isPrint = false }) {
  if (!payslip) return null;

  const e   = payslip.employee || {};
  const ed  = payslip.earnings_detail || {};
  const dd  = payslip.deductions_detail || {};
  const loansBreakdown = payslip.loans_breakdown || [];

  /* Split SSS / Pag-IBIG loans from company loans in breakdown */
  const sssLoans     = loansBreakdown.filter(l => (l.loan_type || '').toLowerCase().includes('sss'));
  const pagibigLoans = loansBreakdown.filter(l => (l.loan_type || '').toLowerCase().includes('pag-ibig') || (l.loan_type || '').toLowerCase().includes('hdmf'));
  const companyLoans = loansBreakdown.filter(l => !sssLoans.includes(l) && !pagibigLoans.includes(l));

  const sssLoanAmt     = sssLoans.reduce((s, l) => s + (l.current_deduction || 0), 0);
  const pagibigLoanAmt = pagibigLoans.reduce((s, l) => s + (l.current_deduction || 0), 0);
  const companyLoanAmt = companyLoans.reduce((s, l) => s + (l.current_deduction || 0), 0);
  const ppaNegAmt      = (payslip.ppa_items || []).filter(p => p.amount < 0).reduce((s, p) => s + Math.abs(p.amount), 0);
  const otherDedAmt    = companyLoanAmt + (dd.hmo || 0) + (dd.undertime || 0) + (dd.absence || 0) + ppaNegAmt;

  const ppaPosItems    = (payslip.ppa_items || []).filter(p => p.amount > 0);
  const hasExtraAllow  = Number(ed.other_allowances || 0) > 0;
  const hasReimb       = Number(ed.reimbursements || 0) > 0;

  /* 11 standard earnings rows matching reference format */
  const earningsRows = [
    { label: 'Reg Hours',     hrs: ed.regular_hours,          amt: ed.regular_hours_pay },
    { label: 'Reg OT',        hrs: ed.regular_ot_hours,       amt: ed.regular_ot_pay },
    { label: 'Spl Hol.',      hrs: ed.special_holiday_hours,  amt: ed.special_holiday_pay },
    { label: 'RDOT',          hrs: ed.rdot_hours,             amt: ed.rdot_pay },
    { label: 'Leg Hol.',      hrs: ed.regular_holiday_hours,  amt: ed.regular_holiday_pay },
    { label: 'LHOT',          hrs: ed.lhot_hours,             amt: ed.lhot_pay },
    { label: 'Hourly Allow.', hrs: ed.hourly_allowance_hours, amt: ed.hourly_allowance_pay },
    { label: 'Night Diff',    hrs: ed.night_diff_hours,       amt: ed.night_diff_pay },
    { label: 'SHRDOT',        hrs: ed.shrdot_hours,           amt: ed.shrdot_pay },
    { label: 'SHOT',          hrs: ed.shot_hours,             amt: ed.shot_pay },
    { label: 'LHRDOT',        hrs: ed.lhrdot_hours,           amt: ed.lhrdot_pay },
  ];

  if (hasExtraAllow) {
    earningsRows.push({ label: 'Other Allow.', hrs: null, amt: ed.other_allowances });
  }
  if (hasReimb) {
    earningsRows.push({ label: 'Reimbursements', hrs: null, amt: ed.reimbursements });
  }
  ppaPosItems.forEach(p => {
    earningsRows.push({ label: `PPA: ${p.label}`, hrs: null, amt: p.amount });
  });

  /* Standard deduction rows aligned opposite earnings rows */
  const deductionRows = [
    { label: 'Tardiness',    amt: dd.tardiness,   dashZero: false },
    { label: 'Philhealth',   amt: dd.philhealth,  dashZero: false },
    { label: 'Pagibig',      amt: dd.pagibig,     dashZero: false },
    { label: 'SSS',          amt: dd.sss,         dashZero: false },
    { label: 'PagIBIG Loan', amt: pagibigLoanAmt, dashZero: true  },
    { label: 'SSS Loan',     amt: sssLoanAmt,     dashZero: false },
    { label: 'Others',       amt: otherDedAmt,    dashZero: true  },
    { label: 'ATD (BIR Tax)',amt: dd.bir_tax,     dashZero: true  },
  ];

  const rowCount = Math.max(earningsRows.length, deductionRows.length);
  const cellBorder = isPrint ? 'border border-black' : 'border border-slate-400';
  const cellPad    = isPrint ? 'px-1.5 py-[2px]' : 'px-2.5 py-1';
  const textBase   = isPrint ? 'text-[9.5px] leading-tight text-black' : 'text-[11.5px] leading-snug text-slate-900';

  const generatedAt = new Date().toLocaleString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className={`bg-white ${isPrint ? 'w-full p-2' : 'p-4 sm:p-5'}`} id="payslip-doc">
      <table className={`w-full border-collapse ${cellBorder} ${textBase} font-sans`}>
        <colgroup>
          <col style={{ width: '18%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '25%' }} />
          <col style={{ width: '25%' }} />
        </colgroup>

        <tbody>
          {/* Row 1: Organization / Branch Header */}
          <tr>
            <td colSpan={2} className={`${cellBorder} ${cellPad} font-bold uppercase tracking-tight`}>
              MICROFINANCIAL MANAGEMENT SYSTEM, INC.
            </td>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad} text-[9px] text-slate-500 font-semibold`}>
              Payslip No.
            </td>
            <td className={`${cellBorder} ${cellPad} font-mono font-semibold text-right`}>
              {payslip.payslip_number || '—'}
            </td>
          </tr>

          {/* Row 2: Organization Sub-entity */}
          <tr>
            <td colSpan={2} className={`${cellBorder} ${cellPad} font-bold uppercase text-[10px]`}>
              MMS MICROFINANCE PAYROLL CORP
            </td>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad} text-[9px] text-slate-500 font-semibold`}>
              Payout Date
            </td>
            <td className={`${cellBorder} ${cellPad} font-mono text-right`}>
              {payslip.payout_date || '—'}
            </td>
          </tr>

          {/* Row 3: Pay Period */}
          <tr>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Pay Period:</td>
            <td colSpan={2} className={`${cellBorder} ${cellPad} font-bold uppercase`}>
              {payslip.period_month}{payslip.cut_off_type ? ` (${payslip.cut_off_type})` : ''}
            </td>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad}`} />
          </tr>

          {/* Row 4: Name & Position */}
          <tr>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Name</td>
            <td colSpan={2} className={`${cellBorder} ${cellPad} font-bold text-center`}>
              {e.name || '—'}
            </td>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Position</td>
            <td className={`${cellBorder} ${cellPad} font-semibold`}>
              {e.position || '—'}
            </td>
          </tr>

          {/* Row 5: Employee No. & Location */}
          <tr>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Employee No.</td>
            <td colSpan={2} className={`${cellBorder} ${cellPad} font-mono font-semibold`}>
              {e.code || e.id || '—'}
            </td>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Location</td>
            <td className={`${cellBorder} ${cellPad} font-bold uppercase`}>
              {e.department || 'MMS HEAD OFFICE'}
            </td>
          </tr>

          {/* Row 6: Column Headers */}
          <tr className={isPrint ? 'bg-slate-100' : 'bg-slate-100'}>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad} font-bold text-center`}>Total Hours</td>
            <td className={`${cellBorder} ${cellPad} font-bold text-center`}>Earnings</td>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Deductions</td>
            <td className={`${cellBorder} ${cellPad} font-bold text-right`}>Amount</td>
          </tr>

          {/* Rows 7..N: Side-by-Side Earnings & Deductions */}
          {Array.from({ length: rowCount }).map((_, idx) => {
            const earn = earningsRows[idx];
            const ded  = deductionRows[idx];
            return (
              <tr key={idx}>
                {/* Col 1: Earning Label */}
                <td className={`${cellBorder} ${cellPad}`}>
                  {earn ? earn.label : ''}
                </td>
                {/* Col 2: Total Hours */}
                <td className={`${cellBorder} ${cellPad} text-right font-mono tabular-nums`}>
                  {earn ? (earn.hrs !== null && earn.hrs !== undefined ? fmtNum(earn.hrs) : '') : ''}
                </td>
                {/* Col 3: Earnings Amount */}
                <td className={`${cellBorder} ${cellPad} text-right font-mono tabular-nums`}>
                  {earn ? fmtNum(earn.amt) : ''}
                </td>
                {/* Col 4: Deduction Label */}
                <td className={`${cellBorder} ${cellPad}`}>
                  {ded ? ded.label : ''}
                </td>
                {/* Col 5: Deduction Amount */}
                <td className={`${cellBorder} ${cellPad} text-right font-mono tabular-nums font-semibold`}>
                  {ded ? fmtNum(ded.amt, ded.dashZero) : ''}
                </td>
              </tr>
            );
          })}

          {/* Totals Header Row */}
          <tr className={isPrint ? 'bg-slate-100' : 'bg-slate-50'}>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad} font-bold`}>Gross</td>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Deduction</td>
            <td className={`${cellBorder} ${cellPad} font-bold`}>Net Pay</td>
            <td className={`${cellBorder} ${cellPad}`} />
          </tr>

          {/* Totals Values Row */}
          <tr className={isPrint ? 'bg-white' : 'bg-emerald-50/40'}>
            <td className={`${cellBorder} ${cellPad}`} />
            <td className={`${cellBorder} ${cellPad} text-right font-mono font-black tabular-nums`}>
              {fmtNum(payslip.gross_pay)}
            </td>
            <td className={`${cellBorder} ${cellPad} text-right font-mono font-black tabular-nums`}>
              {fmtNum(payslip.total_deductions)}
            </td>
            <td className={`${cellBorder} ${cellPad} text-right font-mono font-black tabular-nums ${isPrint ? 'text-black' : 'text-emerald-800'}`}>
              {fmtNum(payslip.net_pay)}
            </td>
            <td className={`${cellBorder} ${cellPad}`} />
          </tr>

          {/* Bottom Organization Row */}
          <tr>
            <td colSpan={5} className={`${cellBorder} ${cellPad} font-bold uppercase text-[9.5px]`}>
              MICROFINANCIAL MANAGEMENT SYSTEM, INC. — {e.bank_name ? `${e.bank_name} (${e.bank_account || 'EFT'})` : 'Electronic Fund Transfer'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Employer-Sponsored Benefits (compact note below table when present) */}
      {(payslip.employer_benefits || []).length > 0 && (
        <div className={`mt-2.5 p-2 border ${isPrint ? 'border-black text-[8px]' : 'border-slate-300 rounded bg-slate-50 text-[10px]'}`}>
          <div className="font-bold uppercase text-[8.5px] mb-1">
            Employer-Sponsored Benefits (100% Employer-Funded — Not Deducted)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
            {(payslip.employer_benefits || []).map((b, i) => (
              <div key={i} className="flex justify-between">
                <span className="text-slate-600">{b.name}</span>
                <span className="font-mono font-semibold">{peso(b.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Signatures (Print Only) */}
      {isPrint && (
        <div className="mt-5 pt-2 text-[8.5px] text-black">
          <div className="text-[7.5px] italic text-slate-600 mb-4">
            I hereby acknowledge receipt of the above compensation for the period stated. All statutory deductions have been computed pursuant to Philippine labor and tax laws.
          </div>
          <div className="grid grid-cols-3 gap-6 text-center">
            {[
              { name: e.name || 'Employee', role: 'Employee Acknowledgement' },
              { name: 'Marcus Chen', role: 'Prepared by: Payroll Specialist' },
              { name: 'Liza Gomez', role: 'Verified by: HR Manager' }
            ].map(({ name, role }) => (
              <div key={role}>
                <div className="border-b border-black pb-1 mb-0.5 font-bold">{name}</div>
                <div className="uppercase font-bold text-[7.5px]">{role}</div>
                <div className="text-[7px] text-slate-500 mt-0.5">Date: ___________________</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verification Footer */}
      <div className={`mt-2 pt-1 flex justify-between items-center text-slate-500 ${isPrint ? 'text-[7.5px] border-t border-slate-400' : 'text-[9.5px]'}`}>
        <div className="flex items-center gap-1">
          {!isPrint && <Lock className="w-3 h-3 text-slate-400" />}
          <span className="font-mono">{payslip.crypto_verification_hash || 'MMS-VERIFIED'}</span>
          <span className="ml-2">Printed: {generatedAt}</span>
        </div>
        <span className={`font-bold uppercase ${isPrint ? 'text-black' : 'text-emerald-700'}`}>TAMPER-PROOF VERIFIED</span>
      </div>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════
   MAIN EXPORT — Modal + Print Portal
═════════════════════════════════════════════════════════════ */
export default function PayslipModal({ employeeId, selectedMonth = 'July 2024', onClose }) {
  const [payslip, setPayslip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAllowanceDetail, setShowAllowanceDetail] = useState(false);

  useEffect(() => {
    document.body.classList.add('has-payroll-modal');
    return () => document.body.classList.remove('has-payroll-modal');
  }, []);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await api.getPayslip(employeeId || 1, selectedMonth);
        if (data.payslip) setPayslip(data.payslip);
      } catch (err) {
        console.error('Payslip load error:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [employeeId, selectedMonth]);

  /* ── Loading ── */
  if (loading || !payslip) {
    const spinner = (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center">
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md" />
        <div className="bg-white rounded-2xl p-8 flex flex-col items-center space-y-3 shadow-2xl relative z-10">
          <div className="w-8 h-8 border-[3px] border-[#1e3a8a] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 font-semibold">Generating Secure Payslip…</p>
        </div>
      </div>
    );
    return typeof document !== 'undefined' ? createPortal(spinner, document.body) : spinner;
  }

  /* ── Modal ── */
  const modalContent = (
    <div
      id="mms-payslip-portal-root"
      className="fixed inset-0 z-[9999] overflow-y-auto flex items-start justify-center p-3 pt-6"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Backdrop */}
      <div id="mms-payslip-backdrop" className="fixed inset-0 bg-black/60 backdrop-blur-md -z-10" onClick={onClose} />

      {/* Modal Card */}
      <div
        id="mms-payslip-card"
        className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 my-4 relative z-10 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Action Bar (screen only) ── */}
        <div id="mms-payslip-toolbar" className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
          <div className="text-xs text-slate-500">
            <span className="font-bold text-slate-700">Payslip:</span> {payslip.payslip_number} •{' '}
            <span className="font-bold text-slate-700">Period:</span> {payslip.period_month} •{' '}
            <span className="font-bold text-slate-700">Cut-off:</span> {payslip.cut_off_type}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-xl bg-[#2E6BE6] hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── SCREEN VIEW ── */}
        <div id="mms-payslip-screen">
          <PayslipDocument payslip={payslip} isPrint={false} />

          {/* Allowance breakdown toggle */}
          {(payslip.allowances_breakdown || []).length > 0 && (
            <div className="px-4 sm:px-5 pb-4">
              <button
                type="button"
                onClick={() => setShowAllowanceDetail(v => !v)}
                className="w-full flex items-center justify-between px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <span>Itemized Allowance Breakdown ({payslip.allowances_breakdown.length} item{payslip.allowances_breakdown.length > 1 ? 's' : ''})</span>
                {showAllowanceDetail ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAllowanceDetail && (
                <div className="border border-slate-200 rounded-xl mt-1 overflow-hidden">
                  <table className="w-full text-[10px]">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="py-1.5 px-3 text-left font-bold text-slate-500 uppercase text-[9px]">Allowance</th>
                        <th className="py-1.5 px-3 text-left font-bold text-slate-500 uppercase text-[9px]">Frequency</th>
                        <th className="py-1.5 px-3 text-left font-bold text-slate-500 uppercase text-[9px]">Type</th>
                        <th className="py-1.5 px-3 text-right font-bold text-slate-500 uppercase text-[9px]">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payslip.allowances_breakdown.map((a, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-1.5 px-3 font-semibold text-slate-800">{a.name}</td>
                          <td className="py-1.5 px-3 text-slate-500">{a.frequency}</td>
                          <td className="py-1.5 px-3">
                            <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${a.is_taxable ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700'}`}>
                              {a.is_taxable ? 'Taxable' : 'De Minimis'}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-800">+{peso(a.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── PRINT VIEW ── */}
        <div id="mms-payslip-print">
          <PayslipDocument payslip={payslip} isPrint={true} />
        </div>
      </div>

      {/* Print styles — explicit IDs override Tailwind specificity & dark mode */}
      <style>{`
        #mms-payslip-print {
          display: none;
        }
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          body.has-payroll-modal #root {
            display: none !important;
          }
          #mms-payslip-portal-root {
            position: static !important;
            inset: auto !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
          }
          #mms-payslip-backdrop,
          #mms-payslip-toolbar,
          #mms-payslip-screen {
            display: none !important;
          }
          #mms-payslip-card {
            position: static !important;
            max-width: 100% !important;
            width: 100% !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
          }
          #mms-payslip-print {
            display: block !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          #mms-payslip-print * {
            color: #000000 !important;
          }
          #mms-payslip-print .bg-white {
            background-color: #ffffff !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
        }
      `}</style>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
