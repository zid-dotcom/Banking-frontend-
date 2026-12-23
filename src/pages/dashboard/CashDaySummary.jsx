import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  CreditCard,
  Eye,
  Landmark,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  Wallet,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffCashDayTabs from '../../components/dashboard/StaffCashDayTabs';
import SuperAdminBranchFilter from '../../components/dashboard/SuperAdminBranchFilter';
import useSuperAdminBranchSelection from '../../hooks/useSuperAdminBranchSelection';
import {
  BankOutflowDetailsModal,
  BankOutflowTable,
} from '../../components/dashboard/BankOutflowDetailsModal';
import {
  getAccountantBranchCashDaySummary,
  getBranchManagerBranchCashDaySummary,
  getSuperAdminBranchCashDaySummary,
} from '../../services/branchCashDayApiService';

const DEFAULT_PAGE_LIMIT = 10;

function readPortalUser(audience, portalRole) {
  if (audience === 'super_admin') {
    try {
      return JSON.parse(localStorage.getItem('superadmin_user') || '{}');
    } catch {
      return {};
    }
  }
  const isBranchManagerPortal = audience === 'branch_manager' && portalRole !== 'staff';
  const keys = isBranchManagerPortal ? ['branch_user', 'branch_manager_user'] : ['staff_user'];
  for (const key of keys) {
    try {
      const cached = localStorage.getItem(key);
      if (cached) return JSON.parse(cached);
    } catch {
      continue;
    }
  }
  return {};
}

function unwrapSummary(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function humanizeKey(key) {
  return String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function formatCurrency(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

function formatCount(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? new Intl.NumberFormat('en-IN').format(num) : String(value);
}

function formatDate(value, includeTime = false) {
  if (value === null || value === undefined || value === '') return '—';
  const raw = String(value);
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const d = new Date(hasTz || isDateOnly ? raw : `${raw}Z`);
  if (Number.isNaN(d.getTime())) return raw;
  return d
    .toLocaleString(
      'en-IN',
      includeTime
        ? {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }
        : {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          },
    )
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function StatusBadge({ value }) {
  if (value === null || value === undefined || value === '') {
    return (
      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
        —
      </span>
    );
  }
  const normalized = String(value).trim().toLowerCase().replace(/[_-]+/g, ' ');
  const tone =
    normalized === 'approved' || normalized === 'closed' || normalized === 'verified'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : normalized === 'open'
        ? 'bg-teal-50 text-teal-700 ring-teal-200'
        : normalized === 'returned' || normalized === 'needs correction' || normalized === 'rejected'
          ? 'bg-rose-50 text-rose-700 ring-rose-200'
          : normalized === 'not submitted'
            ? 'bg-slate-100 text-slate-600 ring-slate-200'
            : 'bg-amber-50 text-amber-800 ring-amber-200';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {normalized}
    </span>
  );
}

function SectionCard({ title, subtitle, icon: Icon, badge, children }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div>
            <h2 className="text-sm font-black text-slate-900 sm:text-base">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {badge}
      </header>
      {children}
    </section>
  );
}

function BreakdownTable({ rows, emptyMessage }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 sm:text-sm">
        {emptyMessage}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="border-b border-slate-200 px-3 py-2.5">Transaction Type</th>
            <th className="border-b border-slate-200 px-3 py-2.5 text-right">Transaction Count</th>
            <th className="border-b border-slate-200 px-3 py-2.5 text-right">Total Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => {
            const typeName = row?.transaction_type || row?.type || '—';
            const count = row?.transaction_count ?? row?.count ?? 0;
            const amount = row?.total_amount ?? row?.amount ?? 0;
            return (
              <tr key={`${typeName}-${idx}`} className="hover:bg-teal-50/30">
                <td className="px-3 py-2.5 font-semibold text-slate-800">{humanizeKey(typeName)}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-700">
                  {formatCount(count)}
                </td>
                <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900">
                  {formatCurrency(amount)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function formatDynamicCell(key, value, amountTone) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  const k = String(key).toLowerCase();
  if (/status/.test(k)) return <StatusBadge value={value} />;
  if (/amount|balance/.test(k)) {
    return (
      <span className={`font-bold tabular-nums ${/amount/.test(k) ? amountTone : 'text-slate-700'}`}>
        {formatCurrency(value)}
      </span>
    );
  }
  if (/date|_at$|\bat\b|time/.test(k)) {
    return formatDate(value, /_at$|\bat\b|time/.test(k) || String(value).includes('T'));
  }
  if (/type|direction/.test(k)) {
    return <span className="font-semibold text-slate-800">{humanizeKey(value)}</span>;
  }
  return String(value);
}

function BankLedgerTable({ rows, emptyMessage, amountTone = 'text-slate-900' }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 sm:text-sm">
        {emptyMessage}
      </p>
    );
  }
  const columns = Array.from(
    rows.reduce((set, row) => {
      if (row && typeof row === 'object') {
        Object.entries(row).forEach(([k, v]) => {
          const lower = k.toLowerCase();
          if (lower === 'id' || /_user_id$|_by_id$/.test(lower)) return;
          if (v === null || typeof v !== 'object') set.add(k);
        });
      }
      return set;
    }, new Set()),
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[44rem] text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <tr>
            {columns.map((col) => (
              <th
                key={col}
                className={`border-b border-slate-200 px-3 py-2.5 ${/amount|balance/.test(col.toLowerCase()) ? 'text-right' : ''}`}
              >
                {humanizeKey(col)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => (
            <tr key={row?.id ?? row?.transaction_id ?? idx} className="hover:bg-teal-50/30">
              {columns.map((col) => (
                <td
                  key={col}
                  className={`whitespace-nowrap px-3 py-2.5 text-slate-700 ${
                    /amount|balance/.test(col.toLowerCase()) ? 'text-right' : ''
                  }`}
                >
                  {formatDynamicCell(col, row?.[col], amountTone)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CashDaySummary({ audience = 'accountant', portalRole }) {
  const [user] = useState(() => readPortalUser(audience, portalRole));
  const layoutRole = portalRole || (audience === 'super_admin'
    ? 'super_admin'
    : audience === 'branch_manager'
      ? 'branch_manager'
      : 'staff');
  const roleLabel = audience === 'super_admin'
    ? 'Super Admin'
    : audience === 'branch_manager'
      ? 'Branch Manager'
      : 'Branch Accountant';
  const superAdminBranches = useSuperAdminBranchSelection();
  const branchCode = audience === 'super_admin' ? superAdminBranches.branchCode : '';
  const branchName = audience === 'super_admin'
    ? superAdminBranches.branches.find((branch) => branch.code === branchCode)?.name || branchCode
    : user?.branch?.name || user?.branch_name || user?.office_name || '';

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);
  const [filterError, setFilterError] = useState('');
  const [creditOffset, setCreditOffset] = useState(0);
  const [outflowOffset, setOutflowOffset] = useState(0);
  const [selectedOutflow, setSelectedOutflow] = useState(null);

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(
    async (
      range = appliedRange,
      saOffset = creditOffset,
      boOffset = outflowOffset,
    ) => {
      if (audience === 'super_admin' && !branchCode) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const fetcher = audience === 'super_admin'
          ? (params) => getSuperAdminBranchCashDaySummary(branchCode, params)
          : audience === 'branch_manager'
            ? getBranchManagerBranchCashDaySummary
            : getAccountantBranchCashDaySummary;
        const res = await fetcher({
          ...(range ? { from_date: range.from_date, to_date: range.to_date } : {}),
          super_admin_credit_limit: DEFAULT_PAGE_LIMIT,
          super_admin_credit_offset: saOffset,
          bank_outflow_limit: DEFAULT_PAGE_LIMIT,
          bank_outflow_offset: boOffset,
        });
        setSummary(unwrapSummary(res));
      } catch (err) {
        setError(err.message || 'Unable to load branch cash day summary.');
      } finally {
        setLoading(false);
      }
    },
    [appliedRange, audience, branchCode, creditOffset, outflowOffset],
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadSummary(appliedRange, creditOffset, outflowOffset);
    }, 0);
    return () => window.clearTimeout(t);
  }, [appliedRange, creditOffset, loadSummary, outflowOffset]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    if (!fromDate && !toDate) {
      setFilterError('');
      setCreditOffset(0);
      setOutflowOffset(0);
      setAppliedRange(null);
      return;
    }
    const effectiveFrom = fromDate || toDate;
    const effectiveTo = toDate || fromDate;
    if (effectiveFrom > effectiveTo) {
      setFilterError('From Date must be on or before To Date.');
      return;
    }
    setFilterError('');
    setCreditOffset(0);
    setOutflowOffset(0);
    setAppliedRange({ from_date: effectiveFrom, to_date: effectiveTo });
  };

  const handleClearFilter = () => {
    setFromDate('');
    setToDate('');
    setFilterError('');
    setCreditOffset(0);
    setOutflowOffset(0);
    setAppliedRange(null);
  };

  // Reporting period display using API's from_date, to_date, and all_dates
  const reportingPeriodLabel = useMemo(() => {
    if (!summary) {
      return appliedRange
        ? `${formatDate(appliedRange.from_date)} – ${formatDate(appliedRange.to_date)}`
        : 'Loading...';
    }
    if (summary.all_dates) return 'All Available Dates';
    if (summary.from_date && summary.to_date) {
      return summary.from_date === summary.to_date
        ? formatDate(summary.from_date)
        : `${formatDate(summary.from_date)} – ${formatDate(summary.to_date)}`;
    }
    if (summary.from_date) return `From ${formatDate(summary.from_date)}`;
    if (summary.to_date) return `Up to ${formatDate(summary.to_date)}`;
    return 'All Available Dates';
  }, [appliedRange, summary]);

  // Bank Balance Change (only when both start and end are numeric)
  const bankBalanceChange = useMemo(() => {
    const start = summary?.bank_balance_at_start;
    const end = summary?.bank_balance_at_end;
    if (start === null || start === undefined || start === '' || end === null || end === undefined || end === '') {
      return null;
    }
    const s = Number(start);
    const e = Number(end);
    if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
    return e - s;
  }, [summary]);

  // Cash Day Records (cash_days_not_closed + any returned cash_days without duplicating)
  const cashDayRecords = useMemo(() => {
    const notClosed = Array.isArray(summary?.cash_days_not_closed) ? summary.cash_days_not_closed : [];
    const extraDays = Array.isArray(summary?.cash_days) ? summary.cash_days : [];
    const seen = new Set();
    const combined = [];
    [...notClosed, ...extraDays].forEach((d) => {
      if (!d || typeof d !== 'object') return;
      const key = d.id ?? d.cash_day_id ?? d.business_date;
      if (key !== undefined && key !== null) {
        if (seen.has(String(key))) return;
        seen.add(String(key));
      }
      combined.push(d);
    });
    return combined;
  }, [summary]);

  const cashBreakdownRows = Array.isArray(summary?.cash_transactions_by_type) ? summary.cash_transactions_by_type : [];
  const onlineBreakdownRows = Array.isArray(summary?.online_transactions_by_type) ? summary.online_transactions_by_type : [];
  const superAdminCredits = Array.isArray(summary?.super_admin_credits) ? summary.super_admin_credits : [];
  const bankOutflows = Array.isArray(summary?.bank_outflows) ? summary.bank_outflows : [];

  const saLimit = Number(summary?.super_admin_credit_limit ?? DEFAULT_PAGE_LIMIT) || DEFAULT_PAGE_LIMIT;
  const saOffset = Number(summary?.super_admin_credit_offset ?? creditOffset ?? 0);
  const saTotal = Number(summary?.total_super_admin_credit_count ?? 0);

  const boLimit = Number(summary?.bank_outflow_limit ?? DEFAULT_PAGE_LIMIT) || DEFAULT_PAGE_LIMIT;
  const boOffset = Number(summary?.bank_outflow_offset ?? outflowOffset ?? 0);
  const boTotal = Number(summary?.total_bank_outflow_count ?? 0);

  return (
    <DashboardLayout role={layoutRole} user={user} activeTab="cash_day_summary">
      <div className="space-y-5">
        {audience === 'accountant' && <StaffCashDayTabs />}
        {audience === 'super_admin' && (
          <SuperAdminBranchFilter
            branches={superAdminBranches.branches}
            branchCode={superAdminBranches.branchCode}
            onBranchCodeChange={superAdminBranches.setBranchCode}
            branchLoading={superAdminBranches.branchLoading}
            branchError={superAdminBranches.branchError}
          />
        )}
        {/* Compact Header */}
        <header className="flex flex-col gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-[#e6fbf6] to-[#d6f5ee] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                <BarChart3 className="h-3.5 w-3.5 text-teal-600" />
                {roleLabel} Portal
              </span>
              {branchName && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-teal-600" />
                  {branchName}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              Branch Cash Day Summary
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Reporting Period: <strong className="text-slate-900">{reportingPeriodLabel}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSummary(appliedRange, creditOffset, outflowOffset)}
            disabled={loading}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-teal-300 bg-white px-4 py-2.5 text-xs font-bold text-teal-800 shadow-2xs hover:bg-teal-50 disabled:opacity-50 sm:self-center"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        {/* Date Filter Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <form onSubmit={handleApplyFilter} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              From Date
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              To Date
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Apply Filter
            </button>
            {(fromDate || toDate || appliedRange) && (
              <button
                type="button"
                onClick={handleClearFilter}
                disabled={loading}
                className="inline-flex items-center justify-center self-end rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Clear
              </button>
            )}
          </form>
          {filterError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{filterError}</p>}
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void loadSummary(appliedRange, creditOffset, outflowOffset)}
              className="font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
            Loading cash day summary...
          </div>
        ) : !summary ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No cash day summary data is available for this period.
          </div>
        ) : (
          <>
            {/* Top Cash Day Status Banner */}
            {(() => {
              const totalDays = Number(summary.total_cash_days ?? 0);
              const notClosedDays = Number(summary.total_not_closed_cash_days ?? 0);
              const hasOpenRecord = cashDayRecords.some((d) =>
                /open|awaiting|pending/i.test(String(d.status || d.cash_day_status || '')),
              );
              const isNotOpen = totalDays === 0 && cashDayRecords.length === 0;
              const isOpen = !isNotOpen && (notClosedDays > 0 || hasOpenRecord);

              if (isNotOpen) {
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                        <AlertCircle className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-black text-rose-800">The Cash Day is Not Open</p>
                        <p className="text-xs font-medium text-rose-700">
                          No cash day has been opened for the selected reporting period.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-full border border-rose-300 bg-white px-3 py-1 text-xs font-bold text-rose-700">
                      Status: Not Open
                    </span>
                  </div>
                );
              }

              if (isOpen) {
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <BadgeCheck className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-black text-emerald-900">Cash Day Status is Open</p>
                        <p className="text-xs font-medium text-emerald-700">
                          Cash day is currently open for branch transactions and operations.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold text-emerald-700">
                      Status: Open
                    </span>
                  </div>
                );
              }

              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                      <AlertCircle className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-black text-rose-800">Cash Day Status is Closed</p>
                      <p className="text-xs font-medium text-rose-700">
                        All cash days in the selected reporting period are closed.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center rounded-full border border-rose-300 bg-white px-3 py-1 text-xs font-bold text-rose-700">
                    Status: Closed
                  </span>
                </div>
              );
            })()}

            {/* A. Bank & Cash Balance Summary (Main Top Cards) */}
            <SectionCard
              title="Bank & Cash Balance Summary"
              subtitle="Branch bank account positions and key physical cash movement."
              icon={Landmark}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Bank Balance at Start</p>
                  <p className="mt-1.5 text-lg font-black tabular-nums text-slate-900">
                    {formatCurrency(summary.bank_balance_at_start)}
                  </p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-teal-700">Current Bank Balance</p>
                  <p className="mt-1.5 text-lg font-black tabular-nums text-slate-900">
                    {formatCurrency(
                      summary.current_bank_balance ?? summary.current_balance ?? summary.bank_balance_at_end,
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    Total Cash Received Amount
                  </p>
                  <p className="mt-1.5 text-lg font-black tabular-nums text-emerald-800">
                    {formatCurrency(summary.total_cash_received_amount)}
                  </p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-gradient-to-r from-teal-50/80 to-emerald-50/60 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-teal-800">Net Cash Movement</p>
                  <p className="mt-1.5 text-lg font-black tabular-nums text-slate-900">
                    {formatCurrency(summary.net_cash_movement)}
                  </p>
                </div>
              </div>
            </SectionCard>

            {/* B. Overall Received Summary */}
            <SectionCard
              title="Overall Received Summary"
              subtitle="Aggregate received metric returned by the API across all channels."
              icon={ArrowDownLeft}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total Received Count</p>
                  <p className="mt-1 text-lg font-black tabular-nums text-slate-900">
                    {formatCount(summary.total_received_count, '0')}
                  </p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-teal-800">Total Received Amount</p>
                  <p className="mt-1 text-lg font-black tabular-nums text-slate-900">
                    {formatCurrency(summary.total_received_amount)}
                  </p>
                </div>
              </div>
            </SectionCard>

            {/* C. Cash Transaction Summary & D. Cash Transaction Breakdown */}
            <div className="grid gap-5 lg:grid-cols-2">
              <SectionCard
                title="Cash Transaction Summary"
                subtitle="Physical counter cash inflows, outflows, and net movement."
                icon={Coins}
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-teal-200 bg-gradient-to-r from-teal-50/80 to-emerald-50/60 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">Net Cash Movement</p>
                      <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
                        {formatCurrency(summary.net_cash_movement)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Total Verified Cash Transactions
                      </p>
                      <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
                        {formatCount(summary.total_verified_cash_transaction_count, '0')}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                        Total Cash Received Count
                      </p>
                      <p className="mt-1 text-lg font-black tabular-nums text-emerald-800">
                        {formatCount(summary.total_cash_received_count, '0')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                        Total Cash Received Amount
                      </p>
                      <p className="mt-1 text-lg font-black tabular-nums text-emerald-800">
                        {formatCurrency(summary.total_cash_received_amount)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700">
                        Total Cash Withdrawal Count
                      </p>
                      <p className="mt-1 text-lg font-black tabular-nums text-rose-800">
                        {formatCount(summary.total_cash_withdrawal_count, '0')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700">
                        Total Cash Withdrawal Amount
                      </p>
                      <p className="mt-1 text-lg font-black tabular-nums text-rose-800">
                        {formatCurrency(summary.total_cash_withdrawal_amount)}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2">
                    <Link
                      to={
                        audience === 'super_admin'
                          ? '/super-admin/cash-day-reports#individual-transactions'
                          : audience === 'branch_manager' && portalRole === 'staff'
                            ? '/staff/branch-manager/cash-day-reports#individual-transactions'
                            : audience === 'branch_manager'
                              ? '/branch-manager/cash-day-reports#individual-transactions'
                              : '/staff/cash-day-reports#individual-transactions'
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-800 sm:text-sm"
                    >
                      <Eye className="h-4 w-4" />
                      View Transaction Details
                    </Link>
                  </div>
                </div>
              </SectionCard>

              <SectionCard
                title="Cash Transaction Breakdown"
                subtitle="Category-wise physical cash totals."
                icon={Scale}
              >
                <BreakdownTable
                  rows={cashBreakdownRows}
                  emptyMessage="No cash transaction categories available."
                />
              </SectionCard>
            </div>

            {/* E. Online Transaction Summary */}
            <SectionCard
              title="Online Transaction Summary"
              subtitle="Verified digital/online inflows (separate from physical cash)."
              icon={CreditCard}
            >
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Online Verified Transactions
                  </p>
                  <p className="mt-1 text-lg font-black tabular-nums text-slate-900">
                    {formatCount(summary.total_online_verified_transaction_count, '0')}
                  </p>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-sky-800">
                    Online Received Amount
                  </p>
                  <p className="mt-1 text-lg font-black tabular-nums text-sky-900">
                    {formatCurrency(summary.total_online_received_amount)}
                  </p>
                </div>
              </div>
              <BreakdownTable
                rows={onlineBreakdownRows}
                emptyMessage="No online transaction categories available."
              />
            </SectionCard>

            {/* F. Cash Day Status */}
            <SectionCard
              title="Cash Day Status"
              subtitle="Operational and accountant review counts across the selected period."
              icon={BadgeCheck}
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Total Cash Days', value: summary.total_cash_days, tone: 'border-teal-200 bg-teal-50/50 text-teal-900' },
                  { label: 'Closed Cash Days', value: summary.total_closed_cash_days, tone: 'border-emerald-200 bg-emerald-50/40 text-emerald-900' },
                  { label: 'Not Closed Cash Days', value: summary.total_not_closed_cash_days, tone: 'border-amber-200 bg-amber-50/40 text-amber-900' },
                  { label: 'Accountant Pending Days', value: summary.total_accountant_pending_days, tone: 'border-sky-200 bg-sky-50/40 text-sky-900' },
                  { label: 'Accountant Returned Days', value: summary.total_accountant_returned_days, tone: 'border-rose-200 bg-rose-50/40 text-rose-900' },
                ].map((stat) => (
                  <div key={stat.label} className={`rounded-xl border p-3.5 ${stat.tone}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{stat.label}</p>
                    <p className="mt-1.5 text-xl font-black tabular-nums">{formatCount(stat.value, '0')}</p>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* G. Super Admin Credit Details */}
            <SectionCard
              title="Head Office Credit Details"
              subtitle="Head-office credits received into the branch bank account."
              icon={Wallet}
            >
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Credit Count</p>
                  <p className="mt-1 text-base font-black tabular-nums text-slate-900">
                    {formatCount(summary.total_super_admin_credit_count, '0')}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Total Credit Amount</p>
                  <p className="mt-1 text-base font-black tabular-nums text-emerald-800">
                    {formatCurrency(summary.total_super_admin_credit_amount)}
                  </p>
                </div>
              </div>
              <BankLedgerTable
                rows={superAdminCredits}
                emptyMessage="No Head Office credits recorded in this period."
                amountTone="text-emerald-700"
              />
              {(saOffset > 0 || saTotal > saLimit) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Showing {formatCount(saOffset + 1)}–{formatCount(saOffset + superAdminCredits.length)} of{' '}
                    {formatCount(saTotal)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCreditOffset(Math.max(0, saOffset - saLimit))}
                      disabled={loading || saOffset === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreditOffset(saOffset + saLimit)}
                      disabled={loading || saOffset + superAdminCredits.length >= saTotal}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </SectionCard>

            {/* H. Head Office Fund Transfer Details */}
            <SectionCard
              title="Head Office Fund Transfer Details"
              subtitle="Bank-level debits and cash allocations issued from the branch bank account."
              icon={ArrowUpRight}
            >
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Head Office Fund Transfer Count
                  </p>
                  <p className="mt-1 text-base font-black tabular-nums text-slate-900">
                    {formatCount(summary.total_bank_outflow_count, '0')}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700">
                    Total Head Office Fund Transfer Amount
                  </p>
                  <p className="mt-1 text-base font-black tabular-nums text-rose-800">
                    {formatCurrency(summary.total_bank_outflow_amount)}
                  </p>
                </div>
              </div>
              <BankOutflowTable
                rows={bankOutflows}
                onViewDetails={setSelectedOutflow}
                emptyMessage="No head office fund transfers recorded in this period."
              />
              {(boOffset > 0 || boTotal > boLimit) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Showing {formatCount(boOffset + 1)}–{formatCount(boOffset + bankOutflows.length)} of{' '}
                    {formatCount(boTotal)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOutflowOffset(Math.max(0, boOffset - boLimit))}
                      disabled={loading || boOffset === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutflowOffset(boOffset + boLimit)}
                      disabled={loading || boOffset + bankOutflows.length >= boTotal}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </SectionCard>
          </>
        )}
      </div>
      <BankOutflowDetailsModal outflow={selectedOutflow} onClose={() => setSelectedOutflow(null)} />
    </DashboardLayout>
  );
}
