/**
 * Precise Financial Arithmetic Engine
 * Microfinancial Management System
 * 
 * Prevents floating-point precision anomalies (e.g. 0.1 + 0.2 = 0.30000000000000004)
 * by executing financial operations in integer cents (scaled by 100) or exact 2-decimal rounding.
 */

// Convert a monetary number/string into integer cents
function toCents(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return 0;
  const num = typeof amount === 'string' ? parseFloat(amount.replace(/[^0-9.-]/g, '')) : Number(amount);
  if (isNaN(num)) return 0;
  return Math.round(num * 100);
}

// Convert integer cents back to 2-decimal float number
function fromCents(cents) {
  return Math.round(cents) / 100;
}

// Round a monetary value strictly to 2 decimal places
function roundMoney(val) {
  if (val === null || val === undefined || isNaN(val)) return 0.00;
  const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]/g, '')) : Number(val);
  if (isNaN(num)) return 0.00;
  return Math.round(num * 100) / 100;
}

// Safe addition of monetary values
function safeAdd(...amounts) {
  const sumCents = amounts.reduce((acc, curr) => acc + toCents(curr), 0);
  return fromCents(sumCents);
}

// Safe subtraction: a - b
function safeSub(a, b) {
  return fromCents(toCents(a) - toCents(b));
}

// Safe multiplication of money by factor/rate (e.g. hours * rate, salary * percentage)
function safeMul(amount, factor) {
  const c = toCents(amount);
  const f = Number(factor) || 0;
  return fromCents(Math.round(c * f) / 100);
}

// Safe division of money by divisor (e.g. total / 12 for 13th month, salary / 22 for daily rate)
function safeDiv(amount, divisor) {
  const d = Number(divisor);
  if (!d || isNaN(d)) return 0.00;
  const c = toCents(amount);
  return fromCents(Math.round(c / d));
}

// Format number as Philippine Peso string
function formatPHP(amount) {
  const val = roundMoney(amount);
  return '₱' + val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

module.exports = {
  toCents,
  fromCents,
  roundMoney,
  safeAdd,
  safeSub,
  safeMul,
  safeDiv,
  formatPHP
};
