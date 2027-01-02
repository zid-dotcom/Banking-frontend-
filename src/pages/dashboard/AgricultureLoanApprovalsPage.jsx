import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Gavel,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  decideLoanApplication,
  getLoanApprovalByApplication,
  listLoanApprovals,
  listPendingLoanApprovals,
} from '../../services/agricultureLoanApprovalService';
import {
  getLoanApplication,
  listLoanApplications,
} from '../../services/agricultureLoanApplicationService';
import { getLoanVerificationByApplication } from '../../services/agricultureLoanVerificationService';
import { listFarmers } from '../../services/agricultureFarmerService';
import { listAgricultureLoanSchemes } from '../../services/agricultureLoanSchemeService';

const DECISIONS = [
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const INTEREST_TYPES = [
  { value: 'FLAT', label: 'Flat' },
  { value: 'REDUCING', label: 'Reducing Balance' },
];

const REPAYMENT_FREQUENCIES = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEARLY', label: 'Half Yearly' },
  { value: 'YEARLY', label: 'Yearly' },
  { value: 'AT_MATURITY', label: 'At Maturity' },
];

const STATUS_STYLES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-700',
  UNDER_VERIFICATION: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  VERIFIED: 'border-teal-200 bg-teal-50 text-teal-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-300 bg-slate-100 text-slate-600',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const EMPTY_DECISION_FORM = {
  decision: '',
  approved_amount: '',
  interest_rate: '',
  interest_type: '',
  tenure_months: '',
  repayment_frequency: '',
  approval_remarks: '',
  rejection_reason: '',
};

const PAGE_SIZE = 10;

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
}

function extractFarmersList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.farmers)) return data.farmers;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLabel(value) {
  if (!value) return '—';
  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatFarmerLabel(farmer) {
  if (!farmer) return null;
  return (
    farmer.full_name ||
    farmer.farmer_name ||
    farmer.member_name ||
    farmer.name ||
    farmer.farmer_code ||
    null
  );
}

function StatusBadge({ status }) {
  const key = String(status || 'PENDING').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.PENDING;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase whitespace-nowrap ${cls}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}

function ModalShell({ title, subtitle, onClose, maxWidth = 'max-w-3xl', children }) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} max-h-[90vh] overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl flex flex-col`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-teal-100 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] px-6 py-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-white/80 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto p-6">{children}</div>
      </section>
    </div>
  );
}

export default function AgricultureLoanApprovalsPage() {
  const user = useMemo(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('staff_user') || 'null') ||
        JSON.parse(localStorage.getItem('user') || '{}')
      );
    } catch {
      return {};
    }
  }, []);

  const [activeView, setActiveView] = useState('pending'); // 'pending' | 'history'
  const [pendingApps, setPendingApps] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [allApplications, setAllApplications] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [schemes, setSchemes] = useState([]);

  const [decisionFilter, setDecisionFilter] = useState('');
  const [pendingPage, setPendingPage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [detailModal, setDetailModal] = useState(null); // { kind, application, approval, verification, loading }
  const [decisionModalApp, setDecisionModalApp] = useState(null);
  const [decisionForm, setDecisionForm] = useState(EMPTY_DECISION_FORM);
  const [decisionError, setDecisionError] = useState('');

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    const [fRes, sRes, appRes] = await Promise.all([
      listFarmers({ limit: 100 }).catch(() => []),
      listAgricultureLoanSchemes({ limit: 100 }).catch(() => []),
      listLoanApplications({ limit: 200 }).catch(() => []),
    ]);
    setFarmers(extractFarmersList(fRes));
    setSchemes(Array.isArray(sRes) ? sRes : []);
    setAllApplications(Array.isArray(appRes) ? appRes : []);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pendingData, historyData] = await Promise.all([
        listPendingLoanApprovals().catch((err) => {
          if (activeView === 'pending') throw err;
          return [];
        }),
        listLoanApprovals({ decision: decisionFilter || undefined }).catch((err) => {
          if (activeView === 'history') throw err;
          return [];
        }),
      ]);
      setPendingApps(Array.isArray(pendingData) ? pendingData : []);
      setApprovals(Array.isArray(historyData) ? historyData : []);
    } catch (err) {
      setError(err.message || 'Unable to load loan approvals.');
    } finally {
      setLoading(false);
    }
  }, [activeView, decisionFilter]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const farmerMap = useMemo(() => {
    const map = new Map();
    farmers.forEach((f) => {
      if (f?.id != null) map.set(Number(f.id), f);
    });
    return map;
  }, [farmers]);

  const schemeMap = useMemo(() => {
    const map = new Map();
    schemes.forEach((s) => {
      if (s?.id != null) map.set(Number(s.id), s);
    });
    return map;
  }, [schemes]);

  const appMap = useMemo(() => {
    const map = new Map();
    allApplications.forEach((a) => {
      if (a?.id != null) map.set(Number(a.id), a);
    });
    pendingApps.forEach((a) => {
      if (a?.id != null) map.set(Number(a.id), a);
    });
    return map;
  }, [allApplications, pendingApps]);

  const resolveFarmerName = (farmerId) => {
    const f = farmerMap.get(Number(farmerId));
    return formatFarmerLabel(f) || '—';
  };

  const resolveFarmerCode = (farmerId) => {
    const f = farmerMap.get(Number(farmerId));
    return f?.farmer_code || '';
  };

  const resolveSchemeName = (schemeId) => {
    const s = schemeMap.get(Number(schemeId));
    return s?.scheme_name || s?.name || s?.scheme_code || '—';
  };

  const stats = useMemo(() => {
    const pendingCount = pendingApps.length;
    const approvedCount = approvals.filter(
      (a) => String(a.decision || '').toUpperCase() === 'APPROVED'
    ).length;
    const rejectedCount = approvals.filter(
      (a) => String(a.decision || '').toUpperCase() === 'REJECTED'
    ).length;
    return {
      pendingCount,
      approvedCount,
      rejectedCount,
      totalHistory: approvals.length,
    };
  }, [pendingApps, approvals]);

  const paginatedPending = useMemo(() => {
    const start = pendingPage * PAGE_SIZE;
    return pendingApps.slice(start, start + PAGE_SIZE);
  }, [pendingApps, pendingPage]);

  const paginatedHistory = useMemo(() => {
    const start = historyPage * PAGE_SIZE;
    return approvals.slice(start, start + PAGE_SIZE);
  }, [approvals, historyPage]);

  const openPendingDetail = async (application) => {
    setDetailModal({
      kind: 'pending',
      application,
      approval: null,
      verification: null,
      loading: true,
    });
    const [approvalRes, verificationRes] = await Promise.all([
      getLoanApprovalByApplication(application.id).catch(() => null),
      getLoanVerificationByApplication(application.id).catch(() => null),
    ]);
    setDetailModal({
      kind: 'pending',
      application,
      approval: approvalRes,
      verification: verificationRes,
      loading: false,
    });
  };

  const openHistoryDetail = async (approvalRecord) => {
    const cachedApp = appMap.get(Number(approvalRecord.application_id)) || null;
    setDetailModal({
      kind: 'history',
      application: cachedApp,
      approval: approvalRecord,
      verification: null,
      loading: true,
    });
    const [freshApproval, fetchedApp, verificationRes] = await Promise.all([
      getLoanApprovalByApplication(approvalRecord.application_id).catch(() => approvalRecord),
      cachedApp
        ? Promise.resolve(cachedApp)
        : getLoanApplication(approvalRecord.application_id).catch(() => null),
      getLoanVerificationByApplication(approvalRecord.application_id).catch(() => null),
    ]);
    setDetailModal({
      kind: 'history',
      application: fetchedApp,
      approval: freshApproval || approvalRecord,
      verification: verificationRes,
      loading: false,
    });
  };

  const openDecisionModal = (application, verification = null) => {
    const defaultAmount =
      verification?.recommended_amount != null
        ? String(verification.recommended_amount)
        : application?.requested_amount != null
          ? String(application.requested_amount)
          : '';
    setDecisionForm({
      decision: '',
      approved_amount: defaultAmount,
      interest_rate:
        application?.interest_rate != null ? String(application.interest_rate) : '',
      interest_type: application?.interest_type
        ? String(application.interest_type).toUpperCase()
        : '',
      tenure_months:
        application?.tenure_months != null ? String(application.tenure_months) : '',
      repayment_frequency: application?.repayment_frequency
        ? String(application.repayment_frequency).toUpperCase()
        : '',
      approval_remarks: '',
      rejection_reason: '',
    });
    setDecisionError('');
    setDecisionModalApp(application);
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModalApp) return;
    setDecisionError('');

    const decision = String(decisionForm.decision || '').toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      setDecisionError('Please select a decision.');
      return;
    }

    const payload = {
      decision,
      approval_remarks: cleanString(decisionForm.approval_remarks),
    };

    if (decision === 'APPROVED') {
      const approvedAmount = Number(decisionForm.approved_amount);
      if (!Number.isFinite(approvedAmount) || approvedAmount <= 0) {
        setDecisionError('Please enter a valid approved amount greater than zero.');
        return;
      }
      payload.approved_amount = approvedAmount;

      const rateText = String(decisionForm.interest_rate || '').trim();
      if (rateText !== '') {
        const rate = Number(rateText);
        if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
          setDecisionError('Interest rate must be between 0 and 100.');
          return;
        }
        payload.interest_rate = rate;
      }

      if (decisionForm.interest_type) {
        payload.interest_type = decisionForm.interest_type;
      }

      const tenureText = String(decisionForm.tenure_months || '').trim();
      if (tenureText !== '') {
        const tenure = Number(tenureText);
        if (!Number.isInteger(tenure) || tenure <= 0) {
          setDecisionError('Tenure must be a positive whole number of months.');
          return;
        }
        payload.tenure_months = tenure;
      }

      if (decisionForm.repayment_frequency) {
        payload.repayment_frequency = decisionForm.repayment_frequency;
      }
      payload.rejection_reason = null;
    } else {
      const reason = cleanString(decisionForm.rejection_reason);
      if (!reason) {
        setDecisionError('Please enter a rejection reason.');
        return;
      }
      payload.rejection_reason = reason;
      payload.approved_amount = null;
      payload.interest_rate = null;
      payload.interest_type = null;
      payload.tenure_months = null;
      payload.repayment_frequency = null;
    }

    setSubmitting(true);
    try {
      const savedApproval = await decideLoanApplication(decisionModalApp.id, payload);
      setDecisionModalApp(null);
      setDetailModal(null);
      showToast(
        decision === 'APPROVED'
          ? 'Loan application approved successfully.'
          : 'Loan application rejected.'
      );
      if (savedApproval) {
        await Promise.all([loadLookups(), loadData()]);
      } else {
        await loadData();
      }
    } catch (err) {
      setDecisionError(err.message || 'Unable to submit approval decision.');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingTotalPages = Math.max(1, Math.ceil(pendingApps.length / PAGE_SIZE));
  const historyTotalPages = Math.max(1, Math.ceil(approvals.length / PAGE_SIZE));

  return (
    <DashboardLayout role="staff" activeTab="agriculture_loan_approvals" user={user}>
      <div className="mx-auto max-w-[1440px] space-y-5 px-2 pb-10">
        {toast && (
          <div
            className={`fixed right-5 top-5 z-[110] flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl ${
              toast.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Banner */}
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#d7f7f0] to-[#eafaf7] px-6 py-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white/80 px-3 py-1 text-[11px] font-bold text-[#0f766e]">
                <Gavel className="h-3.5 w-3.5" />
                State Accountant Portal • Agriculture
              </span>
              <h1 className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
                Agriculture Loan Approvals
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Review verified agricultural loan applications and approve or reject requests.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void loadLookups();
                void loadData();
              }}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-300 hover:bg-teal-50/70 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
              Pending Approvals
            </p>
            <p className="mt-1.5 text-2xl font-black text-amber-700">{stats.pendingCount}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Approved
            </p>
            <p className="mt-1.5 text-2xl font-black text-emerald-700">{stats.approvedCount}</p>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
              Rejected
            </p>
            <p className="mt-1.5 text-2xl font-black text-rose-700">{stats.rejectedCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Decisions
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900">{stats.totalHistory}</p>
          </div>
        </section>

        {/* Tabs & Filter Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveView('pending');
                setPendingPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                activeView === 'pending'
                  ? 'bg-[#0d9488] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Pending Approvals ({pendingApps.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('history');
                setHistoryPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                activeView === 'history'
                  ? 'bg-[#0d9488] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Approval History ({approvals.length})
            </button>
          </div>

          {activeView === 'history' && (
            <select
              value={decisionFilter}
              onChange={(e) => {
                setDecisionFilter(e.target.value);
                setHistoryPage(0);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="">All Decisions</option>
              {DECISIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          )}
        </section>

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            {activeView === 'pending' ? (
              <table className="w-full min-w-[980px] text-left">
                <thead className="border-b border-slate-100 bg-slate-50/80">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3.5">Application No.</th>
                    <th className="px-4 py-3.5">Farmer</th>
                    <th className="px-4 py-3.5">Loan Scheme</th>
                    <th className="px-4 py-3.5">Requested Amount</th>
                    <th className="px-4 py-3.5">Interest Rate</th>
                    <th className="px-4 py-3.5">Tenure</th>
                    <th className="px-4 py-3.5">Submitted Date</th>
                    <th className="px-4 py-3.5">Details</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        <p className="mt-2 font-medium">Loading pending approvals...</p>
                      </td>
                    </tr>
                  ) : paginatedPending.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        No verified applications pending approval.
                      </td>
                    </tr>
                  ) : (
                    paginatedPending.map((app) => {
                      const farmerCode = resolveFarmerCode(app.farmer_id);
                      return (
                        <tr key={app.id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0f766e] whitespace-nowrap">
                            {app.application_number || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-900">
                              {resolveFarmerName(app.farmer_id)}
                            </div>
                            {farmerCode && (
                              <div className="text-[11px] font-medium text-slate-500">
                                {farmerCode}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-700">
                            {resolveSchemeName(app.scheme_id)}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                            {formatMoney(app.requested_amount)}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                            {app.interest_rate != null
                              ? `${Number(app.interest_rate).toFixed(2)}%`
                              : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                            {app.tenure_months ? `${app.tenure_months} months` : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            {formatDate(app.submitted_at || app.application_date)}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => void openPendingDetail(app)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={app.status} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[980px] text-left">
                <thead className="border-b border-slate-100 bg-slate-50/80">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3.5">Application No.</th>
                    <th className="px-4 py-3.5">Farmer</th>
                    <th className="px-4 py-3.5">Loan Scheme</th>
                    <th className="px-4 py-3.5">Approved Amount</th>
                    <th className="px-4 py-3.5">Interest Rate</th>
                    <th className="px-4 py-3.5">Tenure</th>
                    <th className="px-4 py-3.5">Decision Date</th>
                    <th className="px-4 py-3.5">Details</th>
                    <th className="px-4 py-3.5">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        <p className="mt-2 font-medium">Loading approval history...</p>
                      </td>
                    </tr>
                  ) : paginatedHistory.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        No approval decisions found.
                      </td>
                    </tr>
                  ) : (
                    paginatedHistory.map((item) => {
                      const matchedApp = appMap.get(Number(item.application_id));
                      return (
                        <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0f766e] whitespace-nowrap">
                            {matchedApp?.application_number || '—'}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">
                            {matchedApp ? resolveFarmerName(matchedApp.farmer_id) : '—'}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-700">
                            {matchedApp ? resolveSchemeName(matchedApp.scheme_id) : '—'}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                            {formatMoney(item.approved_amount)}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                            {item.interest_rate != null
                              ? `${Number(item.interest_rate).toFixed(2)}%`
                              : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                            {item.tenure_months ? `${item.tenure_months} months` : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            {formatDateTime(item.approved_at || item.created_at)}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => void openHistoryDetail(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={item.decision} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
            {activeView === 'pending' ? (
              <>
                <span>
                  Page {pendingPage + 1} of {pendingTotalPages} ({pendingApps.length} record
                  {pendingApps.length === 1 ? '' : 's'})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pendingPage === 0 || loading}
                    onClick={() => setPendingPage((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pendingPage + 1 >= pendingTotalPages || loading}
                    onClick={() => setPendingPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <>
                <span>
                  Page {historyPage + 1} of {historyTotalPages} ({approvals.length} record
                  {approvals.length === 1 ? '' : 's'})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={historyPage === 0 || loading}
                    onClick={() => setHistoryPage((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={historyPage + 1 >= historyTotalPages || loading}
                    onClick={() => setHistoryPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Sectioned Detail Modal */}
        {detailModal && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDetailModal(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            >
              <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-6 py-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
                    Loan Approval
                  </p>
                  <h2 className="mt-0.5 font-mono text-xl font-black text-slate-900">
                    {detailModal.application?.application_number || 'Loan Application'}
                  </h2>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusBadge
                    status={detailModal.approval?.decision || detailModal.application?.status}
                  />
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    aria-label="Close modal"
                    className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </header>

              <div className="space-y-4 overflow-y-auto p-6">
                {detailModal.loading && (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-medium text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                    Loading full review details...
                  </div>
                )}

                {/* Teal Card — Application Summary */}
                <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-teal-800">
                    Application Summary
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      {
                        label: 'Farmer',
                        value: detailModal.application
                          ? resolveFarmerName(detailModal.application.farmer_id)
                          : '—',
                      },
                      {
                        label: 'Loan Scheme',
                        value: detailModal.application
                          ? resolveSchemeName(detailModal.application.scheme_id)
                          : '—',
                      },
                      {
                        label: 'Requested Amount',
                        value: formatMoney(detailModal.application?.requested_amount),
                      },
                      {
                        label: 'Interest Rate',
                        value:
                          detailModal.application?.interest_rate != null
                            ? `${Number(detailModal.application.interest_rate).toFixed(2)}%`
                            : '—',
                      },
                      {
                        label: 'Interest Type',
                        value: formatLabel(detailModal.application?.interest_type),
                      },
                      {
                        label: 'Tenure',
                        value: detailModal.application?.tenure_months
                          ? `${detailModal.application.tenure_months} months`
                          : '—',
                      },
                      {
                        label: 'Repayment Frequency',
                        value: formatLabel(detailModal.application?.repayment_frequency),
                      },
                      {
                        label: 'Expected Income',
                        value: formatMoney(detailModal.application?.expected_income),
                      },
                      {
                        label: 'Agricultural Activity',
                        value: detailModal.application?.agricultural_activity || '—',
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-teal-100 bg-white px-3.5 py-2.5"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                          {item.label}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-xl border border-teal-100 bg-white px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Loan Purpose
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                      {detailModal.application?.loan_purpose || '—'}
                    </p>
                  </div>
                </div>

                {/* Sky Card — Approval Decision & Verification Details */}
                <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-sky-800">
                    {detailModal.approval
                      ? 'Approval Decision'
                      : 'Verification Summary & Decision'}
                  </h3>

                  {detailModal.verification && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Verification Decision
                        </p>
                        <div className="mt-1.5">
                          <StatusBadge status={detailModal.verification.decision} />
                        </div>
                      </div>
                      <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Recommended Amount
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {formatMoney(detailModal.verification.recommended_amount)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Verification Remarks
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-800">
                          {detailModal.verification.verification_remarks || '—'}
                        </p>
                      </div>
                    </div>
                  )}

                  {detailModal.approval ? (
                    <div className="mt-3 space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Decision
                          </p>
                          <div className="mt-1.5">
                            <StatusBadge status={detailModal.approval.decision} />
                          </div>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Approved Amount
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-900">
                            {formatMoney(detailModal.approval.approved_amount)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Decision Date
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {formatDateTime(
                              detailModal.approval.approved_at || detailModal.approval.created_at
                            )}
                          </p>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Interest Rate
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {detailModal.approval.interest_rate != null
                              ? `${Number(detailModal.approval.interest_rate).toFixed(2)}%`
                              : '—'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Interest Type
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {formatLabel(detailModal.approval.interest_type)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Tenure / Repayment
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {detailModal.approval.tenure_months
                              ? `${detailModal.approval.tenure_months}m`
                              : '—'}{' '}
                            • {formatLabel(detailModal.approval.repayment_frequency)}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                            Approval Remarks
                          </p>
                          <p className="mt-1 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                            {detailModal.approval.approval_remarks || '—'}
                          </p>
                        </div>
                        {detailModal.approval.rejection_reason && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                              Rejection Reason
                            </p>
                            <p className="mt-1 text-sm font-medium text-rose-800 whitespace-pre-wrap">
                              {detailModal.approval.rejection_reason}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    !detailModal.verification && (
                      <p className="mt-2.5 text-sm font-medium text-slate-600">
                        No final approval decision has been recorded yet for this application.
                      </p>
                    )
                  )}
                </div>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4">
                <div className="text-xs font-semibold text-slate-500">
                  Current status:{' '}
                  <span className="font-bold text-slate-800">
                    {String(
                      detailModal.approval?.decision || detailModal.application?.status || 'PENDING'
                    ).replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  {detailModal.kind === 'pending' &&
                    !detailModal.approval &&
                    detailModal.application && (
                      <button
                        type="button"
                        onClick={() =>
                          openDecisionModal(detailModal.application, detailModal.verification)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#0f766e] cursor-pointer"
                      >
                        <ClipboardCheck className="h-4 w-4" />
                        Record Decision
                      </button>
                    )}
                </div>
              </footer>
            </section>
          </div>
        )}

        {/* Decision Modal */}
        {decisionModalApp && (
          <ModalShell
            title="Loan Approval Decision"
            subtitle={`Approve or reject ${decisionModalApp.application_number || 'this application'}.`}
            onClose={() => {
              if (!submitting) {
                setDecisionModalApp(null);
                setDecisionError('');
              }
            }}
            maxWidth="max-w-2xl"
          >
            <form onSubmit={handleSubmitDecision} className="space-y-4">
              {decisionError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{decisionError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Application No.
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                    {decisionModalApp.application_number || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Farmer
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {resolveFarmerName(decisionModalApp.farmer_id)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Requested Amount
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {formatMoney(decisionModalApp.requested_amount)}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Decision *
                </label>
                <select
                  value={decisionForm.decision}
                  onChange={(e) =>
                    setDecisionForm((prev) => ({ ...prev, decision: e.target.value }))
                  }
                  className={INPUT_CLASS}
                >
                  <option value="">Select decision</option>
                  {DECISIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {decisionForm.decision === 'APPROVED' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Approved Amount (₹) *
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={decisionForm.approved_amount}
                      onChange={(e) =>
                        setDecisionForm((prev) => ({
                          ...prev,
                          approved_amount: e.target.value,
                        }))
                      }
                      placeholder="e.g. 125000"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Interest Rate (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={decisionForm.interest_rate}
                      onChange={(e) =>
                        setDecisionForm((prev) => ({
                          ...prev,
                          interest_rate: e.target.value,
                        }))
                      }
                      placeholder="e.g. 8.50"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Interest Type
                    </label>
                    <select
                      value={decisionForm.interest_type}
                      onChange={(e) =>
                        setDecisionForm((prev) => ({
                          ...prev,
                          interest_type: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Select interest type</option>
                      {INTEREST_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Tenure (Months)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={decisionForm.tenure_months}
                      onChange={(e) =>
                        setDecisionForm((prev) => ({
                          ...prev,
                          tenure_months: e.target.value,
                        }))
                      }
                      placeholder="e.g. 24"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Repayment Frequency
                    </label>
                    <select
                      value={decisionForm.repayment_frequency}
                      onChange={(e) =>
                        setDecisionForm((prev) => ({
                          ...prev,
                          repayment_frequency: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Select repayment frequency</option>
                      {REPAYMENT_FREQUENCIES.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {decisionForm.decision === 'REJECTED' && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Rejection Reason *
                  </label>
                  <textarea
                    rows={3}
                    value={decisionForm.rejection_reason}
                    onChange={(e) =>
                      setDecisionForm((prev) => ({
                        ...prev,
                        rejection_reason: e.target.value,
                      }))
                    }
                    placeholder="e.g. Repayment capacity does not match requested loan amount"
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Approval Remarks
                </label>
                <textarea
                  rows={2}
                  value={decisionForm.approval_remarks}
                  onChange={(e) =>
                    setDecisionForm((prev) => ({
                      ...prev,
                      approval_remarks: e.target.value,
                    }))
                  }
                  placeholder="e.g. Reviewed district verification report and supporting records"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setDecisionModalApp(null);
                    setDecisionError('');
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-white shadow-sm transition cursor-pointer disabled:opacity-60 ${
                    decisionForm.decision === 'REJECTED'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-[#0d9488] hover:bg-[#0f766e]'
                  }`}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Decision
                </button>
              </div>
            </form>
          </ModalShell>
        )}
      </div>
    </DashboardLayout>
  );
}
