import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PrivacyProvider } from './context/PrivacyContext';
import Sidebar from './components/layout/Sidebar';
import Navbar from './components/layout/Navbar';
import FigmaHeroBanner from './components/auth/FigmaHeroBanner';
import FigmaSignInForm from './components/auth/FigmaSignInForm';
import { hasModuleAccess, getDefaultModule, hasPermission } from './utils/rbac';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { api } from './services/api';

const PayrollComputationView = lazy(() => import('./components/payroll/PayrollComputationView'));
const ModuleContentView = lazy(() => import('./components/modules/ModuleContentView'));
const AuditLogView = lazy(() => import('./components/audit/AuditLogView'));
const SettingsView = lazy(() => import('./components/settings/SettingsView'));

function ModuleLoadingFallback() {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm animate-pulse space-y-4">
      <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
        <div className="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
        <div className="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
      </div>
      <div className="h-64 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
    </div>
  );
}

const moduleMeta = {
  // Payroll Management
  payroll_computation: { label: 'Payroll Computation', category: 'Payroll Management' },
  timekeeping: { label: 'Timekeeping & Attendance Integration', category: 'Payroll Management' },
  payslips: { label: 'Payslip Generation & Payroll Records', category: 'Payroll Management' },
  thirteenth_month: { label: '13th-Month Pay Computation', category: 'Payroll Management' },
  
  // Compensation Planning
  salary_structure: { label: 'Salary Structure Configuration', category: 'Compensation Planning' },
  allowances: { label: 'Allowances & Incentive Management', category: 'Compensation Planning' },
  salary_adjustment: { label: 'Salary Adjustment Management', category: 'Compensation Planning' },

  // Claims & Reimbursement
  claim_filing: { label: 'Employee Claim Filing', category: 'Claims & Reimbursement' },
  claim_verification: { label: 'Claim Verification & Approval', category: 'Claims & Reimbursement' },
  reimbursement: { label: 'Reimbursement Processing & Monitoring', category: 'Claims & Reimbursement' },
  microloans: { label: 'Microloans & Salary Advances', category: 'Claims & Reimbursement' },

  // HMO & Benefits Administration
  benefits_enrollment: { label: 'Benefits Enrollment & Management', category: 'HMO & Benefits Administration' },
  hmo_contribution: { label: 'HMO Contribution Management', category: 'HMO & Benefits Administration' },
  benefits_monitoring: { label: 'Employee Benefits Monitoring', category: 'HMO & Benefits Administration' },

  // HR Analytics Dashboard
  realtime_dashboard: { label: 'Real-Time Payroll Dashboard', category: 'HR Analytics Dashboard' },
  financial_reporting: { label: 'Payroll Reports & Analytics Suite', category: 'HR Analytics Dashboard' },
  government_compliance: { label: 'Government Compliance Reports', category: 'HR Analytics Dashboard' },
  audit_logs: { label: 'Audit Logs', category: 'HR Analytics Dashboard' },

  // Account Preferences & Self-Service
  settings: { label: 'Account Settings & Preferences', category: 'Account Preferences' }
};

function MainApp() {
  const { user, token } = useAuth();
  const [activeModule, setActiveModule] = useState(() => getDefaultModule(user?.role));
  const [taskCounts, setTaskCounts] = useState({});

  // Initialize UI configuration (dark/light mode, accent color, font size) from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem('mms_theme');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    const savedAccent = localStorage.getItem('mms_accent_color');
    if (savedAccent) {
      document.documentElement.style.setProperty('--mf-accent', savedAccent);
    }
    const savedSize = localStorage.getItem('mms_font_size');
    if (savedSize === 'compact') {
      document.documentElement.style.fontSize = '13px';
    } else if (savedSize === 'comfortable') {
      document.documentElement.style.fontSize = '15px';
    } else {
      document.documentElement.style.fontSize = '14px';
    }
  }, []);

  // Role validation & automatic redirect to user's authorized landing submodule
  React.useEffect(() => {
    if (user?.role && !hasModuleAccess(user.role, activeModule)) {
      setActiveModule(getDefaultModule(user.role));
    }
  }, [user?.role, activeModule]);

  // Instant Event Dispatcher + background fallback polling for sidebar badges
  const refreshTaskCounts = useCallback(async () => {
    if (!token || !user) return;
    try {
      const data = await api.getTaskQueueCounts();
      if (data && !data.error) setTaskCounts(data);
    } catch (_) { /* silent */ }
  }, [token, user]);

  useEffect(() => {
    refreshTaskCounts();

    // Instant Event Dispatcher: reacts immediately (0ms) when any action is approved/submitted
    const handleInstantRefresh = () => {
      refreshTaskCounts();
    };
    window.addEventListener('mms:refresh-tasks', handleInstantRefresh);

    // Background fallback polling (reduced from 30s to 8s)
    const interval = setInterval(refreshTaskCounts, 8000);

    return () => {
      window.removeEventListener('mms:refresh-tasks', handleInstantRefresh);
      clearInterval(interval);
    };
  }, [refreshTaskCounts]);

  // Proper Login Gate: Full-screen 50/50 split authentication view matching MicroFin OS
  if (!token || !user) {
    return (
      <div className="h-screen w-full flex flex-col lg:flex-row overflow-hidden font-sans selection:bg-[#2E6BE6] selection:text-white animate-login-enter">
        {/* Left Half: MicroFin OS Brand & Architecture Banner (50vw, 100vh fitted) */}
        <div className="w-full lg:w-1/2 h-full bg-[#0B1F3A] flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80">
          <FigmaHeroBanner />
        </div>

        {/* Right Half: Clean, Professional Sign-In Form (50vw, 100vh fitted) */}
        <div className="w-full lg:w-1/2 h-full bg-white flex flex-col justify-between px-6 sm:px-10 lg:px-12 py-6 overflow-y-auto">
          <div className="w-full max-w-md mx-auto my-auto">
            <FigmaSignInForm />
          </div>

          <div className="text-center py-1 text-[11px] text-[#94A3B8] font-medium tracking-tight">
            MicroFin OS • Microfinancial Management System (MMS) • DOLE &amp; BIR TRAIN Law Compliant
          </div>
        </div>
      </div>
    );
  }

  const currentMeta = moduleMeta[activeModule] || {
    label: 'Payroll Computation',
    category: 'Payroll Management'
  };

  return (
    <div className="h-screen bg-[#F5F7FA] dark:bg-[#08101E] flex font-sans antialiased text-[#101828] dark:text-[#F1F5F9] overflow-hidden animate-app-enter transition-colors duration-200">
      {/* MicroFin OS Deep Navy Sidebar with Mono Badges & Dynamic User Profile */}
      <Sidebar 
        activeModule={activeModule} 
        setActiveModule={setActiveModule}
        taskCounts={taskCounts}
      />

      {/* Main Content Area — Topbar on top, scrollable content below */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#F5F7FA] dark:bg-[#08101E] transition-colors duration-200">
        <Navbar 
          activeModule={activeModule}
          categoryLabel={currentMeta.category}
          moduleLabel={currentMeta.label}
          onNavigate={setActiveModule}
          taskCounts={taskCounts}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden mf-scroll p-6 sm:p-8 w-full bg-[#F5F7FA] dark:bg-[#08101E] transition-colors duration-200">
          <div key={activeModule} className="animate-module-fade w-full">
            {!hasModuleAccess(user?.role, activeModule) ? (
              <div className="bg-white rounded-2xl border border-red-200/80 shadow-sm p-8 sm:p-12 text-center max-w-xl mx-auto my-12 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100 shadow-sm">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold tracking-wider text-red-600 uppercase bg-red-100/70 px-2.5 py-0.5 rounded-full">
                    403 Forbidden • Access Restricted
                  </span>
                  <h2 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }} className="text-xl font-bold text-slate-900 tracking-tight pt-2">
                    Module Not Accessible for {user?.role_label || 'Your Role'}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                    Your current account role <strong className="text-slate-800 uppercase">({user?.role})</strong> is not authorized to access <strong className="text-slate-800">{currentMeta.label}</strong> under the system's Role-Based Access Control (RBAC) security policies.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModule(getDefaultModule(user?.role))}
                    className="px-4 py-2.5 rounded-lg bg-[#2E6BE6] hover:bg-blue-700 text-white font-semibold text-xs shadow-md transition-all inline-flex items-center space-x-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Return to Authorized Workspace</span>
                  </button>
                </div>
              </div>
            ) : (
              <Suspense fallback={<ModuleLoadingFallback />}>
                {activeModule === 'payroll_computation' ? (
                  <PayrollComputationView />
                ) : activeModule === 'audit_logs' ? (
                  <AuditLogView />
                ) : activeModule === 'settings' ? (
                  <SettingsView />
                ) : (
                  <ModuleContentView 
                    moduleId={activeModule}
                    moduleLabel={currentMeta.label}
                    categoryLabel={currentMeta.category}
                  />
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Something went wrong</h2>
            <p className="text-xs text-slate-500 font-mono bg-slate-50 p-3 rounded-lg border border-slate-200 break-words">
              {this.state.error?.message || 'Unexpected rendering error'}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-4 py-2 rounded-lg bg-[#2E6BE6] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <PrivacyProvider>
          <MainApp />
        </PrivacyProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
