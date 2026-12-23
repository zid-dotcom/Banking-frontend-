import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffCashDayTabs from '../../components/dashboard/StaffCashDayTabs';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import SuperAdminBranchFilter from '../../components/dashboard/SuperAdminBranchFilter';
import useSuperAdminBranchSelection from '../../hooks/useSuperAdminBranchSelection';
import {
  getAccountantOnlineTransactionReport,
  getBranchManagerOnlineTransactionReport,
  getSuperAdminOnlineTransactionReport,
} from '../../services/onlineTransactionReportService';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';

const OVERALL_SUMMARY_FIELDS = [
  { key: 'total_transactions', label: 'Total Transactions', type: 'count' },
  { key: 'total_submitted_amount', label: 'Total Submitted Amount', type: 'amount' },
  { key: 'total_credited_count', label: 'Total Credited Count', type: 'count', tone: 'credited' },
  { key: 'total_credited_amount', label: 'Total Credited Amount', type: 'amount', tone: 'credited' },
  { key: 'total_pending_count', label: 'Total Pending Count', type: 'count', tone: 'pending' },
  { key: 'total_not_credited_count', label: 'Total Not Credited Count', type: 'count', tone: 'notCredited' },
];

const TRANSACTION_TYPE_METRICS = [
  { key: 'transaction_count', label: 'Total Transactions', type: 'count' },
  { key: 'submitted_amount', label: 'Submitted Amount', type: 'amount' },
  { key: 'credited_count', label: 'Credited Count', type: 'count', tone: 'credited' },
  { key: 'credited_amount', label: 'Credited Amount', type: 'amount', tone: 'credited' },
  { key: 'pending_count', label: 'Pending Count', type: 'count', tone: 'pending' },
  { key: 'not_credited_count', label: 'Not Credited Count', type: 'count', tone: 'notCredited' },
];

const TRANSACTION_TABLE_COLUMNS = [
  { key: 'transaction_type', label: 'Transaction Type', format: formatTransactionType },
  { key: 'member_name', label: 'Member Name' },
  { key: 'amount', label: 'Amount', format: formatCurrency },
  { key: 'application_code', label: 'Application Code' },
  { key: 'member_code', label: 'Member Code' },
  { key: 'member_phone', label: 'Member Phone' },
  { key: 'payment_transaction_id', label: 'Payment Transaction ID' },
];

function getTodayISO() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function readPortalUser(isBranchManagerPortal) {
  if (isBranchManagerPortal === 'super_admin') {
    try {
      return JSON.parse(localStorage.getItem('superadmin_user') || '{}');
    } catch {
      return {};
    }
  }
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

function unwrapReport(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value;
}

function getReportRows(report) {
  if (Array.isArray(report)) return flattenReportRows(report);
  if (!report || typeof report !== 'object') return [];
  const listKeys = ['transactions', 'online_transactions', 'records', 'items', 'results', 'report'];
  for (const key of listKeys) {
    if (Array.isArray(report[key])) return flattenReportRows(report[key]);
  }
  return [];
}

function flattenReportRows(records) {
  return records.flatMap((record) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return [];
    const nestedRows = record.transactions || record.online_transactions;
    if (!Array.isArray(nestedRows)) return [record];
    return nestedRows
      .filter((transaction) => transaction && typeof transaction === 'object' && !Array.isArray(transaction))
      .map((transaction) => ({
        ...transaction,
        business_date: transaction.business_date ?? record.business_date ?? record.date,
      }));
  });
}

function formatTransactionType(value) {
  if (value === null || value === undefined || value === '') return '—';
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function cleanSchemeName(value) {
  if (value === null || value === undefined || value === '') return '—';
  return String(value).replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim() || '—';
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
  return Number.isFinite(count) ? new Intl.NumberFormat('en-IN').format(count) : String(value ?? '—');
}

function formatDate(value, includeTime = false) {
  if (value === null || value === undefined || value === '') return '—';
  const rawValue = String(value);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(rawValue);
  const date = new Date(isDateOnly || hasTimezone ? rawValue : `${rawValue}Z`);
  if (Number.isNaN(date.getTime())) return rawValue;
  const formatted = date.toLocaleString('en-IN', includeTime
    ? {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }
    : { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
  return includeTime ? formatted.replace(/\b(am|pm)\b/i, (period) => period.toUpperCase()) : formatted;
}

function getSummaryValue(report, key) {
  const sources = [report?.summary, report?.totals, report?.metrics, report];
  for (const source of sources) {
    if (source && source[key] !== undefined && source[key] !== null && source[key] !== '') {
      return source[key];
    }
  }
  return undefined;
}

function getTransactionTypes(report) {
  if (Array.isArray(report?.transactions_by_type)) return report.transactions_by_type;
  if (Array.isArray(report?.summary?.transactions_by_type)) return report.summary.transactions_by_type;
  return [];
}

function StatusBadge({ value }) {
  const status = String(value || 'Pending').toLowerCase().replace(/[_-]+/g, ' ');
  const tone = /not credited|failed|rejected|cancelled|declined/.test(status)
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : /pending|processing/.test(status)
        ? 'bg-amber-50 text-amber-800 ring-amber-200'
        : /credited|approved|verified|complete|success|paid/.test(status)
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : 'bg-slate-100 text-slate-700 ring-slate-200';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>{status}</span>;
}

function DetailCard({ title, fields }) {
  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-black text-slate-900">{title}</h3>
      <dl className="grid min-w-0 gap-x-4 gap-y-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label} className={`min-w-0 ${field.fullWidth ? 'sm:col-span-2' : ''}`}>
            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{field.label}</dt>
            <dd className={`mt-1 min-w-0 text-sm font-semibold text-slate-800 ${
              field.wrap ? 'break-words [overflow-wrap:anywhere]' : 'break-words'
            } ${field.mono ? 'font-mono text-[13px] leading-6 tracking-wide' : ''} ${
              field.emphasize ? 'text-lg font-black text-teal-800' : ''
            }`}>
              {field.kind === 'status'
                ? <StatusBadge value={field.value} />
                : field.kind === 'amount'
                  ? formatCurrency(field.value ?? 0)
                  : field.kind === 'date'
                    ? formatDate(field.value, true)
                    : field.kind === 'scheme'
                      ? cleanSchemeName(field.value)
                      : field.value === null || field.value === undefined || field.value === ''
                        ? '—'
                        : String(field.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function TransactionDetails({ transaction, onClose }) {
  const approvalFields = [
    {
      decision: transaction.district_accountant_decision,
      decidedAt: transaction.district_accountant_decided_at,
      label: 'District Accountant',
    },
    {
      decision: transaction.branch_accountant_decision,
      decidedAt: transaction.branch_accountant_decided_at,
      label: 'Branch Accountant',
    },
    {
      decision: transaction.manager_decision,
      decidedAt: transaction.manager_decided_at,
      label: 'Manager',
    },
  ].filter((approval) => (
    (approval.decision !== null && approval.decision !== undefined && approval.decision !== '')
    || (approval.decidedAt !== null && approval.decidedAt !== undefined && approval.decidedAt !== '')
  )).flatMap((approval) => [
    {
      label: `${approval.label} Decision`,
      value: approval.decision || 'Pending',
      kind: 'status',
    },
    ...(approval.decidedAt
      ? [{ label: `${approval.label} Decision Date`, value: approval.decidedAt, kind: 'date' }]
      : []),
  ]);
  const paymentProofUrl = resolveMemberRegistrationQrUrl(transaction.payment_proof_url);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-5" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-transaction-details-title"
        className="my-auto max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-slate-50 p-4 shadow-2xl sm:p-6 lg:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Transaction Record</p>
            <h2 id="online-transaction-details-title" className="mt-1 text-lg font-black text-slate-900">Online Transaction Details</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="grid gap-3 md:grid-cols-2">
          <DetailCard
            title="Member Information"
            fields={[
              { label: 'Member Name', value: transaction.member_name },
              { label: 'Member Code', value: transaction.member_code, wrap: true },
              { label: 'Member Phone', value: transaction.member_phone },
            ]}
          />
          <DetailCard
            title="Transaction Information"
            fields={[
              { label: 'Transaction Type', value: formatTransactionType(transaction.transaction_type) },
              { label: 'Amount', value: transaction.amount, kind: 'amount', emphasize: true },
              { label: 'Payment Transaction ID', value: transaction.payment_transaction_id, wrap: true },
              { label: 'Payment Status', value: transaction.payment_status, kind: 'status' },
              { label: 'Credit Status', value: transaction.credit_status, kind: 'status' },
            ]}
          />
          <DetailCard
            title="Enrollment Information"
            fields={[
              { label: 'Application Code', value: transaction.application_code, wrap: true, mono: true, fullWidth: true },
              { label: 'Application Status', value: transaction.application_status, kind: 'status' },
              { label: 'Scheme Name', value: transaction.scheme_name, kind: 'scheme' },
              { label: 'Scheme Code', value: transaction.scheme_code, wrap: true },
              { label: 'Submitted At', value: transaction.submitted_at, kind: 'date' },
            ]}
          />
          {approvalFields.length > 0 && (
            <DetailCard title="Approval Information" fields={approvalFields} />
          )}
        </div>
        {paymentProofUrl && (
          <div className="mt-4 flex justify-end">
            <a
              href={paymentProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800"
            >
              <ExternalLink className="h-4 w-4" /> View Payment Proof
            </a>
          </div>
        )}
      </section>
    </div>
  );
}

export default function OnlineTransactionReports({ audience = 'accountant', portalRole }) {
  const isBranchManager = audience === 'branch_manager';
  const isSuperAdmin = audience === 'super_admin';
  const isBranchManagerPortal = isBranchManager && portalRole !== 'staff';
  const [user] = useState(() => readPortalUser(isSuperAdmin ? 'super_admin' : isBranchManagerPortal));
  const superAdminBranches = useSuperAdminBranchSelection();
  const branchCode = isSuperAdmin ? superAdminBranches.branchCode : '';
  const [todayDate, setTodayDate] = useState(getTodayISO);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [query, setQuery] = useState({ from_date: getTodayISO(), to_date: getTodayISO() });
  const [report, setReport] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (nextQuery) => {
    if (isSuperAdmin && !branchCode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setReport(null);
    setQuery(nextQuery);
    try {
      const response = await (isSuperAdmin
        ? getSuperAdminOnlineTransactionReport(branchCode, nextQuery)
        : isBranchManager
          ? getBranchManagerOnlineTransactionReport(nextQuery)
          : getAccountantOnlineTransactionReport(nextQuery));
      setReport(unwrapReport(response));
    } catch (loadError) {
      setError(loadError.message || 'Unable to load online transaction reports.');
    } finally {
      setLoading(false);
    }
  }, [branchCode, isBranchManager, isSuperAdmin]);

  useEffect(() => {
    const today = getTodayISO();
    const timerId = window.setTimeout(() => {
      void loadReport({ from_date: today, to_date: today });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadReport]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setTodayDate(getTodayISO());
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const rows = useMemo(() => getReportRows(report), [report]);
  const transactionTypes = useMemo(() => getTransactionTypes(report), [report]);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    const effectiveFromDate = fromDate || toDate || todayDate;
    const effectiveToDate = toDate || fromDate || todayDate;
    if (effectiveFromDate > effectiveToDate) {
      setError('The start date must be on or before the end date.');
      return;
    }
    void loadReport({ from_date: effectiveFromDate, to_date: effectiveToDate });
  };

  const roleLabel = isSuperAdmin
    ? 'Super Admin'
    : isBranchManager
      ? 'Branch Manager'
      : 'Branch Accountant';
  const layoutRole = portalRole || (isSuperAdmin
    ? 'super_admin'
    : isBranchManager
      ? 'branch_manager'
      : 'staff');

  return (
    <DashboardLayout role={layoutRole} user={user} activeTab="online_transaction_reports">
      <div className="space-y-5">
        {!isBranchManager && !isSuperAdmin && <StaffCashDayTabs />}
        {isSuperAdmin && (
          <SuperAdminBranchFilter
            branches={superAdminBranches.branches}
            branchCode={superAdminBranches.branchCode}
            onBranchCodeChange={superAdminBranches.setBranchCode}
            branchLoading={superAdminBranches.branchLoading}
            branchError={superAdminBranches.branchError}
          />
        )}
        <StaffPageBanner
          portalLabel={`${roleLabel} Portal`}
          moduleLabel="Online Transaction Reports"
          moduleIcon={FileText}
          title="Online Transaction Reports"
          description="Review online transactions recorded for your branch over the selected date range."
          chips={[
            { icon: CalendarDays, label: 'Date Range', value: `${query.from_date} – ${query.to_date}` },
            { icon: FileText, label: 'Role', value: roleLabel },
          ]}
          actions={(
            <div className="inline-flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/70 px-4 py-3 sm:self-center">
              <CalendarDays className="h-5 w-5 text-teal-700" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today's Date</p>
                <p className="text-sm font-bold text-slate-900">{formatDate(todayDate)}</p>
              </div>
            </div>
          )}
        />

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Search className="h-4 w-4" /></span>
            <div>
              <h2 className="font-black text-slate-900">Report Filters</h2>
              <p className="text-xs text-slate-500">Choose business dates to retrieve online transaction records.</p>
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

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void loadReport(query)} className="font-bold underline">Retry</button>
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Overall Summary</h2>
            <p className="mt-1 text-sm text-slate-500">Summary totals returned by the online transaction report.</p>
          </header>
          {loading && !report ? (
            <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading report summary...</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {OVERALL_SUMMARY_FIELDS.map((field) => {
                const value = getSummaryValue(report, field.key);
                const tone = field.tone === 'credited'
                  ? 'text-emerald-700'
                  : field.tone === 'pending'
                    ? 'text-amber-700'
                    : field.tone === 'notCredited'
                      ? 'text-rose-700'
                      : 'text-slate-900';
                return (
                <article key={field.key} className="flex min-h-28 min-w-0 flex-col justify-between rounded-xl border border-slate-100 bg-white p-3 shadow-sm sm:p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700"><Activity className="h-4 w-4" /></span>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">{field.label}</p>
                  </div>
                  <p className={`mt-3 truncate text-xl font-black sm:text-2xl ${tone}`}>
                    {field.type === 'amount' ? formatCurrency(value) : formatCount(value)}
                  </p>
                </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
          <header>
            <h2 className="text-lg font-black text-slate-900">Transaction Type Summary</h2>
            <p className="mt-1 text-sm text-slate-500">Transaction totals grouped by type.</p>
          </header>
          {loading && !report ? (
            <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transaction type summary...</p>
          ) : transactionTypes.length > 0 ? (
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {transactionTypes.map((typeSummary, index) => (
                <article
                  key={`${typeSummary.transaction_type || typeSummary.type || 'type'}-${index}`}
                  className="flex h-full min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <h3 className="min-h-10 break-words text-sm font-black text-slate-900">
                    {formatTransactionType(typeSummary.transaction_type || typeSummary.type)}
                  </h3>
                  <dl className="mt-3 grid flex-1 grid-cols-2 content-start gap-x-3 gap-y-4 border-t border-slate-100 pt-3">
                    {TRANSACTION_TYPE_METRICS.map((metric) => {
                      const value = typeSummary[metric.key];
                      const tone = metric.tone === 'credited'
                        ? 'text-emerald-700'
                        : metric.tone === 'pending'
                          ? 'text-amber-700'
                          : metric.tone === 'notCredited'
                            ? 'text-rose-700'
                            : 'text-slate-800';
                      return (
                        <div key={metric.key} className="min-w-0">
                          <dt className="min-h-8 text-[10px] font-semibold leading-4 text-slate-500">{metric.label}</dt>
                          <dd className={`mt-1 break-words text-sm font-bold ${metric.type === 'amount' ? 'text-base font-black' : ''} ${tone}`}>
                            {metric.type === 'amount' ? formatCurrency(value) : formatCount(value)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
              No transaction types were returned for this date range.
            </p>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Online Transactions</h2>
              <p className="mt-1 text-sm text-slate-500">Transaction records returned for the selected date range.</p>
            </div>
            {!loading && <p className="text-xs font-semibold text-slate-500">{formatCount(rows.length)} transactions</p>}
          </header>
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transactions...</p>
          ) : rows.length ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[54rem] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
                    {TRANSACTION_TABLE_COLUMNS.map((column) => <th key={column.key} className="border-b border-r border-slate-200 px-3 py-3 last:border-r-0">{column.label}</th>)}
                    <th className="border-b border-slate-200 px-3 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id ?? row.transaction_id ?? row.transaction_code ?? index} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
                      {TRANSACTION_TABLE_COLUMNS.map((column) => {
                        const value = row[column.key];
                        const displayValue = column.format
                          ? column.format(value)
                          : value === null || value === undefined || value === ''
                            ? '—'
                            : String(value);
                        return (
                        <td key={column.key} className="max-w-56 truncate border-r border-slate-100 px-3 py-3 last:border-r-0" title={String(displayValue)}>
                          {displayValue}
                        </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedTransaction(row)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-2 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                        >
                          <Eye className="h-3 w-3" /> View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No individual online transactions are available for these filters.
            </p>
          )}
        </section>
      </div>
      {selectedTransaction && <TransactionDetails transaction={selectedTransaction} onClose={() => setSelectedTransaction(null)} />}
    </DashboardLayout>
  );
}
