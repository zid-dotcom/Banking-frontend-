import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffCashDayTabs from '../../components/dashboard/StaffCashDayTabs';
import SuperAdminBranchFilter from '../../components/dashboard/SuperAdminBranchFilter';
import useSuperAdminBranchSelection from '../../hooks/useSuperAdminBranchSelection';
import {
  getAccountantBranchBankBalance,
  getAccountantBranchCashDayReport,
  getBranchManagerBranchBankBalance,
  getBranchManagerBranchCashDayReport,
  getCashierBranchCashDayReport,
  getSuperAdminBranchCashDayReport,
} from '../../services/branchCashDayApiService';

const REPORT_PAGE_SIZE = 20;

function parseTimestampMs(raw) {
  if (!raw) return NaN;
  const str = String(raw).trim();
  if (!str) return NaN;
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(str);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str);
  const ms = Date.parse(hasTz || isDateOnly ? str : `${str}Z`);
  return Number.isFinite(ms) ? ms : NaN;
}

function getRecordTimestampMs(record, day) {
  const candidates = [
    record?.occurred_at,
    record?.transaction_date,
    record?.submitted_at,
    record?.accepted_at,
    record?.approved_at,
    record?.reviewed_at,
    record?.closed_at,
    record?.opened_at,
    record?.created_at,
    record?.updated_at,
    record?.business_date,
    record?.date,
    day?.business_date,
    day?.date,
  ];
  for (const c of candidates) {
    const ms = parseTimestampMs(c);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

function sortRowsLatestFirst(rows, getRecord = (item) => item, getDay = () => null) {
  if (!Array.isArray(rows) || rows.length <= 1) return Array.isArray(rows) ? rows : [];
  return [...rows].sort((a, b) => {
    const recA = getRecord(a);
    const recB = getRecord(b);
    const dayA = getDay(a);
    const dayB = getDay(b);
    const timeDiff = getRecordTimestampMs(recB, dayB) - getRecordTimestampMs(recA, dayA);
    if (timeDiff !== 0) return timeDiff;
    const idA = Number(recA?.id ?? recA?.transaction_id ?? recA?.cash_day_id ?? 0);
    const idB = Number(recB?.id ?? recB?.transaction_id ?? recB?.cash_day_id ?? 0);
    if (Number.isFinite(idB) && Number.isFinite(idA) && idB !== idA) return idB - idA;
    return 0;
  });
}

function getTodayISO() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatLongDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
}

function readPortalUser(audience) {
  if (audience === 'super_admin') {
    try {
      return JSON.parse(localStorage.getItem('superadmin_user') || '{}');
    } catch {
      return {};
    }
  }
  const keys = audience === 'branch_manager'
    ? ['branch_user', 'branch_manager_user']
    : ['staff_user'];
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

function getAudience(user, requestedAudience) {
  if (requestedAudience === 'super_admin') return 'super_admin';
  if (requestedAudience === 'branch_manager') return 'branch_manager';
  const role = [
    user.role_code,
    user.staff_role?.code,
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    user.staff_role_name,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  return role.includes('accountant') ? 'accountant' : 'cashier';
}

function getReportRequest(audience, branchCode) {
  if (audience === 'super_admin') {
    return (params) => getSuperAdminBranchCashDayReport(branchCode, params);
  }
  if (audience === 'accountant') return getAccountantBranchCashDayReport;
  if (audience === 'branch_manager') return getBranchManagerBranchCashDayReport;
  return getCashierBranchCashDayReport;
}

function unwrapReport(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value;
}

function getValue(record, ...keys) {
  for (const key of keys) {
    if (record && Object.prototype.hasOwnProperty.call(record, key)) return record[key];
  }
  return undefined;
}

function getPresentValue(record, ...keys) {
  for (const key of keys) {
    const value = getValue(record, key);
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return undefined;
}

function getSummaryValue(report, key) {
  if (report && Object.prototype.hasOwnProperty.call(report, key)) return report[key];
  return report?.summary?.[key];
}

function humanizeKey(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getTransactionTypeLabel(value) {
  if (!value) return 'Not Available';
  const norm = String(value).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'super_admin_credit' || norm === 'admin_credit') {
    return 'Head Office Credit';
  }
  return humanizeKey(value);
}

function getTransactionStatusDisplay(transaction, sourceKind = 'cash') {
  const norm = String(getValue(transaction, 'transaction_type') || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'super_admin_credit' || norm === 'admin_credit') {
    return { label: 'Credit (Credited to Branch Account)', tone: 'credit' };
  }
  if (sourceKind === 'bank') {
    const dir = formatDirection(getValue(transaction, 'direction', 'transaction_direction'));
    if (dir === 'Credit') return { label: 'Credit', tone: 'credit' };
    if (dir === 'Debit') return { label: 'Debit', tone: 'debit' };
    return { label: dir || '—', tone: 'neutral' };
  }
  if (/withdrawal|debit/.test(norm)) {
    return { label: 'Debit', tone: 'debit' };
  }
  return { label: 'Credit', tone: 'credit' };
}

function getBreakdownAmount(item) {
  return getValue(item, 'total_amount', 'amount');
}

function getBreakdownCount(item) {
  return getValue(item, 'transaction_count', 'count');
}

function getAdditionalOpeningAmount(day) {
  const rawAcceptedTotal = getValue(day, 'total_accepted_opening_cash');
  const rawOpeningAmount = getValue(day, 'opening_amount');
  if (rawAcceptedTotal === null || rawAcceptedTotal === undefined || rawAcceptedTotal === ''
    || rawOpeningAmount === null || rawOpeningAmount === undefined || rawOpeningAmount === '') return null;
  const acceptedTotal = Number(rawAcceptedTotal);
  const openingAmount = Number(rawOpeningAmount);
  if (!Number.isFinite(acceptedTotal) || !Number.isFinite(openingAmount)) return null;
  return acceptedTotal - openingAmount;
}

function getAllocationTypeLabel(allocation) {
  const type = String(getValue(allocation, 'allocation_type', 'type') || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (type.includes('additional')) return 'Additional Opening';
  return 'Initial Opening';
}

function isAcceptedAllocation(allocation) {
  return Boolean(getValue(allocation, 'accepted_at', 'approved_at'))
    || /accepted|approved/i.test(String(getValue(allocation, 'status', 'approval_status') || ''));
}

function getReportRows(report, items, key) {
  if (Array.isArray(report?.[key])) {
    return report[key].map((record) => ({ day: null, record }));
  }
  if (Array.isArray(report?.summary?.[key])) {
    return report.summary[key].map((record) => ({ day: null, record }));
  }
  return items.flatMap((day) => (
    Array.isArray(day?.[key]) ? day[key].map((record) => ({ day, record })) : []
  ));
}

function getReportTotal(report, items, key) {
  const direct = getSummaryValue(report, key);
  if (direct !== null && direct !== undefined && direct !== '') return direct;
  const values = items
    .map((day) => getValue(day, key))
    .filter((value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)));
  if (!values.length) return null;
  return values.reduce((total, value) => total + Number(value), 0);
}

function getLatestDayValue(items, key) {
  const latestDay = items
    .filter((day) => getValue(day, key) !== null && getValue(day, key) !== undefined && getValue(day, key) !== '')
    .sort((left, right) => String(getValue(left, 'business_date') || '').localeCompare(String(getValue(right, 'business_date') || '')))
    .pop();
  return latestDay ? getValue(latestDay, key) : null;
}

function formatDirection(value) {
  const direction = String(value || '').toLowerCase();
  if (/credit|inflow|received|inbound|^in$/.test(direction)) return 'Credit';
  if (/debit|outflow|withdrawal|outbound|^out$/.test(direction)) return 'Debit';
  return value ? humanizeKey(value) : 'Not Available';
}

function SignedAmount({ amount, direction, transactionType }) {
  const value = Number(String(amount ?? '').replace(/[₹,\s]/g, ''));
  const kind = String(direction || transactionType || '').toLowerCase().replace(/[\s-]+/g, '_');
  const debit = /debit|withdrawal|outflow/.test(kind);
  const credit = /credit|deposit|inflow|received/.test(kind);
  if (amount === null || amount === undefined || amount === '' || !Number.isFinite(value) || (!debit && !credit)) {
    return <span className="text-slate-800">{formatCurrency(amount)}</span>;
  }
  return <span className={debit ? 'text-rose-700' : 'text-emerald-700'}>{debit ? '-' : '+'}{formatCurrency(Math.abs(value))}</span>;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatCount(value) {
  if (value === null || value === undefined || value === '') return '—';
  const count = Number(value);
  return Number.isFinite(count) ? new Intl.NumberFormat('en-IN').format(count) : '—';
}

function formatDate(value, includeTime = false) {
  if (value === null || value === undefined || value === '') return '—';
  const rawValue = String(value);
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(rawValue);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
  const date = new Date(
    value instanceof Date || typeof value === 'number' || hasTimezone || isDateOnly
      ? value
      : `${rawValue}Z`,
  );
  if (Number.isNaN(date.getTime())) return String(value);
  const options = includeTime
    ? {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    }
    : {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    };
  return date.toLocaleString('en-IN', options).replace(/\b(am|pm)\b/i, (period) => period.toUpperCase());
}

function formatValue(label, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => `${humanizeKey(key)}: ${formatValue(key, item)}`)
      .join(' · ') || '—';
  }
  if (/date|\bat\b|time/i.test(label)) return formatDate(value, /\bat\b|time/i.test(label));
  if (/count|total_verified_transactions|_days$/i.test(label)) return formatCount(value);
  if (/amount|cash|balance|movement|received|withdraw|closing|opening|deposit|collection|difference|variance/i.test(label)) {
    return formatCurrency(value);
  }
  return typeof value === 'string' ? value.replace(/_/g, ' ') : String(value);
}

function getTotalCount(report) {
  const candidates = [
    report?.total,
    report?.total_count,
    report?.pagination?.total,
    report?.pagination?.total_count,
    report?.meta?.total,
    report?.meta?.total_count,
  ];
  const total = candidates.find((candidate) => (
    candidate !== undefined && candidate !== null && Number.isFinite(Number(candidate))
  ));
  return total === undefined ? null : Number(total);
}

function StatusBadge({ value }) {
  if (value === null || value === undefined || value === '') {
    return <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">—</span>;
  }
  const status = String(value).toLowerCase().replace(/[_-]+/g, ' ');
  const color = /approved|verified|complete|closed|accepted/.test(status)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /returned|rejected|declined|discrepancy/.test(status)
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : /not submitted/.test(status)
        ? 'bg-slate-100 text-slate-600 ring-slate-200'
      : /pending|submitted|review/.test(status)
        ? 'bg-amber-50 text-amber-800 ring-amber-200'
        : 'bg-sky-50 text-sky-700 ring-sky-200';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${color}`}>
      {status}
    </span>
  );
}

function MetricCard({ label, value, count, icon: Icon, tone = 'teal' }) {
  const tones = {
    teal: 'bg-teal-50 text-teal-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-sky-50 text-sky-700',
    slate: 'bg-slate-100 text-slate-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">{label}</p>
      </div>
      <p className="mt-3 truncate text-base font-black text-slate-900 sm:text-lg">{value}</p>
      {count !== undefined && <p className="mt-1 text-xs text-slate-500">{formatCount(count)} transactions</p>}
    </div>
  );
}

function BranchBankBalanceCard({ state, onRetry }) {
  const isLoading = state.status === 'loading' || state.status === 'idle';
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Wallet className="h-4 w-4" />
          </span>
          Branch Bank Balance
        </h2>
        <button
          type="button"
          onClick={onRetry}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>
      <div className="grid gap-4 rounded-xl border border-teal-100 bg-gradient-to-r from-teal-50/80 to-emerald-50/70 p-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Current Bank Balance</p>
          {isLoading ? (
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              Loading balance...
            </p>
          ) : state.status === 'error' ? (
            <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{state.error}</span>
              <button type="button" onClick={onRetry} className="font-bold underline">Retry</button>
            </div>
          ) : state.status === 'unavailable' ? (
            <p role="status" className="mt-2 text-sm font-semibold text-slate-500">Current balance is unavailable.</p>
          ) : (
            <p className="mt-1 break-words text-2xl font-black tabular-nums text-slate-900 sm:text-3xl">
              {formatCurrency(state.data?.current_balance)}
            </p>
          )}
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Branch Name</dt>
            <dd className="mt-1 truncate text-sm font-bold text-slate-800" title={state.data?.branch_name || '—'}>
              {state.data?.branch_name || '—'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Branch Code</dt>
            <dd className="mt-1 truncate font-mono text-sm font-bold text-slate-800">
              {state.data?.branch_code || '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function DetailGrid({ fields }) {
  return (
    <dl className="grid gap-x-8 sm:grid-cols-2">
      {fields.map(({ label, value }) => (
        <div key={label} className="min-w-0 border-b border-slate-100 py-3 last:border-b-0">
          <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
            {label.toLowerCase().includes('status') ? <StatusBadge value={value} /> : formatValue(label, value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TransactionBreakdown({ categories, compact = false }) {
  if (!categories.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No transaction breakdown is available.</p>;
  }
  return (
    <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
      {categories.map((category, index) => {
        const type = getValue(category, 'transaction_type', 'type');
        const isDebit = /withdrawal|debit|outflow/.test(String(type || '').toLowerCase());
        return (
          <article
            key={`${type ?? 'transaction-type'}-${index}`}
            className={`min-w-0 rounded-xl border p-3 shadow-sm sm:p-4 ${
              isDebit ? 'border-rose-200 bg-rose-50/50' : 'border-emerald-200 bg-emerald-50/50'
            }`}
          >
            <h3
              className={`truncate text-sm font-bold ${isDebit ? 'text-rose-900' : 'text-emerald-900'}`}
              title={getTransactionTypeLabel(type)}
            >
              {getTransactionTypeLabel(type)}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total Amount</dt>
                <dd className={`mt-1 truncate text-sm font-extrabold tabular-nums ${isDebit ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {formatCurrency(getBreakdownAmount(category))}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Transaction Count</dt>
                <dd className="mt-1 truncate text-sm font-extrabold tabular-nums text-slate-900">{formatCount(getBreakdownCount(category))}</dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
}

function OpeningAllocationTable({ rows }) {
  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No opening allocations are available.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[70rem] text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
          <tr>
            {['Business Date', 'Allocation Type', 'Amount', 'Submitted By', 'Submitted Date & Time', 'Accepted By', 'Accepted Date & Time', 'Status', 'Note', 'Review Note'].map((heading) => <th key={heading} className="border-b border-slate-200 px-3 py-3">{heading}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ day, record }, index) => (
            <tr key={getValue(record, 'id', 'allocation_id') ?? `${getValue(day, 'id') ?? 'allocation'}-${index}`}>
              <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(getValue(day, 'business_date', 'date') ?? getValue(record, 'business_date'))}</td>
              <td className="px-3 py-3 font-semibold text-slate-800">{getAllocationTypeLabel(record)}</td>
              <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-slate-800">{formatCurrency(getValue(record, 'amount', 'allocation_amount'))}</td>
              <td className="px-3 py-3 text-slate-600">{getValue(record, 'submitted_by_name') || 'Not Available'}</td>
              <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(getValue(record, 'submitted_at'), true)}</td>
              <td className="px-3 py-3 text-slate-600">{getValue(record, 'accepted_by_name') || getValue(record, 'approved_by_name') || 'Not Available'}</td>
              <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(getValue(record, 'accepted_at', 'approved_at'), true)}</td>
              <td className="px-3 py-3"><StatusBadge value={getValue(record, 'status', 'approval_status') || (isAcceptedAllocation(record) ? 'Accepted' : 'Pending')} /></td>
              <td className="px-3 py-3 text-slate-600">{getValue(record, 'note') || '—'}</td>
              <td className="px-3 py-3 text-slate-600">{getValue(record, 'review_note') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BankTransactionTable({ rows, initialBankBalance = null }) {
  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No bank transactions are available.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[74rem] text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
          <tr>
            {['Business Date', 'Transaction Type', 'Direction', 'Amount', 'Balance After', 'Performed By', 'Transaction Date & Time', 'Note'].map((heading) => <th key={heading} className="border-b border-slate-200 px-3 py-3">{heading}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ day, record }, index) => {
            const direction = formatDirection(getValue(record, 'direction', 'transaction_direction'));
            const txTypeNorm = String(getValue(record, 'transaction_type') || '')
              .trim()
              .toLowerCase()
              .replace(/[\s-]+/g, '_');
            const isOpeningRow = txTypeNorm === 'cash_day_opening' || txTypeNorm === 'opening';
            const balanceAfterRaw = getValue(record, 'balance_after');
            const amountRaw = getValue(record, 'amount');
            let rowInitialBalance =
              getValue(record, 'balance_before', 'initial_bank_balance', 'initial_balance', 'opening_balance') ??
              getValue(day, 'bank_balance_before_opening', 'bank_balance_at_start') ??
              initialBankBalance;
            if ((rowInitialBalance === null || rowInitialBalance === undefined || rowInitialBalance === '') && isOpeningRow) {
              const afterNum = Number(String(balanceAfterRaw ?? '').replace(/[₹,\s]/g, ''));
              const amtNum = Number(String(amountRaw ?? '').replace(/[₹,\s]/g, ''));
              if (Number.isFinite(afterNum) && Number.isFinite(amtNum)) {
                rowInitialBalance = direction === 'Credit' ? afterNum - Math.abs(amtNum) : afterNum + Math.abs(amtNum);
              }
            }
            const hasRowInitial =
              isOpeningRow &&
              rowInitialBalance !== null &&
              rowInitialBalance !== undefined &&
              rowInitialBalance !== '';
            return (
              <tr key={getValue(record, 'id', 'transaction_id') ?? `bank-${index}`}>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(getValue(record, 'business_date') ?? getValue(day, 'business_date'))}</td>
                <td className="px-3 py-3 text-slate-700">{getTransactionTypeLabel(getValue(record, 'transaction_type'))}</td>
                <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${direction === 'Credit' ? 'bg-emerald-50 text-emerald-700' : direction === 'Debit' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{direction}</span></td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">
                  <SignedAmount amount={amountRaw} direction={getValue(record, 'direction', 'transaction_direction')} />
                  {hasRowInitial && (
                    <span className="mt-1 block text-xs font-semibold text-slate-600">
                      (Initial bank balance : {formatCurrency(rowInitialBalance)})
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums text-slate-700">{formatCurrency(balanceAfterRaw)}</td>
                <td className="px-3 py-3 text-slate-600">{getValue(record, 'actor_name', 'performed_by_name') || 'Not Available'}</td>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(getValue(record, 'occurred_at', 'transaction_date'), true)}</td>
                <td className="px-3 py-3 text-slate-600">{getValue(record, 'note') || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function getAvailableFields(fields) {
  return fields.filter(({ value }) => value !== null && value !== undefined && value !== '');
}

function CashDayDetailModal({ selected, onClose }) {
  const { day, transaction, sourceKind = 'cash' } = selected;
  const isBankTransaction = sourceKind === 'bank';
  const [activeTab, setActiveTab] = useState('transaction');

  const transactionType = String(getValue(transaction, 'transaction_type') ?? '').toLowerCase().replace(/[\s-]+/g, '_');
  const isSavingsTransaction = /deposit|withdrawal|savings/.test(transactionType);
  const isInvestmentTransaction = transactionType.includes('investment');
  const isRegistrationTransaction = transactionType.includes('registration');
  const isShareTransaction = transactionType.includes('share');
  const accountSchemeFields = getAvailableFields([
    ...(isSavingsTransaction || isInvestmentTransaction
      ? [
        { label: 'Scheme Name', value: getValue(transaction, 'scheme_name') },
        { label: 'Scheme Code', value: getValue(transaction, 'scheme_code') },
      ]
      : []),
    ...(isSavingsTransaction
      ? [
        { label: 'Savings Account Number', value: getValue(transaction, 'savings_account_number') },
        { label: 'Savings Application Code', value: getValue(transaction, 'savings_application_code') },
      ]
      : []),
    ...(isInvestmentTransaction
      ? [{ label: 'Investment Application Code', value: getValue(transaction, 'investment_application_code') }]
      : []),
    ...(isRegistrationTransaction
      ? [{ label: 'Member Registration Application Code', value: getValue(transaction, 'member_registration_application_code') }]
      : []),
    ...(isShareTransaction ? [{ label: 'Share Number', value: getValue(transaction, 'share_number') }] : []),
  ]);
  const memberFields = getAvailableFields([
    { label: 'Member Name', value: getValue(transaction, 'member_name') },
    { label: 'Member Code', value: getValue(transaction, 'member_code') },
  ]);
  const additionalTransactionFields = getAvailableFields([
    { label: 'Source Type', value: getValue(transaction, 'source_type') },
    { label: 'Balance After', value: getValue(transaction, 'balance_after') },
    { label: 'Reference', value: getValue(transaction, 'reference') },
    { label: 'Note', value: getValue(transaction, 'note') },
  ]);
  const openingAllocations = sortRowsLatestFirst(
    Array.isArray(day?.opening_allocations) ? day.opening_allocations : [],
    (r) => r,
    () => day,
  );
  const bankTransactions = sortRowsLatestFirst(
    Array.isArray(day?.bank_transactions) ? day.bank_transactions : [],
    (r) => r,
    () => day,
  );
  const additionalOpeningAmount = getAdditionalOpeningAmount(day);
  const workflowSteps = [
    { label: 'Opening Cash Submitted', by: getValue(day, 'opening_submitted_by_name'), at: getValue(day, 'opening_submitted_at'), status: getValue(day, 'opening_submitted_at') ? 'Submitted' : 'Not Submitted' },
    { label: 'Opening Cash Accepted', by: getValue(day, 'opening_accepted_by_name'), at: getValue(day, 'opening_accepted_at'), status: getValue(day, 'opening_accepted_at') ? 'Accepted' : getValue(day, 'opening_submitted_at') ? 'Awaiting Approval' : 'Not Applicable' },
    { label: 'Additional Opening Allocations', status: openingAllocations.some((allocation) => /additional/i.test(getAllocationTypeLabel(allocation))) ? `${openingAllocations.filter((allocation) => /additional/i.test(getAllocationTypeLabel(allocation))).length} recorded` : 'Not Applicable' },
    { label: 'Cash Day Closing Submitted', by: getValue(day, 'closing_submitted_by_name'), at: getValue(day, 'closing_submitted_at'), status: getValue(day, 'closing_submitted_at') ? 'Submitted' : 'Not Submitted' },
    { label: 'Closing Approval', by: getValue(day, 'closing_approved_by_name'), at: getValue(day, 'closing_approved_at'), status: getValue(day, 'closing_approved_at') ? 'Approved' : getValue(day, 'closing_submitted_at') ? 'Awaiting Approval' : 'Not Applicable' },
    { label: 'Accountant Approval', by: getValue(day, 'accountant_approved_by_name'), at: getValue(day, 'accountant_approved_at'), status: getPresentValue(day, 'accountant_approval_status') || 'Pending' },
  ];
  const closingDifference = getValue(day, 'closing_difference');

  const submittedBy = getValue(transaction, 'submitted_by_name');
  const submittedAt = getValue(transaction, 'submitted_at');
  const reviewedBy = getValue(transaction, 'reviewed_by_name');
  const reviewedAt = getValue(transaction, 'reviewed_at');
  const transactionStatus = isBankTransaction
    ? formatDirection(getValue(transaction, 'direction', 'transaction_direction'))
    : getValue(transaction, 'status');
  const bankDetailFields = isBankTransaction
    ? getAvailableFields([
      { label: 'Business Date', value: getValue(transaction, 'business_date') ?? getValue(day, 'business_date') },
      { label: 'Direction', value: formatDirection(getValue(transaction, 'direction', 'transaction_direction')) },
      { label: 'Balance After', value: getValue(transaction, 'balance_after') },
      { label: 'Performed By', value: getValue(transaction, 'actor_name', 'performed_by_name') },
      { label: 'Transaction Date & Time', value: getValue(transaction, 'occurred_at', 'transaction_date') },
      { label: 'Note', value: getValue(transaction, 'note') },
    ])
    : [];
  const hasReviewDetails = Boolean(reviewedBy || reviewedAt);
  const statusIndicatesReview = /verified|reviewed|approved/i.test(String(transactionStatus ?? ''));
  const reviewUnavailableLabel = !hasReviewDetails && !statusIndicatesReview
    ? 'Not reviewed yet'
    : 'Review information unavailable';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-5" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="cash-day-report-detail-title"
        className="my-auto max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sticky top-0 z-10 -mx-4 -mt-4 flex items-start justify-between gap-3 border-b border-slate-100 bg-white/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6">
          <h2 id="cash-day-report-detail-title" className="text-xl font-black text-slate-900">
            {activeTab === 'transaction' ? 'Transaction Details' : 'Cash Day Details'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </header>

        {day && (
          <nav role="tablist" aria-label="Cash day report details" className="mt-4 flex gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {[
              { id: 'transaction', label: 'Transaction Details' },
              { id: 'cash-day', label: 'Cash Day Details' },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`min-h-10 flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors ${activeTab === id ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        {activeTab === 'transaction' && (
        <div className="mt-5 space-y-5">
          <section className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-4 sm:p-5">
            <h3 className="font-extrabold text-slate-900">Transaction Summary</h3>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Transaction Type</p>
                <p className="mt-1 truncate text-base font-black text-slate-900">{getTransactionTypeLabel(getValue(transaction, 'transaction_type'))}</p>
                {!isBankTransaction && (
                  <p className="mt-1.5 text-xs font-bold text-slate-600">
                    Transaction Code:{' '}
                    <span className="break-all font-mono font-semibold text-slate-800">
                      {getValue(transaction, 'transaction_code') || 'Not Available'}
                    </span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-4">
                <p className="text-2xl font-black tabular-nums text-slate-900">{formatCurrency(getValue(transaction, 'amount'))}</p>
                {isBankTransaction ? (
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                      transactionStatus === 'Credit'
                        ? 'bg-emerald-50 text-emerald-700'
                        : transactionStatus === 'Debit'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {transactionStatus}
                  </span>
                ) : (
                  <StatusBadge value={transactionStatus} />
                )}
              </div>
            </div>
          </section>
          {isBankTransaction ? (
            <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="font-extrabold text-slate-900">Bank Transaction Details</h3>
              {bankDetailFields.length ? <DetailGrid fields={bankDetailFields} /> : <p className="text-sm text-slate-500">Not Available</p>}
            </section>
          ) : (
            <>
              <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="font-extrabold text-slate-900">Member Information</h3>
                {memberFields.length ? <DetailGrid fields={memberFields} /> : <p className="text-sm text-slate-500">Not Available</p>}
              </section>
              {accountSchemeFields.length > 0 && (
                <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <h3 className="font-extrabold text-slate-900">Account / Scheme Information</h3>
                  <DetailGrid fields={accountSchemeFields} />
                </section>
              )}
              {additionalTransactionFields.length > 0 && (
                <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <h3 className="font-extrabold text-slate-900">Additional Transaction Information</h3>
                  <DetailGrid fields={additionalTransactionFields} />
                </section>
              )}
              <section className="space-y-3">
                <h3 className="font-extrabold text-slate-900">Transaction Processing Details</h3>
                <div className="grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] md:gap-4">
                  <article className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-50 text-sky-700"><Send className="h-4 w-4" /></span>
                      <h4 className="font-bold text-slate-800">Submitted</h4>
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"><dt className="text-slate-500">Submitted By</dt><dd className="font-semibold text-slate-800">{submittedBy || 'Not Available'}</dd></div>
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"><dt className="text-slate-500">Submitted Date &amp; Time</dt><dd className="text-right font-semibold text-slate-800">{submittedAt ? formatDate(submittedAt, true) : 'Not Available'}</dd></div>
                    </dl>
                  </article>
                  <span aria-hidden="true" className="hidden bg-slate-200 md:block" />
                  <article className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${hasReviewDetails || statusIndicatesReview ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {hasReviewDetails || statusIndicatesReview ? <BadgeCheck className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
                      </span>
                      <h4 className="font-bold text-slate-800">Verified / Reviewed</h4>
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"><dt className="text-slate-500">Verified / Reviewed By</dt><dd className="font-semibold text-slate-800">{reviewedBy || reviewUnavailableLabel}</dd></div>
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"><dt className="text-slate-500">Verified / Reviewed Date &amp; Time</dt><dd className="text-right font-semibold text-slate-800">{reviewedAt ? formatDate(reviewedAt, true) : reviewUnavailableLabel}</dd></div>
                      <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-slate-500">Current Transaction Status</dt><dd><StatusBadge value={transactionStatus} /></dd></div>
                    </dl>
                  </article>
                </div>
              </section>
            </>
          )}
        </div>
        )}

        {activeTab === 'cash-day' && (
          <div className="mt-5 space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="mb-2 font-extrabold text-slate-900">Cash Day Information</h3>
              <DetailGrid fields={getAvailableFields([
                { label: 'Business Date', value: getValue(day, 'business_date') },
                { label: 'Branch Name', value: getValue(day, 'branch_name') },
                { label: 'Branch Code', value: getValue(day, 'branch_code') },
                { label: 'Cash Day Status', value: getPresentValue(day, 'status') || 'Not Available' },
                { label: 'Accountant Approval Status', value: getPresentValue(day, 'accountant_approval_status') || 'Not Available' },
              ])} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="mb-2 font-extrabold text-slate-900">Opening &amp; Closing Details</h3>
              <DetailGrid fields={[
                { label: 'Initial Opening Amount', value: getValue(day, 'opening_amount') },
                { label: 'Additional Opening Amount', value: additionalOpeningAmount },
                { label: 'Total Accepted Opening Cash', value: getValue(day, 'total_accepted_opening_cash') },
                { label: 'Expected Closing Amount', value: getValue(day, 'expected_closing_amount') },
                {
                  label: 'Actual Closing Amount',
                  value: getValue(day, 'closing_amount') === null || getValue(day, 'closing_amount') === undefined || getValue(day, 'closing_amount') === ''
                    ? 'Not Submitted'
                    : getValue(day, 'closing_amount'),
                },
                {
                  label: 'Closing Difference',
                  value: closingDifference === null || closingDifference === undefined || closingDifference === ''
                    ? 'Not Available'
                    : closingDifference,
                },
              ]} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="mb-2 font-extrabold text-slate-900">Bank Balance Details</h3>
              <DetailGrid fields={[
                { label: 'Bank Balance Before Opening', value: getValue(day, 'bank_balance_before_opening') },
                { label: 'Bank Balance After Opening', value: getValue(day, 'bank_balance_after_opening') },
                { label: 'Bank Balance After Closing', value: getValue(day, 'bank_balance_after_closing') },
                { label: 'Bank Balance After Day', value: getValue(day, 'bank_balance_after_day') },
              ]} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="mb-2 font-extrabold text-slate-900">Cash Movement Summary</h3>
              <DetailGrid fields={[
                { label: 'Total Cash Received Count', value: getValue(day, 'total_cash_received_count') },
                { label: 'Total Cash Received Amount', value: getValue(day, 'total_cash_received_amount') },
                { label: 'Total Cash Withdrawal Count', value: getValue(day, 'total_cash_withdrawal_count') },
                { label: 'Total Cash Withdrawal Amount', value: getValue(day, 'total_cash_withdrawal_amount') },
                { label: 'Net Cash Movement', value: getValue(day, 'net_cash_movement') },
              ]} />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="mb-3 font-extrabold text-slate-900">Collection &amp; Payment Breakdown</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: 'Investment Collections', key: 'total_investment_collections' },
                  { label: 'Savings Deposits', key: 'total_savings_deposits' },
                  { label: 'Savings Withdrawals', key: 'total_savings_withdrawals' },
                  { label: 'Member Registration Payments', key: 'total_member_registration_payments' },
                  { label: 'Share Purchase Payments', key: 'total_share_purchase_payments' },
                ].map(({ label, key }) => (
                  <article key={key} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
                    <p className="mt-2 break-words text-base font-black tabular-nums text-slate-900 sm:text-lg">
                      {formatCurrency(getValue(day, key))}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 className="font-extrabold text-slate-900">Cash Day Workflow</h3>
              <ol className="grid gap-3 md:grid-cols-2">
                {workflowSteps.map((step) => (
                  <li key={step.label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-800">{step.label}</p>
                      <StatusBadge value={step.status} />
                    </div>
                    {(step.by || step.at) && (
                      <p className="mt-2 text-xs text-slate-500">
                        {step.by ? `By ${step.by}` : ''}
                        {step.by && step.at ? ' · ' : ''}
                        {step.at ? formatDate(step.at, true) : ''}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>

            <details className="group rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-extrabold text-slate-900">
                Opening Allocation History ({openingAllocations.length})
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-3">
                <p className="text-sm text-slate-600">Total accepted opening cash: <strong className="text-slate-900">{formatCurrency(getValue(day, 'total_accepted_opening_cash'))}</strong></p>
                <p className="text-xs text-slate-500">{formatCount(openingAllocations.filter(isAcceptedAllocation).length)} accepted allocation(s)</p>
                <OpeningAllocationTable rows={openingAllocations.map((record) => ({ day, record }))} />
              </div>
            </details>

            <details className="group rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-extrabold text-slate-900">
                Bank Transaction History ({bankTransactions.length})
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3">
                <BankTransactionTable
                  rows={bankTransactions.map((record) => ({ day, record }))}
                  initialBankBalance={getValue(day, 'bank_balance_before_opening') ?? getValue(day, 'bank_balance_at_start')}
                  initialBusinessDate={getValue(day, 'business_date')}
                />
              </div>
            </details>

          </div>
        )}
      </section>
    </div>
  );
}

function TransactionTable({ rows, onViewDetail }) {
  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No individual transactions are available for these filters.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[56rem] border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
            <th className="border-b border-r border-slate-200 px-2 py-3">Business Date</th>
            <th className="border-b border-r border-slate-200 px-2 py-3">Transaction Type</th>
            <th className="border-b border-r border-slate-200 px-2 py-3">Amount</th>
            <th className="border-b border-r border-slate-200 px-2 py-3">Status</th>
            <th className="border-b border-slate-200 px-2 py-3 text-center">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ day, transaction, sourceKind = 'cash' }, index) => {
            const transactionCode = getValue(transaction, 'transaction_code', 'transaction_id', 'id');
            const isCash = sourceKind === 'cash';
            const transactionTypeLabel = getTransactionTypeLabel(getValue(transaction, 'transaction_type'));
            const statusDisplay = getTransactionStatusDisplay(transaction, sourceKind);
            const directionProp = sourceKind === 'bank'
              ? getValue(transaction, 'direction', 'transaction_direction')
              : undefined;
            return (
              <tr key={`${sourceKind}-${getValue(transaction, 'id', 'transaction_id', 'allocation_id') ?? transactionCode ?? index}`} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
                <td className="truncate border-r border-slate-100 px-2 py-3" title={formatDate(getValue(transaction, 'business_date') ?? getValue(day, 'business_date'))}>
                  {formatDate(getValue(transaction, 'business_date') ?? getValue(day, 'business_date'))}
                </td>
                <td
                  className={`truncate border-r border-slate-100 px-2 py-3 font-semibold ${
                    statusDisplay.tone === 'credit'
                      ? 'text-emerald-700'
                      : statusDisplay.tone === 'debit'
                        ? 'text-rose-700'
                        : 'text-slate-800'
                  }`}
                  title={transactionTypeLabel}
                >
                  {transactionTypeLabel}
                </td>
                <td className="whitespace-nowrap border-r border-slate-100 px-2 py-3">
                  <SignedAmount
                    amount={getValue(transaction, 'amount', 'allocation_amount')}
                    transactionType={isCash ? getValue(transaction, 'transaction_type') : undefined}
                    direction={directionProp}
                  />
                </td>
                <td className="border-r border-slate-100 px-2 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                      statusDisplay.tone === 'credit'
                        ? 'bg-emerald-50 text-emerald-700'
                        : statusDisplay.tone === 'debit'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {statusDisplay.label}
                  </span>
                </td>
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => onViewDetail({ day, transaction, sourceKind })}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-2 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                  >
                    <Eye className="h-3 w-3" /> View Details
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function CashDayReports({ audience: requestedAudience, portalRole }) {
  const isBranchManagerPortal = requestedAudience === 'branch_manager' && portalRole !== 'staff';
  const [user] = useState(() => readPortalUser(
    requestedAudience === 'super_admin' ? 'super_admin' : isBranchManagerPortal ? 'branch_manager' : 'staff',
  ));
  const audience = getAudience(user, requestedAudience);
  const roleLabel = audience === 'super_admin'
    ? 'Super Admin'
    : audience === 'accountant'
      ? 'Branch Accountant'
      : audience === 'branch_manager'
        ? 'Branch Manager'
        : 'Cashier';
  const superAdminBranches = useSuperAdminBranchSelection();
  const branchCode = audience === 'super_admin' ? superAdminBranches.branchCode : '';
  const [todayDate, setTodayDate] = useState(getTodayISO);
  const lastAutoLoadedToday = useRef(todayDate);
  const bankHistoryRef = useRef(null);

  const handleNavigateToBankHistory = () => {
    const el = bankHistoryRef.current;
    if (!el) return;
    el.open = true;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  useEffect(() => {
    if (window.location.hash !== '#individual-transactions') return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById('individual-transactions');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [query, setQuery] = useState({
    from_date: getTodayISO(),
    to_date: getTodayISO(),
    limit: REPORT_PAGE_SIZE,
    offset: 0,
    bank_transaction_limit: 10,
    bank_transaction_offset: 0,
  });
  const [report, setReport] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [branchBankBalance, setBranchBankBalance] = useState({ status: 'idle', data: null, error: '' });

  // Section-level search/type filters
  const [allocSearch, setAllocSearch] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');

  const loadReport = useCallback(async (nextQuery) => {
    if (audience === 'super_admin' && !branchCode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setReport(null);
    setQuery(nextQuery);
    try {
      const response = await getReportRequest(audience, branchCode)(nextQuery);
      setReport(unwrapReport(response));
    } catch (loadError) {
      setError(loadError.message || 'Unable to load cash day reports.');
    } finally {
      setLoading(false);
    }
  }, [audience, branchCode]);

  const loadBranchBankBalance = useCallback(async () => {
    setBranchBankBalance({ status: 'loading', data: null, error: '' });
    try {
      const getBankBalance = audience === 'accountant'
        ? getAccountantBranchBankBalance
        : getBranchManagerBranchBankBalance;
      const data = await getBankBalance();
      const isAvailable = data?.current_balance !== null
        && data?.current_balance !== undefined
        && data?.current_balance !== '';
      setBranchBankBalance({ status: isAvailable ? 'loaded' : 'unavailable', data, error: '' });
    } catch (balanceError) {
      setBranchBankBalance({
        status: 'error',
        data: null,
        error: balanceError.message || 'Unable to load branch bank balance.',
      });
    }
  }, [audience]);

  useEffect(() => {
    if (audience !== 'branch_manager' && audience !== 'accountant') return undefined;
    const timerId = window.setTimeout(() => {
      void loadBranchBankBalance();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [audience, loadBranchBankBalance]);

  useEffect(() => {
    const today = getTodayISO();
    const timerId = window.setTimeout(() => {
      void loadReport({ from_date: today, to_date: today, limit: REPORT_PAGE_SIZE, offset: 0, bank_transaction_limit: 10, bank_transaction_offset: 0 });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadReport]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const currentDate = getTodayISO();
      setTodayDate((previousDate) => (previousDate === currentDate ? previousDate : currentDate));
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (lastAutoLoadedToday.current === todayDate) return;
    lastAutoLoadedToday.current = todayDate;
    if (fromDate || toDate) return;
    const timerId = window.setTimeout(() => {
      void loadReport({ from_date: todayDate, to_date: todayDate, limit: REPORT_PAGE_SIZE, offset: 0, bank_transaction_limit: 10, bank_transaction_offset: 0 });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [fromDate, loadReport, todayDate, toDate]);

  const items = useMemo(
    () => sortRowsLatestFirst(Array.isArray(report?.items) ? report.items : [], (d) => d),
    [report],
  );
  const transactionsByType = useMemo(
    () => (Array.isArray(report?.transactions_by_type)
      ? report.transactions_by_type
      : Array.isArray(report?.summary?.transactions_by_type) ? report.summary.transactions_by_type : []),
    [report],
  );
  const transactionRows = useMemo(
    () => items.flatMap((day) => (
      Array.isArray(day?.transactions)
        ? day.transactions.map((transaction) => ({ day, transaction }))
        : []
    )).concat(
      !items.some((day) => Array.isArray(day?.transactions)) && Array.isArray(report?.transactions)
        ? report.transactions.map((transaction) => ({
          day: items.find((day) => String(getValue(day, 'id', 'cash_day_id')) === String(getValue(transaction, 'cash_day_id'))) || null,
          transaction,
        }))
        : [],
    ),
    [items, report],
  );
  const openingAllocationRows = useMemo(
    () => sortRowsLatestFirst(getReportRows(report, items, 'opening_allocations'), (e) => e.record, (e) => e.day),
    [items, report],
  );
  const bankTransactionRows = useMemo(
    () => sortRowsLatestFirst(getReportRows(report, items, 'bank_transactions'), (e) => e.record, (e) => e.day),
    [items, report],
  );
  const totalAcceptedOpeningCash = getReportTotal(report, items, 'total_accepted_opening_cash');
  const totalInitialOpening = getReportTotal(report, items, 'opening_amount');
  const additionalOpeningTotal = totalAcceptedOpeningCash === null || totalInitialOpening === null
    ? null
    : Number(totalAcceptedOpeningCash) - Number(totalInitialOpening);
  const superAdminCreditedAmount = useMemo(() => {
    const scalarCandidates = [
      getSummaryValue(report, 'total_super_admin_credit_amount'),
      getSummaryValue(report, 'total_super_admin_credits'),
      getSummaryValue(report, 'super_admin_credit_amount'),
      getSummaryValue(report, 'total_super_admin_credit'),
    ];
    for (const candidate of scalarCandidates) {
      if (candidate !== null && candidate !== undefined && candidate !== '' && typeof candidate !== 'object') {
        const parsed = Number(String(candidate).replace(/[₹,\s]/g, ''));
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    const creditList = getSummaryValue(report, 'super_admin_credits');
    if (Array.isArray(creditList) && creditList.length) {
      return creditList.reduce((sum, item) => {
        const parsed = Number(String(getValue(item, 'amount', 'credit_amount') ?? 0).replace(/[₹,\s]/g, ''));
        return sum + (Number.isFinite(parsed) ? Math.abs(parsed) : 0);
      }, 0);
    }
    if (!bankTransactionRows.length) return 0;
    return bankTransactionRows.reduce((sum, { record }) => {
      const type = String(getValue(record, 'transaction_type') || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (type === 'super_admin_credit' || type === 'admin_credit') {
        const parsed = Number(String(getValue(record, 'amount') ?? 0).replace(/[₹,\s]/g, ''));
        return sum + (Number.isFinite(parsed) ? Math.abs(parsed) : 0);
      }
      return sum;
    }, 0);
  }, [bankTransactionRows, report]);

  const totalCount = getTotalCount(report);
  const bankTransactionLimit = Math.max(1, Number(getSummaryValue(report, 'bank_transaction_limit')) || 10);
  const bankTransactionOffset = Number(getSummaryValue(report, 'bank_transaction_offset') ?? query.bank_transaction_offset ?? 0);
  const bankTransactionTotal = Number(getSummaryValue(report, 'total_bank_transactions'));
  const visibleBankTransactionRows = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return bankTransactionRows;
    return bankTransactionRows.filter(({ day, record }) => {
      const hay = [
        getValue(record, 'transaction_id', 'id'),
        getValue(record, 'transaction_type'),
        getTransactionTypeLabel(getValue(record, 'transaction_type')),
        formatDirection(getValue(record, 'direction', 'transaction_direction')),
        getValue(record, 'actor_name', 'performed_by_name'),
        getValue(record, 'note'),
        getValue(record, 'business_date') ?? getValue(day, 'business_date'),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [bankSearch, bankTransactionRows]);

  const displayedBankLimit = bankTransactionLimit;
  const displayedBankOffset = bankTransactionOffset;
  const displayedBankTotal = bankTransactionTotal;

  const displayedAllocRows = useMemo(() => {
    const q = allocSearch.trim().toLowerCase();
    if (!q) return openingAllocationRows;
    return openingAllocationRows.filter(({ day, record }) => {
      const hay = [
        getAllocationTypeLabel(record),
        getValue(record, 'submitted_by_name'),
        getValue(record, 'accepted_by_name', 'approved_by_name'),
        getValue(record, 'status', 'approval_status'),
        getValue(record, 'note'),
        getValue(record, 'review_note'),
        getValue(day, 'business_date', 'date') ?? getValue(record, 'business_date'),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allocSearch, openingAllocationRows]);

  const displayedAllocTotalAccepted = totalAcceptedOpeningCash;

  const activeTxItems = items;
  const combinedTxRows = useMemo(() => sortRowsLatestFirst(
    [
      ...transactionRows.map((entry) => ({ ...entry, sourceKind: 'cash' })),
      ...bankTransactionRows
        .filter(({ record }) => {
          const typeNorm = String(getValue(record, 'transaction_type') || '')
            .trim()
            .toLowerCase()
            .replace(/[\s-]+/g, '_');
          return (
            typeNorm !== 'head_office_transfer' &&
            typeNorm !== 'super_admin_credit' &&
            typeNorm !== 'admin_credit'
          );
        })
        .map(({ day, record }) => ({ day, transaction: record, sourceKind: 'bank' })),
    ],
    (e) => e.transaction,
    (e) => e.day,
  ), [bankTransactionRows, transactionRows]);

  const filteredTxRows = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return combinedTxRows.filter(({ day, transaction, sourceKind }) => {
      if (txTypeFilter !== 'all') {
        if (txTypeFilter === 'bank_transaction') {
          if (sourceKind !== 'bank') return false;
        } else {
          if (sourceKind !== 'cash') return false;
          const typeNorm = String(getValue(transaction, 'transaction_type') || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
          const matches =
            txTypeFilter === 'deposit'
              ? typeNorm === 'deposit' || typeNorm === 'savings_deposit'
              : txTypeFilter === 'withdrawal'
                ? typeNorm === 'withdrawal' || typeNorm === 'savings_withdrawal'
                : typeNorm === txTypeFilter;
          if (!matches) return false;
        }
      }
      if (!q) return true;
      const hay = [
        getValue(transaction, 'transaction_code', 'transaction_id', 'id'),
        getValue(transaction, 'transaction_type'),
        sourceKind === 'allocation' ? getAllocationTypeLabel(transaction) : getTransactionTypeLabel(getValue(transaction, 'transaction_type')),
        getValue(transaction, 'member_name'),
        getValue(transaction, 'member_code'),
        getValue(transaction, 'submitted_by_name'),
        getValue(transaction, 'accepted_by_name', 'approved_by_name'),
        getValue(transaction, 'actor_name', 'performed_by_name'),
        getValue(transaction, 'scheme_name'),
        getValue(transaction, 'savings_account_number', 'account_number'),
        getValue(transaction, 'status', 'transaction_status', 'approval_status'),
        getValue(transaction, 'note'),
        getValue(transaction, 'business_date') ?? getValue(day, 'business_date'),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [combinedTxRows, txSearch, txTypeFilter]);

  const displayedTxTotalCount = totalCount;
  const displayedTxOffset = query.offset;

  const handleApplyFilters = (event) => {
    event.preventDefault();
    const effectiveFromDate = fromDate || toDate || todayDate;
    const effectiveToDate = toDate || fromDate || todayDate;
    if (effectiveFromDate > effectiveToDate) {
      setError('The start date must be on or before the end date.');
      return;
    }
    void loadReport({ from_date: effectiveFromDate, to_date: effectiveToDate, limit: REPORT_PAGE_SIZE, offset: 0, bank_transaction_limit: 10, bank_transaction_offset: 0 });
  };

  const handleClearFilters = () => {
    setFromDate('');
    setToDate('');
    void loadReport({ limit: REPORT_PAGE_SIZE, offset: 0, bank_transaction_limit: 10, bank_transaction_offset: 0 });
  };

  const roleDescription = audience === 'accountant'
    ? 'Track submission and approval progress, reconcile cash positions, and verify transactions.'
    : audience === 'branch_manager'
      ? 'Monitor branch cash performance, approval progress, discrepancies, and workflow activity.'
      : 'Review daily cash operations, collections, withdrawals, closing amounts, and transaction verification.';

  const banner = (
    <StaffPageBanner
      portalLabel={`${roleLabel} Portal`}
      moduleLabel="Cash Day Reports"
      moduleIcon={FileText}
      title="Cash Day Reports"
      description={roleDescription}
      chips={[
        { icon: CalendarDays, label: 'Date Range', value: query.from_date || query.to_date ? `${query.from_date || 'Earliest'} – ${query.to_date || 'Latest'}` : 'All available dates' },
        { icon: FileText, label: 'Role', value: roleLabel },
      ]}
      actions={(
        <div className="inline-flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/70 px-4 py-3 sm:self-center">
          <CalendarDays className="h-5 w-5 text-teal-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today's Date</p>
            <p className="text-sm font-bold text-slate-900">{formatLongDate(todayDate)}</p>
          </div>
        </div>
      )}
      imageAlt="Cash day reports"
    />
  );

  const layoutRole = portalRole || (audience === 'super_admin'
    ? 'super_admin'
    : audience === 'branch_manager'
      ? 'branch_manager'
      : 'staff');
  const summaryCards = [
    { label: 'Total Cash Received', key: 'total_cash_received_amount', countKey: 'total_cash_received_count', icon: ArrowDownLeft, tone: 'green', currency: true },
    { label: 'Total Cash Withdrawn', key: 'total_cash_withdrawal_amount', countKey: 'total_cash_withdrawal_count', icon: ArrowUpRight, tone: 'rose', currency: true },
    { label: 'Net Cash Movement', key: 'net_cash_movement', icon: Wallet, tone: 'teal', currency: true },
    { label: 'Verified Transactions', key: 'total_verified_transactions', icon: FileCheck2, tone: 'blue' },
  ];
  const dayStatistics = [
    { label: 'Total Cash Days', key: 'total_cash_days', tone: 'teal' },
    { label: 'Accountant Approved', key: 'total_accountant_approved_days', tone: 'green' },
    { label: 'Accountant Pending', key: 'total_accountant_pending_days', tone: 'amber' },
    { label: 'Not Submitted', key: 'total_accountant_not_submitted_days', tone: 'slate' },
    { label: 'Returned', key: 'total_accountant_returned_days', tone: 'rose' },
  ];

  return (
    <DashboardLayout role={layoutRole} user={user} activeTab="cash_day_reports">
      <div className="space-y-5">
        {(audience === 'accountant' || audience === 'cashier') && (
          <StaffCashDayTabs includeAccountantTabs={audience === 'accountant'} />
        )}
        {banner}
        {audience === 'super_admin' && (
          <SuperAdminBranchFilter
            branches={superAdminBranches.branches}
            branchCode={superAdminBranches.branchCode}
            onBranchCodeChange={superAdminBranches.setBranchCode}
            branchLoading={superAdminBranches.branchLoading}
            branchError={superAdminBranches.branchError}
          />
        )}
        {(audience === 'branch_manager' || audience === 'accountant') && (
          <BranchBankBalanceCard state={branchBankBalance} onRetry={() => void loadBranchBankBalance()} />
        )}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Search className="h-4 w-4" /></span>
            <div>
              <h2 className="font-black text-slate-900">Report Filters</h2>
              <p className="text-xs text-slate-500">Choose business dates to retrieve cash day records.</p>
            </div>
          </header>
          <form onSubmit={handleApplyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              From Date
              <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              To Date
              <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
            </label>
            <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Apply Filter
            </button>
            <button type="button" onClick={handleClearFilters} disabled={loading} className="inline-flex items-center justify-center self-end rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Clear Filter
            </button>
          </form>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Overall Summary</h2>
            <p className="mt-1 text-sm text-slate-500">
              {audience === 'accountant' ? 'Review cash movement and verified transaction totals for reconciliation.' : audience === 'branch_manager' ? 'Review the reported branch cash position and operational totals.' : 'Track daily cash collections, withdrawals, and verified activity.'}
            </p>
          </header>
          {loading && !report ? (
            <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading report summary...</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {summaryCards.map((card) => (
                <MetricCard
                  key={card.key}
                  {...card}
                  value={card.currency ? formatCurrency(getSummaryValue(report, card.key)) : formatCount(getSummaryValue(report, card.key))}
                  count={card.countKey ? getSummaryValue(report, card.countKey) : undefined}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Cash Day Status</h2>
            <p className="mt-1 text-sm text-slate-500">Submission and accountant approval status for the selected date range.</p>
          </header>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {dayStatistics.map(({ label, key, tone }) => (
              <MetricCard key={key} label={label} value={formatCount(getSummaryValue(report, key))} icon={BadgeCheck} tone={tone} />
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Opening &amp; Closing Summary</h2>
            <p className="mt-1 text-sm text-slate-500">Opening position, cash movement and closing reconciliation for the selected range.</p>
          </header>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Initial Opening Cash',
                value: totalInitialOpening === null ? 'Not Available' : formatCurrency(totalInitialOpening),
                cardClass: 'border-slate-200 bg-white',
                valueClass: 'text-slate-900',
              },
              {
                label: 'Additional Opening Cash',
                value: additionalOpeningTotal === null ? 'Not Available' : formatCurrency(additionalOpeningTotal),
                cardClass: 'border-slate-200 bg-white',
                valueClass: 'text-slate-900',
              },
              {
                label: 'Total Accepted Opening Cash',
                value: totalAcceptedOpeningCash === null ? 'Not Available' : formatCurrency(totalAcceptedOpeningCash),
                cardClass: 'border-teal-200/80 bg-teal-50/40',
                valueClass: 'text-teal-900',
              },
              {
                label: 'Total Cash Received',
                value: formatCurrency(getReportTotal(report, items, 'total_cash_received_amount')),
                cardClass: 'border-emerald-200 bg-emerald-50/50',
                valueClass: 'text-emerald-700',
              },
              {
                label: 'Total Cash Withdrawn',
                value: formatCurrency(getReportTotal(report, items, 'total_cash_withdrawal_amount')),
                cardClass: 'border-rose-200 bg-rose-50/50',
                valueClass: 'text-rose-700',
              },
              {
                label: 'Expected Closing Amount',
                value: formatCurrency(getReportTotal(report, items, 'expected_closing_amount')),
                cardClass: 'border-sky-200/80 bg-sky-50/40',
                valueClass: 'text-sky-900',
              },
              {
                label: 'Actual Closing Amount',
                value: getReportTotal(report, items, 'closing_amount') === null ? 'Not Submitted' : formatCurrency(getReportTotal(report, items, 'closing_amount')),
                cardClass: 'border-slate-200 bg-white',
                valueClass: 'text-slate-900',
              },
              {
                label: 'Closing Difference',
                value: getReportTotal(report, items, 'closing_difference') === null ? 'Not Available' : formatCurrency(getReportTotal(report, items, 'closing_difference')),
                cardClass: 'border-slate-200 bg-white',
                valueClass: Number(getReportTotal(report, items, 'closing_difference') || 0) < 0 ? 'text-rose-700' : 'text-slate-900',
              },
            ].map(({ label, value, cardClass, valueClass }) => (
              <article key={label} className={`rounded-xl border p-3.5 shadow-sm ${cardClass}`}>
                <p className="text-xs font-bold text-slate-600">{label}</p>
                <p className={`mt-2 break-words text-base font-black tabular-nums ${valueClass}`}>{value}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Bank Balance Summary</h2>
            <p className="mt-1 text-sm text-slate-500">Bank balances and bank movements are shown separately from physical cash.</p>
          </header>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(() => {
              const parseNum = (v) => {
                if (v === null || v === undefined || v === '') return null;
                const n = Number(String(v).replace(/[₹,\s]/g, ''));
                return Number.isFinite(n) ? n : null;
              };
              const initialBankBalance = parseNum(
                getSummaryValue(report, 'bank_balance_before_opening') ??
                  getSummaryValue(report, 'bank_balance_at_start') ??
                  getLatestDayValue(items, 'bank_balance_before_opening'),
              );
              const saCreditNum = parseNum(superAdminCreditedAmount) ?? 0;
              const bankOutflowNum = parseNum(getSummaryValue(report, 'total_bank_outflow_amount')) ?? 0;
              const balanceBeforeOpeningAdj =
                parseNum(
                  getSummaryValue(report, 'balance_before_cash_opening_adjustment') ??
                    getSummaryValue(report, 'bank_balance_before_cash_opening_adjustment'),
                ) ??
                (initialBankBalance !== null ? initialBankBalance + saCreditNum - bankOutflowNum : null);
              const acceptedOpeningNum = parseNum(totalAcceptedOpeningCash) ?? 0;
              const balanceAfterOpeningAndOutflow =
                parseNum(
                  getSummaryValue(report, 'balance_after_opening_and_outflow') ??
                    getSummaryValue(report, 'bank_balance_after_opening_and_outflow'),
                ) ??
                (balanceBeforeOpeningAdj !== null
                  ? balanceBeforeOpeningAdj - acceptedOpeningNum
                  : parseNum(
                      getSummaryValue(report, 'bank_balance_after_opening') ??
                        getLatestDayValue(items, 'bank_balance_after_opening'),
                    ));
              const closingCashReturned =
                getSummaryValue(report, 'closing_cash_returned_to_bank') ??
                getReportTotal(report, items, 'closing_amount');
              const closingBankBalance =
                getSummaryValue(report, 'bank_balance_after_day') ??
                getSummaryValue(report, 'bank_balance_at_end') ??
                getLatestDayValue(items, 'bank_balance_after_day');

              return [
                {
                  label: '1. Initial Bank Balance',
                  subtitle: 'Starting bank balance',
                  value: initialBankBalance,
                  cardClass: 'border-slate-200 bg-white',
                  valueClass: 'text-slate-900',
                },
                {
                  label: '2. Head Office Credited Amount (+)',
                  subtitle: 'Head-office bank credits',
                  value: saCreditNum,
                  prefix: '+ ',
                  cardClass: 'border-emerald-200 bg-emerald-50/50',
                  valueClass: 'text-emerald-700',
                },
                {
                  label: '3. Total Bank Outflow Amount (−)',
                  subtitle: 'Approved bank outflows',
                  value: bankOutflowNum,
                  prefix: '− ',
                  cardClass: 'border-rose-200 bg-rose-50/50',
                  valueClass: 'text-rose-700',
                },
                {
                  label: '4. Balance Before Cash Opening Adjustment',
                  subtitle: 'Starting + credits − outflow',
                  value: balanceBeforeOpeningAdj,
                  cardClass: 'border-slate-200 bg-white',
                  valueClass: 'text-slate-900',
                },
                {
                  label: '5. Total Accepted Opening Cash (−)',
                  subtitle: 'Initial + additional opening',
                  value: totalAcceptedOpeningCash,
                  prefix: '− ',
                  cardClass: 'border-rose-200 bg-rose-50/50',
                  valueClass: 'text-rose-700',
                },
                {
                  label: '6. Balance After Opening & Outflow',
                  subtitle: 'After opening debits & outflow',
                  value: balanceAfterOpeningAndOutflow,
                  cardClass: 'border-slate-200 bg-white',
                  valueClass: 'text-slate-900',
                },
                {
                  label: '7. Closing Cash Returned to Bank (+)',
                  subtitle: 'Closing cash returned to bank',
                  value: closingCashReturned,
                  prefix: '+ ',
                  emptyText: 'Not Closed',
                  cardClass: 'border-emerald-200 bg-emerald-50/50',
                  valueClass: 'text-emerald-700',
                },
                {
                  label: '8. Closing Bank Balance',
                  subtitle: 'Final balance from API',
                  value: closingBankBalance,
                  cardClass: 'border-emerald-300 bg-emerald-50/70',
                  valueClass: 'text-emerald-800',
                },
                {
                  label: 'Expected Closing Amount',
                  value: getReportTotal(report, items, 'expected_closing_amount'),
                  cardClass: 'border-sky-200/80 bg-sky-50/40',
                  valueClass: 'text-sky-900',
                },
                {
                  label: 'Total Bank Debits',
                  value: getSummaryValue(report, 'total_bank_debits'),
                  cardClass: 'border-rose-200 bg-rose-50/50',
                  valueClass: 'text-rose-700',
                },
                {
                  label: 'Head Office Transfer Count',
                  value: getSummaryValue(report, 'total_bank_outflow_count'),
                  isCount: true,
                  cardClass: 'border-slate-200 bg-white',
                  valueClass: 'text-slate-900',
                },
                {
                  label: 'Total Bank Transactions',
                  value: getSummaryValue(report, 'total_bank_transactions'),
                  isCount: true,
                  cardClass: 'border-slate-200 bg-white',
                  valueClass: 'text-slate-900',
                },
              ];
            })().map(({ label, subtitle, value, prefix = '', isCount, emptyText = 'Not Available', cardClass, valueClass }) => (
              <button
                key={label}
                type="button"
                onClick={handleNavigateToBankHistory}
                title="View in Bank Transaction History"
                className={`w-full cursor-pointer rounded-xl border p-3.5 text-left shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${cardClass}`}
              >
                <p className="text-xs font-bold text-slate-700">{label}</p>
                <p className={`mt-2 break-words text-base font-black tabular-nums ${valueClass}`}>
                  {value === null || value === undefined || value === ''
                    ? emptyText
                    : isCount ? formatCount(value) : `${prefix}${formatCurrency(value)}`}
                </p>
                {subtitle && <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Transaction Breakdown</h2>
            <p className="mt-1 text-sm text-slate-500">Aggregated amounts and counts by transaction category.</p>
          </header>
          {loading && !report
            ? <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transaction breakdown...</p>
            : <TransactionBreakdown categories={transactionsByType} />}
        </section>

        <details className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-black text-slate-900">
            Opening Allocation History ({formatCount(displayedAllocRows.length)})
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="search" value={allocSearch} onChange={(e) => setAllocSearch(e.target.value)} placeholder="Search type, staff, status, note..." className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
              </div>
              <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 px-4 py-2.5 shadow-sm">
                <p className="text-xs font-bold text-slate-600">Total Accepted Opening Cash</p>
                <p className="mt-1 text-base font-black tabular-nums text-rose-700">
                  {displayedAllocTotalAccepted === null
                    ? 'Not Available'
                    : `- ${formatCurrency(displayedAllocTotalAccepted)}`}
                </p>
              </div>
            </div>
            {loading ? <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading opening allocations...</p> : <OpeningAllocationTable rows={displayedAllocRows} />}
          </div>
        </details>

        <details ref={bankHistoryRef} className="group scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-black text-slate-900">
            Bank Transaction History ({formatCount(displayedBankTotal || visibleBankTransactionRows.length)})
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 space-y-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={bankSearch} onChange={(e) => setBankSearch(e.target.value)} placeholder="Search ID, type, direction, staff..." className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
            </div>
            {loading ? <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading bank transactions...</p> : (
              <>
                <BankTransactionTable
                  rows={visibleBankTransactionRows}
                  initialBankBalance={
                    getSummaryValue(report, 'bank_balance_before_opening') ??
                    getSummaryValue(report, 'bank_balance_at_start') ??
                    getLatestDayValue(items, 'bank_balance_before_opening')
                  }
                  initialBusinessDate={getLatestDayValue(items, 'business_date') ?? query.from_date}
                />
                {(displayedBankOffset > 0 || visibleBankTransactionRows.length >= displayedBankLimit || (Number.isFinite(displayedBankTotal) && displayedBankTotal > displayedBankLimit)) && (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <span>
                      Showing {formatCount(displayedBankOffset + 1)}–{formatCount(displayedBankOffset + visibleBankTransactionRows.length)}
                      {Number.isFinite(displayedBankTotal) && displayedBankTotal > 0 ? ` of ${formatCount(displayedBankTotal)}` : ''}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(0, displayedBankOffset - displayedBankLimit);
                          void loadReport({ ...query, bank_transaction_offset: next });
                        }}
                        disabled={loading || displayedBankOffset === 0}
                        className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = displayedBankOffset + displayedBankLimit;
                          void loadReport({ ...query, bank_transaction_offset: next });
                        }}
                        disabled={loading || (Number.isFinite(displayedBankTotal) && displayedBankOffset + visibleBankTransactionRows.length >= displayedBankTotal) || (!Number.isFinite(displayedBankTotal) && visibleBankTransactionRows.length < displayedBankLimit)}
                        className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </details>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void loadReport(query)} className="font-bold underline">Retry</button>
          </div>
        )}

        <section id="individual-transactions" className="scroll-mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Individual Transactions</h2>
              <p className="mt-1 text-sm text-slate-500">Transactions recorded within each cash day in the selected report page.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value)}
                aria-label="Filter by transaction type"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
              >
                <option value="all">All Transaction Types</option>
                <option value="bank_transaction">Bank Transactions</option>
                <option value="member_registration_payment">Member Registration Payment</option>
                <option value="share_purchase_payment">Share Purchase Payment</option>
                <option value="savings_opening_payment">Savings Opening Payment</option>
                <option value="investment_enrollment_payment">Investment Enrollment Payment</option>
                <option value="investment_payment">Investment Payment</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search code, member, account..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-teal-500"
                />
              </div>
              {!loading && <p className="text-xs font-semibold text-slate-500">{formatCount(filteredTxRows.length)} transactions</p>}
            </div>
          </header>

          <div className="rounded-xl border border-teal-200/80 bg-teal-50/30 p-3.5">
            <p className="mb-2.5 text-[11px] font-black uppercase tracking-wider text-teal-800">
              Expected Closing Formula
            </p>
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
                <dt className="text-[11px] font-semibold text-slate-500">Total Accepted Opening Cash</dt>
                <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">
                  {formatCurrency(totalAcceptedOpeningCash)}
                </dd>
              </div>
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5">
                <dt className="text-[11px] font-semibold text-emerald-700">+ Total Cash Received</dt>
                <dd className="mt-1 text-sm font-black tabular-nums text-emerald-700">
                  {formatCurrency(getReportTotal(report, items, 'total_cash_received_amount'))}
                </dd>
              </div>
              <div className="rounded-lg border border-rose-200/80 bg-rose-50/40 px-3 py-2.5">
                <dt className="text-[11px] font-semibold text-rose-700">- Total Cash Withdrawn</dt>
                <dd className="mt-1 text-sm font-black tabular-nums text-rose-700">
                  {formatCurrency(getReportTotal(report, items, 'total_cash_withdrawal_amount'))}
                </dd>
              </div>
              <div className="rounded-lg border border-teal-300 bg-teal-50/70 px-3 py-2.5">
                <dt className="text-[11px] font-bold text-teal-900">= Expected Closing Amount</dt>
                <dd className="mt-1 text-base font-black tabular-nums text-teal-900">
                  {formatCurrency(getReportTotal(report, items, 'expected_closing_amount'))}
                </dd>
              </div>
            </dl>
          </div>
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transactions...</p>
          ) : !error ? (
            <>
              <TransactionTable rows={filteredTxRows} onViewDetail={setSelectedTransaction} />
              {activeTxItems.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                  <span>
                    {formatCount(filteredTxRows.length)} transactions · cash days {formatCount(displayedTxOffset + 1)}–{formatCount(displayedTxOffset + activeTxItems.length)}
                    {displayedTxTotalCount !== null ? ` of ${formatCount(displayedTxTotalCount)}` : ''}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(0, displayedTxOffset - query.limit);
                        void loadReport({ ...query, offset: next });
                      }}
                      disabled={loading || displayedTxOffset === 0}
                      className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = displayedTxOffset + query.limit;
                        void loadReport({ ...query, offset: next });
                      }}
                      disabled={loading || (displayedTxTotalCount !== null ? displayedTxOffset + activeTxItems.length >= displayedTxTotalCount : activeTxItems.length < query.limit)}
                      className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>
      {selectedTransaction && <CashDayDetailModal selected={selectedTransaction} onClose={() => setSelectedTransaction(null)} />}
    </DashboardLayout>
  );
}
