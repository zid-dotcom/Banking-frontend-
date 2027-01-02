import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  cancelLoanApplication,
  createLoanApplication,
  getLoanApplication,
  listLoanApplications,
  submitLoanApplication,
  updateLoanApplication,
} from '../../services/agricultureLoanApplicationService';
import { listFarmers } from '../../services/agricultureFarmerService';
import {
  getActiveAgricultureLoanSchemes,
  listAgricultureLoanSchemes,
} from '../../services/agricultureLoanSchemeService';

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_VERIFICATION', label: 'Under Verification' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const STATUS_STYLES = {
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-700',
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-700',
  UNDER_VERIFICATION: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  IN_VERIFICATION: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  VERIFIED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-300 bg-slate-100 text-slate-600',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const EMPTY_FORM = {
  farmer_id: '',
  scheme_id: '',
  requested_amount: '',
  tenure_months: '',
  loan_purpose: '',
  agricultural_activity: '',
  expected_income: '',
  existing_loan_details: '',
  remarks: '',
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
  const key = String(status || 'DRAFT').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.DRAFT;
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

export default function AgricultureLoanApplicationsPage() {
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

  const [applications, setApplications] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [allSchemes, setAllSchemes] = useState([]);
  const [activeSchemes, setActiveSchemes] = useState([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [farmerFilter, setFarmerFilter] = useState('');
  const [schemeFilter, setSchemeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 10;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formModal, setFormModal] = useState(null); // { mode: 'create'|'edit', record }
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [detailModal, setDetailModal] = useState(null); // { application, loading }
  const [confirmAction, setConfirmAction] = useState(null); // { kind: 'submit'|'cancel', application }
  const [confirmError, setConfirmError] = useState('');

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setSkip(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const loadLookups = useCallback(async () => {
    const [fRes, allSchemeRes, activeSchemeRes] = await Promise.all([
      listFarmers({ limit: 100 }).catch(() => []),
      listAgricultureLoanSchemes({ limit: 100 }).catch(() => []),
      getActiveAgricultureLoanSchemes().catch(() => null),
    ]);
    setFarmers(extractFarmersList(fRes));
    const parsedAll = Array.isArray(allSchemeRes) ? allSchemeRes : [];
    setAllSchemes(parsedAll);
    if (Array.isArray(activeSchemeRes)) {
      setActiveSchemes(activeSchemeRes);
    } else {
      setActiveSchemes(
        parsedAll.filter((s) => String(s?.status || '').toUpperCase() === 'ACTIVE')
      );
    }
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await listLoanApplications({
        search: debouncedSearch || undefined,
        farmer_id: farmerFilter || undefined,
        scheme_id: schemeFilter || undefined,
        status: statusFilter || undefined,
        skip,
        limit,
      });
      setApplications(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Unable to load loan applications.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, farmerFilter, schemeFilter, statusFilter, skip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const farmerMap = useMemo(() => {
    const map = new Map();
    farmers.forEach((f) => {
      if (f?.id != null) map.set(Number(f.id), f);
    });
    return map;
  }, [farmers]);

  const schemeMap = useMemo(() => {
    const map = new Map();
    allSchemes.forEach((s) => {
      if (s?.id != null) map.set(Number(s.id), s);
    });
    activeSchemes.forEach((s) => {
      if (s?.id != null && !map.has(Number(s.id))) map.set(Number(s.id), s);
    });
    return map;
  }, [allSchemes, activeSchemes]);

  const selectedScheme = useMemo(() => {
    if (!formState.scheme_id) return null;
    return schemeMap.get(Number(formState.scheme_id)) || null;
  }, [formState.scheme_id, schemeMap]);

  const stats = useMemo(() => {
    const total = applications.length;
    const draft = applications.filter((a) => String(a.status).toUpperCase() === 'DRAFT').length;
    const submitted = applications.filter((a) =>
      ['SUBMITTED', 'UNDER_VERIFICATION', 'IN_VERIFICATION'].includes(
        String(a.status).toUpperCase()
      )
    ).length;
    const completed = applications.filter((a) =>
      ['VERIFIED', 'APPROVED'].includes(String(a.status).toUpperCase())
    ).length;
    return { total, draft, submitted, completed };
  }, [applications]);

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

  const openCreateModal = () => {
    setFormState(EMPTY_FORM);
    setFormError('');
    setFormModal({ mode: 'create', record: null });
  };

  const openEditModal = (record) => {
    setFormState({
      farmer_id: record.farmer_id != null ? String(record.farmer_id) : '',
      scheme_id: record.scheme_id != null ? String(record.scheme_id) : '',
      requested_amount:
        record.requested_amount !== null && record.requested_amount !== undefined
          ? String(record.requested_amount)
          : '',
      tenure_months:
        record.tenure_months !== null && record.tenure_months !== undefined
          ? String(record.tenure_months)
          : '',
      loan_purpose: record.loan_purpose || '',
      agricultural_activity: record.agricultural_activity || '',
      expected_income:
        record.expected_income !== null && record.expected_income !== undefined
          ? String(record.expected_income)
          : '',
      existing_loan_details: record.existing_loan_details || '',
      remarks: record.remarks || '',
    });
    setFormError('');
    setFormModal({ mode: 'edit', record });
  };

  const openDetailModal = async (record) => {
    setDetailModal({ application: record, loading: true });
    try {
      const fresh = await getLoanApplication(record.id);
      setDetailModal({ application: fresh || record, loading: false });
    } catch {
      setDetailModal({ application: record, loading: false });
    }
  };

  const handleSaveApplication = async (e) => {
    e.preventDefault();
    setFormError('');

    const isCreate = formModal?.mode === 'create';
    if (isCreate && !formState.farmer_id) {
      setFormError('Please select a farmer.');
      return;
    }
    if (isCreate && !formState.scheme_id) {
      setFormError('Please select a loan scheme.');
      return;
    }

    const requestedAmount = Number(formState.requested_amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      setFormError('Please enter a valid requested amount greater than zero.');
      return;
    }

    const tenureText = String(formState.tenure_months || '').trim();
    let tenureMonths = null;
    if (tenureText !== '') {
      tenureMonths = Number(tenureText);
      if (!Number.isInteger(tenureMonths) || tenureMonths <= 0 || tenureMonths > 600) {
        setFormError('Tenure must be a whole number between 1 and 600 months.');
        return;
      }
    }

    const expectedIncomeText = String(formState.expected_income || '').trim();
    let expectedIncome = null;
    if (expectedIncomeText !== '') {
      expectedIncome = Number(expectedIncomeText);
      if (!Number.isFinite(expectedIncome) || expectedIncome < 0) {
        setFormError('Expected income must be zero or greater.');
        return;
      }
    }

    const loanPurpose = String(formState.loan_purpose || '').trim();
    if (loanPurpose.length < 5) {
      setFormError('Loan purpose must be at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isCreate) {
        const payload = {
          farmer_id: Number(formState.farmer_id),
          scheme_id: Number(formState.scheme_id),
          requested_amount: requestedAmount,
          tenure_months: tenureMonths,
          loan_purpose: loanPurpose,
          agricultural_activity: cleanString(formState.agricultural_activity),
          expected_income: expectedIncome,
          existing_loan_details: cleanString(formState.existing_loan_details),
          remarks: cleanString(formState.remarks),
        };
        await createLoanApplication(payload);
        showToast('Loan application saved as draft.');
      } else {
        const payload = {
          requested_amount: requestedAmount,
          tenure_months: tenureMonths,
          loan_purpose: loanPurpose,
          agricultural_activity: cleanString(formState.agricultural_activity),
          expected_income: expectedIncome,
          existing_loan_details: cleanString(formState.existing_loan_details),
          remarks: cleanString(formState.remarks),
        };
        const updated = await updateLoanApplication(formModal.record.id, payload);
        if (detailModal?.application?.id === formModal.record.id) {
          setDetailModal({ application: updated || formModal.record, loading: false });
        }
        showToast('Loan application updated successfully.');
      }
      setFormModal(null);
      await loadApplications();
    } catch (err) {
      setFormError(err.message || 'Unable to save loan application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction?.application) return;
    const { kind, application } = confirmAction;
    setConfirmError('');
    setSubmitting(true);
    try {
      const updated =
        kind === 'submit'
          ? await submitLoanApplication(application.id)
          : await cancelLoanApplication(application.id);
      setConfirmAction(null);
      if (detailModal?.application?.id === application.id) {
        setDetailModal({ application: updated || application, loading: false });
      }
      showToast(
        kind === 'submit'
          ? 'Loan application submitted for verification.'
          : 'Loan application cancelled.'
      );
      await loadApplications();
    } catch (err) {
      setConfirmError(
        err.message ||
          (kind === 'submit'
            ? 'Unable to submit loan application.'
            : 'Unable to cancel loan application.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canNext = applications.length >= limit;

  return (
    <DashboardLayout role="staff" activeTab="agriculture_loan_applications" user={user}>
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
                <FileText className="h-3.5 w-3.5" />
                Collection Agent Portal • Agriculture
              </span>
              <h1 className="mt-2.5 text-2xl font-black tracking-tight text-slate-900">
                Agriculture Loan Applications
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Create, update, submit, and track farmer loan applications.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void loadLookups();
                void loadApplications();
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
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Listed Applications
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Draft</p>
            <p className="mt-1.5 text-2xl font-black text-slate-700">{stats.draft}</p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-600">
              In Progress
            </p>
            <p className="mt-1.5 text-2xl font-black text-sky-700">{stats.submitted}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Verified / Approved
            </p>
            <p className="mt-1.5 text-2xl font-black text-emerald-700">{stats.completed}</p>
          </div>
        </section>

        {/* Filter Toolbar */}
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search application number or purpose..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white"
            />
          </div>
          <select
            value={farmerFilter}
            onChange={(e) => {
              setFarmerFilter(e.target.value);
              setSkip(0);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Farmers</option>
            {farmers.map((f) => (
              <option key={f.id} value={f.id}>
                {formatFarmerLabel(f)}
                {f.farmer_code ? ` (${f.farmer_code})` : ''}
              </option>
            ))}
          </select>
          <select
            value={schemeFilter}
            onChange={(e) => {
              setSchemeFilter(e.target.value);
              setSkip(0);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Schemes</option>
            {allSchemes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.scheme_name || s.scheme_code}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setSkip(0);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d9488] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0f766e] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Application
          </button>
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
            <table className="w-full min-w-[1060px] text-left">
              <thead className="border-b border-slate-100 bg-slate-50/80">
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Application No.</th>
                  <th className="px-4 py-3.5">Farmer</th>
                  <th className="px-4 py-3.5">Loan Scheme</th>
                  <th className="px-4 py-3.5">Requested Amount</th>
                  <th className="px-4 py-3.5">Tenure</th>
                  <th className="px-4 py-3.5">Application Date</th>
                  <th className="px-4 py-3.5">Details</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                      <p className="mt-2 font-medium">Loading loan applications...</p>
                    </td>
                  </tr>
                ) : applications.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      No loan applications found.
                    </td>
                  </tr>
                ) : (
                  applications.map((app) => {
                    const statusKey = String(app.status || '').toUpperCase();
                    const isDraft = statusKey === 'DRAFT';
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
                          {app.tenure_months ? `${app.tenure_months} months` : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(app.application_date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => void openDetailModal(app)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          {isDraft ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(app)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-[#0f766e] transition hover:bg-teal-100 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing {applications.length} record{applications.length === 1 ? '' : 's'} (offset{' '}
              {skip})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={skip === 0 || loading}
                onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!canNext || loading}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create / Edit Modal */}
        {formModal && (
          <ModalShell
            title={
              formModal.mode === 'create'
                ? 'New Loan Application'
                : 'Edit Loan Application'
            }
            subtitle={
              formModal.mode === 'create'
                ? 'Create a draft agricultural loan application for a registered farmer.'
                : `Update draft details for ${formModal.record?.application_number || 'this application'}.`
            }
            onClose={() => {
              if (!submitting) setFormModal(null);
            }}
            maxWidth="max-w-3xl"
          >
            <form onSubmit={handleSaveApplication} className="space-y-5">
              {formError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {formModal.mode === 'create' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Farmer *
                    </label>
                    <select
                      value={formState.farmer_id}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, farmer_id: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Select farmer...</option>
                      {farmers.map((f) => (
                        <option key={f.id} value={f.id}>
                          {formatFarmerLabel(f)}
                          {f.farmer_code ? ` (${f.farmer_code})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Loan Scheme *
                    </label>
                    <select
                      value={formState.scheme_id}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const matched = nextId ? schemeMap.get(Number(nextId)) : null;
                        setFormState((prev) => ({
                          ...prev,
                          scheme_id: nextId,
                          tenure_months:
                            prev.tenure_months ||
                            (matched?.default_tenure_months != null
                              ? String(matched.default_tenure_months)
                              : ''),
                        }));
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select loan scheme...</option>
                      {activeSchemes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.scheme_name || s.scheme_code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Application No.
                    </p>
                    <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                      {formModal.record?.application_number || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Farmer
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {resolveFarmerName(formModal.record?.farmer_id)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Loan Scheme
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {resolveSchemeName(formModal.record?.scheme_id)}
                    </p>
                  </div>
                </div>
              )}

              {formModal.mode === 'create' && selectedScheme && (
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Loan Range
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {formatMoney(selectedScheme.min_amount)} –{' '}
                      {formatMoney(selectedScheme.max_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Interest Rate
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {selectedScheme.interest_rate != null
                        ? `${Number(selectedScheme.interest_rate).toFixed(2)}%`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Interest Type
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {formatLabel(selectedScheme.interest_type)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                      Repayment
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {formatLabel(selectedScheme.repayment_frequency)}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Requested Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={formState.requested_amount}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, requested_amount: e.target.value }))
                    }
                    placeholder="e.g. 150000"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Tenure (Months)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    step="1"
                    value={formState.tenure_months}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, tenure_months: e.target.value }))
                    }
                    placeholder="e.g. 24"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Expected Income (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formState.expected_income}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, expected_income: e.target.value }))
                    }
                    placeholder="e.g. 300000"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Agricultural Activity
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={formState.agricultural_activity}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      agricultural_activity: e.target.value,
                    }))
                  }
                  placeholder="e.g. Paddy cultivation for Kharif season"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Loan Purpose *
                </label>
                <textarea
                  rows={3}
                  maxLength={3000}
                  value={formState.loan_purpose}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, loan_purpose: e.target.value }))
                  }
                  placeholder="e.g. Purchase of seeds, fertilizers, and drip irrigation equipment"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Existing Loan Details
                  </label>
                  <textarea
                    rows={2}
                    value={formState.existing_loan_details}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        existing_loan_details: e.target.value,
                      }))
                    }
                    placeholder="e.g. No active agricultural loans"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">Remarks</label>
                  <textarea
                    rows={2}
                    value={formState.remarks}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                    placeholder="e.g. Farmer has 2 acres of irrigated land"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setFormModal(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0d9488] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#0f766e] cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {formModal.mode === 'create' ? 'Save Draft Application' : 'Save Changes'}
                </button>
              </div>
            </form>
          </ModalShell>
        )}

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
                    Loan Application
                  </p>
                  <h2 className="mt-0.5 font-mono text-xl font-black text-slate-900">
                    {detailModal.application?.application_number || 'Loan Application'}
                  </h2>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={detailModal.application?.status} />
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
                {detailModal.loading ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-8 text-sm font-medium text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                    Loading latest application details...
                  </div>
                ) : null}

                {/* Teal Card — Application Summary */}
                <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-teal-800">
                    Application Summary
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      {
                        label: 'Farmer',
                        value: resolveFarmerName(detailModal.application?.farmer_id),
                      },
                      {
                        label: 'Loan Scheme',
                        value: resolveSchemeName(detailModal.application?.scheme_id),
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

                {/* Sky Card — Additional & Timeline Details */}
                <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-sky-800">
                    Additional &amp; Status Details
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        Application Date
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDateTime(detailModal.application?.application_date)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        Submitted At
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDateTime(detailModal.application?.submitted_at)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        Last Updated
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {formatDateTime(detailModal.application?.updated_at)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        Existing Loan Details
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                        {detailModal.application?.existing_loan_details || '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-100 bg-white px-3.5 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        Remarks
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                        {detailModal.application?.remarks || '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4">
                <div className="text-xs font-semibold text-slate-500">
                  Current status:{' '}
                  <span className="font-bold text-slate-800">
                    {String(detailModal.application?.status || 'DRAFT').replace(/_/g, ' ')}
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
                  {['DRAFT', 'SUBMITTED'].includes(
                    String(detailModal.application?.status || '').toUpperCase()
                  ) && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmError('');
                        setConfirmAction({
                          kind: 'cancel',
                          application: detailModal.application,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                    >
                      <Ban className="h-4 w-4" />
                      Cancel Application
                    </button>
                  )}
                  {String(detailModal.application?.status || '').toUpperCase() === 'DRAFT' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(detailModal.application)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-bold text-[#0f766e] transition hover:bg-teal-100 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmError('');
                          setConfirmAction({
                            kind: 'submit',
                            application: detailModal.application,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 cursor-pointer"
                      >
                        <Send className="h-4 w-4" />
                        Submit Application
                      </button>
                    </>
                  )}
                </div>
              </footer>
            </section>
          </div>
        )}

        {/* Submit / Cancel Confirmation Modal */}
        {confirmAction && (
          <ModalShell
            title={
              confirmAction.kind === 'submit'
                ? 'Submit Loan Application'
                : 'Cancel Loan Application'
            }
            subtitle={confirmAction.application?.application_number || 'Loan Application'}
            onClose={() => {
              if (!submitting) {
                setConfirmAction(null);
                setConfirmError('');
              }
            }}
            maxWidth="max-w-md"
          >
            <div className="space-y-4">
              {confirmError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{confirmError}</span>
                </div>
              )}
              <p className="text-sm text-slate-700">
                {confirmAction.kind === 'submit' ? (
                  <>
                    Are you sure you want to submit{' '}
                    <span className="font-bold text-slate-900">
                      {confirmAction.application?.application_number}
                    </span>{' '}
                    for verification? Once submitted, draft details can no longer be edited.
                  </>
                ) : (
                  <>
                    Are you sure you want to cancel{' '}
                    <span className="font-bold text-slate-900">
                      {confirmAction.application?.application_number}
                    </span>
                    ? This action marks the application as cancelled.
                  </>
                )}
              </p>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setConfirmAction(null);
                    setConfirmError('');
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Keep Open
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmAction()}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white shadow-sm transition cursor-pointer disabled:opacity-60 ${
                    confirmAction.kind === 'submit'
                      ? 'bg-sky-600 hover:bg-sky-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {confirmAction.kind === 'submit' ? 'Confirm Submit' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </ModalShell>
        )}
      </div>
    </DashboardLayout>
  );
}
