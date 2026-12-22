import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, Landmark, Loader2, Pencil, PlusCircle, Search, Trash2, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import cooperativeBankSavingsGrowth from '../../assets/Cooperative Bank Savings Growth.webp';
import mintFdMisGrowth from '../../assets/Mint FD & MIS Investment Growth.webp';
import mintInvestmentGrowthIllustration from '../../assets/Mint Investment Growth Illustration.png';
import modernCooperativeBankLoanIllustration from '../../assets/Modern Cooperative Bank Loan Illustration.webp';
import {
  createSuperAdminScheme,
  deactivateSuperAdminScheme,
  getSuperAdminSchemes,
  SUPER_ADMIN_SCHEME_TYPES,
  updateSuperAdminScheme,
  updateSuperAdminSchemeStatus,
} from '../../services/superadminSchemeApiService';

const SCHEME_FIELDS = {
  loan: [
    { name: 'name', label: 'Scheme name', required: true, placeholder: 'e.g. Personal Gold Loan' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'e.g. Short-term finance against pledged gold collateral.' },
    { name: 'min_amount', label: 'Minimum amount', type: 'number', required: true, min: 0, placeholder: 'e.g. 10,000' },
    { name: 'max_amount', label: 'Maximum amount', type: 'number', required: true, min: 0, placeholder: 'e.g. 500,000' },
    { name: 'annual_interest_rate', label: 'Annual interest rate (%)', type: 'number', required: true, min: 0, step: '0.01', placeholder: 'e.g. 10.5' },
    { name: 'interest_method', label: 'Interest method', type: 'select', required: true, placeholder: 'Choose an interest method', options: [['flat', 'Flat'], ['reducing_balance', 'Reducing balance']] },
    { name: 'min_tenure_months', label: 'Minimum tenure (months)', type: 'number', required: true, min: 1, step: 1, placeholder: 'e.g. 6' },
    { name: 'max_tenure_months', label: 'Maximum tenure (months)', type: 'number', required: true, min: 1, step: 1, placeholder: 'e.g. 36' },
    { name: 'repayment_frequency', label: 'Repayment frequency', type: 'select', required: true, placeholder: 'Choose a repayment frequency', options: [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']] },
    { name: 'processing_fee_type', label: 'Processing fee type', type: 'select', placeholder: 'Select a fee type', options: [['none', 'None'], ['fixed', 'Fixed'], ['percentage', 'Percentage']], defaultValue: 'none' },
    { name: 'processing_fee_value', label: 'Processing fee value', type: 'number', min: 0, placeholder: 'e.g. 1,000', emptyValue: 0 },
    { name: 'guarantor_required', label: 'Guarantor required', type: 'checkbox', defaultValue: false },
    { name: 'collateral_required', label: 'Collateral required', type: 'checkbox', defaultValue: false },
  ],
  investment: [
    { name: 'name', label: 'Scheme name', required: true, placeholder: 'e.g. Monthly Growth Plan' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'e.g. Recurring contributions with monthly compounding.' },
    { name: 'daily_amount', label: 'Daily contribution', type: 'number', required: true, min: 0, placeholder: 'e.g. 100' },
    { name: 'weekly_amount', label: 'Weekly contribution', type: 'number', required: true, min: 0, placeholder: 'e.g. 500' },
    { name: 'monthly_amount', label: 'Monthly contribution', type: 'number', required: true, min: 0, placeholder: 'e.g. 2,000' },
    { name: 'term_months', label: 'Term (months)', type: 'number', required: true, min: 1, step: 1, placeholder: 'e.g. 12' },
    { name: 'annual_interest_rate', label: 'Annual interest rate (%)', type: 'number', required: true, min: 0, step: '0.01', placeholder: 'e.g. 8.5' },
    { name: 'interest_method', label: 'Interest method', type: 'select', required: true, placeholder: 'Choose an interest method', options: [['simple', 'Simple'], ['compound_monthly', 'Compounded monthly']] },
    { name: 'early_withdrawal_allowed', label: 'Early withdrawal allowed', type: 'checkbox', defaultValue: false },
    { name: 'early_withdrawal_penalty_percent', label: 'Early withdrawal penalty (%)', type: 'number', min: 0, placeholder: 'e.g. 2', emptyValue: 0 },
  ],
  deposit: [
    { name: 'name', label: 'Scheme name', required: true, placeholder: 'e.g. 12-Month Fixed Deposit' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'e.g. Fixed-term deposit with monthly compounding and early withdrawal terms.' },
    { name: 'min_amount', label: 'Minimum deposit', type: 'number', required: true, min: 0, placeholder: 'e.g. 10,000' },
    { name: 'max_amount', label: 'Maximum deposit', type: 'number', required: true, min: 0, placeholder: 'e.g. 1,000,000' },
    { name: 'term_months', label: 'Term (months)', type: 'number', required: true, min: 1, step: 1, placeholder: 'e.g. 12' },
    { name: 'annual_interest_rate', label: 'Annual interest rate (%)', type: 'number', required: true, min: 0, step: '0.01', placeholder: 'e.g. 7.25' },
    { name: 'interest_method', label: 'Interest method', type: 'select', required: true, placeholder: 'Choose an interest method', options: [['simple', 'Simple'], ['compound_monthly', 'Compounded monthly']] },
    { name: 'interest_payout_frequency', label: 'Interest payout frequency', type: 'select', required: true, placeholder: 'Select...', options: [['maturity', 'At maturity'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly']] },
    { name: 'early_withdrawal_allowed', label: 'Early withdrawal allowed', type: 'select', valueType: 'boolean', required: true, placeholder: 'Select...', options: [['true', 'Yes'], ['false', 'No']] },
    { name: 'early_withdrawal_penalty_percent', label: 'Early withdrawal penalty (%)', type: 'number', min: 0, placeholder: 'e.g. 1.5', emptyValue: 0 },
    { name: 'auto_renewal_allowed', label: 'Auto renewal allowed', type: 'select', valueType: 'boolean', required: true, placeholder: 'Select...', options: [['true', 'Yes'], ['false', 'No']] },
    { name: 'loan_against_deposit_allowed', label: 'Loan against deposit allowed', type: 'select', valueType: 'boolean', required: true, placeholder: 'Select...', options: [['true', 'Yes'], ['false', 'No']] },
    { name: 'nominee_facility', label: 'Nominee facility', type: 'select', valueType: 'boolean', required: true, placeholder: 'Select...', options: [['true', 'Yes'], ['false', 'No']] },
  ],
  savings: [
    { name: 'name', label: 'Scheme name', required: true, placeholder: 'e.g. Regular Member Savings' },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'e.g. Flexible savings account with quarterly interest credit.' },
    { name: 'min_opening_balance', label: 'Minimum opening balance', type: 'number', required: true, min: 0, placeholder: 'e.g. 1,000' },
    { name: 'minimum_maintained_balance', label: 'Minimum maintained balance', type: 'number', required: true, min: 0, placeholder: 'e.g. 500' },
    { name: 'annual_interest_rate', label: 'Annual interest rate (%)', type: 'number', required: true, min: 0, step: '0.01', placeholder: 'e.g. 3.5' },
  ],
};

const TABLE_SUMMARY_FIELDS = {
  loan: [
    { label: 'Loan Amount Range', fields: ['min_amount', 'max_amount'] },
    { label: 'Annual Interest Rate', fields: ['annual_interest_rate'] },
    { label: 'Tenure Range', fields: ['min_tenure_months', 'max_tenure_months'] },
  ],
  investment: [
    { label: 'Monthly Contribution', fields: ['monthly_amount'] },
    { label: 'Annual Interest Rate', fields: ['annual_interest_rate'] },
    { label: 'Term', fields: ['term_months'] },
  ],
  deposit: [
    { label: 'Deposit Range', fields: ['min_amount', 'max_amount'] },
    { label: 'Annual Interest Rate', fields: ['annual_interest_rate'] },
    { label: 'Term', fields: ['term_months'] },
  ],
  savings: [
    { label: 'Opening Balance', fields: ['min_opening_balance'] },
    { label: 'Maintained Balance', fields: ['minimum_maintained_balance'] },
    { label: 'Annual Interest Rate', fields: ['annual_interest_rate'] },
  ],
};

const DEFAULT_USER = { name: 'Super Admin', role: 'Super Admin', avatarText: 'SA' };
const EMPTY_SCHEMES = [];

function getFormDefaults(fields) {
  return Object.fromEntries(fields.map((field) => [
    field.name,
    field.defaultValue ?? (field.type === 'checkbox' ? false : ''),
  ]));
}

function getInitialForm(fields, scheme) {
  const defaults = getFormDefaults(fields);
  if (!scheme) return defaults;
  return Object.fromEntries(fields.map((field) => [
    field.name,
    scheme[field.name] ?? defaults[field.name],
  ]));
}

function toApiPayload(fields, form) {
  return Object.fromEntries(fields.map((field) => {
    const value = form[field.name];
    if (field.type === 'number') return [field.name, value === '' ? (field.emptyValue ?? null) : Number(value)];
    if (field.valueType === 'boolean') return [field.name, value === true || value === 'true'];
    if (field.type === 'checkbox') return [field.name, Boolean(value)];
    return [field.name, value === '' ? null : value];
  }));
}

function getSchemeCode(scheme) {
  return scheme.code || scheme.scheme_code || scheme.id;
}

function isSchemeActive(scheme) {
  return scheme.status ? scheme.status === 'active' : scheme.is_active !== false;
}

function formatCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount)
    : String(value);
}

function formatSchemeValue(field, scheme) {
  const value = scheme[field.name];
  if (value === undefined || value === null || value === '') return '—';
  if (field.valueType === 'boolean') return value === true || value === 'true' ? 'Yes' : 'No';
  if (field.type === 'checkbox') return value ? 'Yes' : 'No';
  if (field.name === 'processing_fee_value') {
    if (scheme.processing_fee_type === 'none') return '—';
    return scheme.processing_fee_type === 'percentage' ? `${value}%` : formatCurrency(value);
  }
  if (field.name.includes('amount') || field.name.includes('balance')) return formatCurrency(value);
  if (field.name.includes('interest_rate') || field.name.includes('penalty_percent')) return `${value}%`;
  if (field.name.includes('months')) return `${value} months`;
  const option = field.options?.find(([optionValue]) => optionValue === value);
  return option?.[1] || String(value).replace(/_/g, ' ');
}

function formatSummaryValue(summaryField, scheme, fields) {
  const values = summaryField.fields
    .map((name) => {
      const field = fields.find((candidate) => candidate.name === name);
      const value = scheme[name];
      return field && value !== undefined && value !== null && value !== ''
        ? formatSchemeValue(field, scheme)
        : null;
    })
    .filter(Boolean);
  return values.length ? values.join(' - ') : '—';
}

export default function SuperAdminSchemeCatalogue({ type: fallbackType = 'loan' }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type') || fallbackType;
  const type = SUPER_ADMIN_SCHEME_TYPES[requestedType] ? requestedType : 'loan';
  const activeTab = pathname === '/super-admin/schemes' ? 'schemes' : `${type}_schemes`;
  const config = SUPER_ADMIN_SCHEME_TYPES[type];
  const fields = SCHEME_FIELDS[type];
  const schemeLabel = config?.label || 'schemes';
  const [schemesByType, setSchemesByType] = useState({});
  const [loadedTypes, setLoadedTypes] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingType, setLoadingType] = useState(type);
  const [saving, setSaving] = useState(false);
  const [actionCode, setActionCode] = useState(null);
  const [errorsByType, setErrorsByType] = useState({});
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formModal, setFormModal] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [form, setForm] = useState(() => getFormDefaults(fields || []));
  const schemes = schemesByType[type] || EMPTY_SCHEMES;
  const error = errorsByType[type] || '';
  const isLoading = !loadedTypes[type] || (loading && loadingType === type);
  const summaryFields = TABLE_SUMMARY_FIELDS[type] || TABLE_SUMMARY_FIELDS.loan;

  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('superadmin_user') || 'null');
    } catch {
      return null;
    }
  }, []);
  const user = storedUser
    ? { ...DEFAULT_USER, ...storedUser, role: 'Super Admin', avatarText: 'SA' }
    : DEFAULT_USER;

  const loadSchemes = async () => {
    setLoading(true);
    setLoadingType(type);
    setErrorsByType((previous) => ({ ...previous, [type]: '' }));
    try {
      const data = await getSuperAdminSchemes(type);
      setSchemesByType((previous) => ({ ...previous, [type]: data }));
    } catch (requestError) {
      setErrorsByType((previous) => ({ ...previous, [type]: requestError.message || `Unable to load ${config.label.toLowerCase()}.` }));
    } finally {
      setLoadedTypes((previous) => ({ ...previous, [type]: true }));
      setLoading(false);
    }
  };

  useEffect(() => {
    let isCurrent = true;
    getSuperAdminSchemes(type)
      .then((data) => {
        if (isCurrent) setSchemesByType((previous) => ({ ...previous, [type]: data }));
      })
      .catch((requestError) => {
        if (isCurrent) setErrorsByType((previous) => ({ ...previous, [type]: requestError.message || `Unable to load ${schemeLabel.toLowerCase()}.` }));
      })
      .finally(() => {
        if (isCurrent) setLoadedTypes((previous) => ({ ...previous, [type]: true }));
      });
    return () => {
      isCurrent = false;
    };
  }, [type, schemeLabel]);

  const filteredSchemes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return schemes.filter((scheme) => {
      const matchesSearch = !query || [scheme.name, scheme.code, scheme.description]
        .some((value) => String(value || '').toLowerCase().includes(query));
      const active = isSchemeActive(scheme);
      return matchesSearch && (statusFilter === 'all' || (statusFilter === 'active' ? active : !active));
    });
  }, [schemes, search, statusFilter]);

  const showToast = (message, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => setToast(null), 4000);
  };

  const openForm = (mode, scheme = null) => {
    setForm(getInitialForm(fields, scheme));
    setFormModal({ mode, scheme });
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = toApiPayload(fields, form);
      if (formModal.mode === 'edit') {
        await updateSuperAdminScheme(type, getSchemeCode(formModal.scheme), payload);
      } else {
        await createSuperAdminScheme(type, payload);
      }
      setFormModal(null);
      showToast(`${config.label.slice(0, -1)} ${formModal.mode === 'create' ? 'created' : 'updated'} successfully.`);
      await loadSchemes();
    } catch (requestError) {
      showToast(requestError.message || 'Unable to save the scheme.', true);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (scheme) => {
    const code = getSchemeCode(scheme);
    const nextActive = !isSchemeActive(scheme);
    setActionCode(code);
    try {
      await updateSuperAdminSchemeStatus(type, code, nextActive);
      showToast(`"${scheme.name}" is now ${nextActive ? 'active' : 'inactive'}.`);
      await loadSchemes();
    } catch (requestError) {
      showToast(requestError.message || 'Unable to update scheme status.', true);
    } finally {
      setActionCode(null);
    }
  };

  const deactivateScheme = async () => {
    if (!deleteModal) return;
    const code = getSchemeCode(deleteModal);
    setActionCode(code);
    try {
      await deactivateSuperAdminScheme(type, code);
      setDeleteModal(null);
      showToast(`"${deleteModal.name}" was deactivated.`);
      await loadSchemes();
    } catch (requestError) {
      showToast(requestError.message || 'Unable to deactivate the scheme.', true);
    } finally {
      setActionCode(null);
    }
  };

  if (!config || !fields) return null;

  return (
    <DashboardLayout role="super_admin" user={user} activeTab={activeTab}>
      <div className="space-y-6 animate-fadeIn pb-12">
        <nav aria-label="Scheme categories" role="tablist" className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2">
          {Object.entries(SUPER_ADMIN_SCHEME_TYPES).map(([schemeType, schemeConfig]) => (
            <button
              key={schemeType}
              type="button"
              role="tab"
              disabled={saving}
              aria-selected={type === schemeType}
              onClick={() => {
                setFormModal(null);
                setDetailModal(null);
                setDeleteModal(null);
                setSearch('');
                setStatusFilter('all');
                navigate(`/super-admin/schemes?type=${schemeType}`);
              }}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${type === schemeType ? 'bg-[#00a99d] text-white shadow-sm' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'}`}
            >
              {schemeConfig.label}
            </button>
          ))}
        </nav>
        <StaffPageBanner
          portalLabel="Super Admin Portal"
          moduleLabel="Product Configuration"
          moduleIcon={Landmark}
          title={config.label}
          description="Create and maintain scheme terms, eligibility settings, and operational status."
          chips={[
            { icon: Landmark, label: 'Total Schemes', value: isLoading ? '...' : schemes.length, mono: true },
            { icon: CheckCircle2, label: 'Active', value: isLoading ? '...' : schemes.filter(isSchemeActive).length, mono: true },
            { icon: AlertCircle, label: 'Inactive', value: isLoading ? '...' : schemes.filter((scheme) => !isSchemeActive(scheme)).length, mono: true },
          ]}
          imageSrc={
            type === 'savings'
              ? cooperativeBankSavingsGrowth
              : type === 'deposit'
                ? mintFdMisGrowth
                : type === 'investment'
                  ? mintInvestmentGrowthIllustration
                  : type === 'loan'
                    ? modernCooperativeBankLoanIllustration
                    : null
          }
          imageAlt={
            type === 'savings'
              ? 'Cooperative Bank Savings Growth'
              : type === 'deposit'
                ? 'Mint FD & MIS Investment Growth'
                : type === 'investment'
                  ? 'Mint Investment Growth Illustration'
                  : type === 'loan'
                    ? 'Modern Cooperative Bank Loan Illustration'
                    : ''
          }
        />

        {toast && (
          <div className={`fixed right-6 top-6 z-[70] flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-xl ${toast.isError ? 'bg-rose-600' : 'bg-slate-900'}`}>
            {toast.isError ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {toast.message}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase text-slate-400">Total schemes</p><p className="mt-1 text-2xl font-black text-slate-900">{schemes.length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase text-emerald-600">Active</p><p className="mt-1 text-2xl font-black text-emerald-700">{schemes.filter(isSchemeActive).length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase text-amber-600">Inactive</p><p className="mt-1 text-2xl font-black text-amber-700">{schemes.filter((scheme) => !isSchemeActive(scheme)).length}</p></div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by scheme name or code..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-teal-500" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
              <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
            <button
              type="button"
              onClick={() => openForm('create')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00b4a7] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#009b90]"
            >
              <PlusCircle className="h-4 w-4" /> Create Scheme
            </button>
          </div>
        </section>

        {error && (
          <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
            <button type="button" onClick={loadSchemes} className="font-bold underline">Retry</button>
          </div>
        )}

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] table-fixed border-separate border-spacing-0 text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-[24%] border-b border-r border-slate-200 px-5 py-4">Scheme</th>
                  {summaryFields.map((field) => (
                    <th key={field.label} className="w-[14%] border-b border-r border-slate-200 px-4 py-4">
                      {field.label}
                    </th>
                  ))}
                  <th className="w-[13%] border-b border-r border-slate-200 px-4 py-4">Status</th>
                  <th className="w-[21%] border-b border-slate-200 px-4 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {isLoading ? (
                  <tr><td colSpan={summaryFields.length + 3} className="py-14 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />Loading schemes...</td></tr>
                ) : filteredSchemes.length === 0 ? (
                  <tr><td colSpan={summaryFields.length + 3} className="py-14 text-center text-slate-500">{error ? 'Unable to display schemes.' : 'No schemes match your filters.'}</td></tr>
                ) : filteredSchemes.map((scheme) => {
                  const code = getSchemeCode(scheme);
                  const active = isSchemeActive(scheme);
                  const busy = actionCode === code;
                  return (
                    <tr key={code} className="hover:bg-slate-50/70">
                      <td className="border-b border-r border-slate-200 px-5 py-4">
                        <p className="font-bold text-slate-800">{scheme.name || 'Unnamed scheme'}</p>
                        <p className="mt-1 font-mono text-xs text-slate-500">
                          Code: {scheme.code || scheme.scheme_code || '—'}
                        </p>
                      </td>
                      {summaryFields.map((field) => (
                        <td
                          key={field.label}
                          className="border-b border-r border-slate-200 px-4 py-4 text-sm text-slate-700"
                        >
                          {formatSummaryValue(field, scheme, fields)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={`${active ? 'Deactivate' : 'Activate'} ${scheme.name}`}
                          title={active ? 'Deactivate scheme' : 'Activate scheme'}
                          disabled={busy}
                          onClick={() => toggleStatus(scheme)}
                          className="inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <span className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${active ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </span>
                          <span className={`text-[11px] font-bold ${active ? 'text-emerald-700' : 'text-slate-500'}`}>{active ? 'Active' : 'Inactive'}</span>
                          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                        </button>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailModal({ scheme, type })}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> View details
                          </button>
                          <button type="button" disabled={busy} onClick={() => openForm('edit', scheme)} title="Edit scheme" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"><Pencil className="h-4 w-4" /></button>
                          <button type="button" disabled={busy} onClick={() => setDeleteModal(scheme)} title="Deactivate scheme" className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {detailModal?.type === type && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => event.target === event.currentTarget && setDetailModal(null)}>
          <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <header className="mb-5 flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">{config.label.slice(0, -1)} details</p>
                <h2 className="mt-1 text-xl font-black text-slate-900">{detailModal.scheme.name}</h2>
                <p className="mt-1 font-mono text-xs text-slate-500">Code: {detailModal.scheme.code || '—'} · ID: {detailModal.scheme.id ?? '—'}</p>
              </div>
              <button type="button" onClick={() => setDetailModal(null)} aria-label="Close details" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </header>
            <div className="mb-4">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${isSchemeActive(detailModal.scheme) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                {isSchemeActive(detailModal.scheme) ? 'Active' : 'Inactive'}
              </span>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.name} className={`rounded-xl border border-slate-100 bg-slate-50 p-3.5 ${field.name === 'description' ? 'sm:col-span-2' : ''}`}>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{field.label}</dt>
                  <dd className={`mt-1.5 text-sm font-medium text-slate-800 ${field.name === 'description' ? 'whitespace-pre-wrap break-words' : ''}`}>
                    {formatSchemeValue(field, detailModal.scheme)}
                  </dd>
                </div>
              ))}
            </dl>
            <footer className="mt-6 flex justify-end border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setDetailModal(null)} className="rounded-xl bg-[#00a99d] px-5 py-2.5 text-sm font-bold text-white">Close</button>
            </footer>
          </section>
        </div>
      )}

      {formModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => event.target === event.currentTarget && !saving && setFormModal(null)}>
          <form onSubmit={submitForm} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <div><h2 className="text-xl font-black text-slate-900">{formModal.mode === 'create' ? 'Create' : 'Edit'} {config.label.slice(0, -1)}</h2><p className="mt-1 text-sm text-slate-500">Enter the terms for this scheme.</p></div>
              <button type="button" disabled={saving} onClick={() => setFormModal(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field.name} className={`text-xs font-bold text-slate-600 ${field.type === 'textarea' ? 'sm:col-span-2' : ''} ${field.type === 'checkbox' ? 'flex items-center gap-3 rounded-xl border border-slate-200 p-3' : ''}`}>
                  {field.type === 'checkbox' ? (
                    <>
                      <input type="checkbox" checked={Boolean(form[field.name])} onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.checked }))} className="h-4 w-4 accent-teal-600" />
                      {field.label}
                    </>
                  ) : (
                    <>
                      {field.label}{field.required ? ' *' : ''}
                      {field.type === 'select' ? (
                        <select required={field.required} value={field.valueType === 'boolean' ? String(form[field.name]) : form[field.name] ?? ''} onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: field.valueType === 'boolean' ? event.target.value === 'true' : event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800">
                          <option value="">{field.placeholder || 'Select...'}</option>{field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea placeholder={field.placeholder} value={form[field.name] ?? ''} onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))} rows="3" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800" />
                      ) : (
                        <input type={field.type || 'text'} required={field.required} min={field.min} step={field.step} placeholder={field.placeholder} value={form[field.name] ?? ''} onChange={(event) => setForm((prev) => ({ ...prev, [field.name]: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-800" />
                      )}
                    </>
                  )}
                </label>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" disabled={saving} onClick={() => setFormModal(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-[#00a99d] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? 'Saving...' : formModal.mode === 'create' ? 'Create scheme' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      )}

      {deleteModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><AlertCircle className="h-6 w-6" /></div>
            <h2 className="text-lg font-black text-slate-900">Deactivate this scheme?</h2>
            <p className="mt-2 text-sm text-slate-600">“{deleteModal.name}” will no longer be available for new accounts. Existing records will remain unchanged.</p>
            <div className="mt-6 flex justify-center gap-2">
              <button type="button" disabled={Boolean(actionCode)} onClick={() => setDeleteModal(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Cancel</button>
              <button type="button" disabled={Boolean(actionCode)} onClick={deactivateScheme} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{actionCode ? 'Working...' : 'Deactivate scheme'}</button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
