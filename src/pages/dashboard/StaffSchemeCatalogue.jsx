import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, Landmark, Loader2, Search } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import cooperativeBankSavingsGrowth from '../../assets/Cooperative Bank Savings Growth.webp';
import mintFdMisGrowth from '../../assets/Mint FD & MIS Investment Growth.webp';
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
  processing_fee_type: 'Processing Fee Type',
  processing_fee_value: 'Processing Fee',
  repayment_frequency: 'Repayment Frequency',
};
const TYPE_BY_PATH = Object.fromEntries(
  Object.entries(STAFF_SCHEME_TYPES).map(([type, config]) => [config.path, type]),
);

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
  if (Array.isArray(value)) return value.join(', ');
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
  const supportsApplications = type === 'savings' || type === 'fd' || type === 'investment';
  const flatSchemes = useMemo(() => schemes.map((scheme) => flattenScheme(scheme)), [schemes]);
  const columns = useMemo(() => {
    const excluded = new Set(['id', 'code', 'scheme_code', 'status', 'is_active']);
    const fields = new Set(flatSchemes.flatMap((scheme) => Object.keys(scheme)));
    const preferred = ['name', 'description', 'created_at'];
    const visibleFields = [...fields].filter((field) => (
      !excluded.has(field)
      && flatSchemes.some((scheme) => scheme[field] !== null && scheme[field] !== undefined && scheme[field] !== '')
    ));
    return visibleFields.sort((first, second) => {
      const firstIndex = preferred.indexOf(first);
      const secondIndex = preferred.indexOf(second);
      if (firstIndex !== -1 || secondIndex !== -1) {
        return (firstIndex === -1 ? Number.MAX_SAFE_INTEGER : firstIndex)
          - (secondIndex === -1 ? Number.MAX_SAFE_INTEGER : secondIndex);
      }
      return first.localeCompare(second);
    });
  }, [flatSchemes]);
  const filteredSchemes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return schemes.filter((scheme, index) => {
      const matchesSearch = !query
        || Object.values(flatSchemes[index]).some((value) => String(value ?? '').toLowerCase().includes(query));
      const active = isSchemeActive(scheme);
      return matchesSearch && (
        statusFilter === 'all'
        || (statusFilter === 'active' && active)
        || (statusFilter === 'inactive' && !active)
      );
    });
  }, [schemes, flatSchemes, search, statusFilter]);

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
        <nav
          aria-label="Scheme categories"
          role="tablist"
          className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2"
        >
          {Object.entries(STAFF_SCHEME_TYPES).map(([schemeType, schemeConfig]) => (
            <button
              key={schemeType}
              type="button"
              role="tab"
              aria-selected={type === schemeType}
              onClick={() => navigate(getSchemeRoute(schemeType))}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                type === schemeType
                  ? 'bg-[#00a99d] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              {schemeConfig.label}
            </button>
          ))}
        </nav>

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
            { icon: Landmark, label: 'Total Schemes', value: loading ? '...' : schemes.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={type === 'savings' ? cooperativeBankSavingsGrowth : type === 'fd' ? mintFdMisGrowth : null}
          imageAlt={type === 'savings' ? 'Cooperative Bank Savings Growth' : type === 'fd' ? 'Mint FD & MIS Investment Growth' : ''}
        />

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase text-slate-400">Total schemes</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{schemes.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase text-emerald-600">Active</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{schemes.filter(isSchemeActive).length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase text-amber-600">Inactive</p>
            <p className="mt-1 text-2xl font-black text-amber-700">{schemes.filter((scheme) => !isSchemeActive(scheme)).length}</p>
          </div>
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
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </section>

        {error && (
          <div role="alert" className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
            <button type="button" onClick={() => loadSchemes()} className="font-bold underline">Retry</button>
          </div>
        )}

        <section className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
          <div>
            <table className="w-full min-w-max text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-5 py-4">ID</th>
                  <th className="whitespace-nowrap px-4 py-3">Code</th>
                  {columns.map((column) => (
                    <th key={column} className="whitespace-nowrap px-5 py-4">{formatColumnLabel(column)}</th>
                  ))}
                  <th className="whitespace-nowrap px-4 py-3">Status</th>
                  {supportsApplications && <th className="whitespace-nowrap px-5 py-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={columns.length + 3 + Number(supportsApplications)} className="py-14 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" /> Loading schemes...
                    </td>
                  </tr>
                ) : filteredSchemes.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 3 + Number(supportsApplications)} className="py-14 text-center text-slate-500">
                      {error ? 'Unable to display schemes.' : 'No schemes match your filters.'}
                    </td>
                  </tr>
                ) : filteredSchemes.map((scheme, index) => {
                  const code = getSchemeCode(scheme) || `${type}-scheme-${index}`;
                  const active = isSchemeActive(scheme);
                  const row = flattenScheme(scheme);
                  return (
                    <tr key={code} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs text-slate-500">{scheme.id ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-700">
                        {scheme.code || scheme.scheme_code || '—'}
                      </td>
                      {columns.map((column) => (
                        <td key={column} className="max-w-72 px-5 py-4 text-slate-600">
                          <div className="max-w-72 truncate" title={formatValue(row[column], column, scheme)}>
                            {formatValue(row[column], column, scheme)}
                          </div>
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      {supportsApplications && (
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setApplicationScheme(scheme)}
                            className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
                          >
                            Apply this scheme
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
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
