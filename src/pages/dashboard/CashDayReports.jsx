import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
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
import {
  getAccountantBranchBankBalance,
  getAccountantBranchCashDayReport,
  getBranchManagerBranchBankBalance,
  getBranchManagerBranchCashDayReport,
  getCashierBranchCashDayReport,
} from '../../services/branchCashDayApiService';

const REPORT_PAGE_SIZE = 20;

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

function getReportRequest(audience) {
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
  return value ? humanizeKey(value) : 'Not Available';
}

function getBreakdownAmount(item) {
  return getValue(item, 'total_amount', 'amount');
}

function getBreakdownCount(item) {
  return getValue(item, 'transaction_count', 'count');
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
        return (
          <article key={`${type ?? 'transaction-type'}-${index}`} className="min-w-0 rounded-xl border border-slate-100 bg-white p-3 shadow-sm sm:p-4">
            <h3 className="truncate text-sm font-bold text-slate-800" title={getTransactionTypeLabel(type)}>
              {getTransactionTypeLabel(type)}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total Amount</dt>
                <dd className="mt-1 truncate text-sm font-extrabold text-slate-900">{formatCurrency(getBreakdownAmount(category))}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Transaction Count</dt>
                <dd className="mt-1 truncate text-sm font-extrabold text-slate-900">{formatCount(getBreakdownCount(category))}</dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
}

function getAvailableFields(fields) {
  return fields.filter(({ value }) => value !== null && value !== undefined && value !== '');
}

function CashDayDetailModal({ selected, onClose }) {
  const { day, transaction } = selected;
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

  const submittedBy = getValue(transaction, 'submitted_by_name');
  const submittedAt = getValue(transaction, 'submitted_at');
  const reviewedBy = getValue(transaction, 'reviewed_by_name');
  const reviewedAt = getValue(transaction, 'reviewed_at');
  const transactionStatus = getValue(transaction, 'status');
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

        {activeTab === 'transaction' && (
        <div className="mt-5 space-y-5">
          <section className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/50 p-4 sm:p-5">
            <h3 className="font-extrabold text-slate-900">Transaction Summary</h3>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Transaction Type</p>
                <p className="mt-1 truncate text-base font-black text-slate-900">{getTransactionTypeLabel(getValue(transaction, 'transaction_type'))}</p>
                <p className="mt-1 break-all font-mono text-xs text-slate-600">{getValue(transaction, 'transaction_code') || 'Not Available'}</p>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-2xl font-black tabular-nums text-slate-900">{formatCurrency(getValue(transaction, 'amount'))}</p>
                <StatusBadge value={transactionStatus} />
              </div>
            </div>
          </section>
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
                { label: 'Opening Amount', value: getValue(day, 'opening_amount') },
                { label: 'Expected Closing Amount', value: getValue(day, 'expected_closing_amount') },
                {
                  label: 'Actual Closing Amount',
                  value: getValue(day, 'closing_amount') === null || getValue(day, 'closing_amount') === undefined || getValue(day, 'closing_amount') === ''
                    ? 'Not Submitted'
                    : getValue(day, 'closing_amount'),
                },
                {
                  label: 'Closing Difference',
                  value: getValue(day, 'closing_difference') === null || getValue(day, 'closing_difference') === undefined || getValue(day, 'closing_difference') === ''
                    ? 'Not Available'
                    : getValue(day, 'closing_difference'),
                },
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
      <table className="w-full min-w-[54rem] table-fixed border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
            <th className="w-[13%] border-b border-r border-slate-200 px-2 py-3">Business Date</th>
            <th className="w-[15%] border-b border-r border-slate-200 px-2 py-3">Transaction Type</th>
            <th className="w-[22%] border-b border-r border-slate-200 px-2 py-3">Transaction Code</th>
            <th className="w-[17%] border-b border-r border-slate-200 px-2 py-3">Member Name</th>
            <th className="w-[12%] border-b border-r border-slate-200 px-2 py-3">Amount</th>
            <th className="w-[10%] border-b border-r border-slate-200 px-2 py-3">Status</th>
            <th className="w-[11%] border-b border-slate-200 px-2 py-3 text-center">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ day, transaction }, index) => {
            const transactionCode = getValue(transaction, 'transaction_code');
            return (
              <tr key={getValue(transaction, 'id', 'transaction_id') ?? transactionCode ?? index} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
                <td className="truncate border-r border-slate-100 px-2 py-3" title={formatDate(getValue(transaction, 'business_date') ?? getValue(day, 'business_date'))}>
                  {formatDate(getValue(transaction, 'business_date') ?? getValue(day, 'business_date'))}
                </td>
                <td className="truncate border-r border-slate-100 px-2 py-3" title={getTransactionTypeLabel(getValue(transaction, 'transaction_type'))}>
                  {getTransactionTypeLabel(getValue(transaction, 'transaction_type'))}
                </td>
                <td className="truncate border-r border-slate-100 px-2 py-3" title={transactionCode || 'Not Available'}>{transactionCode || 'Not Available'}</td>
                <td className="truncate border-r border-slate-100 px-2 py-3" title={getValue(transaction, 'member_name') || 'Not Available'}>
                  {getValue(transaction, 'member_name') || 'Not Available'}
                </td>
                <td className="truncate border-r border-slate-100 px-2 py-3">{formatCurrency(getValue(transaction, 'amount'))}</td>
                <td className="border-r border-slate-100 px-2 py-3"><StatusBadge value={getPresentValue(transaction, 'status', 'transaction_status')} /></td>
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => onViewDetail({ day, transaction })}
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
  const [user] = useState(() => readPortalUser(isBranchManagerPortal ? 'branch_manager' : 'staff'));
  const audience = getAudience(user, requestedAudience);
  const roleLabel = audience === 'accountant' ? 'Branch Accountant' : audience === 'branch_manager' ? 'Branch Manager' : 'Cashier';
  const [todayDate, setTodayDate] = useState(getTodayISO);
  const lastAutoLoadedToday = useRef(todayDate);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [query, setQuery] = useState({
    from_date: getTodayISO(),
    to_date: getTodayISO(),
    limit: REPORT_PAGE_SIZE,
    offset: 0,
  });
  const [report, setReport] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [branchBankBalance, setBranchBankBalance] = useState({ status: 'idle', data: null, error: '' });

  const loadReport = useCallback(async (nextQuery) => {
    setLoading(true);
    setError('');
    setReport(null);
    setQuery(nextQuery);
    try {
      const response = await getReportRequest(audience)(nextQuery);
      setReport(unwrapReport(response));
    } catch (loadError) {
      setError(loadError.message || 'Unable to load cash day reports.');
    } finally {
      setLoading(false);
    }
  }, [audience]);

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
      void loadReport({ from_date: today, to_date: today, limit: REPORT_PAGE_SIZE, offset: 0 });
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
      void loadReport({ from_date: todayDate, to_date: todayDate, limit: REPORT_PAGE_SIZE, offset: 0 });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [fromDate, loadReport, todayDate, toDate]);

  const items = useMemo(() => (Array.isArray(report?.items) ? report.items : []), [report]);
  const transactionsByType = useMemo(
    () => (Array.isArray(report?.transactions_by_type) ? report.transactions_by_type : []),
    [report],
  );
  const transactionRows = useMemo(
    () => items.flatMap((day) => (
      Array.isArray(day?.transactions)
        ? day.transactions.map((transaction) => ({ day, transaction }))
        : []
    )),
    [items],
  );
  const totalCount = getTotalCount(report);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    const effectiveFromDate = fromDate || toDate || todayDate;
    const effectiveToDate = toDate || fromDate || todayDate;
    if (effectiveFromDate > effectiveToDate) {
      setError('The start date must be on or before the end date.');
      return;
    }
    void loadReport({ from_date: effectiveFromDate, to_date: effectiveToDate, limit: REPORT_PAGE_SIZE, offset: 0 });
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
        { icon: CalendarDays, label: 'Date Range', value: `${query.from_date} – ${query.to_date}` },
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

  const layoutRole = portalRole || (audience === 'branch_manager' ? 'branch_manager' : 'staff');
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
        {banner}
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
          <form onSubmit={handleApplyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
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
            <h2 className="text-lg font-black text-slate-900">Transaction Breakdown</h2>
            <p className="mt-1 text-sm text-slate-500">Aggregated amounts and counts by transaction category.</p>
          </header>
          {loading && !report
            ? <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transaction breakdown...</p>
            : <TransactionBreakdown categories={transactionsByType} />}
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void loadReport(query)} className="font-bold underline">Retry</button>
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Individual Transactions</h2>
              <p className="mt-1 text-sm text-slate-500">Transactions recorded within each cash day in the selected report page.</p>
            </div>
            {!loading && <p className="text-xs font-semibold text-slate-500">{formatCount(transactionRows.length)} transactions</p>}
          </header>
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transactions...</p>
          ) : !error ? (
            <>
              <TransactionTable rows={transactionRows} onViewDetail={setSelectedTransaction} />
              {items.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                  <span>
                    {formatCount(transactionRows.length)} transactions · cash days {formatCount(query.offset + 1)}–{formatCount(query.offset + items.length)}
                    {totalCount !== null ? ` of ${formatCount(totalCount)}` : ''}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void loadReport({ ...query, offset: Math.max(0, query.offset - query.limit) })}
                      disabled={loading || query.offset === 0}
                      className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadReport({ ...query, offset: query.offset + query.limit })}
                      disabled={loading || (totalCount !== null ? query.offset + items.length >= totalCount : items.length < query.limit)}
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
