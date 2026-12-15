import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, Eye, FileText, Loader2, Search, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import {
  getAccountantBranchCashDayReport,
  getBranchManagerBranchCashDayReport,
  getCashierBranchCashDayReport,
} from '../../services/branchCashDayApiService';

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

const REPORT_PAGE_SIZE = 20;
const DAILY_TABLE_COLUMNS = [
  'Business Date',
  'Date',
  'Transaction Type',
  'Type',
  'Transaction Code',
  'Member Name',
  'Amount',
  'Status',
];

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

const DAILY_ARRAY_KEYS = [
  'daily_transaction_details',
  'daily_transactions',
  'daily_cash_days',
  'daily_reports',
  'daily_details',
  'daily_records',
  'cash_days',
  'cash_day_reports',
  'cash_day_transactions',
  'transactions_by_day',
  'transactions',
  'reports',
  'days',
  'rows',
  'records',
  'items',
  'results',
  'report',
];

function findDailyRows(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  for (const key of DAILY_ARRAY_KEYS) {
    if (Array.isArray(value[key])) return value[key];
  }
  for (const [key, nested] of Object.entries(value)) {
    if (/total|summary|pagination|meta/i.test(key)) continue;
    if (nested && typeof nested === 'object') {
      const rows = findDailyRows(nested);
      if (rows.length) return rows;
    }
  }
  if (Object.keys(value).some((key) => /business_date|transaction_type|transaction_code/i.test(key))) {
    return [value];
  }
  return [];
}

function isInternalIdKey(key) {
  const normalized = key.toLowerCase().replace(/[-\s]/g, '_');
  return normalized === 'id' || normalized.endsWith('_id') || normalized.endsWith('userid');
}

function humanizeKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function flattenReportRecord(record, excludedKeys = []) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
  const excluded = new Set(excludedKeys);
  return Object.entries(record).reduce((result, [key, value]) => {
    if (excluded.has(key) || isInternalIdKey(key) || value === undefined) return result;
    const label = humanizeKey(key);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenReportRecord(value);
      Object.entries(nested).forEach(([nestedKey, nestedValue]) => {
        result[`${label} · ${nestedKey}`] = nestedValue;
      });
    } else if (Array.isArray(value)) {
      if (value.some((item) => item && typeof item === 'object')) return result;
      result[label] = value.join(', ');
    } else {
      result[label] = value;
    }
    return result;
  }, {});
}

function flattenDailyRows(rows) {
  return rows.flatMap((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return [];
    const detailArrays = Object.entries(row).filter(
      ([key, value]) => Array.isArray(value) && /transaction|detail|record/i.test(key),
    );
    if (!detailArrays.length) return [flattenReportRecord(row)];
    const detailKeys = detailArrays.map(([key]) => key);
    const parent = flattenReportRecord(row, detailKeys);
    const children = detailArrays.flatMap(([, value]) => value);
    if (!children.length) return [parent];
    return children.map((child) => ({
      ...parent,
      ...flattenReportRecord(child),
      ...(!child.business_date && (row.business_date || row.date)
        ? { 'Business Date': row.business_date || row.date }
        : {}),
    }));
  });
}

function getColumns(rows, preferredColumns) {
  const allKeys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const preferred = preferredColumns.filter((key) => allKeys.includes(key));
  const fallback = allKeys.filter((key) => !preferred.includes(key));
  return [...preferred, ...fallback].slice(0, 6);
}

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value ?? '—');
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatReportCell(label, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return Object.entries(flattenReportRecord(value))
    .map(([key, item]) => `${key}: ${item}`)
    .join(' · ') || '—';
  if (typeof value === 'string' && /date/i.test(label)) {
    const datePart = value.slice(0, 10);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? new Date(`${datePart}T00:00:00`) : new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (typeof value === 'string' && /time| at$/i.test(label)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-IN');
  }
  if (/amount|balance|inflow|outflow|deposit|withdrawal|collection|total amount/i.test(label) && Number.isFinite(Number(value))) {
    return formatCurrency(value);
  }
  if (typeof value === 'string') return value.replace(/_/g, ' ');
  return String(value);
}

function findTotalCount(payload) {
  const candidates = [
    payload?.total,
    payload?.total_count,
    payload?.count,
    payload?.pagination?.total,
    payload?.pagination?.total_count,
    payload?.meta?.total,
    payload?.meta?.total_count,
  ];
  const total = candidates.find((candidate) => candidate !== undefined && candidate !== null && Number.isFinite(Number(candidate)));
  return total === undefined ? null : Number(total);
}

function ReportTable({ rows, emptyMessage, preferredColumns, onViewDetail }) {
  const columns = useMemo(() => getColumns(rows, preferredColumns), [preferredColumns, rows]);
  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">{emptyMessage}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {columns.map((column) => <th key={column} className="border-b border-r border-slate-200 px-2 py-3">{column}</th>)}
            <th className="w-28 border-b border-slate-200 px-2 py-3 text-center">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row['Business Date'] || row.Date || row['Transaction Code'] || 'report'}-${index}`} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
              {columns.map((column) => (
                <td key={column} title={String(formatReportCell(column, row[column]))} className="max-w-48 truncate border-r border-slate-100 px-2 py-3">
                  {formatReportCell(column, row[column])}
                </td>
              ))}
              <td className="border-slate-100 px-2 py-2 text-center">
                <button
                  type="button"
                  onClick={() => onViewDetail(row)}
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
  const [query, setQuery] = useState(() => ({
    from_date: getTodayISO(),
    to_date: getTodayISO(),
    limit: REPORT_PAGE_SIZE,
    offset: 0,
  }));
  const [report, setReport] = useState(null);
  const [selectedReportDetail, setSelectedReportDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  useEffect(() => {
    const today = getTodayISO();
    const timerId = window.setTimeout(() => {
      void loadReport({
        from_date: today,
        to_date: today,
        limit: REPORT_PAGE_SIZE,
        offset: 0,
      });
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
      void loadReport({
        from_date: todayDate,
        to_date: todayDate,
        limit: REPORT_PAGE_SIZE,
        offset: 0,
      });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [fromDate, loadReport, todayDate, toDate]);

  const rawRows = useMemo(() => findDailyRows(report), [report]);
  const dailyRows = useMemo(() => flattenDailyRows(rawRows), [rawRows]);
  const totalCount = findTotalCount(report);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    const effectiveFromDate = fromDate || toDate || todayDate;
    const effectiveToDate = toDate || fromDate || todayDate;
    if (effectiveFromDate > effectiveToDate) {
      setError('The start date must be on or before the end date.');
      return;
    }
    void loadReport({
      from_date: effectiveFromDate,
      to_date: effectiveToDate,
      limit: REPORT_PAGE_SIZE,
      offset: 0,
    });
  };

  const banner = (
    <StaffPageBanner
      portalLabel={`${roleLabel} Portal`}
      moduleLabel="Cash Day Reports"
      moduleIcon={FileText}
      title="Cash Day Reports"
      description="Review daily cash day transaction details."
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

  return (
    <DashboardLayout role={layoutRole} user={user} activeTab="cash_day_reports">
      <div className="space-y-5">
        {banner}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Search className="h-4 w-4" /></span>
            <div>
              <h2 className="font-black text-slate-900">Report Filters</h2>
              <p className="text-xs text-slate-500">Choose a business date range to retrieve cash day reports.</p>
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

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Daily Transaction Details</h2>
              <p className="mt-1 text-sm text-slate-500">Detailed transactions recorded during each business day.</p>
            </div>
            {!loading && totalCount !== null && (
              <p className="text-xs font-semibold text-slate-500">{totalCount} report records</p>
            )}
          </header>
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading daily transactions...</p>
          ) : !error ? (
            <>
              <ReportTable
                rows={dailyRows}
                emptyMessage="No daily transaction details were returned for these filters."
                preferredColumns={DAILY_TABLE_COLUMNS}
                onViewDetail={setSelectedReportDetail}
              />
              {rawRows.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                  <span>
                    Showing {query.offset + 1}–{query.offset + rawRows.length}
                    {totalCount !== null ? ` of ${totalCount}` : ''}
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
                      disabled={loading || (totalCount !== null ? query.offset + rawRows.length >= totalCount : rawRows.length < query.limit)}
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
      {selectedReportDetail && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedReportDetail(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-day-report-detail-title"
            className="w-full max-w-4xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="cash-day-report-detail-title" className="text-xl font-black text-slate-900">Report Details</h2>
                <p className="mt-1 text-sm text-slate-500">Complete business details for this report record.</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportDetail(null)}
                aria-label="Close report details"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <dl className="mt-4 grid max-h-[75vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(selectedReportDetail).map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{formatReportCell(label, value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
