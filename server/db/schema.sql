-- Microfinancial Management System (HR & Payroll Platform)
-- PostgreSQL Database Schema: micropayroll

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL, -- 'admin', 'manager', 'officer', 'director', 'employee'
    avatar_url VARCHAR(500),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS employees (
    id SERIAL PRIMARY KEY,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    department VARCHAR(100) NOT NULL,
    position VARCHAR(100) NOT NULL,
    employment_type VARCHAR(50) DEFAULT 'Full-time', -- 'Full-time', 'Part-time', 'Contract'
    hire_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Active', -- 'Active', 'On-Leave', 'Terminated'
    -- Sensitive fields stored with AES-256-GCM encryption
    encrypted_salary TEXT NOT NULL,
    encrypted_bank_account TEXT NOT NULL,
    encrypted_tin TEXT NOT NULL, -- Tax Identification Number
    bank_name VARCHAR(100) DEFAULT 'Metro Micro Bank',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Compensation: Salary Structures & Salary Adjustments
CREATE TABLE IF NOT EXISTS salary_structures (
    id SERIAL PRIMARY KEY,
    grade VARCHAR(20) NOT NULL, -- 'L1', 'L2', 'L3', 'L4'
    title VARCHAR(100) NOT NULL,
    min_salary NUMERIC(12, 2) NOT NULL,
    max_salary NUMERIC(12, 2) NOT NULL,
    base_salary NUMERIC(12, 2) NOT NULL,
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS salary_adjustments (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    current_salary NUMERIC(12, 2) NOT NULL,
    proposed_salary NUMERIC(12, 2) NOT NULL,
    adjustment_amount NUMERIC(12, 2) NOT NULL,
    adjustment_percentage NUMERIC(5, 2) NOT NULL,
    reason TEXT NOT NULL,
    effective_date DATE NOT NULL,
    requested_by VARCHAR(100) NOT NULL,
    approved_by VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Pending Approval', -- 'Draft', 'Pending Approval', 'Approved', 'Rejected', 'Applied'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Compensation: Allowances & Employee Allowance Assignments
CREATE TABLE IF NOT EXISTS allowances (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'Non-Taxable/De Minimis', 'Taxable'
    amount NUMERIC(12, 2) NOT NULL,
    frequency VARCHAR(50) DEFAULT 'Monthly', -- 'Monthly', 'Semi-Monthly'
    status VARCHAR(50) DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS employee_allowances (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    allowance_id INTEGER REFERENCES allowances(id) ON DELETE CASCADE,
    custom_amount NUMERIC(12, 2),
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'Active'
);

-- Timekeeping & Attendance Records
CREATE TABLE IF NOT EXISTS attendance_records (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    time_in VARCHAR(20),
    time_out VARCHAR(20),
    regular_hours NUMERIC(4, 2) DEFAULT 8.00,
    overtime_hours NUMERIC(4, 2) DEFAULT 0.00,
    late_minutes INTEGER DEFAULT 0,
    undertime_minutes INTEGER DEFAULT 0,
    attendance_status VARCHAR(50) DEFAULT 'Present', -- 'Present', 'Late', 'Absent', 'On Leave'
    approval_status VARCHAR(50) DEFAULT 'Pending', -- 'Pending', 'Approved', 'Rejected'
    approved_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Claims & Reimbursement
CREATE TABLE IF NOT EXISTS claims (
    id SERIAL PRIMARY KEY,
    claim_code VARCHAR(50) UNIQUE NOT NULL,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    claim_type VARCHAR(100) NOT NULL, -- 'Medical & Dental', 'Official Travel', 'Meal & Entertainment', 'Communication', 'Office Supplies'
    date_filed DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12, 2) NOT NULL,
    description TEXT,
    supporting_document VARCHAR(255),
    status VARCHAR(50) DEFAULT 'Submitted', -- 'Draft', 'Submitted', 'Under Verification', 'Approved', 'Rejected', 'Reimbursed'
    payroll_period_id INTEGER,
    reimbursement_status VARCHAR(50) DEFAULT 'Pending Reimbursement', -- 'Pending Reimbursement', 'Included in Payroll', 'Reimbursed'
    approved_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- HMO & Benefits Administration
CREATE TABLE IF NOT EXISTS benefit_plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    plan_tier VARCHAR(50) NOT NULL, -- 'Basic HMO', 'Platinum Plus', 'Executive VIP', 'Life Insurance'
    provider VARCHAR(100) NOT NULL, -- 'MaxiCare', 'Intellicare', 'Medicard'
    coverage_amount NUMERIC(12, 2) NOT NULL,
    default_monthly_premium NUMERIC(12, 2) NOT NULL,
    employer_share NUMERIC(12, 2) NOT NULL,
    employee_share NUMERIC(12, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS hmo_enrollments (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    plan_id INTEGER REFERENCES benefit_plans(id) ON DELETE CASCADE,
    dependents_count INTEGER DEFAULT 0,
    monthly_premium NUMERIC(12, 2) NOT NULL,
    employer_share NUMERIC(12, 2) NOT NULL,
    employee_share NUMERIC(12, 2) NOT NULL,
    effective_date DATE NOT NULL,
    expiration_date DATE,
    status VARCHAR(50) DEFAULT 'Active', -- 'Active', 'Pending Verification', 'Inactive', 'Expired'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Payroll Lifecycle & Items
CREATE TABLE IF NOT EXISTS payroll_periods (
    id SERIAL PRIMARY KEY,
    period_name VARCHAR(100) UNIQUE NOT NULL, -- 'June 2024', 'July 2024', 'August 2024'
    cut_off_start DATE NOT NULL,
    cut_off_end DATE NOT NULL,
    payout_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Draft', -- 'Draft', 'For Review', 'Approved', 'Finalized', 'Paid'
    total_gross NUMERIC(15, 2) DEFAULT 0.00,
    total_deductions NUMERIC(15, 2) DEFAULT 0.00,
    total_net NUMERIC(15, 2) DEFAULT 0.00,
    approved_by VARCHAR(255),
    finalized_at TIMESTAMP WITH TIME ZONE,
    disbursed_at TIMESTAMP WITH TIME ZONE,
    is_locked BOOLEAN DEFAULT FALSE,
    is_semi_monthly BOOLEAN DEFAULT FALSE,
    cut_off_type VARCHAR(20) DEFAULT '1st',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payroll_items (
    id SERIAL PRIMARY KEY,
    payroll_period_id INTEGER REFERENCES payroll_periods(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    basic_pay NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    overtime_pay NUMERIC(12, 2) DEFAULT 0.00,
    allowances NUMERIC(12, 2) DEFAULT 0.00,
    incentives NUMERIC(12, 2) DEFAULT 0.00,
    reimbursement_pay NUMERIC(12, 2) DEFAULT 0.00,
    gross_pay NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    withholding_tax NUMERIC(12, 2) DEFAULT 0.00,
    sss_contribution NUMERIC(12, 2) DEFAULT 0.00,
    philhealth NUMERIC(12, 2) DEFAULT 0.00,
    pagibig NUMERIC(12, 2) DEFAULT 0.00,
    hmo_deduction NUMERIC(12, 2) DEFAULT 0.00,
    microloan_deduction NUMERIC(12, 2) DEFAULT 0.00,
    total_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    net_pay NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'Draft', -- 'Draft', 'Pending', 'Processed', 'On Hold'
    payslip_number VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS microloans (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    loan_type VARCHAR(100) NOT NULL,
    principal_amount NUMERIC(12, 2) NOT NULL,
    monthly_deduction NUMERIC(12, 2) NOT NULL,
    total_installments INTEGER NOT NULL DEFAULT 6,
    remaining_installments INTEGER NOT NULL DEFAULT 6,
    balance_amount NUMERIC(12, 2) NOT NULL,
    interest_rate NUMERIC(5, 2) DEFAULT 1.50,
    status VARCHAR(50) DEFAULT 'Pending',
    reason TEXT,
    approved_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(100) NOT NULL,
    entity_id VARCHAR(50),
    ip_address VARCHAR(50) DEFAULT '127.0.0.1',
    cryptographic_checksum VARCHAR(64),
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_employees_code ON employees(employee_code);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll_items(payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_payroll_emp ON payroll_items(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_emp ON attendance_records(employee_id);
CREATE INDEX IF NOT EXISTS idx_claims_emp ON claims(employee_id);
CREATE INDEX IF NOT EXISTS idx_hmo_emp ON hmo_enrollments(employee_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

-- Automated column migrations for existing instances
ALTER TABLE claims ADD COLUMN IF NOT EXISTS payroll_period VARCHAR(100);
ALTER TABLE claims ADD COLUMN IF NOT EXISTS is_ppa BOOLEAN DEFAULT FALSE;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS ppa_source_period VARCHAR(100);
ALTER TABLE claims ADD COLUMN IF NOT EXISTS employee_name VARCHAR(255);
ALTER TABLE claims ALTER COLUMN employee_id DROP NOT NULL;
ALTER TABLE claims DROP CONSTRAINT IF EXISTS claims_employee_id_fkey;

ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS day_type VARCHAR(50) DEFAULT 'Regular Day';
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS night_diff_hours NUMERIC(4, 2) DEFAULT 0.00;
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS is_ppa BOOLEAN DEFAULT FALSE;
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS ppa_source_period VARCHAR(100);

ALTER TABLE microloans ADD COLUMN IF NOT EXISTS loan_code VARCHAR(50);
ALTER TABLE microloans ADD COLUMN IF NOT EXISTS disbursed_date DATE;

ALTER TABLE employees ADD COLUMN IF NOT EXISTS base_salary NUMERIC(12, 2);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS base_ot_pay NUMERIC(12, 2) DEFAULT 0.00;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS sss_number VARCHAR(50);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS philhealth_number VARCHAR(50);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS pagibig_number VARCHAR(50);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS leave_credits JSONB;

ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_secret VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role_label VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_color VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS initials VARCHAR(10);

-- =========================================================================
-- PHASE 9: DATABASE & BACKEND INTEGRATION TABLES & CONSTRAINTS
-- =========================================================================

-- 1. Company Payroll Policies & Labor Rules
CREATE TABLE IF NOT EXISTS payroll_policies (
    id SERIAL PRIMARY KEY,
    policy_name VARCHAR(100) UNIQUE NOT NULL,
    standard_monthly_work_days NUMERIC(5, 2) DEFAULT 22.00,
    standard_daily_work_hours NUMERIC(4, 2) DEFAULT 8.00,
    tardiness_grace_period_minutes INTEGER DEFAULT 5,
    tardiness_deduction_rate NUMERIC(4, 2) DEFAULT 1.00,
    undertime_deduction_rate NUMERIC(4, 2) DEFAULT 1.00,
    hourly_allowance_rate NUMERIC(10, 2) DEFAULT 0.00,
    nsd_rate NUMERIC(4, 2) DEFAULT 0.10,
    rates_json JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    updated_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Statutory Contribution Rate Schedules
CREATE TABLE IF NOT EXISTS contribution_rates (
    id SERIAL PRIMARY KEY,
    agency VARCHAR(50) NOT NULL, -- 'SSS', 'PhilHealth', 'Pag-IBIG', 'BIR'
    effective_year INTEGER NOT NULL,
    rate_type VARCHAR(50) DEFAULT 'Standard',
    min_salary NUMERIC(12, 2) DEFAULT 0.00,
    max_salary NUMERIC(12, 2),
    ee_rate NUMERIC(6, 4) DEFAULT 0.0000,
    er_rate NUMERIC(6, 4) DEFAULT 0.0000,
    ee_fixed NUMERIC(12, 2) DEFAULT 0.00,
    er_fixed NUMERIC(12, 2) DEFAULT 0.00,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Government Contributions Record (Historical breakdown per period and employee)
CREATE TABLE IF NOT EXISTS government_contributions (
    id SERIAL PRIMARY KEY,
    payroll_period_id INTEGER REFERENCES payroll_periods(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    sss_ee NUMERIC(12, 2) DEFAULT 0.00,
    sss_er NUMERIC(12, 2) DEFAULT 0.00,
    sss_ec NUMERIC(12, 2) DEFAULT 0.00,
    philhealth_ee NUMERIC(12, 2) DEFAULT 0.00,
    philhealth_er NUMERIC(12, 2) DEFAULT 0.00,
    pagibig_ee NUMERIC(12, 2) DEFAULT 0.00,
    pagibig_er NUMERIC(12, 2) DEFAULT 0.00,
    bir_tax NUMERIC(12, 2) DEFAULT 0.00,
    total_ee NUMERIC(12, 2) DEFAULT 0.00,
    total_er NUMERIC(12, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_gov_period_emp UNIQUE (payroll_period_id, employee_id)
);

-- 4. Employee Loan Repayment Ledger
CREATE TABLE IF NOT EXISTS employee_loan_payments (
    id SERIAL PRIMARY KEY,
    loan_id INTEGER REFERENCES microloans(id) ON DELETE CASCADE,
    payroll_period_id INTEGER REFERENCES payroll_periods(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    amount_deducted NUMERIC(12, 2) NOT NULL,
    principal_portion NUMERIC(12, 2) DEFAULT 0.00,
    interest_portion NUMERIC(12, 2) DEFAULT 0.00,
    remaining_balance NUMERIC(12, 2) NOT NULL,
    installment_number INTEGER NOT NULL,
    payment_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Granular Payroll Earnings Breakdown
CREATE TABLE IF NOT EXISTS payroll_earnings (
    id SERIAL PRIMARY KEY,
    payroll_item_id INTEGER REFERENCES payroll_items(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    earnings_type VARCHAR(100) NOT NULL,
    hours NUMERIC(6, 2) DEFAULT 0.00,
    rate NUMERIC(12, 2) DEFAULT 0.00,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    is_taxable BOOLEAN DEFAULT TRUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Granular Payroll Deductions Breakdown
CREATE TABLE IF NOT EXISTS payroll_deductions (
    id SERIAL PRIMARY KEY,
    payroll_item_id INTEGER REFERENCES payroll_items(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    deduction_type VARCHAR(100) NOT NULL,
    base_amount NUMERIC(12, 2) DEFAULT 0.00,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    is_statutory BOOLEAN DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. 13th-Month Pay Computation & Release History
CREATE TABLE IF NOT EXISTS thirteenth_month_pay (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    total_basic_earned NUMERIC(15, 2) NOT NULL,
    eligible_months INTEGER DEFAULT 12,
    computed_thirteenth_month NUMERIC(15, 2) NOT NULL,
    tax_exempt_amount NUMERIC(15, 2) NOT NULL,
    taxable_amount NUMERIC(15, 2) NOT NULL,
    adjustments NUMERIC(15, 2) DEFAULT 0.00,
    final_amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'Draft',
    approved_by VARCHAR(255),
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_emp_thirteenth_year UNIQUE (employee_id, year)
);

-- 8. Post-Finalization Authorized Payroll Adjustments
CREATE TABLE IF NOT EXISTS payroll_adjustments (
    id SERIAL PRIMARY KEY,
    payroll_run_id VARCHAR(100),
    payroll_period_id INTEGER REFERENCES payroll_periods(id) ON DELETE SET NULL,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    adjustment_type VARCHAR(50) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    reason TEXT NOT NULL,
    adjusted_by VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'Applied',
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Phase 8 Payroll Workflow Runs
CREATE TABLE IF NOT EXISTS payroll_runs (
    id VARCHAR(100) PRIMARY KEY,
    period_name VARCHAR(100) REFERENCES payroll_periods(period_name) ON UPDATE CASCADE,
    cutoff VARCHAR(50) DEFAULT 'Full Month',
    status VARCHAR(50) NOT NULL DEFAULT 'Draft',
    created_by VARCHAR(255),
    workflow_steps JSONB,
    computation_snapshot JSONB,
    approval_history JSONB,
    adjustments JSONB,
    reversal JSONB,
    payslips_generated BOOLEAN DEFAULT FALSE,
    payment_recorded BOOLEAN DEFAULT FALSE,
    payment_reference VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Referential Integrity & Duplicate Prevention Constraints
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_payroll_period_employee'
    ) THEN
        ALTER TABLE payroll_items ADD CONSTRAINT uq_payroll_period_employee UNIQUE (payroll_period_id, employee_id);
    END IF;
END $$;

-- Indexes for optimal querying and foreign key cascades
CREATE INDEX IF NOT EXISTS idx_earnings_item ON payroll_earnings(payroll_item_id);
CREATE INDEX IF NOT EXISTS idx_deductions_item ON payroll_deductions(payroll_item_id);
CREATE INDEX IF NOT EXISTS idx_gov_contrib_period ON government_contributions(payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_loan_pmts_loan ON employee_loan_payments(loan_id);
CREATE INDEX IF NOT EXISTS idx_thirteenth_month_year ON thirteenth_month_pay(year);
CREATE INDEX IF NOT EXISTS idx_payroll_adjustments_run ON payroll_adjustments(payroll_run_id);

-- 11. Granular Payroll Reimbursements Tracking
CREATE TABLE IF NOT EXISTS payroll_reimbursements (
    id SERIAL PRIMARY KEY,
    payroll_item_id INTEGER REFERENCES payroll_items(id) ON DELETE CASCADE,
    payroll_period_id INTEGER REFERENCES payroll_periods(id) ON DELETE CASCADE,
    employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    claim_id INTEGER REFERENCES claims(id) ON DELETE CASCADE,
    claim_code VARCHAR(50),
    claim_type VARCHAR(100) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    reimbursed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_item_claim UNIQUE (payroll_item_id, claim_id)
);

CREATE INDEX IF NOT EXISTS idx_reimbursements_item ON payroll_reimbursements(payroll_item_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_period ON payroll_reimbursements(payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_claim ON payroll_reimbursements(claim_id);

-- 12. Compatibility Views adapting suggested Phase 9 data structures to existing tables
-- These preserve 100% backward compatibility and prevent redundant duplicate storage:
CREATE OR REPLACE VIEW reimbursement_claims AS SELECT * FROM claims;
CREATE OR REPLACE VIEW employee_benefits AS SELECT * FROM hmo_enrollments;
CREATE OR REPLACE VIEW employee_loans AS SELECT * FROM microloans;
CREATE OR REPLACE VIEW payroll_records AS SELECT * FROM payroll_items;
CREATE OR REPLACE VIEW payroll_audit_logs AS SELECT * FROM audit_logs;



