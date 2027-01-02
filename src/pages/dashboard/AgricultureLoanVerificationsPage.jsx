import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  completeLoanVerification,
  getLoanVerificationByApplication,
  listLoanVerifications,
  listPendingLoanVerifications,
  startLoanVerification,
} from '../../services/agricultureLoanVerificationService';
import { listFarmers } from '../../services/agricultureFarmerService';
import { listAgricultureLoanSchemes } from '../../services/agricultureLoanSchemeService';

const CHECKLIST_FIELDS = [
  { key: 'farmer_identity_verified', label: 'Farmer Identity Verified' },
  { key: 'farmer_registration_verified', label: 'Farmer Registration Verified' },
  { key: 'land_details_verified', label: 'Land Details Verified' },
  { key: 'cultivation_details_verified', label: 'Cultivation Details Verified' },
  { key: 'income_details_verified', label: 'Income Details Verified' },
  { key: 'existing_loan_details_verified', label: 'Existing Loan Details Verified' },
  { key: 'documents_verified', label: 'Documents Verified' },
];

const DECISIONS = [
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
];

const STATUS_STYLES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-700',
  UNDER_VERIFICATION: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  IN_VERIFICATION: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  VERIFIED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-300 bg-slate-100 text-slate-700',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const EMPTY_COMPLETE_FORM = {
  farmer_identity_verified: '',
  farmer_registration_verified: '',
  land_details_verified: '',
  cultivation_details_verified: '',
  income_details_verified: '',
  existing_loan_details_verified: '',
  documents_verified: '',
  recommended_amount: '',
  decision: '',
  verification_remarks: '',
  rejection_reason: '',
};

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

function formatBool(value) {
  return value === true || String(value).toLowerCase() === 'true' ? 'Yes' : 'No';
}

function countVerifiedChecklist(record) {
  return CHECKLIST_FIELDS.filter((f) => record?.[f.key] === true).length;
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

export default function AgricultureLoanVerificationsPage() {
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
  const [verifications, setVerifications] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [schemes, setSchemes] = useState([]);

  const [decisionFilter, setDecisionFilter] = useState('');
  const [pendingSkip, setPendingSkip] = useState(0);
  const [historySkip, setHistorySkip] = useState(0);
  const limit = 10;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [detailModal, setDetailModal] = useState(null); // { kind: 'pending'|'history', application, verification, loading }
  const [startConfirmApp, setStartConfirmApp] = useState(null);
  const [completeModalApp, setCompleteModalApp] = useState(null);
  const [completeForm, setCompleteForm] = useState(EMPTY_COMPLETE_FORM);
  const [completeError, setCompleteError] = useState('');

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    const [fList, sList] = await Promise.all([
      listFarmers({ limit: 100 }).catch(() => []),
      listAgricultureLoanSchemes({ limit: 100 }).catch(() => []),
    ]);
    setFarmers(extractFarmersList(fList));
    setSchemes(Array.isArray(sList) ? sList : []);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pendingData, historyData] = await Promise.all([
        listPendingLoanVerifications({ skip: pendingSkip, limit }).catch((err) => {
          if (activeView === 'pending') throw err;
          return [];
        }),
        listLoanVerifications({
          decision: decisionFilter || undefined,
          skip: historySkip,
          limit,
        }).catch((err) => {
          if (activeView === 'history') throw err;
          return [];
        }),
      ]);
      setPendingApps(Array.isArray(pendingData) ? pendingData : []);
      setVerifications(Array.isArray(historyData) ? historyData : []);
    } catch (err) {
      setError(err.message || 'Unable to load loan verifications.');
    } finally {
      setLoading(false);
    }
  }, [activeView, decisionFilter, pendingSkip, historySkip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const farmersById = useMemo(
    () => Object.fromEntries(farmers.map((f) => [String(f.id), f])),
    [farmers]
  );
  const schemesById = useMemo(
    () => Object.fromEntries(schemes.map((s) => [String(s.id), s])),
    [schemes]
  );
  const pendingById = useMemo(
    () => Object.fromEntries(pendingApps.map((a) => [String(a.id), a])),
    [pendingApps]
  );

  const stats = useMemo(() => {
    const verified = verifications.filter(
      (v) => String(v.decision || '').toUpperCase() === 'VERIFIED'
    ).length;
    const rejected = verifications.filter(
      (v) => String(v.decision || '').toUpperCase() === 'REJECTED'
    ).length;
    return {
      pending: pendingApps.length,
      totalHistory: verifications.length,
      verified,
      rejected,
    };
  }, [pendingApps, verifications]);

  const openPendingDetail = async (app) => {
    setDetailModal({ kind: 'pending', application: app, verification: null, loading: true });
    try {
      const verification = await getLoanVerificationByApplication(app.id).catch(() => null);
      setDetailModal({ kind: 'pending', application: app, verification, loading: false });
    } catch {
      setDetailModal({ kind: 'pending', application: app, verification: null, loading: false });
    }
  };

  const openHistoryDetail = async (ver) => {
    setDetailModal({
      kind: 'history',
      application: pendingById[String(ver.application_id)] || null,
      verification: ver,
      loading: true,
    });
    try {
      const fresh = await getLoanVerificationByApplication(ver.application_id).catch(() => ver);
      setDetailModal({
        kind: 'history',
        application: pendingById[String(ver.application_id)] || null,
        verification: fresh || ver,
        loading: false,
      });
    } catch {
      setDetailModal({
        kind: 'history',
        application: pendingById[String(ver.application_id)] || null,
        verification: ver,
        loading: false,
      });
    }
  };

  const handleConfirmStartVerification = async () => {
    if (!startConfirmApp) return;
    setSubmitting(true);
    try {
      const updated = await startLoanVerification(startConfirmApp.id);
      showToast('Loan verification started.');
      if (detailModal?.application?.id === startConfirmApp.id) {
        setDetailModal((prev) => ({
          ...prev,
          application: {
            ...prev.application,
            ...(updated && typeof updated === 'object' ? updated : {}),
            status: updated?.status || 'UNDER_VERIFICATION',
          },
        }));
      }
      setStartConfirmApp(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to start loan verification.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openCompleteModal = (app) => {
    setCompleteError('');
    setCompleteModalApp(app);
    setCompleteForm({
      ...EMPTY_COMPLETE_FORM,
      recommended_amount:
        app.requested_amount !== undefined && app.requested_amount !== null
          ? String(app.requested_amount)
          : '',
    });
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (!completeModalApp) return;
    setCompleteError('');

    const missingField = CHECKLIST_FIELDS.find((f) => completeForm[f.key] === '');
    if (missingField) {
      setCompleteError(`Please select Yes or No for "${missingField.label}".`);
      return;
    }
    if (!completeForm.decision) {
      setCompleteError('Please select a verification decision.');
      return;
    }
    if (completeForm.decision === 'VERIFIED' && completeForm.recommended_amount !== '') {
      const recAmount = Number(completeForm.recommended_amount);
      if (!Number.isFinite(recAmount) || recAmount <= 0) {
        setCompleteError('Recommended amount must be greater than zero.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        farmer_identity_verified: completeForm.farmer_identity_verified === 'true',
        farmer_registration_verified: completeForm.farmer_registration_verified === 'true',
        land_details_verified: completeForm.land_details_verified === 'true',
        cultivation_details_verified: completeForm.cultivation_details_verified === 'true',
        income_details_verified: completeForm.income_details_verified === 'true',
        existing_loan_details_verified: completeForm.existing_loan_details_verified === 'true',
        documents_verified: completeForm.documents_verified === 'true',
        verification_remarks: cleanString(completeForm.verification_remarks),
        recommended_amount:
          completeForm.decision === 'VERIFIED' && completeForm.recommended_amount !== ''
            ? Number(completeForm.recommended_amount)
            : null,
        decision: completeForm.decision,
        rejection_reason:
          completeForm.decision === 'REJECTED'
            ? cleanString(completeForm.rejection_reason)
            : null,
      };
      const result = await completeLoanVerification(completeModalApp.id, payload);
      showToast(
        `Loan verification ${completeForm.decision === 'VERIFIED' ? 'verified' : 'rejected'}.`
      );
      setCompleteModalApp(null);
      if (detailModal?.application?.id === completeModalApp.id) {
        setDetailModal((prev) => ({
          ...prev,
          application: { ...prev.application, status: completeForm.decision },
          verification: result || prev.verification,
        }));
      }
      await loadData();
    } catch (err) {
      const message = err.message || 'Failed to complete loan verification.';
      setCompleteError(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout role="staff" user={user} activeTab="agriculture_loan_verifications">
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed top-5 right-5 z-[120] flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
              toast.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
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

        {/* Header Banner */}
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/90 px-3 py-1 text-xs font-bold text-teal-800">
              <ClipboardCheck className="h-3.5 w-3.5 text-teal-600" />
              <span>District Accountant Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Loan Verifications
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Review submitted agriculture loan applications, complete verification checklists, and record decisions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Pending Queue
            </p>
            <p className="mt-1 text-2xl font-black text-amber-700">{stats.pending}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Completed Records
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.totalHistory}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Verified
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-800">{stats.verified}</p>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Rejected
            </p>
            <p className="mt-1 text-2xl font-black text-rose-700">{stats.rejected}</p>
          </div>
        </section>

        {/* Toolbar: Tabs + Decision Filter */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveView('pending')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeView === 'pending'
                  ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-sm shadow-teal-500/20'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              Pending Applications
            </button>
            <button
              type="button"
              onClick={() => setActiveView('history')}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeView === 'history'
                  ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-sm shadow-teal-500/20'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              Verification History
            </button>
          </div>

          {activeView === 'history' && (
            <select
              value={decisionFilter}
              onChange={(e) => {
                setHistorySkip(0);
                setDecisionFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Decisions</option>
              {DECISIONS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          )}
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Pending Table */}
        {activeView === 'pending' && (
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-sm border-collapse">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Application No.</th>
                    <th className="px-4 py-3.5">Farmer</th>
                    <th className="px-4 py-3.5">Loan Scheme</th>
                    <th className="px-4 py-3.5">Requested Amount</th>
                    <th className="px-4 py-3.5">Tenure</th>
                    <th className="px-4 py-3.5">Repayment</th>
                    <th className="px-4 py-3.5">Submitted</th>
                    <th className="px-4 py-3.5 text-center">Details</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />
                        Loading pending loan applications...
                      </td>
                    </tr>
                  ) : pendingApps.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                        No agriculture loan applications are pending verification.
                      </td>
                    </tr>
                  ) : (
                    pendingApps.map((app) => (
                      <tr key={app.id} className="hover:bg-teal-50/20">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                          {app.application_number || '—'}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                          {formatFarmerLabel(farmersById[String(app.farmer_id)]) || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {schemesById[String(app.scheme_id)]?.scheme_name || '—'}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                          {formatMoney(app.requested_amount)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {app.tenure_months} months
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {formatLabel(app.repayment_frequency)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(app.submitted_at || app.application_date)}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void openPendingDetail(app)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge status={app.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                Showing {pendingApps.length} record{pendingApps.length === 1 ? '' : 's'} (offset {pendingSkip})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pendingSkip === 0}
                  onClick={() => setPendingSkip((prev) => Math.max(0, prev - limit))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pendingApps.length < limit}
                  onClick={() => setPendingSkip((prev) => prev + limit)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        {/* History Table */}
        {activeView === 'history' && (
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm border-collapse">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Application</th>
                    <th className="px-4 py-3.5">Checklist</th>
                    <th className="px-4 py-3.5">Recommended Amount</th>
                    <th className="px-4 py-3.5">Verified At</th>
                    <th className="px-4 py-3.5 text-center">Details</th>
                    <th className="px-4 py-3.5">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />
                        Loading verification history...
                      </td>
                    </tr>
                  ) : verifications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        No completed loan verification records found.
                      </td>
                    </tr>
                  ) : (
                    verifications.map((ver) => {
                      const app = pendingById[String(ver.application_id)];
                      return (
                        <tr key={ver.id} className="hover:bg-teal-50/20">
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                            {app?.application_number || `Application #${ver.application_id}`}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-700 whitespace-nowrap">
                            {countVerifiedChecklist(ver)} / {CHECKLIST_FIELDS.length} verified
                          </td>
                          <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                            {formatMoney(ver.recommended_amount)}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTime(ver.verified_at)}
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void openHistoryDetail(ver)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <StatusBadge status={ver.decision} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                Showing {verifications.length} record{verifications.length === 1 ? '' : 's'} (offset {historySkip})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={historySkip === 0}
                  onClick={() => setHistorySkip((prev) => Math.max(0, prev - limit))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={verifications.length < limit}
                  onClick={() => setHistorySkip((prev) => prev + limit)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* DETAIL MODAL */}
      {detailModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Loan Verification
                </p>
                <h2 className="text-lg font-black text-slate-900">
                  {detailModal.application?.application_number ||
                    `Application #${detailModal.verification?.application_id}`}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge
                  status={detailModal.verification?.decision || detailModal.application?.status}
                />
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {detailModal.loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-600" />
                Loading verification details...
              </div>
            ) : (
              <div className="space-y-5 overflow-y-auto p-6">
                {detailModal.application && (
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                      Application Summary
                    </h3>
                    <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        ['Application No.', detailModal.application.application_number, true, false],
                        [
                          'Farmer',
                          formatFarmerLabel(farmersById[String(detailModal.application.farmer_id)]) || '—',
                          false,
                          false,
                        ],
                        [
                          'Loan Scheme',
                          schemesById[String(detailModal.application.scheme_id)]?.scheme_name || '—',
                          false,
                          false,
                        ],
                        ['Requested Amount', formatMoney(detailModal.application.requested_amount), false, false],
                        ['Interest Rate', `${detailModal.application.interest_rate ?? '—'}%`, false, false],
                        ['Interest Type', formatLabel(detailModal.application.interest_type), false, false],
                        ['Tenure', `${detailModal.application.tenure_months ?? '—'} months`, false, false],
                        [
                          'Repayment Frequency',
                          formatLabel(detailModal.application.repayment_frequency),
                          false,
                          false,
                        ],
                        ['Expected Income', formatMoney(detailModal.application.expected_income), false, false],
                        ['Loan Purpose', detailModal.application.loan_purpose, false, true],
                        ...(detailModal.application.agricultural_activity
                          ? [['Agricultural Activity', detailModal.application.agricultural_activity, false, true]]
                          : []),
                        ...(detailModal.application.existing_loan_details
                          ? [['Existing Loan Details', detailModal.application.existing_loan_details, false, true]]
                          : []),
                        ...(detailModal.application.remarks
                          ? [['Remarks', detailModal.application.remarks, false, true]]
                          : []),
                      ].map(([label, val, mono, fullWidth]) => (
                        <div
                          key={label}
                          className={`rounded-xl border border-teal-100 bg-teal-50/40 p-3 ${
                            fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
                          }`}
                        >
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                            {label}
                          </dt>
                          <dd
                            className={`mt-1 text-sm font-semibold text-slate-900 break-words ${
                              mono ? 'font-mono' : ''
                            }`}
                          >
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {detailModal.verification && (
                  <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-800">
                      Verification Checklist &amp; Decision
                    </h3>
                    <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      {CHECKLIST_FIELDS.map((field) => (
                        <div key={field.key} className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            {field.label}
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-slate-900">
                            {formatBool(detailModal.verification[field.key])}
                          </dd>
                        </div>
                      ))}
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          Recommended Amount
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900">
                          {formatMoney(detailModal.verification.recommended_amount)}
                        </dd>
                      </div>
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          Verified At
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900">
                          {formatDateTime(detailModal.verification.verified_at)}
                        </dd>
                      </div>
                      {detailModal.verification.verification_remarks && (
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3 sm:col-span-2 lg:col-span-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            Verification Remarks
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-slate-900 break-words">
                            {detailModal.verification.verification_remarks}
                          </dd>
                        </div>
                      )}
                      {detailModal.verification.rejection_reason && (
                        <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3 sm:col-span-2 lg:col-span-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-rose-700/80">
                            Rejection Reason
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-rose-800 break-words">
                            {detailModal.verification.rejection_reason}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                )}
              </div>
            )}

            {!detailModal.loading && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                <p className="text-xs text-slate-500">
                  Current status:{' '}
                  <span className="font-bold">
                    {detailModal.verification?.decision || detailModal.application?.status}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>

                  {detailModal.kind === 'pending' &&
                    !detailModal.verification &&
                    ['SUBMITTED', 'PENDING'].includes(
                      String(detailModal.application?.status || '').toUpperCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => setStartConfirmApp(detailModal.application)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start Verification</span>
                      </button>
                    )}

                  {detailModal.kind === 'pending' &&
                    !detailModal.verification &&
                    ['UNDER_VERIFICATION', 'IN_VERIFICATION', 'VERIFYING'].includes(
                      String(detailModal.application?.status || '').toUpperCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => openCompleteModal(detailModal.application)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Complete Verification</span>
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM START VERIFICATION MODAL */}
      {startConfirmApp && (
        <ModalShell
          title="Start Loan Verification"
          onClose={() => !submitting && setStartConfirmApp(null)}
          maxWidth="max-w-md"
        >
          <p className="text-sm text-slate-600">
            Start verification for loan application{' '}
            <span className="font-mono font-bold text-slate-900">
              {startConfirmApp.application_number}
            </span>
            ?
          </p>
          <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStartConfirmApp(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmStartVerification()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Confirm Start</span>
            </button>
          </div>
        </ModalShell>
      )}

      {/* COMPLETE VERIFICATION MODAL */}
      {completeModalApp && (
        <ModalShell
          title={`Complete Verification • ${completeModalApp.application_number}`}
          subtitle="Verify each checklist item and record the final verification decision."
          onClose={() => !submitting && setCompleteModalApp(null)}
          maxWidth="max-w-3xl"
        >
          <form onSubmit={handleCompleteSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CHECKLIST_FIELDS.map((field) => (
                <label key={field.key} className="grid gap-1.5 text-xs font-bold text-slate-700">
                  {field.label} *
                  <select
                    required
                    value={completeForm[field.key]}
                    onChange={(e) => {
                      setCompleteError('');
                      setCompleteForm((p) => ({ ...p, [field.key]: e.target.value }));
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="" disabled>Select option</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
              ))}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Decision *
                <select
                  required
                  value={completeForm.decision}
                  onChange={(e) => {
                    setCompleteError('');
                    setCompleteForm((p) => ({ ...p, decision: e.target.value }));
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Select decision...</option>
                  {DECISIONS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              </label>

              {completeForm.decision === 'VERIFIED' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Recommended Amount (₹)
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={completeForm.recommended_amount}
                    onChange={(e) => {
                      setCompleteError('');
                      setCompleteForm((p) => ({ ...p, recommended_amount: e.target.value }));
                    }}
                    placeholder="e.g. 50000"
                    className={INPUT_CLASS}
                  />
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                Verification Remarks
                <textarea
                  rows={2}
                  value={completeForm.verification_remarks}
                  onChange={(e) =>
                    setCompleteForm((p) => ({ ...p, verification_remarks: e.target.value }))
                  }
                  placeholder="e.g. All land and KYC documents verified"
                  className={INPUT_CLASS}
                />
              </label>

              {completeForm.decision === 'REJECTED' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                  Rejection Reason
                  <textarea
                    rows={2}
                    value={completeForm.rejection_reason}
                    onChange={(e) =>
                      setCompleteForm((p) => ({ ...p, rejection_reason: e.target.value }))
                    }
                    placeholder="e.g. Incomplete land ownership documents"
                    className={INPUT_CLASS}
                  />
                </label>
              )}
            </div>

            {completeError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{completeError}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCompleteModalApp(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Submit Verification</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </DashboardLayout>
  );
}
