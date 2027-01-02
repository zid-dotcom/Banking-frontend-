import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Landmark,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createAgricultureLoanScheme,
  getActiveAgricultureLoanSchemes,
  getAgricultureLoanScheme,
  listAgricultureLoanSchemes,
  updateAgricultureLoanScheme,
  updateAgricultureLoanSchemeStatus,
} from '../../services/agricultureLoanSchemeService';

const INTEREST_TYPES = [
  { value: 'REDUCING', label: 'Reducing Balance' },
  { value: 'FLAT', label: 'Flat' },
];

const REPAYMENT_FREQUENCIES = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly' },
  { value: 'YEARLY', label: 'Yearly' },
  { value: 'AT_MATURITY', label: 'At Maturity' },
];

const STATUS_STYLES = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  INACTIVE: 'border-slate-200 bg-slate-100 text-slate-600',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const EMPTY_FORM = {
  scheme_name: '',
  description: '',
  min_loan_amount: '',
  max_loan_amount: '',
  interest_rate: '',
  interest_type: '',
  tenure_months: '',
  repayment_frequency: '',
  processing_fee: '',
  requires_land_details: '',
  requires_cultivation_details: '',
  requires_guarantor: '',
  requires_security: '',
  security_description: '',
  eligibility_criteria: '',
  required_documents: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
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

function formatInterestType(value) {
  const found = INTEREST_TYPES.find((t) => t.value === String(value || '').toUpperCase());
  return found ? found.label : value || '—';
}

function formatRepaymentFrequency(value) {
  const found = REPAYMENT_FREQUENCIES.find((t) => t.value === String(value || '').toUpperCase());
  return found ? found.label : value || '—';
}

function formatBool(value) {
  return value === true || String(value).toLowerCase() === 'true' ? 'Yes' : 'No';
}

function StatusBadge({ status }) {
  const key = String(status || 'INACTIVE').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.INACTIVE;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase whitespace-nowrap ${cls}`}
    >
      {key}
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

function LoanSchemeFormFields({ form, setForm }) {
  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-5">
      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
          Scheme Terms
        </h4>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
            Scheme Name *
            <input
              type="text"
              required
              minLength={3}
              maxLength={150}
              value={form.scheme_name}
              onChange={(e) => update('scheme_name', e.target.value)}
              placeholder="e.g. Seasonal Crop Production Loan"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Min Loan Amount (₹) *
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.min_loan_amount}
              onChange={(e) => update('min_loan_amount', e.target.value)}
              placeholder="e.g. 10000"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Max Loan Amount (₹) *
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.max_loan_amount}
              onChange={(e) => update('max_loan_amount', e.target.value)}
              placeholder="e.g. 500000"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Interest Rate (%) *
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={form.interest_rate}
              onChange={(e) => update('interest_rate', e.target.value)}
              placeholder="e.g. 7.5"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Interest Type *
            <select
              required
              value={form.interest_type}
              onChange={(e) => update('interest_type', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select interest type...</option>
              {INTEREST_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Tenure (Months) *
            <input
              type="number"
              step="1"
              min="1"
              max="600"
              required
              value={form.tenure_months}
              onChange={(e) => update('tenure_months', e.target.value)}
              placeholder="e.g. 12"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Repayment Frequency *
            <select
              required
              value={form.repayment_frequency}
              onChange={(e) => update('repayment_frequency', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select repayment frequency...</option>
              {REPAYMENT_FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Processing Fee (₹)
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.processing_fee}
              onChange={(e) => update('processing_fee', e.target.value)}
              placeholder="e.g. 500"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
            Description
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="e.g. Short-term credit for seasonal crops and inputs"
              className={INPUT_CLASS}
            />
          </label>
        </div>
      </div>

      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
          Eligibility &amp; Requirements
        </h4>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Land Details Required *
            <select
              required
              value={form.requires_land_details}
              onChange={(e) => update('requires_land_details', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select option</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Cultivation Details Required *
            <select
              required
              value={form.requires_cultivation_details}
              onChange={(e) => update('requires_cultivation_details', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select option</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Guarantor Required *
            <select
              required
              value={form.requires_guarantor}
              onChange={(e) => update('requires_guarantor', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select option</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Security Required *
            <select
              required
              value={form.requires_security}
              onChange={(e) => {
                const next = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  requires_security: next,
                  security_description: next === 'false' ? '' : prev.security_description,
                }));
              }}
              className={INPUT_CLASS}
            >
              <option value="" disabled>Select option</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </label>

          {form.requires_security === 'true' && (
            <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-4">
              Security Description
              <input
                type="text"
                value={form.security_description}
                onChange={(e) => update('security_description', e.target.value)}
                placeholder="e.g. Agricultural land title deed mortgage"
                className={INPUT_CLASS}
              />
            </label>
          )}

          <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
            Eligibility Criteria
            <textarea
              rows={2}
              value={form.eligibility_criteria}
              onChange={(e) => update('eligibility_criteria', e.target.value)}
              placeholder="e.g. Active registered farmer member with verified land"
              className={INPUT_CLASS}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
            Required Documents
            <textarea
              rows={2}
              value={form.required_documents}
              onChange={(e) => update('required_documents', e.target.value)}
              placeholder="e.g. Aadhaar, PAN, Land Tax Receipt, Bank Passbook"
              className={INPUT_CLASS}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export default function AgricultureLoanSchemesPage() {
  const user = useMemo(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('superadmin_user') || 'null') ||
        JSON.parse(localStorage.getItem('user') || '{}')
      );
    } catch {
      return {};
    }
  }, []);

  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 10;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editRecord, setEditRecord] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [detailModal, setDetailModal] = useState(null);
  const [statusConfirm, setStatusConfirm] = useState(null); // { scheme, nextStatus }

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadSchemes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data;
      if (statusFilter === 'ACTIVE' && !search.trim() && skip === 0) {
        data = await getActiveAgricultureLoanSchemes();
      } else {
        data = await listAgricultureLoanSchemes({
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          skip,
          limit,
        });
      }
      setSchemes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load loan schemes.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, skip]);

  useEffect(() => {
    void loadSchemes();
  }, [loadSchemes]);

  const visibleSchemes = useMemo(
    () => (statusFilter === 'ACTIVE' && !search.trim() && skip === 0 ? schemes.slice(0, limit) : schemes),
    [schemes, statusFilter, search, skip]
  );

  const stats = useMemo(() => {
    const active = schemes.filter((s) => String(s.status || '').toUpperCase() === 'ACTIVE').length;
    const inactive = schemes.length - active;
    const avgRate =
      schemes.length > 0
        ? (
            schemes.reduce((sum, s) => sum + (Number(s.interest_rate) || 0), 0) / schemes.length
          ).toFixed(2)
        : '0.00';
    return { total: schemes.length, active, inactive, avgRate };
  }, [schemes]);

  const buildPayload = (form) => {
    const minAmount = Number(form.min_loan_amount);
    const maxAmount = Number(form.max_loan_amount);
    if (!Number.isFinite(minAmount) || minAmount <= 0) {
      throw new Error('Minimum loan amount must be greater than zero.');
    }
    if (!Number.isFinite(maxAmount) || maxAmount < minAmount) {
      throw new Error('Maximum loan amount must be greater than or equal to the minimum.');
    }
    if (!form.interest_type) {
      throw new Error('Please select an interest type.');
    }
    if (!form.repayment_frequency) {
      throw new Error('Please select a repayment frequency.');
    }
    if (
      form.requires_land_details === '' ||
      form.requires_cultivation_details === '' ||
      form.requires_guarantor === '' ||
      form.requires_security === ''
    ) {
      throw new Error('Please select Yes or No for all eligibility requirement fields.');
    }
    return {
      scheme_name: String(form.scheme_name || '').trim(),
      description: cleanString(form.description),
      min_loan_amount: minAmount,
      max_loan_amount: maxAmount,
      interest_rate: Number(form.interest_rate),
      interest_type: form.interest_type,
      tenure_months: Number(form.tenure_months),
      repayment_frequency: form.repayment_frequency,
      processing_fee: form.processing_fee !== '' ? Number(form.processing_fee) : 0,
      requires_land_details: form.requires_land_details === 'true',
      requires_cultivation_details: form.requires_cultivation_details === 'true',
      requires_guarantor: form.requires_guarantor === 'true',
      requires_security: form.requires_security === 'true',
      security_description:
        form.requires_security === 'true' ? cleanString(form.security_description) : null,
      eligibility_criteria: cleanString(form.eligibility_criteria),
      required_documents: cleanString(form.required_documents),
    };
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    let payload;
    try {
      payload = buildPayload(createForm);
    } catch (err) {
      setFormError(err.message);
      return;
    }

    setSubmitting(true);
    try {
      await createAgricultureLoanScheme(payload);
      showToast('Agriculture loan scheme created successfully.');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadSchemes();
    } catch (err) {
      setFormError(err.message || 'Failed to create loan scheme.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (scheme) => {
    setFormError('');
    setEditRecord(scheme);
    setEditForm({
      scheme_name: scheme.scheme_name || '',
      description: scheme.description || '',
      min_loan_amount:
        scheme.min_loan_amount !== undefined && scheme.min_loan_amount !== null
          ? String(scheme.min_loan_amount)
          : '',
      max_loan_amount:
        scheme.max_loan_amount !== undefined && scheme.max_loan_amount !== null
          ? String(scheme.max_loan_amount)
          : '',
      interest_rate:
        scheme.interest_rate !== undefined && scheme.interest_rate !== null
          ? String(scheme.interest_rate)
          : '',
      interest_type: scheme.interest_type || '',
      tenure_months:
        scheme.tenure_months !== undefined && scheme.tenure_months !== null
          ? String(scheme.tenure_months)
          : '',
      repayment_frequency: scheme.repayment_frequency || '',
      processing_fee:
        scheme.processing_fee !== undefined && scheme.processing_fee !== null
          ? String(scheme.processing_fee)
          : '',
      requires_land_details: scheme.requires_land_details === false ? 'false' : 'true',
      requires_cultivation_details: scheme.requires_cultivation_details === false ? 'false' : 'true',
      requires_guarantor: scheme.requires_guarantor === true ? 'true' : 'false',
      requires_security: scheme.requires_security === true ? 'true' : 'false',
      security_description: scheme.security_description || '',
      eligibility_criteria: scheme.eligibility_criteria || '',
      required_documents: scheme.required_documents || '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editRecord) return;
    setFormError('');
    let payload;
    try {
      payload = buildPayload(editForm);
    } catch (err) {
      setFormError(err.message);
      return;
    }

    setSubmitting(true);
    try {
      await updateAgricultureLoanScheme(editRecord.id, payload);
      showToast('Agriculture loan scheme updated successfully.');
      setEditRecord(null);
      await loadSchemes();
    } catch (err) {
      setFormError(err.message || 'Failed to update loan scheme.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (scheme) => {
    setDetailModal({ data: scheme, loading: true });
    try {
      const fresh = await getAgricultureLoanScheme(scheme.id);
      setDetailModal({ data: fresh || scheme, loading: false });
    } catch (err) {
      showToast(err.message || 'Failed to load loan scheme details.', 'error');
      setDetailModal({ data: scheme, loading: false });
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusConfirm) return;
    setSubmitting(true);
    try {
      const updated = await updateAgricultureLoanSchemeStatus(
        statusConfirm.scheme.id,
        statusConfirm.nextStatus
      );
      showToast(
        `Loan scheme ${statusConfirm.nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'} successfully.`
      );
      if (detailModal && detailModal.data?.id === statusConfirm.scheme.id) {
        setDetailModal({
          data: updated || { ...detailModal.data, status: statusConfirm.nextStatus },
          loading: false,
        });
      }
      setStatusConfirm(null);
      await loadSchemes();
    } catch (err) {
      showToast(err.message || 'Failed to update loan scheme status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const disableNext =
    statusFilter === 'ACTIVE' && !search.trim() && skip === 0
      ? schemes.length <= limit
      : schemes.length < limit;

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_loan_schemes">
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
              <Landmark className="h-3.5 w-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Agriculture Loan Schemes
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Create, configure, activate, and manage agricultural loan schemes for farmers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadSchemes()}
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
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Listed Schemes
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Active
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-800">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Inactive
            </p>
            <p className="mt-1 text-2xl font-black text-amber-700">{stats.inactive}</p>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              Avg Interest Rate
            </p>
            <p className="mt-1 text-2xl font-black text-teal-800">{stats.avgRate}%</p>
          </div>
        </section>

        {/* Filter Bar + Create Button */}
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSkip(0);
                setSearch(e.target.value);
              }}
              placeholder="Search scheme name or code..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setSkip(0);
              setStatusFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
            className="ml-auto inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Loan Scheme</span>
          </button>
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

        {/* Table */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm border-collapse">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Code</th>
                  <th className="px-4 py-3.5">Scheme Name</th>
                  <th className="px-4 py-3.5">Loan Range</th>
                  <th className="px-4 py-3.5">Interest Rate</th>
                  <th className="px-4 py-3.5">Interest Type</th>
                  <th className="px-4 py-3.5">Tenure</th>
                  <th className="px-4 py-3.5">Repayment</th>
                  <th className="px-4 py-3.5 text-center">Details</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />
                      Loading loan schemes...
                    </td>
                  </tr>
                ) : visibleSchemes.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                      No agriculture loan schemes found. Click <strong>Create Loan Scheme</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  visibleSchemes.map((s) => (
                    <tr key={s.id} className="hover:bg-teal-50/20">
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                        {s.scheme_code || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {s.scheme_name}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {formatMoney(s.min_loan_amount)} – {formatMoney(s.max_loan_amount)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                        {s.interest_rate}%
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {formatInterestType(s.interest_type)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {s.tenure_months} months
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {formatRepaymentFrequency(s.repayment_frequency)}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void openDetail(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {(() => {
                          const isActive = String(s.status || '').toUpperCase() === 'ACTIVE';
                          return (
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isActive}
                                aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${s.scheme_name}`}
                                onClick={() =>
                                  setStatusConfirm({
                                    scheme: s,
                                    nextStatus: isActive ? 'INACTIVE' : 'ACTIVE',
                                  })
                                }
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                  isActive ? 'bg-emerald-500' : 'bg-slate-300'
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                                    isActive ? 'translate-x-5' : 'translate-x-0.5'
                                  }`}
                                />
                              </button>
                              <StatusBadge status={s.status} />
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing {visibleSchemes.length} record{visibleSchemes.length === 1 ? '' : 's'} (offset {skip})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={skip === 0}
                onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={disableNext}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CREATE MODAL */}
      {createOpen && (
        <ModalShell
          title="Create Loan Scheme"
          subtitle="Configure agriculture loan terms, repayment schedule, and eligibility rules."
          onClose={() => !submitting && setCreateOpen(false)}
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleCreate} className="space-y-5">
            <LoanSchemeFormFields form={createForm} setForm={setCreateForm} />
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Scheme</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* EDIT MODAL */}
      {editRecord && (
        <ModalShell
          title={`Edit Loan Scheme • ${editRecord.scheme_code || editRecord.scheme_name}`}
          subtitle="Update loan terms, fees, or eligibility requirements."
          onClose={() => !submitting && setEditRecord(null)}
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleEdit} className="space-y-5">
            <LoanSchemeFormFields form={editForm} setForm={setEditForm} />
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setEditRecord(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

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
                  Agricultural Loan Scheme
                </p>
                <h2 className="text-lg font-black text-slate-900">
                  {detailModal.data?.scheme_name}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={detailModal.data?.status} />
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
                Loading loan scheme details...
              </div>
            ) : (
              <div className="space-y-5 overflow-y-auto p-6">
                <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                    Scheme Summary
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Scheme Code', detailModal.data?.scheme_code, true, false],
                      ['Min Loan Amount', formatMoney(detailModal.data?.min_loan_amount), false, false],
                      ['Max Loan Amount', formatMoney(detailModal.data?.max_loan_amount), false, false],
                      ['Interest Rate', `${detailModal.data?.interest_rate ?? '—'}%`, false, false],
                      ['Interest Type', formatInterestType(detailModal.data?.interest_type), false, false],
                      ['Tenure', `${detailModal.data?.tenure_months ?? '—'} months`, false, false],
                      [
                        'Repayment Frequency',
                        formatRepaymentFrequency(detailModal.data?.repayment_frequency),
                        false,
                        false,
                      ],
                      ['Processing Fee', formatMoney(detailModal.data?.processing_fee), false, false],
                      ['Created At', formatDateTime(detailModal.data?.created_at), false, false],
                      ...(detailModal.data?.description
                        ? [['Description', detailModal.data.description, false, true]]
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

                <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-800">
                    Eligibility &amp; Requirements
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      ['Land Details Required', formatBool(detailModal.data?.requires_land_details), false],
                      [
                        'Cultivation Details Required',
                        formatBool(detailModal.data?.requires_cultivation_details),
                        false,
                      ],
                      ['Guarantor Required', formatBool(detailModal.data?.requires_guarantor), false],
                      ['Security Required', formatBool(detailModal.data?.requires_security), false],
                      ...(detailModal.data?.security_description
                        ? [['Security Description', detailModal.data.security_description, true]]
                        : []),
                      ...(detailModal.data?.eligibility_criteria
                        ? [['Eligibility Criteria', detailModal.data.eligibility_criteria, true]]
                        : []),
                      ...(detailModal.data?.required_documents
                        ? [['Required Documents', detailModal.data.required_documents, true]]
                        : []),
                      ['Updated At', formatDateTime(detailModal.data?.updated_at), false],
                    ].map(([label, val, fullWidth]) => (
                      <div
                        key={label}
                        className={`rounded-xl border border-sky-100 bg-sky-50/40 p-3 ${
                          fullWidth ? 'sm:col-span-2 lg:col-span-4' : ''
                        }`}
                      >
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          {label}
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}

            {!detailModal.loading && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                <p className="text-xs text-slate-500">
                  Current status: <span className="font-bold">{detailModal.data?.status}</span>
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const isActive =
                        String(detailModal.data?.status || '').toUpperCase() === 'ACTIVE';
                      setStatusConfirm({
                        scheme: detailModal.data,
                        nextStatus: isActive ? 'INACTIVE' : 'ACTIVE',
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer ${
                      String(detailModal.data?.status || '').toUpperCase() === 'ACTIVE'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>
                      {String(detailModal.data?.status || '').toUpperCase() === 'ACTIVE'
                        ? 'Deactivate'
                        : 'Activate'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM STATUS CHANGE MODAL */}
      {statusConfirm && (
        <ModalShell
          title={
            statusConfirm.nextStatus === 'ACTIVE'
              ? 'Activate Loan Scheme'
              : 'Deactivate Loan Scheme'
          }
          onClose={() => !submitting && setStatusConfirm(null)}
          maxWidth="max-w-md"
        >
          <p className="text-sm text-slate-600">
            Are you sure you want to{' '}
            {statusConfirm.nextStatus === 'ACTIVE' ? 'activate' : 'deactivate'}{' '}
            <span className="font-bold text-slate-900">
              {statusConfirm.scheme.scheme_name}
            </span>
            ?
          </p>
          <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStatusConfirm(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmStatusChange()}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer ${
                statusConfirm.nextStatus === 'ACTIVE'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {statusConfirm.nextStatus === 'ACTIVE' ? 'Confirm Activate' : 'Confirm Deactivate'}
              </span>
            </button>
          </div>
        </ModalShell>
      )}
    </DashboardLayout>
  );
}
