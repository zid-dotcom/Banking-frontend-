import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  Eye,
  FileCheck2,
  Landmark,
  Layers,
  Loader2,
  Lock,
  MapPin,
  PlusCircle,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Unlock,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  correctAccountantBranchOpening,
  decideAccountantBranchClosing,
  getAccountantBranchBankBalance,
  getAccountantBranchCashDay,
  getAccountantBranchCashDayReport,
  getAccountantPendingBranchClosings,
  getAccountantTodayBranchCashDays,
  submitAccountantAdditionalOpeningCash,
  submitAccountantBranchOpening,
} from '../../services/branchCashDayApiService';

const REPORT_PAGE_SIZE = 20;
const BANK_PAGE_SIZE = 10;

const REQUIRED_TRANSACTION_CATEGORIES = [
  { key: 'member_registration_payment', label: 'Member Registration Payment', aliases: ['member_registration_payment', 'member_registration'] },
  { key: 'share_purchase_payment', label: 'Share Purchase Payment', aliases: ['share_purchase_payment', 'share_purchase'] },
  { key: 'savings_opening_payment', label: 'Savings Opening Payment', aliases: ['savings_opening_payment', 'savings_opening'] },
  { key: 'investment_enrollment_payment', label: 'Investment Enrollment Payment', aliases: ['investment_enrollment_payment', 'investment_enrollment'] },
  { key: 'investment_payment', label: 'Investment Payment', aliases: ['investment_payment', 'investment_collection'] },
  { key: 'deposit', label: 'Deposit', aliases: ['deposit', 'savings_deposit'] },
  { key: 'withdrawal', label: 'Withdrawal', aliases: ['withdrawal', 'savings_withdrawal'] },
];

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toISTDateISO(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const d = new Date(hasTimezone ? raw : `${raw}Z`);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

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
    record?._business_date,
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

function unwrapObject(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function unwrapList(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object');
  value = unwrapObject(value);
  const list = value?.branch_cash_days || value?.cash_days || value?.transactions || value?.items || value?.results;
  return Array.isArray(list) ? list.filter((item) => item && typeof item === 'object') : [];
}

function unwrapCashDays(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object');
  if (!value || typeof value !== 'object') return [];
  const list =
    value.branch_cash_days ||
    value.cash_days ||
    value.today_cash_days ||
    value.items ||
    value.results ||
    (Array.isArray(value.today) ? value.today : null);
  if (Array.isArray(list)) return list.filter((item) => item && typeof item === 'object');
  const day = value.branch_cash_day || value.cash_day || value.today;
  if (day && typeof day === 'object' && !Array.isArray(day)) return [day];
  return [value];
}

function formatCurrency(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  const amount = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatCount(value, fallback = '0') {
  if (value === null || value === undefined || value === '') return fallback;
  const count = Number(value);
  return Number.isFinite(count) ? new Intl.NumberFormat('en-IN').format(count) : fallback;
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
        hour12: true,
      }
    : {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      };
  return date.toLocaleString('en-IN', options).replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function normalizeType(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function formatBankTransactionType(value) {
  const norm = normalizeType(value);
  if (!norm) return '—';
  const labels = {
    super_admin_credit: 'Head Office Credit',
    admin_credit: 'Head Office Credit',
    cash_day_opening: 'Cash Day Opening',
    opening_cash: 'Cash Day Opening',
    additional_opening_cash: 'Additional Opening Cash',
    cash_day_additional_opening: 'Additional Opening Cash',
    additional_opening: 'Additional Opening Cash',
    cash_day_closing_return: 'Cash Day Closing Return',
    cash_day_closing: 'Cash Day Closing Return',
    closing_return: 'Cash Day Closing Return',
  };
  if (labels[norm]) return labels[norm];
  return norm
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatCashTransactionType(value) {
  const norm = normalizeType(value);
  if (!norm) return '—';
  const labels = {
    member_registration_payment: 'Member Registration Payment',
    share_purchase_payment: 'Share Purchase Payment',
    savings_opening_payment: 'Savings Opening Payment',
    investment_enrollment_payment: 'Investment Enrollment Payment',
    investment_payment: 'Investment Payment',
    savings_deposit: 'Deposit',
    deposit: 'Deposit',
    savings_withdrawal: 'Withdrawal',
    withdrawal: 'Withdrawal',
  };
  if (labels[norm]) return labels[norm];
  return norm
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatDirection(value, transactionType) {
  const raw = normalizeType(value || '');
  if (/credit|inflow|received|inbound|^in$/.test(raw)) return 'Credit';
  if (/debit|outflow|withdrawal|outbound|^out$/.test(raw)) return 'Debit';
  const typeNorm = normalizeType(transactionType);
  if (/super_admin_credit|closing_return/.test(typeNorm)) return 'Credit';
  if (/opening/.test(typeNorm)) return 'Debit';
  return value ? String(value) : '—';
}

function getSummaryValue(report, key) {
  if (report && Object.prototype.hasOwnProperty.call(report, key) && report[key] !== undefined) {
    return report[key];
  }
  return report?.summary?.[key];
}

function getFirstPresent(obj, ...keys) {
  for (const key of keys) {
    if (obj && obj[key] !== null && obj[key] !== undefined && obj[key] !== '') {
      return obj[key];
    }
  }
  return null;
}

function StatusBadge({ value }) {
  if (value === null || value === undefined || value === '') {
    return <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">—</span>;
  }
  const normalized = String(value).toLowerCase().replace(/[_-]+/g, ' ');
  const tone = /approved|accepted|verified|open/.test(normalized)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /rejected|returned|correction|failed/.test(normalized)
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : /not submitted|holiday|closed/.test(normalized)
        ? 'bg-slate-100 text-slate-700 ring-slate-200'
        : 'bg-amber-50 text-amber-800 ring-amber-200';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {normalized}
    </span>
  );
}

function SectionShell({ title, subtitle, icon: Icon, action, children }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-3">
          {Icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
              <Icon className="h-5 w-5" />
            </span>
          )}
          <div>
            <h2 className="text-base font-black text-slate-900 sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </section>
  );
}

function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-bold underline hover:text-rose-950">
          Retry
        </button>
      )}
    </div>
  );
}

export default function AccountantDailyCashDashboard({ staffData = {}, onRefreshProfile }) {
  const [todayDate, setTodayDate] = useState(getTodayISO);
  const [refreshingAll, setRefreshingAll] = useState(false);

  // Top-level Date Range Filter
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);
  const [dateFilterError, setDateFilterError] = useState('');

  // Bank Balance & Bank Transactions state
  const [bankState, setBankState] = useState({ status: 'loading', data: null, error: '' });
  const [bankOffset, setBankOffset] = useState(0);

  // Today Cash Days state (for opening / additional opening actions)
  const [todayCashDays, setTodayCashDays] = useState([]);
  const [todayError, setTodayError] = useState('');

  // Cash Day Report state (summary, cash position, allocations, transactions_by_type, transactions, status counts)
  const [reportState, setReportState] = useState({ status: 'loading', data: null, error: '' });
  const [reportOffset, setReportOffset] = useState(0);
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [selectedTxModal, setSelectedTxModal] = useState(null);

  // Opening Cash Submission / Correction states
  const [openingDate, setOpeningDate] = useState(getTodayISO);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingBusy, setOpeningBusy] = useState(false);
  const [openingError, setOpeningError] = useState('');
  const [openingConfirmationOpen, setOpeningConfirmationOpen] = useState(false);
  const [openingSuccessMessage, setOpeningSuccessMessage] = useState('');
  const [submittedOpening, setSubmittedOpening] = useState(null);
  const [correctionAmount, setCorrectionAmount] = useState('');
  const [correctionBusy, setCorrectionBusy] = useState(false);
  const [correctionError, setCorrectionError] = useState('');

  // Additional Opening Cash modal states
  const [additionalOpeningDay, setAdditionalOpeningDay] = useState(null);
  const [additionalOpeningAmount, setAdditionalOpeningAmount] = useState('');
  const [additionalOpeningNote, setAdditionalOpeningNote] = useState('');
  const [additionalOpeningBusy, setAdditionalOpeningBusy] = useState(false);
  const [additionalOpeningError, setAdditionalOpeningError] = useState('');
  const [additionalOpeningSuccessMessage, setAdditionalOpeningSuccessMessage] = useState('');

  // Pending Closing Reviews state
  const [pendingClosings, setPendingClosings] = useState([]);
  const [loadingClosings, setLoadingClosings] = useState(true);
  const [closingsError, setClosingsError] = useState('');
  const [decisionNotes, setDecisionNotes] = useState({});
  const [busyDayId, setBusyDayId] = useState(null);
  const [decisionError, setDecisionError] = useState('');
  const [closingConfirmation, setClosingConfirmation] = useState(null);
  const [closingSuccessMessage, setClosingSuccessMessage] = useState('');
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loadingDetailsId, setLoadingDetailsId] = useState(null);
  const [detailsError, setDetailsError] = useState('');

  const activeFromDate = appliedRange?.from_date || todayDate;
  const activeToDate = appliedRange?.to_date || todayDate;

  const loadBankBalance = useCallback(async (offset = bankOffset, range = appliedRange) => {
    const fromDate = range?.from_date || todayDate;
    const toDate = range?.to_date || todayDate;
    setBankState((prev) => ({ status: 'loading', data: prev.data, error: '' }));
    try {
      const res = await getAccountantBranchBankBalance({
        limit: BANK_PAGE_SIZE,
        offset,
        from_date: fromDate,
        to_date: toDate,
      });
      const data = unwrapObject(res);
      setBankState({ status: 'loaded', data, error: '' });
    } catch (err) {
      setBankState((prev) => ({
        status: 'error',
        data: prev.data,
        error: err.message || 'Unable to load branch bank balance.',
      }));
    }
  }, [appliedRange, bankOffset, todayDate]);

  const loadTodayCashDays = useCallback(async () => {
    setTodayError('');
    try {
      const res = await getAccountantTodayBranchCashDays();
      setTodayCashDays(unwrapCashDays(res));
    } catch (err) {
      setTodayError(err.message || "Unable to load today's branch cash days.");
    }
  }, []);

  const loadReport = useCallback(async (offset = reportOffset, range = appliedRange) => {
    const fromDate = range?.from_date || todayDate;
    const toDate = range?.to_date || todayDate;
    setReportState((prev) => ({ status: 'loading', data: prev.data, error: '' }));
    try {
      const res = await getAccountantBranchCashDayReport({
        from_date: fromDate,
        to_date: toDate,
        limit: REPORT_PAGE_SIZE,
        offset,
      });
      const data = unwrapObject(res);
      setReportState({ status: 'loaded', data, error: '' });
    } catch (err) {
      setReportState((prev) => ({
        status: 'error',
        data: prev.data,
        error: err.message || 'Unable to load cash day report.',
      }));
    }
  }, [appliedRange, reportOffset, todayDate]);

  const loadPendingClosings = useCallback(async (silent = false) => {
    if (!silent) setLoadingClosings(true);
    try {
      const list = unwrapList(await getAccountantPendingBranchClosings());
      setPendingClosings(list);
      setClosingsError('');
    } catch (err) {
      setClosingsError(err.message || 'Unable to load cash days awaiting closing review.');
    } finally {
      if (!silent) setLoadingClosings(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshingAll(true);
    try {
      await Promise.all([
        onRefreshProfile ? onRefreshProfile() : Promise.resolve(),
        loadBankBalance(bankOffset, appliedRange),
        loadTodayCashDays(false),
        loadReport(reportOffset, appliedRange),
        loadPendingClosings(false),
      ]);
    } finally {
      setRefreshingAll(false);
    }
  }, [appliedRange, bankOffset, loadBankBalance, loadPendingClosings, loadReport, loadTodayCashDays, onRefreshProfile, reportOffset]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadBankBalance(bankOffset, appliedRange);
    }, 0);
    return () => window.clearTimeout(t);
  }, [appliedRange, bankOffset, loadBankBalance]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadReport(reportOffset, appliedRange);
    }, 0);
    return () => window.clearTimeout(t);
  }, [appliedRange, reportOffset, loadReport]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadTodayCashDays();
      void loadPendingClosings();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadTodayCashDays, loadPendingClosings]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const current = getTodayISO();
      if (current !== todayDate) {
        setTodayDate(current);
        setOpeningDate(current);
        setReportOffset(0);
        setBankOffset(0);
      }
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [todayDate]);

  // Derived data from API responses
  const bankData = bankState.data;
  const report = reportState.data;
  const reportItems = useMemo(
    () => sortRowsLatestFirst(Array.isArray(report?.items) ? report.items : []),
    [report],
  );
  const primaryReportDay = useMemo(
    () =>
      reportItems.find((d) => String(d.business_date || '').slice(0, 10) === todayDate) ||
      reportItems[0] ||
      null,
    [reportItems, todayDate],
  );
  const primaryTodayDay = useMemo(
    () =>
      todayCashDays.find((d) => String(d.business_date || d.date || '').slice(0, 10) === todayDate) ||
      todayCashDays[0] ||
      primaryReportDay,
    [todayCashDays, todayDate, primaryReportDay],
  );

  // Merge live today day and report day (backend-provided fields only)
  const activeDay = primaryReportDay || primaryTodayDay || null;
  const liveTodayStatusDay = primaryTodayDay || primaryReportDay || null;

  // Opening form visibility & correction check
  const hasOpeningForDate = (date) =>
    todayCashDays.some((day) => String(day.business_date || day.date || '').slice(0, 10) === date) ||
    reportItems.some((day) => String(day.business_date || day.date || '').slice(0, 10) === date) ||
    String(submittedOpening?.business_date || submittedOpening?.date || '').slice(0, 10) === date;
  const showOpeningForm = !hasOpeningForDate(openingDate);
  const awaitingCorrectionDay =
    submittedOpening?.status === 'awaiting_cashier'
      ? submittedOpening
      : String(liveTodayStatusDay?.status || '').toLowerCase() === 'awaiting_cashier'
        ? liveTodayStatusDay
        : null;

  // Cash Position values
  const initialOpeningCash = getFirstPresent(activeDay, 'opening_amount', 'opening_cash') ?? getSummaryValue(report, 'opening_amount');
  const totalAcceptedOpeningCash =
    getFirstPresent(activeDay, 'total_accepted_opening_cash') ?? getSummaryValue(report, 'total_accepted_opening_cash');
  const additionalOpeningCash = useMemo(() => {
    const explicit = getFirstPresent(activeDay, 'additional_opening_amount', 'total_additional_opening_cash');
    if (explicit !== null) return explicit;
    if (totalAcceptedOpeningCash !== null && initialOpeningCash !== null) {
      return Number(totalAcceptedOpeningCash) - Number(initialOpeningCash);
    }
    return null;
  }, [activeDay, initialOpeningCash, totalAcceptedOpeningCash]);

  const totalCashReceivedAmount =
    getFirstPresent(activeDay, 'total_cash_received_amount') ?? getSummaryValue(report, 'total_cash_received_amount');
  const totalCashReceivedCount =
    getFirstPresent(activeDay, 'total_cash_received_count') ?? getSummaryValue(report, 'total_cash_received_count');
  const totalCashWithdrawalAmount =
    getFirstPresent(activeDay, 'total_cash_withdrawal_amount') ?? getSummaryValue(report, 'total_cash_withdrawal_amount');
  const totalCashWithdrawalCount =
    getFirstPresent(activeDay, 'total_cash_withdrawal_count') ?? getSummaryValue(report, 'total_cash_withdrawal_count');
  const netCashMovement =
    getFirstPresent(activeDay, 'net_cash_movement') ?? getSummaryValue(report, 'net_cash_movement');
  const expectedClosingAmount =
    getFirstPresent(activeDay, 'expected_closing_amount', 'expected_closing_cash') ?? getSummaryValue(report, 'expected_closing_amount');
  const actualClosingAmount = getFirstPresent(activeDay, 'closing_amount', 'closing_cash');
  const closingDifference = getFirstPresent(activeDay, 'closing_difference');
  const isClosingSubmitted = Boolean(
    actualClosingAmount !== null ||
      getFirstPresent(activeDay, 'closing_submitted_at') ||
      /closed|pending_accountant|approved|needs_correction/i.test(String(activeDay?.status || '')),
  );

  const rawBankList = useMemo(() => {
    const raw =
      bankData?.transactions ||
      bankData?.bank_transactions ||
      bankData?.items ||
      bankData?.history ||
      [];
    return Array.isArray(raw) ? raw : [];
  }, [bankData]);

  // Bank Transactions from accountant/branch-bank-balance
  const bankTransactions = useMemo(() => {
    const seen = new Set();
    const filtered = rawBankList.filter((tx) => {
      if (!tx || typeof tx !== 'object') return false;
      const key = tx.id ?? tx.transaction_id;
      if (key !== undefined && key !== null) {
        if (seen.has(String(key))) return false;
        seen.add(String(key));
      }
      const txDate = toISTDateISO(tx.business_date || tx.occurred_at || tx.transaction_date || tx.created_at);
      if (txDate && (txDate < activeFromDate || txDate > activeToDate)) {
        return false;
      }
      return true;
    });
    return sortRowsLatestFirst(filtered);
  }, [activeFromDate, activeToDate, rawBankList]);

  const handleApplyDateFilter = (e) => {
    e.preventDefault();
    if (!filterFromDate && !filterToDate) {
      setDateFilterError('');
      setAppliedRange(null);
      setBankOffset(0);
      setReportOffset(0);
      return;
    }
    const effectiveFrom = filterFromDate || filterToDate;
    const effectiveTo = filterToDate || filterFromDate;
    if (effectiveFrom > effectiveTo) {
      setDateFilterError('From Date must be on or before To Date.');
      return;
    }
    setDateFilterError('');
    setBankOffset(0);
    setReportOffset(0);
    setAppliedRange({ from_date: effectiveFrom, to_date: effectiveTo });
  };

  const handleClearDateFilter = () => {
    setFilterFromDate('');
    setFilterToDate('');
    setDateFilterError('');
    setAppliedRange(null);
    setBankOffset(0);
    setReportOffset(0);
  };

  const bankLimit = Number(getFirstPresent(bankData, 'limit') ?? BANK_PAGE_SIZE) || BANK_PAGE_SIZE;
  const rawBankTotalCount = Number(
    getFirstPresent(bankData, 'total_bank_transactions', 'total_transactions', 'total_count', 'total') ??
      getSummaryValue(report, 'total_bank_transactions'),
  );
  const bankHasNextPage =
    bankTransactions.length >= bankLimit &&
    rawBankList.length >= bankLimit &&
    (!Number.isFinite(rawBankTotalCount) || bankOffset + rawBankList.length < rawBankTotalCount);
  const bankTotalTransactions =
    bankOffset === 0 && !bankHasNextPage
      ? bankTransactions.length
      : (Number.isFinite(rawBankTotalCount) ? rawBankTotalCount : bankTransactions.length);
  const bankTotalCredits =
    getSummaryValue(report, 'total_bank_credits') ??
    getFirstPresent(bankData, 'total_bank_credits', 'total_credit_amount');
  const superAdminCreditedAmount = useMemo(() => {
    const fromTxs = bankTransactions.reduce((sum, tx) => {
      const norm = normalizeType(tx.transaction_type);
      if (norm === 'super_admin_credit' || norm === 'admin_credit') {
        const val = Number(String(tx.amount ?? 0).replace(/[₹,\s]/g, ''));
        return sum + (Number.isFinite(val) ? Math.abs(val) : 0);
      }
      return sum;
    }, 0);
    if (fromTxs > 0 || bankTransactions.length > 0) return fromTxs;
    return Number(String(bankTotalCredits ?? 0).replace(/[₹,\s]/g, '')) || 0;
  }, [bankTotalCredits, bankTransactions]);

  // Opening Allocations (uses top-level date range report)
  const openingAllocations = useMemo(() => {
    const fromItems = reportItems.flatMap((d) =>
      Array.isArray(d?.opening_allocations)
        ? d.opening_allocations.map((a) => ({ ...a, _business_date: a.business_date || d.business_date }))
        : [],
    );
    if (fromItems.length) return sortRowsLatestFirst(fromItems);
    const list = activeDay?.opening_allocations || report?.opening_allocations || [];
    return sortRowsLatestFirst(Array.isArray(list) ? list : []);
  }, [activeDay, report, reportItems]);

  const displayedTotalAcceptedOpeningCash = useMemo(() => {
    if (appliedRange && reportItems.length) {
      return reportItems.reduce((acc, d) => acc + Number(d?.total_accepted_opening_cash || 0), 0);
    }
    return totalAcceptedOpeningCash;
  }, [appliedRange, reportItems, totalAcceptedOpeningCash]);

  // Transactions By Type (all 7 required categories always shown)
  const categoryBreakdown = useMemo(() => {
    const rawList = Array.isArray(report?.transactions_by_type)
      ? report.transactions_by_type
      : Array.isArray(report?.summary?.transactions_by_type)
        ? report.summary.transactions_by_type
        : Array.isArray(activeDay?.transactions_by_type)
          ? activeDay.transactions_by_type
          : [];

    const byNorm = new Map();
    rawList.forEach((item) => {
      const norm = normalizeType(item?.transaction_type || item?.type);
      if (norm) byNorm.set(norm, item);
    });

    const matchedKeys = new Set();
    const required = REQUIRED_TRANSACTION_CATEGORIES.map((cat) => {
      let found = null;
      for (const alias of cat.aliases) {
        if (byNorm.has(alias)) {
          found = byNorm.get(alias);
          matchedKeys.add(alias);
          break;
        }
      }
      return {
        key: cat.key,
        label: cat.label,
        amount: found ? (found.total_amount ?? found.amount ?? 0) : 0,
        count: found ? (found.transaction_count ?? found.count ?? 0) : 0,
      };
    });

    rawList.forEach((item) => {
      const norm = normalizeType(item?.transaction_type || item?.type);
      if (norm && !matchedKeys.has(norm)) {
        required.push({
          key: norm,
          label: formatCashTransactionType(norm),
          amount: item.total_amount ?? item.amount ?? 0,
          count: item.transaction_count ?? item.count ?? 0,
        });
      }
    });

    return required;
  }, [activeDay, report]);

  // Individual Cash & Bank Transactions (uses top-level date range report + branch bank balance)
  const activeTxItems = reportItems;

  const allCashTransactions = useMemo(() => {
    const cashRows = activeTxItems.flatMap((day) =>
      Array.isArray(day?.transactions) ? day.transactions.map((tx) => ({ day, tx, kind: 'cash' })) : [],
    );
    const fallbackCashRows = !cashRows.length && Array.isArray(report?.transactions)
      ? report.transactions.map((tx) => ({
          day: activeTxItems.find((d) => String(d.id) === String(tx.cash_day_id)) || activeDay,
          tx,
          kind: 'cash',
        }))
      : cashRows;

    const reportBankRows = activeTxItems.flatMap((day) =>
      Array.isArray(day?.bank_transactions) ? day.bank_transactions.map((tx) => ({ day, tx })) : [],
    );
    const topBankRows = Array.isArray(report?.bank_transactions)
      ? report.bank_transactions.map((tx) => ({ day: activeDay, tx }))
      : [];
    const balanceBankRows = bankTransactions.map((tx) => ({ day: activeDay, tx }));

    const seenBankKeys = new Set();
    const combinedBankRows = [...balanceBankRows, ...reportBankRows, ...topBankRows].filter(({ day, tx }) => {
      if (!tx || typeof tx !== 'object') return false;
      const typeNorm = normalizeType(tx.transaction_type);
      if (
        typeNorm === 'head_office_transfer' ||
        typeNorm === 'super_admin_credit' ||
        typeNorm === 'admin_credit'
      ) {
        return false;
      }
      const txDate = toISTDateISO(tx.business_date || tx.occurred_at || tx.transaction_date || tx.created_at || day?.business_date);
      if (txDate && (txDate < activeFromDate || txDate > activeToDate)) return false;
      const key = tx.id ?? tx.transaction_id;
      if (key !== undefined && key !== null) {
        if (seenBankKeys.has(String(key))) return false;
        seenBankKeys.add(String(key));
      }
      return true;
    }).sort((a, b) => {
      const timeA = new Date(a.tx.occurred_at || a.tx.transaction_date || a.tx.created_at || 0).getTime();
      const timeB = new Date(b.tx.occurred_at || b.tx.transaction_date || b.tx.created_at || 0).getTime();
      if (Number.isFinite(timeB) && Number.isFinite(timeA) && timeB !== timeA) return timeB - timeA;
      return Number(b.tx.id ?? b.tx.transaction_id ?? 0) - Number(a.tx.id ?? a.tx.transaction_id ?? 0);
    }).map(({ day, tx }) => ({ day, tx, kind: 'bank' }));

    return sortRowsLatestFirst(
      [...fallbackCashRows, ...combinedBankRows],
      (entry) => entry.tx,
      (entry) => entry.day,
    );
  }, [activeDay, activeFromDate, activeToDate, activeTxItems, bankTransactions, report]);

  const filteredCashTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return allCashTransactions.filter(({ day, tx, kind }) => {
      if (txTypeFilter !== 'all') {
        if (txTypeFilter === 'bank_transaction') {
          if (kind !== 'bank') return false;
        } else {
          if (kind !== 'cash') return false;
          const txNorm = normalizeType(tx.transaction_type);
          const cat = REQUIRED_TRANSACTION_CATEGORIES.find((c) => c.key === txTypeFilter);
          const matchesType = cat ? cat.aliases.includes(txNorm) : txNorm === txTypeFilter;
          if (!matchesType) return false;
        }
      }
      if (!q) return true;
      const hay = [
        tx.transaction_code,
        tx.transaction_id,
        tx.transaction_type,
        kind === 'bank' ? formatBankTransactionType(tx.transaction_type) : formatCashTransactionType(tx.transaction_type),
        tx.member_name,
        tx.member_code,
        tx.actor_name,
        tx.performed_by_name,
        tx.savings_account_number,
        tx.scheme_name,
        tx.scheme_code,
        tx.source_type,
        tx.status,
        tx.note,
        tx.submitted_by_name,
        tx.reviewed_by_name,
        tx.business_date || day?.business_date,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allCashTransactions, txSearch, txTypeFilter]);

  const txTotalCount = Number(
    getFirstPresent(report, 'total', 'total_count') ??
      report?.pagination?.total ??
      report?.meta?.total ??
      NaN,
  );

  // Closing Review Queue: exclude open cash days without a submitted closing
  const validPendingClosings = useMemo(
    () =>
      pendingClosings.filter((day) => {
        const status = String(day?.status || '').toLowerCase();
        const hasSubmittedClosing = Boolean(
          day?.closing_submitted_at ||
            (day?.closing_amount !== null && day?.closing_amount !== undefined && day?.closing_amount !== ''),
        );
        if (status === 'open' && !hasSubmittedClosing) return false;
        return true;
      }),
    [pendingClosings],
  );

  // Handlers for Opening / Correction / Additional Opening / Closing Review
  const handleSubmitOpening = (e) => {
    e.preventDefault();
    const amount = Number(openingAmount);
    if (!openingDate || openingAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setOpeningError('Enter a business date and a valid opening amount.');
      return;
    }
    setOpeningError('');
    setOpeningSuccessMessage('');
    setOpeningConfirmationOpen(true);
  };

  const confirmSubmitOpening = async () => {
    const amount = Number(openingAmount);
    if (!openingDate || openingAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setOpeningError('Enter a business date and a valid opening amount.');
      return;
    }
    setOpeningBusy(true);
    setOpeningError('');
    try {
      const created = unwrapObject(
        await submitAccountantBranchOpening({
          business_date: openingDate,
          opening_amount: amount,
        }),
      );
      setSubmittedOpening(created);
      setCorrectionAmount(String(created?.opening_amount ?? amount));
      setOpeningAmount('');
      setOpeningConfirmationOpen(false);
      setOpeningSuccessMessage(
        `Opening cash of ${formatCurrency(amount)} for ${formatDate(openingDate)} was submitted and sent to the Cashier for acceptance.`,
      );
      await Promise.all([loadTodayCashDays(), loadReport(reportOffset, appliedRange), loadBankBalance(bankOffset, appliedRange)]);
    } catch (err) {
      setOpeningError(err.message || 'Unable to submit the opening cash.');
    } finally {
      setOpeningBusy(false);
    }
  };

  const handleCorrectOpening = async (e) => {
    e.preventDefault();
    if (!awaitingCorrectionDay?.id) return;
    const amount = Number(correctionAmount);
    if (correctionAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setCorrectionError('Enter a valid corrected opening amount.');
      return;
    }
    setCorrectionBusy(true);
    setCorrectionError('');
    try {
      const updated = unwrapObject(
        await correctAccountantBranchOpening(awaitingCorrectionDay.id, { opening_amount: amount }),
      );
      setSubmittedOpening(updated || { ...awaitingCorrectionDay, opening_amount: amount });
      await loadTodayCashDays(true);
      await loadReport(reportOffset, appliedRange);
    } catch (err) {
      setCorrectionError(err.message || 'Unable to correct the opening cash.');
    } finally {
      setCorrectionBusy(false);
    }
  };

  const handleAdditionalOpeningSubmit = async (e) => {
    e.preventDefault();
    if (!additionalOpeningDay?.id || additionalOpeningBusy) return;
    const raw = additionalOpeningAmount.trim();
    const amount = Number(raw);
    if (!raw || !Number.isFinite(amount) || amount <= 0) {
      setAdditionalOpeningError('Enter an additional cash amount greater than zero.');
      return;
    }
    setAdditionalOpeningBusy(true);
    setAdditionalOpeningError('');
    try {
      const note = additionalOpeningNote.trim();
      await submitAccountantAdditionalOpeningCash(additionalOpeningDay.id, {
        amount,
        ...(note ? { note } : {}),
      });
      setAdditionalOpeningDay(null);
      setAdditionalOpeningAmount('');
      setAdditionalOpeningNote('');
      setAdditionalOpeningSuccessMessage(
        `Additional opening cash of ${formatCurrency(amount)} was submitted for Cashier acceptance.`,
      );
      await Promise.all([loadTodayCashDays(), loadReport(reportOffset, appliedRange), loadBankBalance(bankOffset, appliedRange)]);
    } catch (err) {
      setAdditionalOpeningError(err.message || 'Unable to submit additional opening cash.');
    } finally {
      setAdditionalOpeningBusy(false);
    }
  };

  const handleViewDayDetails = async (cashDayId) => {
    setSelectedDetails(null);
    setDetailsError('');
    setLoadingDetailsId(cashDayId);
    try {
      setSelectedDetails(unwrapObject(await getAccountantBranchCashDay(cashDayId)));
    } catch (err) {
      setDetailsError(err.message || 'Unable to load cash day details.');
    } finally {
      setLoadingDetailsId(null);
    }
  };

  const requestClosingDecision = (day, decision) => {
    const note = String(decisionNotes[day.id] || '').trim();
    if (decision === 'needs_correction' && !note) {
      setDecisionError('Add a decision note before returning a closing for correction.');
      return;
    }
    setDecisionError('');
    setClosingConfirmation({ day, decision });
  };

  const confirmClosingDecision = async () => {
    if (!closingConfirmation) return;
    const { day, decision } = closingConfirmation;
    const note = String(decisionNotes[day.id] || '').trim();
    setBusyDayId(day.id);
    setDecisionError('');
    try {
      await decideAccountantBranchClosing(day.id, { decision, note: note || null });
      if (selectedDetails?.id === day.id) setSelectedDetails(null);
      setClosingConfirmation(null);
      const outcome = decision === 'approved' ? 'approved' : 'returned for correction';
      setClosingSuccessMessage(
        `Cash day closing for ${day.branch_name || day.branch_code || 'Branch'} on ${formatDate(day.business_date)} was ${outcome} successfully.`,
      );
      await Promise.all([
        loadPendingClosings(true),
        loadTodayCashDays(true),
        loadReport(reportOffset, appliedRange),
        loadBankBalance(bankOffset, appliedRange),
      ]);
    } catch (err) {
      setDecisionError(err.message || 'Unable to submit the closing decision.');
    } finally {
      setBusyDayId(null);
    }
  };

  const branchName = staffData?.branch?.name || bankData?.branch_name || activeDay?.branch_name || '—';
  const branchCode = staffData?.branch?.branch_code || bankData?.branch_code || activeDay?.branch_code || '—';
  const staffId = staffData?.staff_code || (staffData?.staff_id ? `STF-${staffData.staff_id}` : '—');
  const userRole = staffData?.staff_role?.name || staffData?.role || 'Branch Accountant';
  const topAnchorRef = useRef(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const mainEl = topAnchorRef.current?.closest('main') || document.querySelector('main');
    const updateScroll = () => {
      const winY = window.scrollY || document.documentElement.scrollTop || 0;
      const mainY = mainEl ? mainEl.scrollTop : 0;
      setShowScrollTop(winY > 280 || mainY > 280);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    if (mainEl) mainEl.addEventListener('scroll', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      if (mainEl) mainEl.removeEventListener('scroll', updateScroll);
    };
  }, []);

  const handleScrollToTop = () => {
    const mainEl = topAnchorRef.current?.closest('main') || document.querySelector('main');
    if (mainEl && mainEl.scrollTop > 0) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div ref={topAnchorRef} className="space-y-6">
      {/* 1. Dashboard Header */}
      <header className="rounded-3xl border border-teal-200/80 bg-gradient-to-r from-[#d8f6f0] via-[#e7fbf6] to-[#cdf4ec] p-5 shadow-xs sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white/95 px-3 py-1 text-xs font-bold text-teal-800">
                <Briefcase className="h-3.5 w-3.5 text-teal-600" />
                {userRole}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white/95 px-3 py-1 text-xs font-bold text-slate-700">
                <Building2 className="h-3.5 w-3.5 text-teal-600" />
                Branch Code: <span className="font-mono text-teal-800">{branchCode}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                {staffData?.is_active !== false ? 'Active & Authorized' : 'Inactive'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="h-8 w-1.5 shrink-0 rounded-full bg-teal-600" />
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Branch Cash Reconciliation &amp; Auditing
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200/70 bg-white/90 px-3 py-1.5 text-slate-700">
                <User className="h-3.5 w-3.5 text-teal-600" />
                <span className="text-slate-500">Logged in as:</span>
                <strong className="capitalize text-slate-900">{staffData?.full_name || 'Branch Accountant'}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200/70 bg-white/90 px-3 py-1.5 text-slate-700">
                <span className="text-slate-500">Staff ID:</span>
                <strong className="font-mono text-teal-800">{staffId}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200/70 bg-white/90 px-3 py-1.5 text-slate-700">
                <Building2 className="h-3.5 w-3.5 text-teal-600" />
                <span className="text-slate-500">Branch:</span>
                <strong className="text-slate-900">{branchName}</strong>
              </span>
              {(staffData?.branch?.city || staffData?.branch?.state) && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200/70 bg-white/90 px-3 py-1.5 text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  <strong className="capitalize text-slate-800">
                    {[staffData.branch.city, staffData.branch.state].filter(Boolean).join(', ')}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
            <div className="inline-flex items-center gap-3 rounded-2xl border border-teal-200/80 bg-white/90 px-4 py-2.5 shadow-2xs">
              <CalendarDays className="h-5 w-5 text-teal-700" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today&apos;s Business Date</p>
                <p className="text-sm font-black text-slate-900">{formatDate(todayDate)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={refreshingAll}
              className="inline-flex items-center gap-2 rounded-2xl border border-teal-300 bg-white px-4 py-3 text-xs font-bold text-teal-800 shadow-2xs transition-colors hover:bg-teal-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshingAll ? 'animate-spin' : ''}`} />
              {refreshingAll ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </header>

      {/* Top-level Date Range Filter */}
      <section aria-label="Date range filter" className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <form onSubmit={handleApplyDateFilter} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
            From Date
            <input
              type="date"
              value={filterFromDate}
              onChange={(e) => setFilterFromDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-800 outline-none focus:border-teal-500 sm:text-sm"
            />
          </label>
          <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
            To Date
            <input
              type="date"
              value={filterToDate}
              onChange={(e) => setFilterToDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-800 outline-none focus:border-teal-500 sm:text-sm"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={reportState.status === 'loading' || bankState.status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 sm:py-2.5"
            >
              <Search className="h-3.5 w-3.5" />
              Apply Filter
            </button>
            {(filterFromDate || filterToDate || appliedRange) && (
              <button
                type="button"
                onClick={handleClearDateFilter}
                disabled={reportState.status === 'loading' || bankState.status === 'loading'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-2.5"
              >
                Clear
              </button>
            )}
          </div>
        </form>
        {dateFilterError && <div className="mt-3"><ErrorBanner message={dateFilterError} /></div>}
        <p className="mt-2.5 text-xs font-semibold text-slate-500">
          Showing data for:{' '}
          <span className="text-slate-800">
            {appliedRange
              ? activeFromDate === activeToDate
                ? formatDate(activeFromDate)
                : `${formatDate(activeFromDate)} – ${formatDate(activeToDate)}`
              : `${formatDate(todayDate)} (Today)`}
          </span>
        </p>
      </section>

      {/* 2. Overall Summary Cards */}
      <section aria-label="Overall summary cards" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-2xl border border-teal-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Current Bank Balance</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Landmark className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tabular-nums text-slate-900">
            {bankState.status === 'loading' && !bankData ? 'Loading...' : formatCurrency(bankData?.current_balance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Branch bank account (separate from physical cash)</p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Opening Cash Allocated</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tabular-nums text-slate-900">
            {reportState.status === 'loading' && !report ? 'Loading...' : formatCurrency(totalAcceptedOpeningCash)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Accepted physical cash float for today</p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Cash Received</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tabular-nums text-emerald-700">
            {reportState.status === 'loading' && !report ? 'Loading...' : formatCurrency(totalCashReceivedAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalCashReceivedCount !== null ? `${formatCount(totalCashReceivedCount)} verified cash inflows` : 'Counter & member cash inflows'}
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Cash Withdrawn</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tabular-nums text-rose-700">
            {reportState.status === 'loading' && !report ? 'Loading...' : formatCurrency(totalCashWithdrawalAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalCashWithdrawalCount !== null ? `${formatCount(totalCashWithdrawalCount)} verified cash outflows` : 'Counter & savings cash withdrawals'}
          </p>
        </article>

        <article className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">Head Office Credited Amount</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Landmark className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tabular-nums text-emerald-700">
            {bankState.status === 'loading' && !bankData ? 'Loading...' : formatCurrency(superAdminCreditedAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Branch bank credits from Super Admin</p>
        </article>
      </section>

      {/* 3. Today's Cash Position */}
      <SectionShell
        title="Today's Cash Position"
        subtitle="Physical branch cash reconciliation breakdown and opening cash controls."
        icon={Scale}
        action={
          liveTodayStatusDay?.id && String(liveTodayStatusDay?.status || '').toLowerCase() === 'open' ? (
            <button
              type="button"
              onClick={() => {
                setAdditionalOpeningDay(liveTodayStatusDay);
                setAdditionalOpeningAmount('');
                setAdditionalOpeningNote('');
                setAdditionalOpeningError('');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              <PlusCircle className="h-4 w-4" />
              Add Additional Opening Cash
            </button>
          ) : null
        }
      >
        <ErrorBanner message={todayError} onRetry={() => void loadTodayCashDays()} />
        <ErrorBanner message={reportState.error} onRetry={() => void loadReport(reportOffset, todayDate)} />

        {showOpeningForm && (
          <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
            <h3 className="text-sm font-black text-slate-900">Submit Opening Cash</h3>
            <p className="mt-0.5 text-xs text-slate-600">Allocate opening physical cash from the branch bank account to start the cash day.</p>
            <form onSubmit={handleSubmitOpening} className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Business Date
                <input
                  type="date"
                  value={openingDate}
                  onChange={(e) => setOpeningDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Opening Amount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  placeholder="0.00"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <button
                type="submit"
                disabled={openingBusy}
                className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {openingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit Opening
              </button>
            </form>
            <div className="mt-2"><ErrorBanner message={openingError} /></div>
          </div>
        )}

        {awaitingCorrectionDay && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">
                Opening submitted for {formatDate(awaitingCorrectionDay.business_date)} — Awaiting Cashier Acceptance
              </p>
              <StatusBadge value={awaitingCorrectionDay.status} />
            </div>
            <form onSubmit={handleCorrectOpening} className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Correct Opening Amount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={correctionAmount}
                  onChange={(e) => setCorrectionAmount(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <button
                type="submit"
                disabled={correctionBusy}
                className="self-end rounded-xl border border-teal-300 bg-white px-4 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
              >
                {correctionBusy ? 'Saving...' : 'Correct Before Acceptance'}
              </button>
            </form>
            <div className="mt-2"><ErrorBanner message={correctionError} /></div>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: 'Initial Opening Cash', value: formatCurrency(initialOpeningCash) },
              { label: 'Additional Opening Cash', value: formatCurrency(additionalOpeningCash) },
              { label: 'Total Accepted Opening Cash', value: formatCurrency(totalAcceptedOpeningCash), highlight: true },
              { label: 'Total Cash Received', value: formatCurrency(totalCashReceivedAmount), tone: 'text-emerald-700' },
              { label: 'Total Cash Withdrawn', value: formatCurrency(totalCashWithdrawalAmount), tone: 'text-rose-700' },
              { label: 'Net Cash Movement', value: formatCurrency(netCashMovement) },
              { label: 'Expected Closing Amount', value: formatCurrency(expectedClosingAmount), highlight: true },
              {
                label: 'Actual Closing Amount',
                value: isClosingSubmitted && actualClosingAmount !== null ? formatCurrency(actualClosingAmount) : 'Not Submitted',
                muted: !isClosingSubmitted || actualClosingAmount === null,
              },
              {
                label: 'Closing Difference',
                value:
                  isClosingSubmitted && closingDifference !== null
                    ? formatCurrency(closingDifference)
                    : !isClosingSubmitted
                      ? 'Not Submitted'
                      : '—',
                muted: !isClosingSubmitted || closingDifference === null,
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border p-3.5 ${
                  item.highlight ? 'border-teal-200 bg-teal-50/50' : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{item.label}</p>
                <p
                  className={`mt-1.5 text-base font-black tabular-nums ${
                    item.muted ? 'text-slate-500' : item.tone || 'text-slate-900'
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Calculation Layout */}
          <div className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-gradient-to-b from-teal-50/70 to-white p-4 sm:p-5">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-teal-800">Expected Closing Formula</p>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-600">Total Accepted Opening Cash</dt>
                  <dd className="font-bold tabular-nums text-slate-900">{formatCurrency(totalAcceptedOpeningCash)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-emerald-700">+ Total Cash Received</dt>
                  <dd className="font-bold tabular-nums text-emerald-700">{formatCurrency(totalCashReceivedAmount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-teal-200 pb-2.5">
                  <dt className="text-rose-700">- Total Cash Withdrawn</dt>
                  <dd className="font-bold tabular-nums text-rose-700">{formatCurrency(totalCashWithdrawalAmount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <dt className="font-black text-slate-900">= Expected Closing Amount</dt>
                  <dd className="text-lg font-black tabular-nums text-teal-800">{formatCurrency(expectedClosingAmount)}</dd>
                </div>
              </dl>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Physical cash closing is reconciled against this expected amount when the Cashier submits closing.
            </p>
          </div>
        </div>
      </SectionShell>

      {/* Cash Day Status & Workflow */}
      <SectionShell
        title="Cash Day Status & Workflow"
        subtitle="Current cash day lifecycle statuses and period-level approval counts."
        icon={BadgeCheck}
      >
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: 'Cash Day Status',
              value: liveTodayStatusDay?.status || 'Not Opened',
              icon: String(liveTodayStatusDay?.status || '').toLowerCase() === 'open' ? Unlock : Lock,
            },
            {
              label: 'Accountant Approval',
              value: liveTodayStatusDay?.accountant_approval_status || 'Not Submitted',
            },
            {
              label: 'Opening Cash Allocation',
              value: liveTodayStatusDay?.opening_accepted_at
                ? 'Accepted'
                : liveTodayStatusDay?.opening_submitted_at
                  ? 'Pending Cashier'
                  : 'Not Submitted',
            },
            {
              label: 'Closing Submission',
              value: isClosingSubmitted ? 'Submitted' : 'Not Submitted',
            },
            {
              label: 'Closing Approval',
              value: liveTodayStatusDay?.closing_approved_at
                ? 'Approved'
                : isClosingSubmitted
                  ? 'Pending Review'
                  : 'Not Submitted',
            },
          ].map((step) => (
            <div key={step.label} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{step.label}</p>
              <div className="mt-2">
                <StatusBadge value={step.value} />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Total Cash Days', key: 'total_cash_days', tone: 'border-teal-200 bg-teal-50/50 text-teal-900' },
            { label: 'Accountant Approved Days', key: 'total_accountant_approved_days', tone: 'border-emerald-200 bg-emerald-50/40 text-emerald-900' },
            { label: 'Accountant Pending Days', key: 'total_accountant_pending_days', tone: 'border-amber-200 bg-amber-50/40 text-amber-900' },
            { label: 'Not Submitted Days', key: 'total_accountant_not_submitted_days', tone: 'border-slate-200 bg-slate-50 text-slate-900' },
            { label: 'Returned Days', key: 'total_accountant_returned_days', tone: 'border-rose-200 bg-rose-50/40 text-rose-900' },
          ].map((stat) => (
            <div key={stat.key} className={`rounded-xl border p-3.5 ${stat.tone}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{stat.label}</p>
              <p className="mt-1.5 text-xl font-black tabular-nums">
                {formatCount(getSummaryValue(report, stat.key))}
              </p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* Cash Transaction Summary */}
      <SectionShell
        title="Cash Transaction Summary"
        subtitle="Category-wise cash breakdown and verified transaction totals."
        icon={Layers}
      >
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Total Verified Transactions</p>
            <p className="mt-1.5 text-lg font-black tabular-nums text-slate-900">
              {formatCount(getSummaryValue(report, 'total_verified_transactions'))}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Total Cash Received</p>
            <p className="mt-1.5 text-lg font-black tabular-nums text-emerald-800">
              {formatCurrency(totalCashReceivedAmount)}
            </p>
            <p className="text-xs text-emerald-700">{formatCount(totalCashReceivedCount)} transactions</p>
          </div>
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700">Total Cash Withdrawal</p>
            <p className="mt-1.5 text-lg font-black tabular-nums text-rose-800">
              {formatCurrency(totalCashWithdrawalAmount)}
            </p>
            <p className="text-xs text-rose-700">{formatCount(totalCashWithdrawalCount)} transactions</p>
          </div>
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-teal-800">Net Cash Movement</p>
            <p className="mt-1.5 text-lg font-black tabular-nums text-slate-900">
              {formatCurrency(netCashMovement)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categoryBreakdown.map((cat) => (
            <article key={cat.key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <h3 className="truncate text-sm font-bold text-slate-800" title={cat.label}>
                {cat.label}
              </h3>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total Amount</dt>
                  <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">{formatCurrency(cat.amount)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Count</dt>
                  <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">{formatCount(cat.count)}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </SectionShell>

      {/* Opening Cash Allocation History */}
      <SectionShell
        title="Opening Cash Allocation History"
        subtitle="Chronological log of initial and additional opening cash allocations."
        icon={Coins}
        action={
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-right">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-rose-700">
              Total Accepted Opening Cash
            </span>
            <span className="text-sm font-black tabular-nums text-rose-700">
              - {formatCurrency(displayedTotalAcceptedOpeningCash)}
            </span>
          </div>
        }
      >
        <p className="mb-3 text-xs font-semibold text-slate-500">
          Showing opening allocations for:{' '}
          <span className="text-slate-800">
            {appliedRange
              ? activeFromDate === activeToDate
                ? formatDate(activeFromDate)
                : `${formatDate(activeFromDate)} – ${formatDate(activeToDate)}`
              : `${formatDate(todayDate)} (Today)`}
          </span>
        </p>

        {reportState.status === 'loading' && !openingAllocations.length ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading opening allocations...
          </div>
        ) : openingAllocations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No opening cash allocations recorded for today.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[74rem] text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-3">Allocation Type</th>
                  <th className="border-b border-slate-200 px-3 py-3">Amount</th>
                  <th className="border-b border-slate-200 px-3 py-3">Submitted By</th>
                  <th className="border-b border-slate-200 px-3 py-3">Submitted Date &amp; Time</th>
                  <th className="border-b border-slate-200 px-3 py-3">Accepted By</th>
                  <th className="border-b border-slate-200 px-3 py-3">Accepted Date &amp; Time</th>
                  <th className="border-b border-slate-200 px-3 py-3">Status</th>
                  <th className="border-b border-slate-200 px-3 py-3">Bank Balance After</th>
                  <th className="border-b border-slate-200 px-3 py-3">Submission Note</th>
                  <th className="border-b border-slate-200 px-3 py-3">Review Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {openingAllocations.map((alloc, idx) => {
                  const typeStr = String(alloc.allocation_type || alloc.type || '').toLowerCase();
                  const isAdditional = typeStr.includes('additional');
                  return (
                    <tr key={alloc.id ?? alloc.allocation_id ?? `alloc-${idx}`} className="hover:bg-teal-50/30">
                      <td className="px-3 py-3 font-semibold text-slate-800">
                        {isAdditional ? 'Additional' : 'Initial'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-bold tabular-nums text-slate-900">
                        {formatCurrency(alloc.amount ?? alloc.allocation_amount)}
                      </td>
                      <td className="px-3 py-3 text-slate-600">{alloc.submitted_by_name || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(alloc.submitted_at, true)}</td>
                      <td className="px-3 py-3 text-slate-600">
                        {alloc.accepted_by_name || alloc.approved_by_name || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                        {formatDate(alloc.accepted_at || alloc.approved_at, true)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge value={alloc.status || alloc.approval_status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-slate-700">
                        {formatCurrency(alloc.bank_balance_after_allocation ?? alloc.bank_balance_after)}
                      </td>
                      <td className="max-w-xs truncate px-3 py-3 text-slate-600" title={alloc.note || alloc.submission_note || ''}>
                        {alloc.note || alloc.submission_note || '—'}
                      </td>
                      <td className="max-w-xs truncate px-3 py-3 text-slate-600" title={alloc.review_note || ''}>
                        {alloc.review_note || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionShell>

      {/* 4. Bank Balance & Bank Transaction History */}
      <SectionShell
        title="Branch Bank Balance & Transaction History"
        subtitle="Live branch bank account balance and bank-level credits and debits."
        icon={Wallet}
        action={
          <button
            type="button"
            onClick={() => void loadBankBalance(bankOffset)}
            disabled={bankState.status === 'loading'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${bankState.status === 'loading' ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      >
        <ErrorBanner message={bankState.error} onRetry={() => void loadBankBalance(bankOffset)} />

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Current Bank Balance', value: formatCurrency(bankData?.current_balance), accent: true },
            { label: 'Branch Name', value: bankData?.branch_name || branchName },
            { label: 'Branch Code', value: bankData?.branch_code || branchCode, mono: true },
            { label: 'Head Office Credited Amount', value: formatCurrency(superAdminCreditedAmount), green: true },
            { label: 'Total Bank Transactions', value: formatCount(bankTotalTransactions, String(bankTransactions.length)) },
          ].map((m) => (
            <div
              key={m.label}
              className={`rounded-xl border p-3.5 ${
                m.accent ? 'border-teal-200 bg-teal-50/60' : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{m.label}</p>
              <p
                className={`mt-1.5 truncate text-sm font-black sm:text-base ${
                  m.mono ? 'font-mono text-slate-800' : m.green ? 'text-emerald-700' : 'text-slate-900'
                }`}
                title={String(m.value)}
              >
                {m.value}
              </p>
            </div>
          ))}
        </div>

        <p className="mb-3 text-xs font-semibold text-slate-500">
          Showing bank transactions for:{' '}
          <span className="text-slate-800">
            {appliedRange
              ? activeFromDate === activeToDate
                ? formatDate(activeFromDate)
                : `${formatDate(activeFromDate)} – ${formatDate(activeToDate)}`
              : `${formatDate(todayDate)} (Today)`}
          </span>
        </p>

        {bankState.status === 'loading' && !bankTransactions.length ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading bank transactions...
          </div>
        ) : bankTransactions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No bank transactions found for this branch.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[64rem] text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-3">Business Date</th>
                    <th className="border-b border-slate-200 px-3 py-3">Transaction Type</th>
                    <th className="border-b border-slate-200 px-3 py-3">Direction</th>
                    <th className="border-b border-slate-200 px-3 py-3">Amount</th>
                    <th className="border-b border-slate-200 px-3 py-3">Balance After</th>
                    <th className="border-b border-slate-200 px-3 py-3">Performed By</th>
                    <th className="border-b border-slate-200 px-3 py-3">Date &amp; Time</th>
                    <th className="border-b border-slate-200 px-3 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bankTransactions.map((tx, idx) => {
                    const dir = formatDirection(tx.direction || tx.transaction_direction, tx.transaction_type);
                    const isCredit = dir === 'Credit';
                    const isDebit = dir === 'Debit';
                    const txTypeNorm = normalizeType(tx.transaction_type);
                    const isOpeningRow = txTypeNorm === 'cash_day_opening' || txTypeNorm === 'opening';
                    let rowInitialBalance =
                      tx.balance_before ??
                      tx.initial_bank_balance ??
                      tx.initial_balance ??
                      tx.opening_balance ??
                      activeDay?.bank_balance_before_opening ??
                      activeDay?.bank_balance_at_start ??
                      null;
                    if ((rowInitialBalance === null || rowInitialBalance === undefined || rowInitialBalance === '') && isOpeningRow) {
                      const afterNum = Number(String(tx.balance_after ?? '').replace(/[₹,\s]/g, ''));
                      const amtNum = Number(String(tx.amount ?? '').replace(/[₹,\s]/g, ''));
                      if (Number.isFinite(afterNum) && Number.isFinite(amtNum)) {
                        rowInitialBalance = isCredit ? afterNum - Math.abs(amtNum) : afterNum + Math.abs(amtNum);
                      }
                    }
                    const hasRowInitial =
                      isOpeningRow &&
                      rowInitialBalance !== null &&
                      rowInitialBalance !== undefined &&
                      rowInitialBalance !== '';
                    return (
                      <tr key={tx.id ?? tx.transaction_id ?? `bank-tx-${idx}`} className="hover:bg-teal-50/30">
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {formatDate(tx.business_date || tx.occurred_at || tx.created_at)}
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-800">
                          {formatBankTransactionType(tx.transaction_type)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isCredit
                                ? 'bg-emerald-50 text-emerald-700'
                                : isDebit
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {dir}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-3 font-bold tabular-nums ${
                            isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                          }`}
                        >
                          {isCredit ? '+' : isDebit ? '-' : ''}
                          {formatCurrency(Math.abs(Number(tx.amount || 0)))}
                          {hasRowInitial && (
                            <span className="mt-1 block text-xs font-semibold text-slate-600">
                              (Initial bank balance : {formatCurrency(rowInitialBalance)})
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-slate-800">
                          {formatCurrency(tx.balance_after)}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {tx.performed_by_name || tx.actor_name || tx.created_by_name || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {formatDate(tx.occurred_at || tx.transaction_date || tx.created_at, true)}
                        </td>
                        <td className="max-w-xs truncate px-3 py-3 text-slate-600" title={tx.note || tx.notes || ''}>
                          {tx.note || tx.notes || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {bankTransactions.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span>
                  Showing {formatCount(bankOffset + 1)}–{formatCount(bankOffset + bankTransactions.length)}
                  {Number.isFinite(Number(bankTotalTransactions)) && Number(bankTotalTransactions) > 0
                    ? ` of ${formatCount(bankTotalTransactions)}`
                    : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBankOffset((prev) => Math.max(0, prev - bankLimit))}
                    disabled={bankState.status === 'loading' || bankOffset === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setBankOffset((prev) => prev + bankLimit)}
                    disabled={bankState.status === 'loading' || !bankHasNextPage}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </SectionShell>

      {/* 5. Opening Cash Allocation History */}
      {/* 7. Individual Cash Transactions */}
      <SectionShell
        title="Individual Cash Transactions"
        subtitle="Detailed ledger of branch cash transactions."
        icon={FileCheck2}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={txTypeFilter}
              onChange={(e) => setTxTypeFilter(e.target.value)}
              aria-label="Filter by transaction type"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="all">All Transaction Types</option>
              <option value="bank_transaction">Bank Transactions</option>
              {REQUIRED_TRANSACTION_CATEGORIES.map((cat) => (
                <option key={cat.key} value={cat.key}>
                  {cat.label}
                </option>
              ))}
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
          </div>
        }
      >
        <div className="mb-4 rounded-xl border border-teal-200/80 bg-teal-50/30 p-3.5">
          <p className="mb-2.5 text-[11px] font-black uppercase tracking-wider text-teal-800">
            Expected Closing Formula
          </p>
          <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5">
              <dt className="text-[11px] font-semibold text-slate-500">Total Accepted Opening Cash</dt>
              <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">
                {formatCurrency(displayedTotalAcceptedOpeningCash)}
              </dd>
            </div>
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5">
              <dt className="text-[11px] font-semibold text-emerald-700">+ Total Cash Received</dt>
              <dd className="mt-1 text-sm font-black tabular-nums text-emerald-700">
                {formatCurrency(totalCashReceivedAmount)}
              </dd>
            </div>
            <div className="rounded-lg border border-rose-200/80 bg-rose-50/40 px-3 py-2.5">
              <dt className="text-[11px] font-semibold text-rose-700">- Total Cash Withdrawn</dt>
              <dd className="mt-1 text-sm font-black tabular-nums text-rose-700">
                {formatCurrency(totalCashWithdrawalAmount)}
              </dd>
            </div>
            <div className="rounded-lg border border-teal-300 bg-teal-50/70 px-3 py-2.5">
              <dt className="text-[11px] font-bold text-teal-900">= Expected Closing Amount</dt>
              <dd className="mt-1 text-base font-black tabular-nums text-teal-900">
                {formatCurrency(expectedClosingAmount)}
              </dd>
            </div>
          </dl>
        </div>

        <p className="mb-3 text-xs font-semibold text-slate-500">
          Showing transactions for:{' '}
          <span className="text-slate-800">
            {appliedRange
              ? activeFromDate === activeToDate
                ? formatDate(activeFromDate)
                : `${formatDate(activeFromDate)} – ${formatDate(activeToDate)}`
              : `${formatDate(todayDate)} (Today)`}
          </span>
        </p>

        {reportState.status === 'loading' && !allCashTransactions.length ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading individual transactions...
          </div>
        ) : filteredCashTransactions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            {txSearch ? 'No transactions match your search.' : 'No individual cash transactions recorded yet.'}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[44rem] border-collapse text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
                  <tr>
                    <th className="border-b border-r border-slate-200 px-3 py-3">Business Date</th>
                    <th className="border-b border-r border-slate-200 px-3 py-3">Transaction Type</th>
                    <th className="border-b border-r border-slate-200 px-3 py-3">Amount</th>
                    <th className="border-b border-r border-slate-200 px-3 py-3">Status</th>
                    <th className="border-b border-slate-200 px-3 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCashTransactions.map(({ day, tx, kind = 'cash' }, idx) => {
                    const isBank = kind === 'bank';
                    const typeNorm = normalizeType(tx.transaction_type);
                    const typeLabel = isBank
                      ? formatBankTransactionType(tx.transaction_type)
                      : formatCashTransactionType(tx.transaction_type);
                    const creditDebit = isBank
                      ? formatDirection(tx.direction || tx.transaction_direction, tx.transaction_type)
                      : (/withdrawal|debit/.test(typeNorm) ? 'Debit' : 'Credit');
                    const isCredit = creditDebit === 'Credit';
                    const isDebit = creditDebit === 'Debit';
                    const statusLabel =
                      typeNorm === 'super_admin_credit' || typeNorm === 'admin_credit'
                        ? 'Credit (Credited to Branch Account)'
                        : creditDebit;
                    return (
                      <tr key={`${kind}-${tx.id ?? tx.transaction_id ?? tx.transaction_code ?? `tx-${idx}`}`} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
                        <td className="whitespace-nowrap border-r border-slate-100 px-3 py-3 text-slate-600">
                          {formatDate(tx.business_date || day?.business_date)}
                        </td>
                        <td
                          className={`whitespace-nowrap border-r border-slate-100 px-3 py-3 font-semibold ${
                            isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                          }`}
                        >
                          {typeLabel}
                        </td>
                        <td
                          className={`whitespace-nowrap border-r border-slate-100 px-3 py-3 font-bold tabular-nums ${
                            isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                          }`}
                        >
                          {isCredit ? '+' : isDebit ? '-' : ''}
                          {formatCurrency(Math.abs(Number(tx.amount || 0)))}
                        </td>
                        <td className="whitespace-nowrap border-r border-slate-100 px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                              isCredit
                                ? 'bg-emerald-50 text-emerald-700'
                                : isDebit
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedTxModal({ day, tx, kind })}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {activeTxItems.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span>
                  {formatCount(filteredCashTransactions.length)} transaction(s) · page offset {formatCount(reportOffset + 1)}–
                  {formatCount(reportOffset + activeTxItems.length)}
                  {Number.isFinite(txTotalCount) ? ` of ${formatCount(txTotalCount)}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReportOffset(Math.max(0, reportOffset - REPORT_PAGE_SIZE))}
                    disabled={reportState.status === 'loading' || reportOffset === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOffset(reportOffset + REPORT_PAGE_SIZE)}
                    disabled={
                      reportState.status === 'loading' ||
                      (Number.isFinite(txTotalCount)
                        ? reportOffset + activeTxItems.length >= txTotalCount
                        : activeTxItems.length < REPORT_PAGE_SIZE)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </SectionShell>

      {/* 9. Cash Days Awaiting Closing Review */}
      <SectionShell
        title="Cash Days Awaiting Closing Review"
        subtitle="Submitted cashier closings ready for accountant verification and approval."
        icon={Clock3}
        action={
          <button
            type="button"
            onClick={() => void loadPendingClosings()}
            disabled={loadingClosings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingClosings ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      >
        <ErrorBanner message={closingsError} onRetry={() => void loadPendingClosings()} />
        <ErrorBanner message={decisionError} />
        <ErrorBanner message={detailsError} />

        {loadingClosings ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading cash days awaiting closing review...
          </div>
        ) : validPendingClosings.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No cash days are currently awaiting closing review.
          </p>
        ) : (
          <div className="space-y-4">
            {validPendingClosings.map((day) => {
              const diff =
                day.closing_difference !== null && day.closing_difference !== undefined && day.closing_difference !== ''
                  ? day.closing_difference
                  : day.closing_amount !== null && day.closing_amount !== undefined && day.expected_closing_amount !== null && day.expected_closing_amount !== undefined
                    ? Number(day.closing_amount) - Number(day.expected_closing_amount)
                    : null;

              return (
                <article key={day.id} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-black text-slate-900">
                        {day.branch_name || day.branch_code || branchName} · {formatDate(day.business_date)}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Submitted by <strong>{day.closing_submitted_by_name || 'Cashier'}</strong> on{' '}
                        {formatDate(day.closing_submitted_at, true)}
                      </p>
                      {day.closing_note && (
                        <p className="mt-1 text-xs text-slate-600">
                          <span className="font-semibold">Submission Note:</span> {day.closing_note}
                        </p>
                      )}
                    </div>
                    <StatusBadge value={day.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Expected Closing</dt>
                      <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">
                        {formatCurrency(day.expected_closing_amount)}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Submitted Closing</dt>
                      <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">
                        {formatCurrency(day.closing_amount)}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Difference</dt>
                      <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">{formatCurrency(diff)}</dd>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total Accepted Opening Cash</dt>
                      <dd className="mt-1 text-sm font-black tabular-nums text-slate-900">
                        {formatCurrency(day.total_accepted_opening_cash ?? day.opening_amount)}
                      </dd>
                    </div>
                  </dl>

                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Decision Note
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={decisionNotes[day.id] || ''}
                      onChange={(e) => setDecisionNotes((prev) => ({ ...prev, [day.id]: e.target.value }))}
                      placeholder="Required when returning for correction"
                      className="resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleViewDayDetails(day.id)}
                      disabled={loadingDetailsId === day.id}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {loadingDetailsId === day.id ? 'Loading...' : 'View Day Details'}
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => requestClosingDecision(day, 'needs_correction')}
                        disabled={busyDayId === day.id}
                        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Return for Correction
                      </button>
                      <button
                        type="button"
                        onClick={() => requestClosingDecision(day, 'approved')}
                        disabled={busyDayId === day.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {busyDayId === day.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Approve Closing
                      </button>
                    </div>
                  </div>

                </article>
              );
            })}
          </div>
        )}
      </SectionShell>

      {/* Day Details Modal */}
      {selectedDetails && (() => {
        const dayBusinessDate = toISTDateISO(selectedDetails.business_date);
        const dayCashTxs = Array.isArray(selectedDetails.transactions) ? selectedDetails.transactions : [];
        const dayBankRaw = Array.isArray(selectedDetails.bank_transactions) ? selectedDetails.bank_transactions : [];
        const globalBankRaw = Array.isArray(bankData?.transactions || bankData?.bank_transactions || bankData?.items || bankData?.history)
          ? (bankData?.transactions || bankData?.bank_transactions || bankData?.items || bankData?.history)
          : [];
        const seenBankIds = new Set();
        const combinedBankTxs = [...globalBankRaw, ...dayBankRaw].filter((tx) => {
          if (!tx || typeof tx !== 'object') return false;
          const txDate = toISTDateISO(tx.business_date || tx.occurred_at || tx.transaction_date || tx.created_at);
          if (dayBusinessDate && txDate && txDate !== dayBusinessDate) return false;
          const key = tx.id ?? tx.transaction_id;
          if (key !== undefined && key !== null) {
            if (seenBankIds.has(String(key))) return false;
            seenBankIds.add(String(key));
          }
          return true;
        }).sort((a, b) => {
          const timeA = new Date(a.occurred_at || a.transaction_date || a.created_at || 0).getTime();
          const timeB = new Date(b.occurred_at || b.transaction_date || b.created_at || 0).getTime();
          if (Number.isFinite(timeB) && Number.isFinite(timeA) && timeB !== timeA) return timeB - timeA;
          return Number(b.id ?? b.transaction_id ?? 0) - Number(a.id ?? a.transaction_id ?? 0);
        });
        const superAdminCredited = combinedBankTxs.reduce((sum, tx) => {
          const norm = normalizeType(tx.transaction_type);
          if (norm === 'super_admin_credit' || norm === 'admin_credit') {
            return sum + Math.abs(Number(tx.amount || 0));
          }
          return sum;
        }, 0);
        const combinedRows = sortRowsLatestFirst(
          [
            ...dayCashTxs.map((t) => ({ kind: 'cash', record: t })),
            ...combinedBankTxs.map((t) => ({ kind: 'bank', record: t })),
          ],
          (entry) => entry.record,
          () => selectedDetails,
        );

        return (
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSelectedDetails(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="day-details-modal-title"
              className="my-auto max-h-[90vh] w-full max-w-5xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 id="day-details-modal-title" className="text-lg font-black text-slate-900">
                    Day Details · {selectedDetails.branch_name || selectedDetails.branch_code || branchName}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Business Date: {formatDate(selectedDetails.business_date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetails(null)}
                  aria-label="Close day details"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3">
                  <p className="text-xs font-bold text-slate-600">Expected Closing</p>
                  <p className="mt-1.5 text-sm font-black tabular-nums text-sky-900">
                    {formatCurrency(selectedDetails.expected_closing_amount ?? selectedDetails.expected_closing_cash)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-xs font-bold text-slate-600">Submitted Closing</p>
                  <p className="mt-1.5 text-sm font-black tabular-nums text-emerald-700">
                    {formatCurrency(selectedDetails.closing_amount ?? selectedDetails.closing_cash)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="text-xs font-bold text-slate-600">Difference</p>
                  <p
                    className={`mt-1.5 text-sm font-black tabular-nums ${
                      Number(selectedDetails.closing_difference || 0) < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCurrency(selectedDetails.closing_difference)}
                  </p>
                </div>
                <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 p-3">
                  <p className="text-xs font-bold text-slate-600">Total Accepted Opening Cash</p>
                  <p className="mt-1.5 text-sm font-black tabular-nums text-teal-900">
                    {formatCurrency(selectedDetails.total_accepted_opening_cash ?? selectedDetails.opening_amount)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-xs font-bold text-slate-600">Head Office Credited</p>
                  <p className="mt-1.5 text-sm font-black tabular-nums text-emerald-700">
                    {formatCurrency(superAdminCredited)}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-900">
                    Transactions ({formatCount(combinedRows.length)})
                  </h3>
                  <StatusBadge value={selectedDetails.status} />
                </div>
                {combinedRows.length ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[40rem] border-collapse text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-xs">
                        <tr>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Business Date</th>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Transaction Type</th>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Amount</th>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Status</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {combinedRows.map(({ kind, record }, idx) => {
                          const isCash = kind === 'cash';
                          const typeLabel = isCash
                            ? formatCashTransactionType(record.transaction_type)
                            : formatBankTransactionType(record.transaction_type);
                          const typeNorm = normalizeType(record.transaction_type);
                          const creditDebit = isCash
                            ? (/withdrawal|debit/.test(typeNorm) ? 'Debit' : 'Credit')
                            : formatDirection(record.direction || record.transaction_direction, record.transaction_type);
                          const isCredit = creditDebit === 'Credit';
                          const isDebit = creditDebit === 'Debit';
                          const statusLabel =
                            typeNorm === 'super_admin_credit' || typeNorm === 'admin_credit'
                              ? 'Credit (Credited to Branch Account)'
                              : creditDebit;
                          return (
                            <tr key={`${kind}-${record.id ?? record.transaction_id ?? idx}`} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
                              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5 text-slate-600">
                                {formatDate(record.business_date || selectedDetails.business_date)}
                              </td>
                              <td
                                className={`whitespace-nowrap border-r border-slate-100 px-3 py-2.5 font-semibold ${
                                  isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                                }`}
                              >
                                {typeLabel}
                              </td>
                              <td
                                className={`whitespace-nowrap border-r border-slate-100 px-3 py-2.5 font-bold tabular-nums ${
                                  isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                                }`}
                              >
                                {isCredit ? '+' : isDebit ? '-' : ''}
                                {formatCurrency(Math.abs(Number(record.amount || 0)))}
                              </td>
                              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    isCredit
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : isDebit
                                        ? 'bg-rose-50 text-rose-700'
                                        : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => setSelectedTxModal({ day: selectedDetails, tx: record, kind })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View Details
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                    No transactions recorded for this cash day.
                  </p>
                )}
              </div>
            </section>
          </div>
        );
      })()}

      {/* Transaction Details Modal */}
      {selectedTxModal && (
        <TransactionDetailModal selected={selectedTxModal} onClose={() => setSelectedTxModal(null)} />
      )}

      {/* Opening Confirmation Modal */}
      {openingConfirmationOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !openingBusy) setOpeningConfirmationOpen(false);
          }}
        >
          <section role="dialog" aria-modal="true" className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">Confirm Opening Cash Submission</h2>
                <p className="mt-1 text-sm text-slate-600">Submit this opening amount for Cashier acceptance?</p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <dt className="text-[10px] font-bold uppercase text-slate-400">Business Date</dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">{formatDate(openingDate)}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase text-slate-400">Opening Amount</dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">{formatCurrency(Number(openingAmount))}</dd>
              </div>
            </dl>
            <ErrorBanner message={openingError} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpeningConfirmationOpen(false)}
                disabled={openingBusy}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmSubmitOpening()}
                disabled={openingBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {openingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Submit
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Opening Success Modal */}
      {openingSuccessMessage && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-black text-slate-900">Opening Submitted Successfully</h2>
            <p className="text-sm text-slate-600">{openingSuccessMessage}</p>
            <button
              type="button"
              onClick={() => setOpeningSuccessMessage('')}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </section>
        </div>
      )}

      {/* Additional Opening Modal */}
      {additionalOpeningDay && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !additionalOpeningBusy) setAdditionalOpeningDay(null);
          }}
        >
          <section role="dialog" aria-modal="true" className="my-auto w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                <PlusCircle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">Add Additional Opening Cash</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Assign more cash to {additionalOpeningDay.branch_name || branchName} for{' '}
                  {formatDate(additionalOpeningDay.business_date)}. The Cashier must accept before the bank is debited.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdditionalOpeningDay(null)}
                disabled={additionalOpeningBusy}
                className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdditionalOpeningSubmit} className="space-y-4">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Additional Cash Amount (₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={additionalOpeningAmount}
                  onChange={(e) => setAdditionalOpeningAmount(e.target.value)}
                  disabled={additionalOpeningBusy}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Note (optional)
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={additionalOpeningNote}
                  onChange={(e) => setAdditionalOpeningNote(e.target.value)}
                  disabled={additionalOpeningBusy}
                  placeholder="Add a note for the additional cash allocation"
                  className="w-full resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <ErrorBanner message={additionalOpeningError} />
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setAdditionalOpeningDay(null)}
                  disabled={additionalOpeningBusy}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={additionalOpeningBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {additionalOpeningBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {additionalOpeningBusy ? 'Submitting...' : 'Submit Additional Cash'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Additional Opening Success Modal */}
      {additionalOpeningSuccessMessage && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-black text-slate-900">Additional Cash Submitted</h2>
            <p className="text-sm text-slate-600">{additionalOpeningSuccessMessage}</p>
            <button
              type="button"
              onClick={() => setAdditionalOpeningSuccessMessage('')}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </section>
        </div>
      )}

      {/* Closing Decision Confirmation Modal */}
      {closingConfirmation && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && busyDayId !== closingConfirmation.day.id) setClosingConfirmation(null);
          }}
        >
          <section role="dialog" aria-modal="true" className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  closingConfirmation.decision === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                }`}
              >
                {closingConfirmation.decision === 'approved' ? <Check className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {closingConfirmation.decision === 'approved' ? 'Confirm Closing Approval' : 'Confirm Return for Correction'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {closingConfirmation.decision === 'approved'
                    ? "Confirm that you have reviewed the cashier's closing details and want to approve this cash day."
                    : 'This will return the closing to the cashier for correction.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosingConfirmation(null)}
                disabled={busyDayId === closingConfirmation.day.id}
                className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-bold text-slate-900">
                {closingConfirmation.day.branch_name || branchName} · {formatDate(closingConfirmation.day.business_date)}
              </p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">Expected Closing</dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatCurrency(closingConfirmation.day.expected_closing_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-400">Cashier Closing</dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatCurrency(closingConfirmation.day.closing_amount)}
                  </dd>
                </div>
              </dl>
              {String(decisionNotes[closingConfirmation.day.id] || '').trim() && (
                <p className="border-t border-slate-200 pt-3 text-sm text-slate-700">
                  <strong>Decision Note: </strong>
                  {String(decisionNotes[closingConfirmation.day.id]).trim()}
                </p>
              )}
            </div>
            <ErrorBanner message={decisionError} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClosingConfirmation(null)}
                disabled={busyDayId === closingConfirmation.day.id}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmClosingDecision()}
                disabled={busyDayId === closingConfirmation.day.id}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-white ${
                  closingConfirmation.decision === 'approved' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-amber-700 hover:bg-amber-800'
                }`}
              >
                {busyDayId === closingConfirmation.day.id && <Loader2 className="h-4 w-4 animate-spin" />}
                {closingConfirmation.decision === 'approved' ? 'Confirm Approval' : 'Confirm Return'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Closing Success Modal */}
      {closingSuccessMessage && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-black text-slate-900">Decision Submitted Successfully</h2>
            <p className="text-sm text-slate-600">{closingSuccessMessage}</p>
            <button
              type="button"
              onClick={() => setClosingSuccessMessage('')}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </section>
        </div>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Scroll to top"
          title="Back to top"
          className="fixed bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-teal-200 bg-teal-700 text-white shadow-lg transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500/50"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

function TransactionDetailModal({ selected, onClose }) {
  const { day, tx, kind = 'cash' } = selected;
  const isBank = kind === 'bank';
  const bankDirection = isBank ? formatDirection(tx.direction || tx.transaction_direction, tx.transaction_type) : null;

  const availableFields = (fields) =>
    fields.filter((f) => f.value !== null && f.value !== undefined && f.value !== '');

  const generalFields = isBank
    ? availableFields([
        { label: 'Business Date', value: formatDate(tx.business_date || day?.business_date) },
        { label: 'Transaction Type', value: formatBankTransactionType(tx.transaction_type) },
        { label: 'Direction', value: bankDirection },
        { label: 'Amount', value: formatCurrency(Math.abs(Number(tx.amount || 0))) },
        { label: 'Balance After', value: tx.balance_after !== null && tx.balance_after !== undefined ? formatCurrency(tx.balance_after) : null },
      ])
    : availableFields([
        { label: 'Business Date', value: formatDate(tx.business_date || day?.business_date) },
        { label: 'Transaction Code', value: tx.transaction_code, mono: true },
        { label: 'Transaction Type', value: formatCashTransactionType(tx.transaction_type) },
        { label: 'Amount', value: formatCurrency(tx.amount) },
        { label: 'Source Type', value: tx.source_type ? String(tx.source_type).replace(/[_-]+/g, ' ') : null },
        { label: 'Balance After Transaction', value: tx.balance_after !== null && tx.balance_after !== undefined ? formatCurrency(tx.balance_after) : null },
      ]);

  const memberAccountFields = isBank
    ? []
    : availableFields([
        { label: 'Member Name', value: tx.member_name },
        { label: 'Member Code', value: tx.member_code, mono: true },
        { label: 'Savings Account Number', value: tx.savings_account_number || tx.account_number, mono: true },
        { label: 'Scheme Name', value: tx.scheme_name },
        { label: 'Scheme Code', value: tx.scheme_code, mono: true },
        { label: 'Investment Application Code', value: tx.investment_application_code, mono: true },
        { label: 'Savings Application Code', value: tx.savings_application_code, mono: true },
        { label: 'Member Registration Application Code', value: tx.member_registration_application_code, mono: true },
        { label: 'Share Number', value: tx.share_number, mono: true },
      ]);

  const noteFields = availableFields([
    { label: 'Reference', value: tx.reference },
    { label: 'Note', value: tx.note },
    { label: 'Review Note', value: tx.review_note },
  ]);

  const processingFields = isBank
    ? availableFields([
        { label: 'Performed By', value: tx.actor_name || tx.performed_by_name },
        {
          label: 'Transaction Date & Time',
          value: (tx.occurred_at || tx.transaction_date || tx.created_at)
            ? formatDate(tx.occurred_at || tx.transaction_date || tx.created_at, true)
            : null,
        },
      ])
    : availableFields([
        { label: 'Submitted By', value: tx.submitted_by_name },
        { label: 'Submitted Date & Time', value: tx.submitted_at ? formatDate(tx.submitted_at, true) : null },
        { label: 'Reviewed By', value: tx.reviewed_by_name },
        { label: 'Reviewed Date & Time', value: tx.reviewed_at ? formatDate(tx.reviewed_at, true) : null },
      ]);

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="my-auto max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Transaction Details</p>
            <h2 className="mt-1 text-xl font-black text-slate-900">
              {isBank ? formatBankTransactionType(tx.transaction_type) : formatCashTransactionType(tx.transaction_type)}
            </h2>
            {!isBank && tx.transaction_code && (
              <p className="mt-1 font-mono text-xs text-slate-500">{tx.transaction_code}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {isBank ? (
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                  bankDirection === 'Credit'
                    ? 'bg-emerald-50 text-emerald-700'
                    : bankDirection === 'Debit'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {bankDirection}
              </span>
            ) : (
              <StatusBadge value={tx.status || tx.transaction_status} />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close transaction details"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="mt-5 space-y-5">
          {generalFields.length > 0 && (
            <DetailSection title="Summary" fields={generalFields} />
          )}
          {memberAccountFields.length > 0 && (
            <DetailSection title="Member, Account & Application Details" fields={memberAccountFields} />
          )}
          {processingFields.length > 0 && (
            <DetailSection title="Submission & Review" fields={processingFields} />
          )}
          {noteFields.length > 0 && (
            <DetailSection title="References & Notes" fields={noteFields} />
          )}
        </div>
      </section>
    </div>
  );
}

function DetailSection({ title, fields }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
      <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-600">{title}</h3>
      <dl className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.label} className="min-w-0 rounded-lg border border-slate-200/80 bg-white p-3">
            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{f.label}</dt>
            <dd className={`mt-1 break-words text-sm font-semibold text-slate-800 ${f.mono ? 'font-mono' : ''}`}>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
