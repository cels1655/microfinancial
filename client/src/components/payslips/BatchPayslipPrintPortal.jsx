import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

function fmtLedger(val) {
  const n = Number(val || 0);
  return n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtZeroDash(val) {
  const n = Number(val || 0);
  if (Math.abs(n) < 0.005) return '-';
  return fmtLedger(n);
}

export default function BatchPayslipPrintPortal({ payslips = [], period = '', onAfterPrint }) {
  useEffect(() => {
    if (!payslips || payslips.length === 0) return;
    const handleAfterPrint = () => {
      if (onAfterPrint) onAfterPrint();
    };
    window.addEventListener('afterprint', handleAfterPrint);
    const timer = setTimeout(() => {
      window.print();
    }, 120);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [payslips, onAfterPrint]);

  if (!payslips || payslips.length === 0) return null;

  return createPortal(
    <>
      <style>{`
        #mms-batch-payslips-portal {
          display: none;
        }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body > *:not(#mms-batch-payslips-portal) {
            display: none !important;
          }
          #mms-batch-payslips-portal {
            display: block !important;
            position: static !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .mms-batch-payslip-page {
            page-break-after: always;
            break-after: page;
            padding-bottom: 12px;
          }
          .mms-batch-payslip-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>
      <div id="mms-batch-payslips-portal">
        {payslips.map((p) => {
          const earningsRows = [
            ['Reg Hours', p.hours?.regular, p.earnings?.regular, 'Tardiness', p.deductions?.tardiness],
            ['Reg OT', p.hours?.reg_ot, p.earnings?.reg_ot, 'Philhealth', p.deductions?.philhealth],
            ['Spl Hol.', p.hours?.spl_hol, p.earnings?.spl_hol, 'Pagibig', p.deductions?.pagibig],
            ['RDOT', p.hours?.rdot, p.earnings?.rdot, 'SSS', p.deductions?.sss],
            ['Leg Hol.', p.hours?.leg_hol, p.earnings?.leg_hol, 'PagIBIG Loan', p.deductions?.pagibig_loan],
            ['LHOT', p.hours?.lhot, p.earnings?.lhot, 'SSS Loan', p.deductions?.sss_loan],
            ['Hourly Allow.', p.hours?.hourly_allow, p.earnings?.hourly_allow, 'Others', p.deductions?.others],
            ['Night Diff', p.hours?.night_diff, p.earnings?.night_diff, 'ATD', p.deductions?.atd],
            ['SHRDOT', p.hours?.shrdot, p.earnings?.shrdot, '', null],
            ['SHOT', p.hours?.shot, p.earnings?.shot, '', null],
            ['LHRDOT', p.hours?.lhrdot, p.earnings?.lhrdot, '', null]
          ];

          return (
            <div key={p.employee_id} className="mms-batch-payslip-page">
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontFamily: 'Arial, Helvetica, sans-serif',
                  fontSize: '11px',
                  color: '#0f172a',
                  border: '1.5px solid #334155'
                }}
              >
                <tbody>
                  <tr>
                    <td colSpan={5} style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, fontSize: '10.5px' }}>
                      MICROFIN OS • MMS PAYROLL LEDGER
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, fontSize: '10.5px' }}>
                      MICROFINANCIAL MANAGEMENT SYSTEM CORP.
                    </td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>Pay Period:</td>
                    <td colSpan={4} style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, textTransform: 'uppercase' }}>
                      {p.period || period}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>Name</td>
                    <td colSpan={2} style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, textAlign: 'center' }}>
                      {p.employee_name}
                    </td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>Position</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px' }}>{p.position}</td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>Employee No.</td>
                    <td colSpan={2} style={{ border: '1px solid #475569', padding: '4px 6px' }}>{p.employee_code}</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>Department</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700 }}>{p.department}</td>
                  </tr>
                  <tr style={{ backgroundColor: '#f1f5f9' }}>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, width: '18%' }}></td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, textAlign: 'right', width: '16%' }}>Total Hours</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, textAlign: 'right', width: '18%' }}>Earnings</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, width: '24%' }}>Deductions</td>
                    <td style={{ border: '1px solid #475569', padding: '4px 6px', fontWeight: 700, textAlign: 'right', width: '24%' }}>Amount</td>
                  </tr>
                  {earningsRows.map(([label, hrs, earn, dedLabel, dedAmt], idx) => (
                    <tr key={idx}>
                      <td style={{ border: '1px solid #64748b', padding: '3px 6px' }}>{label}</td>
                      <td style={{ border: '1px solid #64748b', padding: '3px 6px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtLedger(hrs)}
                      </td>
                      <td style={{ border: '1px solid #64748b', padding: '3px 6px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtLedger(earn)}
                      </td>
                      <td style={{ border: '1px solid #64748b', padding: '3px 6px' }}>{dedLabel}</td>
                      <td style={{ border: '1px solid #64748b', padding: '3px 6px', textAlign: 'right', fontWeight: dedAmt ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>
                        {dedAmt === null ? '' : fmtZeroDash(dedAmt)}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700 }}>
                    <td style={{ border: '1px solid #334155', padding: '4px 6px' }}></td>
                    <td style={{ border: '1px solid #334155', padding: '4px 6px' }}>Gross</td>
                    <td style={{ border: '1px solid #334155', padding: '4px 6px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtLedger(p.gross_pay)}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: '4px 6px' }}>Deduction</td>
                    <td style={{ border: '1px solid #334155', padding: '4px 6px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtLedger(p.total_deductions)}
                    </td>
                  </tr>
                  <tr style={{ backgroundColor: '#eff6ff', fontWeight: 800 }}>
                    <td colSpan={3} style={{ border: '1px solid #334155', padding: '5px 6px', fontSize: '10px', color: '#475569' }}>
                      Payout Date: {p.payout_date || 'N/A'}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: '5px 6px' }}>Net Pay</td>
                    <td style={{ border: '1px solid #334155', padding: '5px 6px', textAlign: 'right', fontSize: '12px', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtLedger(p.net_pay)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </>,
    document.body
  );
}
