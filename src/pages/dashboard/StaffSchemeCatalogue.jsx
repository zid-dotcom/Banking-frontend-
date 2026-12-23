import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Coins,
  Eye,
  Landmark,
  Loader2,
  PiggyBank,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import cooperativeBankSavingsGrowth from '../../assets/Cooperative Bank Savings Growth.webp';
import mintFdMisGrowth from '../../assets/Mint FD & MIS Investment Growth.webp';
import mintInvestmentGrowthIllustration from '../../assets/Mint Investment Growth Illustration.png';
import modernCooperativeBankLoanIllustration from '../../assets/Modern Cooperative Bank Loan Illustration.webp';
import StaffSchemeApplicationModal from '../../components/dashboard/StaffSchemeApplicationModal';
import { getStaffSchemes, STAFF_SCHEME_TYPES } from '../../services/staffSchemeApiService';

const EMPTY_SCHEMES = [];
const SCHEME_FIELD_LABELS = {
  min_amount: 'Minimum Amount',
  max_amount: 'Maximum Amount',
  min_opening_balance: 'Minimum Opening Balance',
  minimum_maintained_balance: 'Minimum Maintained Balance',
  annual_interest_rate: 'Annual Interest Rate (%)',
  interest_method: 'Interest Calculation',
  term_months: 'Term (Months)',
  min_tenure_months: 'Minimum Tenure (Months)',
  max_tenure_months: 'Maximum Tenure (Months)',
  daily_amount: 'Daily Contribution',
  weekly_amount: 'Weekly Contribution',
  monthly_amount: 'Monthly Contribution',
  early_withdrawal_allowed: 'Early Withdrawal',
  early_withdrawal_penalty_percent: 'Early Withdrawal Penalty (%)',
  interest_payout_frequency: 'Interest Payout Frequency',
  auto_renewal_allowed: 'Auto Renewal Allowed',
  loan_against_deposit_allowed: 'Loan Against Deposit Allowed',
  nominee_facility: 'Nominee Facility',
  processing_fee_type: 'Processing Fee Type',
  processing_fee_value: 'Processing Fee',
  repayment_frequency: 'Repayment Frequency',
};
const TYPE_BY_PATH = Object.fromEntries(
  Object.entries(STAFF_SCHEME_TYPES).map(([type, config]) => [config.path, type]),
);
const SCHEME_TYPE_ICONS = {
  loan: Landmark,
  investment: TrendingUp,
  fd: Coins,
  savings: PiggyBank,
};
const SUMMARY_FIELDS = {
  loan: [
    { label: 'Interest Rate', keys: ['annual_interest_rate', 'interest_rate'] },
    { label: 'Loan Amount', keys: ['min_amount', 'min_loan_amount', 'minimum_loan_amount', 'loan_amount', 'max_amount'] },
    { label: 'Repayment / Term', keys: ['repayment_frequency', 'term_months', 'min_tenure_months'] },
  ],
  investment: [
    { label: 'Interest Rate', keys: ['annual_interest_rate', 'interest_rate'] },
    {
      label: 'Contribution',
      keys: ['monthly_contribution', 'monthly_amount', 'weekly_contribution', 'weekly_amount', 'daily_contribution', 'daily_amount'],
    },
    { label: 'Term', keys: ['term_months', 'min_tenure_months', 'max_tenure_months'] },
  ],
  fd: [
    { label: 'Interest Rate', keys: ['annual_interest_rate', 'interest_rate'] },
    {
      label: 'Minimum Deposit',
      keys: ['minimum_fd_mis_amount', 'min_deposit_amount', 'min_amount', 'min_opening_balance'],
    },
    { label: 'Term', keys: ['term_months', 'min_tenure_months'] },
    { label: 'Payout Frequency', keys: ['interest_payout_frequency', 'payout_frequency'] },
  ],
  savings: [
    { label: 'Interest Rate', keys: ['annual_interest_rate', 'interest_rate'] },
    { label: 'Opening Balance', keys: ['min_opening_balance', 'minimum_opening_balance', 'min_amount'] },
    { label: 'Maintained Balance', keys: ['minimum_maintained_balance', 'min_maintained_balance'] },
  ],
};

function flattenScheme(scheme, parentKey = '', result = {}) {
  Object.entries(scheme || {}).forEach(([key, value]) => {
    const columnKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenScheme(value, columnKey, result);
    } else {
      result[columnKey] = value;
    }
  });
  return result;
}

function formatColumnLabel(key) {
  const fieldName = key.split('.').pop();
  if (SCHEME_FIELD_LABELS[fieldName]) {
    return key.includes('.') ? `${key.slice(0, key.lastIndexOf('.') + 1).replace(/[_-]+/g, ' ')}${SCHEME_FIELD_LABELS[fieldName]}` : SCHEME_FIELD_LABELS[fieldName];
  }
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : String(value);
}

function formatValue(value, key, scheme) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value, null, 2)
      : value.join(', ');
  }
  if ((key.endsWith('_at') || key.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  const fieldName = key.split('.').pop().toLowerCase();
  const numericValue = Number(value);
  if (Number.isFinite(numericValue)) {
    if (fieldName.endsWith('_percent') || fieldName.includes('interest_rate')) return `${numericValue}%`;
    if (fieldName.includes('month')) return `${numericValue} months`;
    if (
      fieldName.includes('amount')
      || fieldName.includes('balance')
      || fieldName.includes('contribution')
      || (fieldName === 'processing_fee_value' && scheme?.processing_fee_type !== 'none')
    ) {
      if (fieldName === 'processing_fee_value' && scheme?.processing_fee_type === 'percentage') {
        return `${numericValue}%`;
      }
      return formatCurrency(numericValue);
    }
  }
  if (typeof value === 'string' && /^[a-z0-9]+(?:_[a-z0-9]+)+$/i.test(value)) {
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  return String(value);
}

function isSchemeActive(scheme) {
  if (scheme.status !== undefined && scheme.status !== null && scheme.status !== '') {
    return String(scheme.status).toLowerCase() === 'active';
  }
  return scheme.is_active !== false;
}

function getSchemeCode(scheme) {
  return scheme.code || scheme.scheme_code || scheme.id;
}

function getSummaryValue(scheme, field) {
  const key = field.keys.find((candidate) => (
    scheme[candidate] !== null && scheme[candidate] !== undefined && scheme[candidate] !== ''
  ));
  return key ? formatValue(scheme[key], key, scheme) : '—';
}

export default function StaffSchemeCatalogue({ type: routeType, portal = 'staff' } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const type = routeType || TYPE_BY_PATH[location.pathname] || 'loan';
  const config = STAFF_SCHEME_TYPES[type];
  const [user] = useState(() => {
    try {
      const storedUser = portal === 'branch_manager'
        ? localStorage.getItem('branch_user')
          || localStorage.getItem('branch_manager_user')
          || localStorage.getItem('staff_user')
        : localStorage.getItem('staff_user');
      return JSON.parse(storedUser || '{}');
    } catch {
      return {};
    }
  });
  const [schemes, setSchemes] = useState(EMPTY_SCHEMES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [applicationScheme, setApplicationScheme] = useState(null);
  const [detailsScheme, setDetailsScheme] = useState(null);
  const roleStr = [
    user?.staff_role?.name,
    user?.role_name,
    user?.account_role,
    user?.role,
    user?.staff_role_name,
    user?.role_code,
    user?.staff_role?.code,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const isCollectionAgent =
    portal === 'staff' &&
    (roleStr.includes('collection') || (roleStr.includes('agent') && !roleStr.includes('customer')));
  const supportsApplications =
    isCollectionAgent && (type === 'savings' || type === 'fd' || type === 'investment');
  const displayedSchemes = useMemo(
    () => type === 'fd' ? schemes.filter(isSchemeActive) : schemes,
    [schemes, type],
  );
  const summaryFields = SUMMARY_FIELDS[type] || SUMMARY_FIELDS.loan;
  const flatSchemes = useMemo(() => displayedSchemes.map((scheme) => flattenScheme(scheme)), [displayedSchemes]);
  const detailFields = useMemo(
    () => Object.entries(flattenScheme(detailsScheme)).filter(([, value]) => (
      value !== null && value !== undefined && value !== ''
    )),
    [detailsScheme],
  );
  const filteredSchemes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return displayedSchemes.filter((scheme, index) => {
      const matchesSearch = !query
        || Object.values(flatSchemes[index]).some((value) => String(value ?? '').toLowerCase().includes(query));
      const active = isSchemeActive(scheme);
      return matchesSearch && (
        statusFilter === 'all'
        || (statusFilter === 'active' && active)
        || (statusFilter === 'inactive' && !active)
      );
    });
  }, [displayedSchemes, flatSchemes, search, statusFilter]);

  const fetchSchemes = useCallback(() => getStaffSchemes(type), [type]);

  const loadSchemes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSchemes(await fetchSchemes());
    } catch (requestError) {
      setError(requestError.message || `Unable to load ${config.label.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [config.label, fetchSchemes]);

  useEffect(() => {
    let active = true;
    fetchSchemes()
      .then((data) => {
        if (active) {
          setSchemes(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || `Unable to load ${config.label.toLowerCase()}.`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config.label, fetchSchemes]);

  if (!config) return null;

  const isCatalogueRoute = location.pathname === '/staff/schemes'
    || (portal === 'branch_manager' && location.pathname === '/branch-manager/schemes');
  const activeTab = isCatalogueRoute ? 'schemes' : `${type === 'fd' ? 'fd_mis' : type}_schemes`;
  const getSchemeRoute = (schemeType) => (
    portal === 'branch_manager'
      ? {
          loan: '/branch-manager/loan-schemes',
          investment: '/branch-manager/investment-schemes',
          fd: '/branch-manager/fd-mis-schemes',
          savings: '/branch-manager/savings-schemes',
        }[schemeType]
      : STAFF_SCHEME_TYPES[schemeType].path
  );

  return (
    <DashboardLayout role={portal === 'branch_manager' ? 'branch_manager' : 'staff'} user={user} activeTab={activeTab}>
      <div className="space-y-6 pb-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
          <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Browse scheme types
          </p>
          <nav
            aria-label="Scheme categories"
            role="tablist"
            className="flex gap-2 overflow-x-auto"
          >
            {Object.entries(STAFF_SCHEME_TYPES).map(([schemeType, schemeConfig]) => {
              const SchemeIcon = SCHEME_TYPE_ICONS[schemeType];
              return (
                <button
                  key={schemeType}
                  type="button"
                  role="tab"
                  aria-selected={type === schemeType}
                  onClick={() => navigate(getSchemeRoute(schemeType))}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                    type === schemeType
                      ? 'bg-[#00a99d] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  <SchemeIcon className="h-4 w-4" />
                  {schemeConfig.label}
                </button>
              );
            })}
          </nav>
        </section>

        <StaffPageBanner
          portalLabel={portal === 'branch_manager' ? 'Branch Manager Portal' : 'Staff Portal'}
          moduleLabel="Scheme Catalogue"
          moduleIcon={Landmark}
          title={config.label}
          description={
            portal === 'branch_manager'
              ? 'View society scheme parameters and apply for member accounts using the latest catalogue.'
              : 'View active society scheme details, interest rates, and eligibility criteria.'
          }
          chips={[
            { icon: Landmark, label: 'Total Schemes', value: loading ? '...' : displayedSchemes.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={
            type === 'savings'
              ? cooperativeBankSavingsGrowth
              : type === 'fd'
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
              : type === 'fd'
                ? 'Mint FD & MIS Investment Growth'
                : type === 'investment'
                  ? 'Mint Investment Growth Illustration'
                  : type === 'loan'
                    ? 'Modern Cooperative Bank Loan Illustration'
                    : ''
          }
        />

        <section className={`grid gap-4 ${type === 'fd' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase text-slate-400">Total schemes</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{displayedSchemes.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase text-emerald-600">Active</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{displayedSchemes.filter(isSchemeActive).length}</p>
          </div>
          {type !== 'fd' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase text-amber-600">Inactive</p>
              <p className="mt-1 text-2xl font-black text-amber-700">{displayedSchemes.filter((scheme) => !isSchemeActive(scheme)).length}</p>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by scheme name or code..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-teal-500"
            />
          </div>
          {type !== 'fd' && (
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          )}
        </section>

        {error && (
          <div role="alert" className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
            <button type="button" onClick={() => loadSchemes()} className="font-bold underline">Retry</button>
          </div>
        )}

        <section className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
          <div>
            <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-0 text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-[22%] border-b border-r border-slate-200 px-5 py-4">Scheme</th>
                  {summaryFields.map((field) => (
                    <th key={field.label} className="w-[15%] border-b border-r border-slate-200 px-4 py-4">
                      {field.label}
                    </th>
                  ))}
                  <th className="w-[12%] border-b border-r border-slate-200 px-4 py-4">Status</th>
                  <th className="w-[20%] border-b border-slate-200 px-4 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={summaryFields.length + 3} className="py-14 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" /> Loading schemes...
                    </td>
                  </tr>
                ) : filteredSchemes.length === 0 ? (
                  <tr>
                    <td colSpan={summaryFields.length + 3} className="py-14 text-center text-slate-500">
                      {error ? 'Unable to display schemes.' : 'No schemes match your filters.'}
                    </td>
                  </tr>
                ) : filteredSchemes.map((scheme, index) => {
                  const code = getSchemeCode(scheme) || `${type}-scheme-${index}`;
                  const active = isSchemeActive(scheme);
                  return (
                    <tr key={code} className="hover:bg-slate-50/70">
                      <td className="border-b border-r border-slate-200 px-5 py-4">
                        <p className="font-bold text-slate-800">{scheme.name || scheme.scheme_name || 'Unnamed scheme'}</p>
                        <p className="mt-1 font-mono text-xs text-slate-500">
                          Code: {scheme.code || scheme.scheme_code || '—'}
                        </p>
                      </td>
                      {summaryFields.map((field) => (
                        <td
                          key={field.label}
                          className="border-b border-r border-slate-200 px-4 py-4 text-sm text-slate-700"
                        >
                          {getSummaryValue(scheme, field)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailsScheme(scheme)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> View details
                          </button>
                          {supportsApplications && (
                            <button
                              type="button"
                              onClick={() => setApplicationScheme(scheme)}
                              className="whitespace-nowrap rounded-lg bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
                            >
                              Apply this scheme
                            </button>
                          )}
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
      {detailsScheme && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6"
          onMouseDown={(event) => event.target === event.currentTarget && setDetailsScheme(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-scheme-details-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{config.label} details</p>
                <h2 id="staff-scheme-details-title" className="mt-1 break-words text-lg font-black text-slate-900">
                  {detailsScheme.name || detailsScheme.scheme_name || 'Scheme details'}
                </h2>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  Code: {detailsScheme.code || detailsScheme.scheme_code || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsScheme(null)}
                aria-label="Close scheme details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              {detailFields.length > 0 ? (
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {detailFields.map(([key, value]) => (
                    <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {formatColumnLabel(key)}
                      </dt>
                      <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                        {formatValue(value, key, detailsScheme)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-slate-500">No populated details are available for this scheme.</p>
              )}
            </div>
            <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setDetailsScheme(null)}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
      {applicationScheme && (
        <StaffSchemeApplicationModal
          scheme={applicationScheme}
          type={type}
          onClose={() => setApplicationScheme(null)}
        />
      )}
    </DashboardLayout>
  );
}
