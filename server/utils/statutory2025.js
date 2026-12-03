/**
 * Republic of the Philippines Statutory Contributions & Tax Engine
 * Configurable, Effective-Dated Compliance for:
 * - SSS: Republic Act No. 11199 (Social Security Act of 2018)
 * - PhilHealth: Republic Act No. 11223 (Universal Health Care Act)
 * - Pag-IBIG: HDMF Circular No. 460
 * - BIR Tax: Republic Act No. 10963 (TRAIN Law) Semi-Monthly, Monthly & Annual (Form 2316)
 */

// Active Effective-Dated Statutory & Tax Configuration Store
let STATUTORY_CONFIG = {
  effective_date: '2025-01-01',
  version: '2025.1',
  title: 'Philippine Statutory Contributions & Tax Rates',
  description: 'DOLE, SSS, PhilHealth, HDMF, and BIR statutory computation rules and schedules.',
  updated_at: '2025-01-01T00:00:00.000Z',
  updated_by: 'System Administrator (Initial Configuration)',
  audit_history: [
    {
      version: '2024.1',
      effective_date: '2024-01-01',
      updated_by: 'System Administrator',
      updated_at: '2024-01-01T00:00:00.000Z',
      notes: 'Initial statutory baseline schedule'
    }
  ],
  sss: {
    enabled: true,
    law_reference: 'Republic Act No. 11199 (Social Security Act of 2018)',
    regular_rate_ee: 0.05, // 5.0% Employee
    regular_rate_er: 0.10, // 10.0% Employer
    msc_floor: 5000,
    msc_regular_cap: 20000,
    msc_step: 500,
    mpf_enabled: true,
    mpf_cap: 35000,
    mpf_rate_ee: 0.05,
    mpf_rate_er: 0.10,
    ec_low: 10.00,
    ec_high: 30.00,
    ec_threshold: 15000
  },
  philhealth: {
    enabled: true,
    law_reference: 'Republic Act No. 11223 (Universal Health Care Act)',
    premium_rate: 0.05, // 5.0%
    salary_floor: 10000,
    salary_ceiling: 100000,
    ee_share_ratio: 0.50, // 50% Employee share
    er_share_ratio: 0.50  // 50% Employer share
  },
  pagibig: {
    enabled: true,
    law_reference: 'Pag-IBIG Fund Circular No. 460',
    mandatory_ee_max: 200, // Circular 460 cap
    mandatory_er_max: 200,
    low_salary_threshold: 1500,
    low_salary_ee_rate: 0.01,
    low_salary_er_rate: 0.02,
    standard_rate: 0.02
  },
  bir: {
    enabled: true,
    law_reference: 'Republic Act No. 10963 (TRAIN Law)',
    de_minimis_threshold: 90000, // Non-taxable 13th month & other benefits ceiling
    monthly_brackets: [
      { max_income: 20833, base_tax: 0, excess_rate: 0, threshold: 0 },
      { max_income: 33333, base_tax: 0, excess_rate: 0.15, threshold: 20833 },
      { max_income: 66667, base_tax: 1875, excess_rate: 0.20, threshold: 33333 },
      { max_income: 166667, base_tax: 8541.80, excess_rate: 0.25, threshold: 66667 },
      { max_income: 666667, base_tax: 33541.80, excess_rate: 0.30, threshold: 166667 },
      { max_income: Infinity, base_tax: 183541.80, excess_rate: 0.35, threshold: 666667 }
    ],
    semimonthly_brackets: [
      { max_income: 10417, base_tax: 0, excess_rate: 0, threshold: 0 },
      { max_income: 16667, base_tax: 0, excess_rate: 0.15, threshold: 10417 },
      { max_income: 33333, base_tax: 937.50, excess_rate: 0.20, threshold: 16667 },
      { max_income: 83333, base_tax: 4270.83, excess_rate: 0.25, threshold: 33333 },
      { max_income: 333333, base_tax: 16770.83, excess_rate: 0.30, threshold: 83333 },
      { max_income: Infinity, base_tax: 91770.83, excess_rate: 0.35, threshold: 333333 }
    ],
    annual_brackets: [
      { max_income: 250000, base_tax: 0, excess_rate: 0, threshold: 0 },
      { max_income: 400000, base_tax: 0, excess_rate: 0.15, threshold: 250000 },
      { max_income: 800000, base_tax: 22500, excess_rate: 0.20, threshold: 400000 },
      { max_income: 2000000, base_tax: 102500, excess_rate: 0.25, threshold: 800000 },
      { max_income: 8000000, base_tax: 402500, excess_rate: 0.30, threshold: 2000000 },
      { max_income: Infinity, base_tax: 2202500, excess_rate: 0.35, threshold: 8000000 }
    ]
  }
};

/**
 * Generate official SSS Contribution Table dynamically based on active configuration
 */
function generateSSS2025Table(config = STATUTORY_CONFIG) {
  const sssCfg = config.sss || STATUTORY_CONFIG.sss;
  const brackets = [];

  const mscFloor = Number(sssCfg.msc_floor) || 5000;
  const mscRegCap = Number(sssCfg.msc_regular_cap) || 20000;
  const mscMpfCap = Number(sssCfg.mpf_cap) || 35000;
  const step = Number(sssCfg.msc_step) || 500;
  const regEeRate = Number(sssCfg.regular_rate_ee) || 0.05;
  const regErRate = Number(sssCfg.regular_rate_er) || 0.10;
  const mpfEeRate = Number(sssCfg.mpf_rate_ee) || 0.05;
  const mpfErRate = Number(sssCfg.mpf_rate_er) || 0.10;
  const ecLow = Number(sssCfg.ec_low) || 10.00;
  const ecHigh = Number(sssCfg.ec_high) || 30.00;
  const ecThreshold = Number(sssCfg.ec_threshold) || 15000;

  // Bracket 1: Below minimum compensation threshold
  const b1MinComp = 0;
  const b1MaxComp = mscFloor + 249.99;
  const b1Ec = mscFloor >= ecThreshold ? ecHigh : ecLow;
  const b1ErSs = Math.round(mscFloor * regErRate * 100) / 100;
  const b1EeSs = Math.round(mscFloor * regEeRate * 100) / 100;

  brackets.push({
    bracket_id: 1,
    min_comp: b1MinComp,
    max_comp: b1MaxComp,
    range_label: `Below ₱${(mscFloor + 250).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
    msc_regular: mscFloor,
    msc_mpf: 0,
    msc_total: mscFloor,
    er_ss: b1ErSs,
    er_mpf: 0.00,
    er_ec: b1Ec,
    er_total: b1ErSs + b1Ec,
    ee_ss: b1EeSs,
    ee_mpf: 0.00,
    ee_total: b1EeSs,
    total_contribution: b1ErSs + b1Ec + b1EeSs
  });

  // Brackets 2 to Regular Cap
  let curMin = mscFloor + 250;
  let curMsc = mscFloor + step;
  let id = 2;

  while (curMsc <= mscRegCap) {
    const curMax = curMin + 499.99;
    const ec = curMsc >= ecThreshold ? ecHigh : ecLow;
    const er_ss = Math.round(curMsc * regErRate * 100) / 100;
    const ee_ss = Math.round(curMsc * regEeRate * 100) / 100;
    const er_total = er_ss + ec;
    const ee_total = ee_ss;

    brackets.push({
      bracket_id: id++,
      min_comp: curMin,
      max_comp: curMax,
      range_label: `₱${curMin.toLocaleString('en-US', { minimumFractionDigits: 2 })} - ₱${curMax.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      msc_regular: curMsc,
      msc_mpf: 0,
      msc_total: curMsc,
      er_ss,
      er_mpf: 0.00,
      er_ec: ec,
      er_total,
      ee_ss,
      ee_mpf: 0.00,
      ee_total,
      total_contribution: er_total + ee_total
    });

    curMin += step;
    curMsc += step;
  }

  // Brackets with MPF / WISP (Above Regular Cap up to MPF Cap)
  if (sssCfg.mpf_enabled && mscMpfCap > mscRegCap) {
    let curMpfMsc = step;
    const maxMpf = mscMpfCap - mscRegCap;

    while (curMpfMsc < maxMpf) {
      const curMax = curMin + 499.99;
      const er_ss = Math.round(mscRegCap * regErRate * 100) / 100;
      const ee_ss = Math.round(mscRegCap * regEeRate * 100) / 100;
      const er_mpf = Math.round(curMpfMsc * mpfErRate * 100) / 100;
      const ee_mpf = Math.round(curMpfMsc * mpfEeRate * 100) / 100;
      const ec = ecHigh;
      const er_total = er_ss + er_mpf + ec;
      const ee_total = ee_ss + ee_mpf;

      brackets.push({
        bracket_id: id++,
        min_comp: curMin,
        max_comp: curMax,
        range_label: `₱${curMin.toLocaleString('en-US', { minimumFractionDigits: 2 })} - ₱${curMax.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        msc_regular: mscRegCap,
        msc_mpf: curMpfMsc,
        msc_total: mscRegCap + curMpfMsc,
        er_ss,
        er_mpf,
        er_ec: ec,
        er_total,
        ee_ss,
        ee_mpf,
        ee_total,
        total_contribution: er_total + ee_total
      });

      curMin += step;
      curMpfMsc += step;
    }

    // Max Bracket (Cap and Over)
    const finalMpf = maxMpf;
    const finalErSs = Math.round(mscRegCap * regErRate * 100) / 100;
    const finalEeSs = Math.round(mscRegCap * regEeRate * 100) / 100;
    const finalErMpf = Math.round(finalMpf * mpfErRate * 100) / 100;
    const finalEeMpf = Math.round(finalMpf * mpfEeRate * 100) / 100;
    const finalEc = ecHigh;
    const finalErTotal = finalErSs + finalErMpf + finalEc;
    const finalEeTotal = finalEeSs + finalEeMpf;

    brackets.push({
      bracket_id: id,
      min_comp: curMin,
      max_comp: Infinity,
      range_label: `₱${curMin.toLocaleString('en-US', { minimumFractionDigits: 2 })} - Over`,
      msc_regular: mscRegCap,
      msc_mpf: finalMpf,
      msc_total: mscRegCap + finalMpf,
      er_ss: finalErSs,
      er_mpf: finalErMpf,
      er_ec: finalEc,
      er_total: finalErTotal,
      ee_ss: finalEeSs,
      ee_mpf: finalEeMpf,
      ee_total: finalEeTotal,
      total_contribution: finalErTotal + finalEeTotal
    });
  }

  return brackets;
}

let SSS_ACTIVE_TABLE = generateSSS2025Table(STATUTORY_CONFIG);

/**
 * Calculate SSS Contribution given compensation and optional config override
 */
function getSSSContribution2025(compensation, config = STATUTORY_CONFIG) {
  if (config.sss && !config.sss.enabled) {
    return {
      bracket_id: 0,
      range_label: 'Exempt / Disabled',
      msc_regular: 0,
      msc_mpf: 0,
      msc_total: 0,
      er_ss: 0,
      er_mpf: 0,
      er_ec: 0,
      er_total: 0,
      ee_ss: 0,
      ee_mpf: 0,
      ee_total: 0,
      total_contribution: 0
    };
  }

  const comp = Number(compensation) || 0;
  const table = (config === STATUTORY_CONFIG) ? SSS_ACTIVE_TABLE : generateSSS2025Table(config);
  const match = table.find(b => comp >= b.min_comp && comp <= b.max_comp);
  if (match) return { ...match };
  if (table.length > 0 && comp >= table[table.length - 1].min_comp) {
    return { ...table[table.length - 1] };
  }
  return table[0] ? { ...table[0] } : {};
}

/**
 * Calculate PhilHealth Contribution based on active configuration
 */
function getPhilHealthContribution2025(basicSalary, config = STATUTORY_CONFIG) {
  const phCfg = config.philhealth || STATUTORY_CONFIG.philhealth;
  if (!phCfg.enabled) {
    return {
      base_salary: Number(basicSalary) || 0,
      credited_base: 0,
      rate_percent: 0,
      ee_share: 0,
      er_share: 0,
      total_contribution: 0
    };
  }

  const basic = Number(basicSalary) || 0;
  const floor = Number(phCfg.salary_floor) || 10000;
  const ceiling = Number(phCfg.salary_ceiling) || 100000;
  const rate = Number(phCfg.premium_rate) || 0.05;
  const eeRatio = Number(phCfg.ee_share_ratio) || 0.50;

  const base = Math.min(ceiling, Math.max(floor, basic));
  const total = Math.round(base * rate);
  const ee_share = Math.round(total * eeRatio);
  const er_share = total - ee_share;

  return {
    base_salary: basic,
    credited_base: base,
    rate_percent: rate * 100,
    ee_share,
    er_share,
    total_contribution: total
  };
}

/**
 * Calculate Pag-IBIG (HDMF) Contribution based on active configuration
 */
function getPagIBIGContribution2025(basicSalary, config = STATUTORY_CONFIG) {
  const pagCfg = config.pagibig || STATUTORY_CONFIG.pagibig;
  if (!pagCfg.enabled) {
    return {
      base_salary: Number(basicSalary) || 0,
      ee_share: 0,
      er_share: 0,
      total_contribution: 0
    };
  }

  const basic = Number(basicSalary) || 0;
  const maxEe = Number(pagCfg.mandatory_ee_max) || 200;
  const maxEr = Number(pagCfg.mandatory_er_max) || 200;
  const lowThreshold = Number(pagCfg.low_salary_threshold) || 1500;
  const lowEeRate = Number(pagCfg.low_salary_ee_rate) || 0.01;
  const lowErRate = Number(pagCfg.low_salary_er_rate) || 0.02;
  const stdRate = Number(pagCfg.standard_rate) || 0.02;

  let ee_share = maxEe;
  let er_share = maxEr;

  if (basic < lowThreshold) {
    ee_share = Math.round(basic * lowEeRate);
    er_share = Math.round(basic * lowErRate);
  } else if (basic < 5000) {
    ee_share = Math.min(maxEe, Math.round(basic * stdRate));
    er_share = Math.min(maxEr, Math.round(basic * stdRate));
  }

  return {
    base_salary: basic,
    ee_share,
    er_share,
    total_contribution: ee_share + er_share
  };
}

/**
 * Calculate BIR TRAIN Law Semi-Monthly or Monthly Withholding Tax
 */
function getBIRWithholdingTax(taxableIncome, isSemiMonthly = false, config = STATUTORY_CONFIG) {
  const birCfg = config.bir || STATUTORY_CONFIG.bir;
  if (!birCfg.enabled) return 0;

  const income = Math.max(0, Number(taxableIncome) || 0);
  const brackets = isSemiMonthly ? birCfg.semimonthly_brackets : birCfg.monthly_brackets;

  for (const b of brackets) {
    if (income <= b.max_income) {
      if (b.excess_rate === 0) return b.base_tax;
      const excess = Math.max(0, income - (b.threshold || 0));
      return Math.round(b.base_tax + (excess * b.excess_rate));
    }
  }

  // Fallback to highest bracket
  const highest = brackets[brackets.length - 1];
  const excess = Math.max(0, income - (highest.threshold || 0));
  return Math.round(highest.base_tax + (excess * highest.excess_rate));
}

/**
 * Calculate Annual Individual Income Tax (TRAIN Law Schedule for BIR Form 2316)
 */
function getBIRAnnualTax(taxableAnnualIncome, config = STATUTORY_CONFIG) {
  const birCfg = config.bir || STATUTORY_CONFIG.bir;
  if (!birCfg.enabled) return 0;

  const income = Math.max(0, Number(taxableAnnualIncome) || 0);
  const brackets = birCfg.annual_brackets || [
    { max_income: 250000, base_tax: 0, excess_rate: 0, threshold: 0 },
    { max_income: 400000, base_tax: 0, excess_rate: 0.15, threshold: 250000 },
    { max_income: 800000, base_tax: 22500, excess_rate: 0.20, threshold: 400000 },
    { max_income: 2000000, base_tax: 102500, excess_rate: 0.25, threshold: 800000 },
    { max_income: 8000000, base_tax: 402500, excess_rate: 0.30, threshold: 2000000 },
    { max_income: Infinity, base_tax: 2202500, excess_rate: 0.35, threshold: 8000000 }
  ];

  for (const b of brackets) {
    if (income <= b.max_income) {
      if (b.excess_rate === 0) return b.base_tax;
      const excess = Math.max(0, income - (b.threshold || 0));
      return Math.round(b.base_tax + (excess * b.excess_rate));
    }
  }

  const highest = brackets[brackets.length - 1];
  const excess = Math.max(0, income - (highest.threshold || 0));
  return Math.round(highest.base_tax + (excess * highest.excess_rate));
}

/**
 * Compute Complete Philippine Statutory Package for an Employee
 */
function computeEmployeeStatutoryPackage(emp, grossPay, taxableIncome, isSemiMonthly = false, config = STATUTORY_CONFIG) {
  const sss = getSSSContribution2025(emp.base_salary, config);
  const philhealth = getPhilHealthContribution2025(emp.base_salary, config);
  const pagibig = getPagIBIGContribution2025(emp.base_salary, config);
  const birTax = getBIRWithholdingTax(taxableIncome, isSemiMonthly, config);

  const total_ee_statutory = sss.ee_total + philhealth.ee_share + pagibig.ee_share;
  const total_er_statutory = sss.er_total + philhealth.er_share + pagibig.er_share;

  return {
    employee_id: emp.id,
    employee_code: emp.employee_code,
    full_name: `${emp.first_name} ${emp.last_name}`,
    department: emp.department,
    position: emp.position,
    base_salary: emp.base_salary,
    tin: emp.tin || 'N/A',
    sss_number: emp.sss_number || 'N/A',
    philhealth_number: emp.philhealth_number || 'N/A',
    pagibig_number: emp.pagibig_number || 'N/A',
    gross_pay: grossPay,
    taxable_income: taxableIncome,
    bir_tax: birTax,
    sss,
    philhealth,
    pagibig,
    totals: {
      ee_deduction_total: total_ee_statutory + birTax,
      ee_statutory_only: total_ee_statutory,
      er_statutory_total: total_er_statutory,
      grand_government_remittance: total_ee_statutory + total_er_statutory + birTax
    }
  };
}

/**
 * Return current active statutory configuration and version history
 */
function getStatutoryConfig() {
  return JSON.parse(JSON.stringify(STATUTORY_CONFIG));
}

/**
 * Update active statutory configuration (Admins only)
 */
function updateStatutoryConfig(newConfig, adminUser = 'Administrator') {
  if (!newConfig || typeof newConfig !== 'object') {
    throw new Error('Invalid statutory configuration object.');
  }

  // Preserve previous config in audit history
  const previousRecord = {
    version: STATUTORY_CONFIG.version,
    effective_date: STATUTORY_CONFIG.effective_date,
    updated_by: STATUTORY_CONFIG.updated_by,
    updated_at: STATUTORY_CONFIG.updated_at,
    notes: newConfig.notes || 'Routine statutory adjustments'
  };

  const newVersion = newConfig.version || `2025.${STATUTORY_CONFIG.audit_history.length + 1}`;
  const now = new Date().toISOString();

  STATUTORY_CONFIG = {
    ...STATUTORY_CONFIG,
    effective_date: newConfig.effective_date || STATUTORY_CONFIG.effective_date,
    version: newVersion,
    title: newConfig.title || STATUTORY_CONFIG.title,
    description: newConfig.description || STATUTORY_CONFIG.description,
    updated_at: now,
    updated_by: adminUser,
    audit_history: [previousRecord, ...(STATUTORY_CONFIG.audit_history || [])],
    sss: { ...STATUTORY_CONFIG.sss, ...(newConfig.sss || {}) },
    philhealth: { ...STATUTORY_CONFIG.philhealth, ...(newConfig.philhealth || {}) },
    pagibig: { ...STATUTORY_CONFIG.pagibig, ...(newConfig.pagibig || {}) },
    bir: { ...STATUTORY_CONFIG.bir, ...(newConfig.bir || {}) }
  };

  // Re-generate active SSS brackets
  SSS_ACTIVE_TABLE = generateSSS2025Table(STATUTORY_CONFIG);

  return JSON.parse(JSON.stringify(STATUTORY_CONFIG));
}

module.exports = {
  get SSS_2025_TABLE() {
    return SSS_ACTIVE_TABLE;
  },
  generateSSS2025Table,
  getSSSContribution2025,
  getPhilHealthContribution2025,
  getPagIBIGContribution2025,
  getBIRWithholdingTax,
  getBIRAnnualTax,
  computeEmployeeStatutoryPackage,
  getStatutoryConfig,
  updateStatutoryConfig
};
