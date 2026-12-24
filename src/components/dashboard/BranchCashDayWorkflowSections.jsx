import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Building2,
  CalendarDays,
  Coins,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock3,
  FileCheck2,
  Eye,
  Loader2,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import {
  correctAccountantBranchOpening,
  createCashierSavingsTransaction,
  decideAccountantBranchClosing,
  decideCashierAdditionalOpening,
  decideCashierBranchCollection,
  decideCashierBranchOpening,
  getAccountantBranchCashDay,
  getAccountantBranchBankBalance,
  getAccountantBranchHolidays,
  getAccountantPendingBranchClosings,
  getAccountantTodayBranchCashDays,
  getCashierBranchCashDayReport,
  getCashierCurrentBranchCashDay,
  getCashierPendingAdditionalOpenings,
  getCashierPendingBranchCollections,
  getCashierPendingBranchOpenings,
  lookupCashierSavingsAccount,
  markAccountantBranchHoliday,
  submitAccountantAdditionalOpeningCash,
  submitAccountantBranchOpening,
  submitCashierBranchClosing,
} from '../../services/branchCashDayApiService';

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

  const list = value.branch_cash_days
    || value.cash_days
    || value.today_cash_days
    || value.items
    || value.results
    || (Array.isArray(value.today) ? value.today : null);
  if (Array.isArray(list)) return list.filter((item) => item && typeof item === 'object');

  const day = value.branch_cash_day || value.cash_day || value.today;
  if (day && typeof day === 'object' && !Array.isArray(day)) return [day];
  return [value];
}

function fetchAccountantTodayCashDays() {
  return getAccountantTodayBranchCashDays().then(unwrapCashDays);
}

function parseAccountantHolidayResponse(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  const list = Array.isArray(value)
    ? value
    : value?.holidays || value?.items || value?.results || value?.data;
  const holidays = Array.isArray(list)
    ? list.filter((item) => item && typeof item === 'object')
    : value?.business_date || value?.holiday_date || value?.date
      ? [value]
      : [];
  const rawTotal = value?.total_count ?? value?.total ?? value?.count ?? value?.pagination?.total;
  const total = rawTotal !== undefined && rawTotal !== null && Number.isFinite(Number(rawTotal))
    ? Number(rawTotal)
    : null;
  return { holidays, total };
}

function fetchAccountantHolidays(query) {
  return getAccountantBranchHolidays(query).then(parseAccountantHolidayResponse);
}

function toLocalISODate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getHolidayBusinessDate(holiday) {
  return String(holiday?.business_date || holiday?.holiday_date || holiday?.date || '').slice(0, 10);
}

function getHolidayReason(holiday) {
  return String(holiday?.reason || holiday?.holiday_reason || '').trim();
}

function getDisplayedHolidayReason(holiday) {
  const reason = getHolidayReason(holiday);
  return isAutomaticSundayHoliday(holiday)
    ? reason.replace(/\s*\(automatic\)$/i, '')
    : reason;
}

function isAutomaticSundayHoliday(holiday) {
  const date = getHolidayBusinessDate(holiday);
  return Boolean(date)
    && new Date(`${date}T00:00:00`).getDay() === 0
    && /^sunday weekly holiday(?:\s*\(automatic\))?$/i.test(getHolidayReason(holiday));
}

async function fetchAccountantCalendarHolidays(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const fromDate = toLocalISODate(new Date(year, month, 1));
  const toDate = toLocalISODate(new Date(year, month + 1, 0));
  const limit = 10;
  const holidays = [];
  let offset = 0;

  for (let page = 0; page < 100; page += 1) {
    const result = await fetchAccountantHolidays({
      from_date: fromDate,
      to_date: toDate,
      limit,
      offset,
    });
    holidays.push(...result.holidays);
    if (!result.holidays.length || (result.total !== null
      ? holidays.length >= result.total
      : result.holidays.length < limit)) {
      return holidays;
    }
    offset += result.holidays.length;
  }

  throw new Error('Unable to load all marked holidays for this month.');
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
  if (!value) return '—';
  const rawValue = String(value);
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(rawValue);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
  const date = new Date(
    isDateOnly || hasTimezone ? rawValue : `${rawValue}Z`,
  );
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', includeTime
    ? {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
    : {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
}

function normalizeTransactionType(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function formatTransactionType(value) {
  const normalized = normalizeTransactionType(value);
  if (!normalized) return '—';
  const labels = {
    member_registration_payment: 'Member Registration Payment',
    share_purchase_payment: 'Share Purchase Payment',
    savings_opening_payment: 'Savings Opening Payment',
    investment_enrollment_payment: 'Investment Enrollment Payment',
    investment_payment: 'Investment Payment',
    savings_deposit: 'Savings Deposit',
    savings_withdrawal: 'Savings Withdrawal',
    cash_day_opening: 'Opening Cash',
    cash_day_additional_opening: 'Additional Opening Cash',
    cash_day_closing: 'Closing Cash',
    collection_agent: 'Collection Agent',
    super_admin_credit: 'Head Office Credit',
  };
  return labels[normalized] || normalized
    .split('_')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ');
}

function getAllocationType(allocation) {
  return formatTransactionType(allocation?.allocation_type || allocation?.type || 'opening_cash');
}

function isAcceptedAllocation(allocation) {
  return /accepted|approved/i.test(String(allocation?.status || allocation?.approval_status || ''));
}

function StatusBadge({ value }) {
  const normalized = String(value || '').toLowerCase();
  const tone = /approved|accepted|verified|open/.test(normalized)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /rejected|correction|failed/.test(normalized)
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : /holiday|closed/.test(normalized)
        ? 'bg-slate-100 text-slate-700 ring-slate-200'
        : 'bg-amber-50 text-amber-700 ring-amber-200';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {String(value || 'unknown').replace(/[_-]+/g, ' ')}
    </span>
  );
}

function Field({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value ?? '—'}</dd>
    </div>
  );
}

function AmountValue({ amount, direction, transactionType }) {
  const indicator = normalizeTransactionType(direction || transactionType);
  const isDebit = /debit|withdrawal|outflow/.test(indicator);
  const isCredit = /credit|deposit|inflow|received/.test(indicator);
  const numericAmount = Number(String(amount ?? '').replace(/[₹,\s]/g, ''));

  if ((!isDebit && !isCredit) || amount === null || amount === undefined || amount === '' || !Number.isFinite(numericAmount)) {
    return <span className="text-slate-800">{formatCurrency(amount)}</span>;
  }

  return (
    <span className={isDebit ? 'text-rose-700' : 'text-emerald-700'}>
      {isDebit ? '-' : '+'}{formatCurrency(Math.abs(numericAmount))}
    </span>
  );
}

function ErrorMessage({ children, onRetry }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{children}</span>
      {onRetry && <button type="button" onClick={onRetry} className="font-bold underline">Retry</button>}
    </div>
  );
}

function SectionCard({ title, icon: Icon, children, action }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function todayISO() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function yesterdayISO() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return toLocalISODate(date);
}

function toISTDateKey(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const d = new Date(hasTimezone ? raw : `${raw}Z`);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function AccountantBranchCashDayPanel() {
  const [pendingClosings, setPendingClosings] = useState([]);
  const [loadingClosings, setLoadingClosings] = useState(true);
  const [closingsError, setClosingsError] = useState('');
  const [todayCashDays, setTodayCashDays] = useState([]);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState('');
  const [additionalOpeningDay, setAdditionalOpeningDay] = useState(null);
  const [additionalOpeningAmount, setAdditionalOpeningAmount] = useState('');
  const [additionalOpeningNote, setAdditionalOpeningNote] = useState('');
  const [additionalOpeningBusy, setAdditionalOpeningBusy] = useState(false);
  const [additionalOpeningError, setAdditionalOpeningError] = useState('');
  const [additionalOpeningSuccessMessage, setAdditionalOpeningSuccessMessage] = useState('');
  const [branchBankBalance, setBranchBankBalance] = useState({ status: 'loading', data: null, error: '' });
  const [currentBusinessDate, setCurrentBusinessDate] = useState(todayISO);
  const [openingDate, setOpeningDate] = useState(todayISO);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingBusy, setOpeningBusy] = useState(false);
  const [openingError, setOpeningError] = useState('');
  const [openingSuccess, setOpeningSuccess] = useState('');
  const [openingConfirmationOpen, setOpeningConfirmationOpen] = useState(false);
  const [openingSuccessMessage, setOpeningSuccessMessage] = useState('');
  const [submittedOpening, setSubmittedOpening] = useState(null);
  const [correctionAmount, setCorrectionAmount] = useState('');
  const [correctionBusy, setCorrectionBusy] = useState(false);
  const [correctionError, setCorrectionError] = useState('');
  const [decisionNotes, setDecisionNotes] = useState({});
  const [busyDayId, setBusyDayId] = useState(null);
  const [decisionError, setDecisionError] = useState('');
  const [closingConfirmation, setClosingConfirmation] = useState(null);
  const [closingSuccessMessage, setClosingSuccessMessage] = useState('');
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loadingDetailsId, setLoadingDetailsId] = useState(null);
  const [detailsError, setDetailsError] = useState('');

  const loadBranchBankBalance = useCallback(async () => {
    setBranchBankBalance({ status: 'loading', data: null, error: '' });
    try {
      const data = unwrapObject(await getAccountantBranchBankBalance());
      if (!data || data.current_balance === null || data.current_balance === undefined || data.current_balance === '') {
        setBranchBankBalance({ status: 'unavailable', data, error: '' });
        return;
      }
      setBranchBankBalance({ status: 'loaded', data, error: '' });
    } catch (error) {
      setBranchBankBalance({
        status: 'error',
        data: null,
        error: error.message || 'Unable to load branch bank balance.',
      });
    }
  }, []);

  const refreshTodayCashDays = useCallback(async (silent = false) => {
    if (!silent) setTodayLoading(true);
    setTodayError('');
    try {
      setTodayCashDays(await fetchAccountantTodayCashDays());
    } catch (error) {
      setTodayError(error.message || "Unable to load today's branch cash days.");
    } finally {
      if (!silent) setTodayLoading(false);
    }
  }, []);

  const loadPendingClosings = useCallback(async (silent = false) => {
    if (!silent) setLoadingClosings(true);
    try {
      setPendingClosings(unwrapList(await getAccountantPendingBranchClosings()));
      setClosingsError('');
    } catch (error) {
      setClosingsError(error.message || 'Unable to load cash days awaiting closing review.');
    } finally {
      if (!silent) setLoadingClosings(false);
    }
  }, []);

  const openAdditionalOpeningModal = (day) => {
    setAdditionalOpeningDay(day);
    setAdditionalOpeningAmount('');
    setAdditionalOpeningNote('');
    setAdditionalOpeningError('');
  };

  const handleAdditionalOpeningSubmit = async (event) => {
    event.preventDefault();
    if (!additionalOpeningDay?.id || additionalOpeningBusy) return;

    const rawAmount = additionalOpeningAmount.trim();
    const amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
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
      void refreshTodayCashDays();
    } catch (error) {
      setAdditionalOpeningError(error.message || 'Unable to submit additional opening cash.');
    } finally {
      setAdditionalOpeningBusy(false);
    }
  };

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadBranchBankBalance();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadBranchBankBalance]);

  useEffect(() => {
    let active = true;
    getAccountantPendingBranchClosings()
      .then((response) => {
        if (active) {
          setPendingClosings(unwrapList(response));
          setClosingsError('');
        }
      })
      .catch((error) => {
        if (active) setClosingsError(error.message || 'Unable to load cash days awaiting closing review.');
      })
      .finally(() => {
        if (active) setLoadingClosings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchAccountantTodayCashDays()
      .then((cashDays) => {
        if (active) {
          setTodayCashDays(cashDays);
          setTodayError('');
        }
      })
      .catch((error) => {
        if (active) setTodayError(error.message || "Unable to load today's branch cash days.");
      })
      .finally(() => {
        if (active) setTodayLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void refreshTodayCashDays(true);
      void loadPendingClosings(true);
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [loadPendingClosings, refreshTodayCashDays]);

  useEffect(() => {
    let observedDate = todayISO();
    const intervalId = window.setInterval(() => {
      const currentDate = todayISO();
      if (currentDate === observedDate) return;
      observedDate = currentDate;
      setCurrentBusinessDate(currentDate);
      setOpeningDate(currentDate);
      setOpeningAmount('');
      setOpeningError('');
      setOpeningSuccess('');
      setSubmittedOpening(null);
      void refreshTodayCashDays();
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [refreshTodayCashDays]);

  const handleSubmitOpening = (event) => {
    event.preventDefault();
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
    setOpeningSuccess('');
    try {
      const created = unwrapObject(await submitAccountantBranchOpening({
        business_date: openingDate,
        opening_amount: amount,
      }));
      setSubmittedOpening(created);
      setCorrectionAmount(String(created?.opening_amount ?? amount));
      setOpeningSuccess('Opening cash submitted for Cashier acceptance.');
      setOpeningAmount('');
      if (String(created?.business_date || created?.date || '').slice(0, 10) === todayISO()) {
        setTodayCashDays((cashDays) => [
          created,
          ...cashDays.filter((day) => !created?.id || String(day.id) !== String(created.id)),
        ]);
      }
      await Promise.all([refreshTodayCashDays(), loadPendingClosings()]);
      setOpeningConfirmationOpen(false);
      setOpeningSuccessMessage(
        `Opening cash of ${formatCurrency(amount)} for ${formatDate(openingDate)} was submitted successfully and sent to the Cashier for acceptance.`,
      );
    } catch (error) {
      setOpeningError(error.message || 'Unable to submit the opening cash.');
    } finally {
      setOpeningBusy(false);
    }
  };

  const handleCorrectOpening = async (event) => {
    event.preventDefault();
    const amount = Number(correctionAmount);
    if (!submittedOpening?.id || correctionAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setCorrectionError('Enter a valid corrected opening amount.');
      return;
    }
    setCorrectionBusy(true);
    setCorrectionError('');
    try {
      const updated = unwrapObject(await correctAccountantBranchOpening(submittedOpening.id, {
        opening_amount: amount,
      }));
      setSubmittedOpening(updated || { ...submittedOpening, opening_amount: amount });
      setOpeningSuccess('Opening cash correction saved.');
    } catch (error) {
      setCorrectionError(error.message || 'Unable to correct the opening cash.');
    } finally {
      setCorrectionBusy(false);
    }
  };

  const handleClosingDecision = async (day, decision) => {
    const note = String(decisionNotes[day.id] || '').trim();
    if (decision === 'needs_correction' && !note) {
      setDecisionError('Add a note before returning a closing for correction.');
      return false;
    }
    setDecisionError('');
    setBusyDayId(day.id);
    try {
      await decideAccountantBranchClosing(day.id, { decision, note: note || null });
      if (selectedDetails?.id === day.id) setSelectedDetails(null);
      await Promise.all([loadPendingClosings(true), refreshTodayCashDays(true)]);
      return true;
    } catch (error) {
      setDecisionError(error.message || 'Unable to submit the closing decision.');
      return false;
    } finally {
      setBusyDayId(null);
    }
  };

  const requestClosingDecisionConfirmation = (day, decision) => {
    const note = String(decisionNotes[day.id] || '').trim();
    if (decision === 'needs_correction' && !note) {
      setDecisionError('Add a note before returning a closing for correction.');
      return;
    }
    setDecisionError('');
    setClosingSuccessMessage('');
    setClosingConfirmation({ day, decision });
  };

  const confirmClosingDecision = async () => {
    if (!closingConfirmation) return;
    const { day, decision } = closingConfirmation;
    const succeeded = await handleClosingDecision(day, decision);
    if (!succeeded) return;
    const outcome = decision === 'approved' ? 'approved' : 'returned for correction';
    setClosingConfirmation(null);
    setClosingSuccessMessage(
      `Cash day closing for ${day.branch_name || day.branch_code || 'Branch'} on ${formatDate(day.business_date)} was ${outcome} successfully.`,
    );
  };

  const handleViewDetails = async (cashDayId) => {
    setSelectedDetails(null);
    setDetailsError('');
    setLoadingDetailsId(cashDayId);
    try {
      setSelectedDetails(unwrapObject(await getAccountantBranchCashDay(cashDayId)));
    } catch (error) {
      setDetailsError(error.message || 'Unable to load cash day details.');
    } finally {
      setLoadingDetailsId(null);
    }
  };

  const hasOpeningForDate = (date) => todayCashDays.some(
    (day) => String(day.business_date || day.date || '').slice(0, 10) === date,
  ) || String(submittedOpening?.business_date || submittedOpening?.date || '').slice(0, 10) === date;
  const hasOpeningForToday = hasOpeningForDate(currentBusinessDate);
  const hasOpeningForSelectedDate = hasOpeningForDate(openingDate);
  const showOpeningForm = !hasOpeningForSelectedDate;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Branch Accountant</p>
          <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Cash Day Management</h1>
          <p className="mt-2 text-sm text-slate-600">
            {hasOpeningForToday
              ? "Today's opening cash has been submitted. Review branch activity and cashier closings below."
              : "Submit today's opening cash to start the branch cash day. Cashier closings can be reviewed below."}
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/70 px-4 py-3 sm:self-center">
          <CalendarDays className="h-5 w-5 text-teal-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today's Date</p>
            <p className="text-sm font-bold text-slate-900">{formatDate(currentBusinessDate)}</p>
          </div>
        </div>
      </header>

      <SectionCard
        title="Branch Bank Balance"
        icon={Wallet}
        action={
          <button
            type="button"
            onClick={() => void loadBranchBankBalance()}
            disabled={branchBankBalance.status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${branchBankBalance.status === 'loading' ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      >
        <div className="grid gap-4 rounded-xl border border-teal-100 bg-gradient-to-r from-teal-50/80 to-emerald-50/70 p-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] sm:items-center">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Current Bank Balance</p>
            {branchBankBalance.status === 'loading' ? (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                Loading balance...
              </p>
            ) : branchBankBalance.status === 'error' ? (
              <ErrorMessage>{branchBankBalance.error}</ErrorMessage>
            ) : branchBankBalance.status === 'unavailable' ? (
              <p role="status" className="mt-2 text-sm font-semibold text-slate-500">Current balance is unavailable.</p>
            ) : (
              <p className="mt-1 break-words text-2xl font-black tabular-nums text-slate-900 sm:text-3xl">
                {formatCurrency(branchBankBalance.data.current_balance)}
              </p>
            )}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Branch Name</dt>
              <dd className="mt-1 truncate text-sm font-bold text-slate-800" title={branchBankBalance.data?.branch_name || '—'}>
                {branchBankBalance.data?.branch_name || '—'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Branch Code</dt>
              <dd className="mt-1 truncate font-mono text-sm font-bold text-slate-800">
                {branchBankBalance.data?.branch_code || '—'}
              </dd>
            </div>
          </dl>
        </div>
      </SectionCard>

      <div className={`grid gap-5 ${showOpeningForm ? 'xl:grid-cols-2' : 'grid-cols-1'}`}>
        {showOpeningForm && (
          <SectionCard title="Submit Opening Cash" icon={Wallet}>
            <form onSubmit={handleSubmitOpening} className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Business Date
                <input type="date" value={openingDate} onChange={(event) => setOpeningDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Opening Amount
                <input type="number" min="0" step="0.01" value={openingAmount} onChange={(event) => setOpeningAmount(event.target.value)} placeholder="0.00" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
              </label>
              <button type="submit" disabled={openingBusy} className="self-end inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">
                {openingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Submit Opening
              </button>
            </form>
            <ErrorMessage>{openingError}</ErrorMessage>
          </SectionCard>
        )}

        <SectionCard
          title="Today's Branch Cash Days"
          icon={CalendarDays}
          action={
            <button
              type="button"
              onClick={() => {
                void refreshTodayCashDays();
              }}
              disabled={todayLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${todayLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          }
        >
          <ErrorMessage>{todayError}</ErrorMessage>
          {todayLoading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading today's branch cash days...</p>
          ) : todayCashDays.length ? (
            <div className="grid gap-3">
              {todayCashDays.map((day, index) => (
                <article key={day.id ?? day.branch_code ?? index} className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900">{day.branch_name || day.branch_code || 'Branch'}</h3>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(day.business_date || day.date)}</p>
                    </div>
                    {day.status && <StatusBadge value={day.status} />}
                  </div>
                  {day.message && <p className="text-sm text-slate-600">{day.message}</p>}
                  <dl className="grid grid-cols-2 gap-2">
                    <Field label="Opening Amount" value={formatCurrency(day.opening_amount ?? day.opening_cash)} />
                    <Field label="Investment Collections" value={formatCurrency(day.total_investment_collections ?? day.collection_total)} />
                    <Field label="Expected Closing" value={formatCurrency(day.expected_closing_amount ?? day.expected_closing_cash)} />
                    <Field label="Closing Amount" value={formatCurrency(day.closing_amount ?? day.closing_cash)} />
                  </dl>
                  {day.id && String(day.status || '').toLowerCase() === 'open' && (
                    <button
                      type="button"
                      onClick={() => openAdditionalOpeningModal(day)}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-bold text-slate-800 transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                    >
                      <PlusCircle className="h-4 w-4" />
                      Add Additional Opening Cash
                    </button>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No branch cash day records are available for today.</p>
          )}
          {openingSuccess && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{openingSuccess}</p>}
          {submittedOpening && (
            <div className="mt-3 space-y-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">Submitted opening · {formatDate(submittedOpening.business_date)}</p>
                <StatusBadge value={submittedOpening.status} />
              </div>
              {submittedOpening.status === 'awaiting_cashier' && (
                <form onSubmit={handleCorrectOpening} className="grid gap-3 sm:grid-cols-[1fr_auto]">
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Correct Opening Amount
                    <input type="number" min="0" step="0.01" value={correctionAmount} onChange={(event) => setCorrectionAmount(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
                  </label>
                  <button type="submit" disabled={correctionBusy} className="self-end rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50">
                    {correctionBusy ? 'Saving...' : 'Correct Before Acceptance'}
                  </button>
                  <div className="sm:col-span-2"><ErrorMessage>{correctionError}</ErrorMessage></div>
                </form>
              )}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Cash Days Awaiting Closing Review"
        icon={FileCheck2}
        action={
          <button type="button" onClick={() => { setLoadingClosings(true); void loadPendingClosings(); }} disabled={loadingClosings} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingClosings ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      >
        <ErrorMessage onRetry={() => { setLoadingClosings(true); void loadPendingClosings(); }}>{closingsError}</ErrorMessage>
        <ErrorMessage>{decisionError}</ErrorMessage>
        {loadingClosings ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading pending closings...</p>
        ) : pendingClosings.length ? (
          <div className="space-y-3">
            {pendingClosings.map((day) => (
              <article key={day.id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{day.branch_name || day.branch_code || 'Branch'} · {formatDate(day.business_date)}</h3>
                    <p className="mt-1 text-xs text-slate-500">Submitted {formatDate(day.closing_submitted_at, true)}</p>
                  </div>
                  <StatusBadge value={day.status} />
                </div>
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Field label="Opening Amount" value={formatCurrency(day.opening_amount)} />
                  <Field label="Collections" value={formatCurrency(day.total_investment_collections)} />
                  <Field label="Expected Closing" value={formatCurrency(day.expected_closing_amount)} />
                  <Field label="Cashier Closing" value={formatCurrency(day.closing_amount)} />
                </dl>
                <label className="grid gap-1 text-xs font-bold text-slate-600">
                  Decision Note
                  <textarea rows="2" maxLength="1000" value={decisionNotes[day.id] || ''} onChange={(event) => setDecisionNotes((previous) => ({ ...previous, [day.id]: event.target.value }))} placeholder="Required when returning for correction" className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-teal-500" />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={() => void handleViewDetails(day.id)} disabled={loadingDetailsId === day.id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                    {loadingDetailsId === day.id ? 'Loading...' : 'View Day Details'}
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => requestClosingDecisionConfirmation(day, 'needs_correction')} disabled={busyDayId === day.id} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50">
                      Return for Correction
                    </button>
                    <button type="button" onClick={() => requestClosingDecisionConfirmation(day, 'approved')} disabled={busyDayId === day.id} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
                      {busyDayId === day.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Approve Closing
                    </button>
                  </div>
                </div>
                {selectedDetails?.id === day.id && (
                  <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                    <h4 className="text-sm font-bold text-slate-800">Transactions ({selectedDetails.transactions?.length || 0})</h4>
                    {selectedDetails.transactions?.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px] text-left text-xs">
                          <thead><tr className="border-b border-teal-100 text-slate-500"><th className="px-2 py-2">Transaction</th><th className="px-2 py-2">Investment Application</th><th className="px-2 py-2">Member</th><th className="px-2 py-2">Amount</th><th className="px-2 py-2">Status</th></tr></thead>
                          <tbody>{selectedDetails.transactions.map((transaction) => (
                            <tr key={transaction.id} className="border-b border-teal-100/70">
                              <td className="px-2 py-2">{transaction.transaction_code || transaction.id}</td>
                              <td className="px-2 py-2">{transaction.investment_application_code}</td>
                              <td className="px-2 py-2">{transaction.member_name}</td>
                              <td className="px-2 py-2 font-semibold">{formatCurrency(transaction.amount)}</td>
                              <td className="px-2 py-2"><StatusBadge value={transaction.status} /></td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    ) : <p className="text-sm text-slate-500">No transactions recorded for this cash day.</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No cash days are awaiting closing review.</p>
        )}
        <ErrorMessage>{detailsError}</ErrorMessage>
      </SectionCard>
      {closingConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget && busyDayId !== closingConfirmation.day.id) setClosingConfirmation(null);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="closing-confirmation-title" className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start gap-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${closingConfirmation.decision === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {closingConfirmation.decision === 'approved' ? <Check className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
              </span>
              <div>
                <h2 id="closing-confirmation-title" className="text-lg font-black text-slate-900">
                  {closingConfirmation.decision === 'approved' ? 'Confirm Closing Approval' : 'Confirm Return for Correction'}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {closingConfirmation.decision === 'approved'
                    ? "Confirm that you have reviewed the cashier's closing details and want to approve this cash day."
                    : 'This will return the closing to the cashier for correction. The decision note will be shared with them.'}
                </p>
              </div>
              <button type="button" aria-label="Close confirmation" onClick={() => setClosingConfirmation(null)} disabled={busyDayId === closingConfirmation.day.id} className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-bold text-slate-900">{closingConfirmation.day.branch_name || closingConfirmation.day.branch_code || 'Branch'} · {formatDate(closingConfirmation.day.business_date)}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Field label="Expected Closing" value={formatCurrency(closingConfirmation.day.expected_closing_amount)} />
                <Field label="Cashier Closing" value={formatCurrency(closingConfirmation.day.closing_amount)} />
              </dl>
              {String(decisionNotes[closingConfirmation.day.id] || '').trim() && (
                <p className="border-t border-slate-200 pt-3 text-sm text-slate-700">
                  <span className="font-bold">Decision note: </span>{String(decisionNotes[closingConfirmation.day.id]).trim()}
                </p>
              )}
            </div>
            <ErrorMessage>{decisionError}</ErrorMessage>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setClosingConfirmation(null)} disabled={busyDayId === closingConfirmation.day.id} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                Cancel
              </button>
              <button type="button" onClick={() => void confirmClosingDecision()} disabled={busyDayId === closingConfirmation.day.id} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60 ${closingConfirmation.decision === 'approved' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-amber-700 hover:bg-amber-800'}`}>
                {busyDayId === closingConfirmation.day.id && <Loader2 className="h-4 w-4 animate-spin" />}
                {closingConfirmation.decision === 'approved' ? 'Confirm Approval' : 'Confirm Return'}
              </button>
            </div>
          </section>
        </div>
      )}
      {closingSuccessMessage && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="closing-success-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 id="closing-success-title" className="text-lg font-black text-slate-900">Decision submitted successfully</h2>
            <p className="text-sm leading-6 text-slate-600">{closingSuccessMessage}</p>
            <button type="button" onClick={() => setClosingSuccessMessage('')} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
              Done
            </button>
          </section>
        </div>
      )}
      {openingConfirmationOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !openingBusy) setOpeningConfirmationOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="opening-confirmation-title"
            className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <h2 id="opening-confirmation-title" className="text-lg font-black text-slate-900">Confirm Opening Cash Submission</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Submit this opening amount for Cashier acceptance?</p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <Field label="Business Date" value={formatDate(openingDate)} />
              <Field label="Opening Amount" value={formatCurrency(Number(openingAmount))} />
            </dl>
            <ErrorMessage>{openingError}</ErrorMessage>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpeningConfirmationOpen(false)}
                disabled={openingBusy}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmSubmitOpening()}
                disabled={openingBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {openingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Submit
              </button>
            </div>
          </section>
        </div>
      )}
      {openingSuccessMessage && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="opening-success-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 id="opening-success-title" className="text-lg font-black text-slate-900">Opening Submitted Successfully</h2>
            <p role="status" className="text-sm leading-6 text-slate-600">{openingSuccessMessage}</p>
            <button type="button" onClick={() => setOpeningSuccessMessage('')} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
              Done
            </button>
          </section>
        </div>
      )}
      {additionalOpeningDay && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !additionalOpeningBusy) setAdditionalOpeningDay(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="additional-opening-title"
            className="my-auto w-full max-w-lg space-y-5 rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                <PlusCircle className="h-5 w-5" />
              </span>
              <div>
                <h2 id="additional-opening-title" className="text-lg font-black text-slate-900">Add Additional Opening Cash</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Assign more cash to {additionalOpeningDay.branch_name || additionalOpeningDay.branch_code || 'this branch'} for {formatDate(additionalOpeningDay.business_date)}.
                  The Cashier must accept the allocation before the bank is debited.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close additional opening form"
                onClick={() => setAdditionalOpeningDay(null)}
                disabled={additionalOpeningBusy}
                className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdditionalOpeningSubmit} className="space-y-4">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Additional Cash Amount
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={additionalOpeningAmount}
                  onChange={(event) => setAdditionalOpeningAmount(event.target.value)}
                  disabled={additionalOpeningBusy}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50"
                  placeholder="0.00"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Note (optional)
                <textarea
                  value={additionalOpeningNote}
                  onChange={(event) => setAdditionalOpeningNote(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  disabled={additionalOpeningBusy}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50"
                  placeholder="Add a note for the additional cash allocation"
                />
              </label>
              <ErrorMessage>{additionalOpeningError}</ErrorMessage>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setAdditionalOpeningDay(null)}
                  disabled={additionalOpeningBusy}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={additionalOpeningBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {additionalOpeningBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {additionalOpeningBusy ? 'Submitting...' : 'Submit Additional Cash'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {additionalOpeningSuccessMessage && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="additional-opening-success-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-6 w-6" />
            </span>
            <h2 id="additional-opening-success-title" className="text-lg font-black text-slate-900">Additional Cash Submitted</h2>
            <p role="status" className="text-sm leading-6 text-slate-600">{additionalOpeningSuccessMessage}</p>
            <button type="button" onClick={() => setAdditionalOpeningSuccessMessage('')} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
              Done
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

export function AccountantBranchHolidayPanel() {
  const [holidayDate, setHolidayDate] = useState(todayISO);
  const [holidayReason, setHolidayReason] = useState('');
  const [holidayBusy, setHolidayBusy] = useState(false);
  const [holidayError, setHolidayError] = useState('');
  const [holidaySuccess, setHolidaySuccess] = useState('');
  const [holidays, setHolidays] = useState([]);
  const [holidaysLoading, setHolidaysLoading] = useState(true);
  const [holidaysError, setHolidaysError] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [holidayQuery, setHolidayQuery] = useState({ limit: 10, offset: 0 });
  const [holidayTotal, setHolidayTotal] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [todayDate, setTodayDate] = useState(todayISO);
  const [calendarHolidays, setCalendarHolidays] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState('');
  const [selectedMarkedHoliday, setSelectedMarkedHoliday] = useState(null);
  const [isMarkModalOpen, setIsMarkModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAccountantHolidays({ limit: 10, offset: 0 })
      .then(({ holidays: items, total }) => {
        if (active) {
          setHolidays(items);
          setHolidayTotal(total);
        }
      })
      .catch((error) => {
        if (active) setHolidaysError(error.message || 'Unable to load marked branch holidays.');
      })
      .finally(() => {
        if (active) setHolidaysLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchAccountantCalendarHolidays(calendarMonth)
      .then((items) => {
        if (active) {
          setCalendarHolidays(items);
          setCalendarError('');
        }
      })
      .catch((error) => {
        if (active) setCalendarError(error.message || 'Unable to load holidays for this month.');
      })
      .finally(() => {
        if (active) setCalendarLoading(false);
      });
    return () => {
      active = false;
    };
  }, [calendarMonth]);

  useEffect(() => {
    let observedDate = todayISO();
    const intervalId = window.setInterval(() => {
      const currentDate = todayISO();
      if (currentDate === observedDate) return;
      observedDate = currentDate;
      const date = new Date(`${currentDate}T00:00:00`);
      setTodayDate(currentDate);
      setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      setCalendarLoading(true);
      setCalendarError('');
      setSelectedMarkedHoliday(null);
      setIsMarkModalOpen(false);
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!isMarkModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !holidayBusy) setIsMarkModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [holidayBusy, isMarkModalOpen]);

  const loadHolidays = async (query) => {
    setHolidaysLoading(true);
    setHolidaysError('');
    try {
      const result = await fetchAccountantHolidays(query);
      setHolidays(result.holidays);
      setHolidayTotal(result.total);
      setHolidayQuery(query);
    } catch (error) {
      setHolidaysError(error.message || 'Unable to load marked branch holidays.');
    } finally {
      setHolidaysLoading(false);
    }
  };

  const refreshCalendarHolidays = async (month = calendarMonth) => {
    setCalendarLoading(true);
    setCalendarError('');
    try {
      setCalendarHolidays(await fetchAccountantCalendarHolidays(month));
    } catch (error) {
      setCalendarError(error.message || 'Unable to load holidays for this month.');
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleApplyHolidayFilters = (event) => {
    event.preventDefault();
    if (fromDate && toDate && fromDate > toDate) {
      setHolidaysError('The start date must be on or before the end date.');
      return;
    }
    void loadHolidays({ ...holidayQuery, from_date: fromDate || undefined, to_date: toDate || undefined, offset: 0 });
  };

  const handleCalendarDateSelection = (date) => {
    if (date < todayISO() || calendarLoading || calendarError) return;
    setHolidayDate(date);
    setHolidayError('');
    setHolidaySuccess('');
    const markedHoliday = [...calendarHolidays, ...holidays].find(
      (holiday) => getHolidayBusinessDate(holiday) === date,
    );
    if (markedHoliday) {
      setSelectedMarkedHoliday(markedHoliday);
      setIsMarkModalOpen(false);
      return;
    }
    setSelectedMarkedHoliday(null);
    setHolidayReason('');
    setIsMarkModalOpen(true);
  };

  const handleMarkHoliday = async (event) => {
    event.preventDefault();
    const reason = holidayReason.trim();
    if (calendarError) {
      setHolidayError('Refresh the calendar before marking a holiday so existing dates can be checked.');
      return;
    }
    if (!holidayDate || holidayDate < todayISO()) {
      setHolidayError('Past dates cannot be marked as branch holidays.');
      return;
    }
    if (!reason) {
      setHolidayError('Provide a reason for the branch holiday.');
      return;
    }
    if ([...calendarHolidays, ...holidays].some((holiday) => getHolidayBusinessDate(holiday) === holidayDate)) {
      setHolidayError('A holiday has already been marked for this date.');
      return;
    }
    setHolidayBusy(true);
    setHolidayError('');
    setHolidaySuccess('');
    try {
      await markAccountantBranchHoliday({ business_date: holidayDate, reason });
      setHolidaySuccess(`Holiday recorded for ${formatDate(holidayDate)}.`);
      setHolidayReason('');
      setIsMarkModalOpen(false);
      setSelectedMarkedHoliday(null);
      await Promise.all([
        loadHolidays(holidayQuery),
        refreshCalendarHolidays(calendarMonth),
      ]);
    } catch (error) {
      setHolidayError(error.message || 'Unable to mark the branch holiday.');
    } finally {
      setHolidayBusy(false);
    }
  };

  const changeCalendarMonth = (amount) => {
    setCalendarLoading(true);
    setCalendarError('');
    setSelectedMarkedHoliday(null);
    setIsMarkModalOpen(false);
    setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + amount, 1));
  };

  const firstWeekday = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarCellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const calendarCells = Array.from({ length: calendarCellCount }, (_, index) => {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) return null;
    const date = toLocalISODate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
    const holiday = calendarHolidays.find((item) => getHolidayBusinessDate(item) === date);
    const isSunday = new Date(`${date}T00:00:00`).getDay() === 0;
    return { day, date, holiday, isSunday, isHoliday: Boolean(holiday) || isSunday, isPast: date < todayDate };
  });
  const monthHasHolidays = calendarCells.some((cell) => cell?.isHoliday);
  const displayedHolidays = holidays.filter((holiday) => !isAutomaticSundayHoliday(holiday));

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Branch Accountant</p>
          <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Holiday Management</h1>
          <p className="mt-2 text-sm text-slate-600">Select today or a future date to mark a holiday for your branch.</p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/70 px-4 py-3 sm:self-center">
          <CalendarDays className="h-5 w-5 text-teal-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today's Date</p>
            <p className="text-sm font-bold text-slate-900">{formatDate(todayDate)}</p>
          </div>
        </div>
      </header>
      <SectionCard title="Branch Holiday Calendar" icon={CalendarDays}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => changeCalendarMonth(-1)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50">
            <ChevronLeft className="h-4 w-4" /> Previous Month
          </button>
          <h2 className="text-lg font-black text-slate-900">
            {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </h2>
          <button type="button" onClick={() => changeCalendarMonth(1)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50">
            Next Month <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <ErrorMessage onRetry={() => void refreshCalendarHolidays(calendarMonth)}>{calendarError}</ErrorMessage>
        {calendarLoading && (
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading holidays for this month...
          </p>
        )}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label="Branch holiday calendar">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((weekday) => (
            <div key={weekday} role="columnheader" className="py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-500">
              {weekday}
            </div>
          ))}
          {calendarCells.map((cell, index) => {
            if (!cell) return <div key={`empty-${index}`} aria-hidden="true" />;
            const reason = getDisplayedHolidayReason(cell.holiday)
              || (cell.isSunday ? 'Sunday weekly holiday' : '');
            const classes = [
              'flex min-h-24 w-full flex-col items-start rounded-xl border p-2 text-left transition sm:min-h-28',
              cell.isHoliday
                ? 'border-red-200 bg-red-50 text-red-900 hover:border-red-400'
                : cell.isPast
                  ? 'cursor-not-allowed border-emerald-200/70 bg-emerald-50/50 text-emerald-800/80'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100/70',
              cell.date === todayDate && 'ring-2 ring-teal-500 ring-offset-1',
            ].filter(Boolean).join(' ');
            const label = `${formatDate(cell.date)}${cell.isHoliday ? `, holiday: ${reason || 'marked'}` : ', working day'}${cell.isPast ? ', past date disabled' : ''}`;
            return (
              <button
                key={cell.date}
                type="button"
                role="gridcell"
                disabled={cell.isPast || calendarLoading || Boolean(calendarError)}
                title={reason || (cell.isPast ? 'Working day (past date cannot be selected)' : 'Working day — select date')}
                aria-label={label}
                onClick={() => handleCalendarDateSelection(cell.date)}
                className={classes}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className="text-sm font-bold">{cell.day}</span>
                  {cell.date === todayDate && <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[9px] font-bold text-teal-800">Today</span>}
                </span>
                {cell.isHoliday ? (
                  <>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> Holiday
                    </span>
                    {reason && <span className="mt-0.5 line-clamp-2 text-[10px] text-red-800">{reason}</span>}
                  </>
                ) : (
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> Working Day
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!calendarLoading && !calendarError && calendarHolidays.length === 0 && !monthHasHolidays && (
          <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-sm text-slate-500">
            No holidays are marked for this month.
          </p>
        )}
        <p className="text-xs text-slate-500">Past dates are read-only. Select today or a future date to mark a holiday.</p>
        {selectedMarkedHoliday && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4">
            <div>
              <p className="text-sm font-bold text-teal-900">Holiday · {formatDate(getHolidayBusinessDate(selectedMarkedHoliday))}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                {getDisplayedHolidayReason(selectedMarkedHoliday) || 'No reason provided.'}
              </p>
            </div>
            <button type="button" onClick={() => setSelectedMarkedHoliday(null)} aria-label="Close holiday details" className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {holidaySuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{holidaySuccess}</p>}
      </SectionCard>

      <SectionCard
        title="Marked Branch Holidays"
        icon={CalendarDays}
        action={
          <button
            type="button"
            onClick={() => {
              void loadHolidays(holidayQuery);
              void refreshCalendarHolidays(calendarMonth);
            }}
            disabled={holidaysLoading || calendarLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${holidaysLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      >
        <form onSubmit={handleApplyHolidayFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            From Date
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            To Date
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
          </label>
          <button type="submit" disabled={holidaysLoading} className="self-end rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">
            Apply Filters
          </button>
        </form>
        <ErrorMessage>{holidaysError}</ErrorMessage>
        {holidaysLoading ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading marked holidays...</p>
        ) : holidaysError ? null : holidays.length ? (
          <>
            {displayedHolidays.length ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <tr><th className="px-4 py-3">Business Date</th><th className="px-4 py-3">Reason</th></tr>
                  </thead>
                  <tbody>
                    {displayedHolidays.map((holiday, index) => (
                      <tr key={holiday.id ?? `${holiday.business_date || holiday.holiday_date || holiday.date}-${index}`} className="border-t border-slate-100">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{formatDate(holiday.business_date || holiday.holiday_date || holiday.date)}</td>
                        <td className="px-4 py-3 text-slate-600">{getHolidayReason(holiday) || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                No branch holidays to display on this page.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                Showing {displayedHolidays.length} holidays on this page
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={() => void loadHolidays({ ...holidayQuery, offset: Math.max(0, holidayQuery.offset - holidayQuery.limit) })} disabled={holidaysLoading || holidayQuery.offset === 0} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50">
                  Previous
                </button>
                <button type="button" onClick={() => void loadHolidays({ ...holidayQuery, offset: holidayQuery.offset + holidayQuery.limit })} disabled={holidaysLoading || (holidayTotal !== null ? holidayQuery.offset + holidays.length >= holidayTotal : holidays.length < holidayQuery.limit)} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-50">
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No branch holidays match the selected date range.</p>
        )}
      </SectionCard>
      {isMarkModalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!holidayBusy) setIsMarkModalOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mark-branch-holiday-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="mark-branch-holiday-title" className="text-lg font-black text-slate-900">Mark Branch Holiday</h2>
                <p className="mt-1 text-sm text-slate-500">Selected business date: <strong className="text-slate-700">{formatDate(holidayDate)}</strong></p>
              </div>
              <button type="button" onClick={() => setIsMarkModalOpen(false)} disabled={holidayBusy} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleMarkHoliday} className="mt-5 space-y-4">
              <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                Holiday Reason
                <textarea
                  rows="4"
                  maxLength="1000"
                  value={holidayReason}
                  onChange={(event) => {
                    setHolidayReason(event.target.value);
                    setHolidayError('');
                  }}
                  required
                  placeholder="Enter the reason for the holiday"
                  className="resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500"
                />
              </label>
              <ErrorMessage>{holidayError}</ErrorMessage>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setIsMarkModalOpen(false)} disabled={holidayBusy} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={holidayBusy} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">
                  {holidayBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />} Mark Holiday
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export function CashierBranchCashDayPanel({ onCurrentDayChange }) {
  const [activeTab, setActiveTab] = useState('opening');
  const [recentTransactionSearch, setRecentTransactionSearch] = useState('');
  const [transactionDetails, setTransactionDetails] = useState(null);
  const [currentDay, setCurrentDay] = useState(null);
  const [currentLoading, setCurrentLoading] = useState(true);
  const [currentError, setCurrentError] = useState('');
  const [pendingOpenings, setPendingOpenings] = useState([]);
  const [openingsLoading, setOpeningsLoading] = useState(true);
  const [openingsError, setOpeningsError] = useState('');
  const [pendingAdditionalOpenings, setPendingAdditionalOpenings] = useState([]);
  const [additionalOpeningsLoading, setAdditionalOpeningsLoading] = useState(true);
  const [additionalOpeningsError, setAdditionalOpeningsError] = useState('');
  const [additionalOpeningNotes, setAdditionalOpeningNotes] = useState({});
  const [additionalOpeningBusyId, setAdditionalOpeningBusyId] = useState(null);
  const [additionalOpeningActionError, setAdditionalOpeningActionError] = useState('');
  const [openingNotes, setOpeningNotes] = useState({});
  const [openingBusyId, setOpeningBusyId] = useState(null);
  const [openingActionError, setOpeningActionError] = useState('');
  const [reviewConfirmation, setReviewConfirmation] = useState(null);
  const [reviewSuccessMessage, setReviewSuccessMessage] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);
  const [dateFilterError, setDateFilterError] = useState('');
  const [rangeReport, setRangeReport] = useState(null);
  const [rangeReportLoading, setRangeReportLoading] = useState(false);
  const [savingsAccountNumber, setSavingsAccountNumber] = useState('');
  const [savingsTransactionSearch, setSavingsTransactionSearch] = useState('');
  const [allocSearch, setAllocSearch] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [savingsAccount, setSavingsAccount] = useState(null);
  const [savingsLookupLoading, setSavingsLookupLoading] = useState(false);
  const [savingsLookupError, setSavingsLookupError] = useState('');
  const [savingsAmount, setSavingsAmount] = useState('');
  const [savingsReference, setSavingsReference] = useState('');
  const [savingsNote, setSavingsNote] = useState('');
  const [savingsTransactionBusy, setSavingsTransactionBusy] = useState(false);
  const [savingsTransactionError, setSavingsTransactionError] = useState('');
  const [savingsTransactionSuccess, setSavingsTransactionSuccess] = useState('');
  const [pendingSavingsTransactionType, setPendingSavingsTransactionType] = useState('');
  const [savingsImagePreview, setSavingsImagePreview] = useState(null);
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewBusyId, setReviewBusyId] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [closingAmount, setClosingAmount] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [closingBusy, setClosingBusy] = useState(false);
  const [closingError, setClosingError] = useState('');
  const [closingSuccess, setClosingSuccess] = useState('');
  const [closingConfirmationOpen, setClosingConfirmationOpen] = useState(false);

  useEffect(() => {
    if (!savingsImagePreview) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSavingsImagePreview(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [savingsImagePreview]);

  useEffect(() => {
    if (!transactionDetails) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setTransactionDetails(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [transactionDetails]);

  const fetchCurrentBranchCashDay = useCallback(async () => {
    try {
      const day = unwrapObject(await getCashierCurrentBranchCashDay());
      if (day?.id) return day;
    } catch {
      // Fall back to the report when the current-day endpoint has no register for today.
    }

    const report = unwrapObject(await getCashierBranchCashDayReport({
      from_date: yesterdayISO(),
      to_date: todayISO(),
      limit: 50,
      offset: 0,
    }));
    const openDays = unwrapList(report).filter((day) => (
      String(day?.status || '').toLowerCase() === 'open'
    ));
    return openDays.sort((left, right) => (
      String(right?.business_date || '').localeCompare(String(left?.business_date || ''))
    ))[0] || null;
  }, []);

  const loadCurrentDay = useCallback(async () => {
    setCurrentLoading(true);
    try {
      const day = await fetchCurrentBranchCashDay();
      setCurrentDay(day);
      setCurrentError('');
      return day;
    } catch (error) {
      setCurrentDay(null);
      setCurrentError(error.message || 'Unable to load the current branch cash register.');
      return null;
    } finally {
      setCurrentLoading(false);
    }
  }, [fetchCurrentBranchCashDay]);

  const loadPendingOpenings = useCallback(async () => {
    try {
      setPendingOpenings(unwrapList(await getCashierPendingBranchOpenings()));
      setOpeningsError('');
    } catch (error) {
      setOpeningsError(error.message || 'Unable to load pending branch openings.');
    } finally {
      setOpeningsLoading(false);
    }
  }, []);

  const loadPendingAdditionalOpenings = useCallback(async () => {
    setAdditionalOpeningsLoading(true);
    try {
      setPendingAdditionalOpenings(unwrapList(await getCashierPendingAdditionalOpenings()));
      setAdditionalOpeningsError('');
    } catch (error) {
      setAdditionalOpeningsError(error.message || 'Unable to load additional cash allocations.');
    } finally {
      setAdditionalOpeningsLoading(false);
    }
  }, []);

  const loadPendingCollections = useCallback(async (cashDayId) => {
    if (!cashDayId) {
      setTransactions([]);
      return;
    }
    setTransactionsLoading(true);
    setTransactionsError('');
    try {
      setTransactions(unwrapList(await getCashierPendingBranchCollections(cashDayId)));
    } catch (error) {
      setTransactionsError(error.message || 'Unable to load agent collections for review.');
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    const [day] = await Promise.all([
      loadCurrentDay(),
      loadPendingOpenings(),
      loadPendingAdditionalOpenings(),
    ]);
    if (day?.id && day.status === 'open') await loadPendingCollections(day.id);
  }, [loadCurrentDay, loadPendingAdditionalOpenings, loadPendingCollections, loadPendingOpenings]);

  useEffect(() => {
    let active = true;
    fetchCurrentBranchCashDay()
      .then((day) => {
        if (active) {
          setCurrentDay(day);
          setCurrentError('');
        }
        if (active && day?.id && day.status === 'open') {
          setTransactionsLoading(true);
          getCashierPendingBranchCollections(day.id)
            .then((pending) => {
              if (active) setTransactions(unwrapList(pending));
            })
            .catch((error) => {
              if (active) setTransactionsError(error.message || 'Unable to load agent collections for review.');
            })
            .finally(() => {
              if (active) setTransactionsLoading(false);
            });
        }
      })
      .catch((error) => {
        if (active) {
          setCurrentDay(null);
          setCurrentError(error.message || 'Unable to load the current branch cash register.');
        }
      })
      .finally(() => {
        if (active) setCurrentLoading(false);
      });

    getCashierPendingBranchOpenings()
      .then((response) => {
        if (active) {
          setPendingOpenings(unwrapList(response));
          setOpeningsError('');
        }
      })
      .catch((error) => {
        if (active) setOpeningsError(error.message || 'Unable to load pending branch openings.');
      })
      .finally(() => {
        if (active) setOpeningsLoading(false);
      });

    getCashierPendingAdditionalOpenings()
      .then((response) => {
        if (active) {
          setPendingAdditionalOpenings(unwrapList(response));
          setAdditionalOpeningsError('');
        }
      })
      .catch((error) => {
        if (active) setAdditionalOpeningsError(error.message || 'Unable to load additional cash allocations.');
      })
      .finally(() => {
        if (active) setAdditionalOpeningsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchCurrentBranchCashDay]);

  useEffect(() => {
    if (onCurrentDayChange) onCurrentDayChange(currentDay, currentLoading, currentError);
  }, [currentDay, currentError, currentLoading, onCurrentDayChange]);

  const requestReviewConfirmation = (confirmation) => {
    setOpeningActionError('');
    setReviewError('');
    setAdditionalOpeningActionError('');
    setReviewSuccessMessage('');
    setReviewConfirmation(confirmation);
  };

  const handleOpeningDecision = async (day, decision) => {
    setOpeningActionError('');
    setOpeningBusyId(day.id);
    try {
      await decideCashierBranchOpening(day.id, {
        decision,
        note: String(openingNotes[day.id] || '').trim() || null,
      });
      await refresh();
      return true;
    } catch (error) {
      setOpeningActionError(error.message || 'Unable to submit the opening decision.');
      return false;
    } finally {
      setOpeningBusyId(null);
    }
  };

  const handleAdditionalOpeningDecision = async (allocation, decision) => {
    setAdditionalOpeningActionError('');
    setAdditionalOpeningBusyId(allocation.id);
    try {
      await decideCashierAdditionalOpening(allocation.cash_day_id, allocation.id, {
        decision,
        note: String(additionalOpeningNotes[allocation.id] || '').trim() || null,
      });
      await refresh();
      return true;
    } catch (error) {
      setAdditionalOpeningActionError(error.message || 'Unable to submit the additional cash decision.');
      return false;
    } finally {
      setAdditionalOpeningBusyId(null);
    }
  };

  const handleLookupSavingsAccount = async (event) => {
    event.preventDefault();
    const accountNumber = savingsAccountNumber.trim();
    if (!accountNumber || accountNumber.length > 16) {
      setSavingsLookupError('Enter a savings account number with no more than 16 characters.');
      return;
    }
    setSavingsLookupLoading(true);
    setSavingsLookupError('');
    setSavingsTransactionError('');
    setSavingsTransactionSuccess('');
    setSavingsAccount(null);
    try {
      const response = unwrapObject(await lookupCashierSavingsAccount(accountNumber));
      const account = unwrapObject(response?.savings_account || response?.account) || response;
      if (!account) throw new Error('The savings account lookup returned no account details.');
      setSavingsAccount(account);
      setSavingsAccountNumber(account.savings_account_number || accountNumber);
    } catch (error) {
      setSavingsLookupError(error.message || 'Unable to look up this savings account.');
    } finally {
      setSavingsLookupLoading(false);
    }
  };

  const closeSavingsTransactionDialog = () => {
    if (savingsTransactionBusy) return;
    setPendingSavingsTransactionType('');
    setSavingsTransactionSuccess('');
    setSavingsTransactionError('');
  };

  const requestSavingsTransactionConfirmation = (transactionType) => {
    const amount = Number(savingsAmount);
    if (savingsAmount === '' || !Number.isFinite(amount) || amount <= 0) {
      setSavingsTransactionError('Enter a valid amount greater than zero.');
      return;
    }
    setSavingsTransactionError('');
    setSavingsTransactionSuccess('');
    setPendingSavingsTransactionType(transactionType);
  };

  const handleSavingsTransaction = async (transactionType) => {
    const accountNumber = savingsAccount?.savings_account_number || savingsAccountNumber.trim();
    const amount = Number(savingsAmount);
    if (!currentDay?.id || currentDay.status !== 'open') {
      setSavingsTransactionError('An accepted, open cash day is required to record a savings transaction.');
      return;
    }
    if (!savingsAccount || !accountNumber) {
      setSavingsTransactionError('Look up and verify a savings account before recording a transaction.');
      return;
    }
    if (savingsAmount === '' || !Number.isFinite(amount) || amount <= 0) {
      setSavingsTransactionError('Enter a valid amount greater than zero.');
      return;
    }
    setSavingsTransactionBusy(true);
    setSavingsTransactionError('');
    setSavingsTransactionSuccess('');
    try {
      const result = unwrapObject(await createCashierSavingsTransaction(currentDay.id, {
        savings_account_number: accountNumber,
        transaction_type: transactionType,
        amount,
        reference: savingsReference.trim() || null,
        note: savingsNote.trim() || null,
      }));
      setSavingsAmount('');
      setSavingsReference('');
      setSavingsNote('');
      await refresh();
      setSavingsLookupLoading(true);
      try {
        const response = unwrapObject(await lookupCashierSavingsAccount(accountNumber));
        const updatedAccount = unwrapObject(response?.savings_account || response?.account) || response;
        if (!updatedAccount) throw new Error('The account lookup returned no account details.');
        setSavingsAccount(updatedAccount);
        setSavingsLookupError('');
      } catch (error) {
        setSavingsLookupError(`Transaction recorded, but the account balance could not be refreshed: ${error.message || 'Account lookup failed.'}`);
      } finally {
        setSavingsLookupLoading(false);
      }
      setPendingSavingsTransactionType('');
      setSavingsTransactionSuccess(
        `${transactionType === 'deposit' ? 'Deposit' : 'Withdrawal'} of ${formatCurrency(amount)} recorded for account ${accountNumber}${result?.transaction_id ? ` (Reference ${result.transaction_id})` : ''}.`,
      );
    } catch (error) {
      setSavingsTransactionError(error.message || 'Unable to record the savings transaction.');
    } finally {
      setSavingsTransactionBusy(false);
    }
  };

  const handleCollectionDecision = async (transaction, decision) => {
    setReviewError('');
    setReviewBusyId(transaction.id);
    try {
      await decideCashierBranchCollection(currentDay.id, transaction.id, {
        decision,
        note: String(reviewNotes[transaction.id] || '').trim() || null,
      });
      await loadPendingCollections(currentDay.id);
      await loadCurrentDay();
      return true;
    } catch (error) {
      setReviewError(error.message || 'Unable to review the collection.');
      return false;
    } finally {
      setReviewBusyId(null);
    }
  };

  const confirmReviewDecision = async () => {
    if (!reviewConfirmation) return;
    const { type, record, decision } = reviewConfirmation;
    const succeeded = type === 'opening'
      ? await handleOpeningDecision(record, decision)
      : type === 'additional-opening'
        ? await handleAdditionalOpeningDecision(record, decision)
        : await handleCollectionDecision(record, decision);
    if (succeeded) {
      const outcome = decision === 'accepted'
        ? 'accepted'
        : decision === 'verified'
          ? 'verified'
          : 'rejected';
      setReviewSuccessMessage(type === 'opening'
        ? `Opening cash for ${formatDate(record.business_date)} was ${outcome} successfully.`
        : type === 'additional-opening'
          ? `Additional cash of ${formatCurrency(record.amount)} for ${formatDate(record.business_date)} was ${outcome} successfully.`
          : `The collection for ${record.member_name || 'the member'} (${formatCurrency(record.amount)}) was ${outcome} successfully.`);
      setReviewConfirmation(null);
    }
  };

  const handleSubmitClosing = async (event) => {
    event.preventDefault();
    const amount = Number(closingAmount);
    setClosingError('');
    if (!currentDay?.id || currentDay.status !== 'open') {
      setClosingError('An open cash day is required before submitting closing cash.');
      return;
    }
    if (closingAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setClosingError('Enter a valid closing cash amount.');
      return;
    }
    setClosingSuccess('');
    setClosingConfirmationOpen(true);
  };

  const confirmSubmitClosing = async () => {
    const amount = Number(closingAmount);
    if (!currentDay?.id || currentDay.status !== 'open') {
      setClosingError('An open cash day is required before submitting closing cash.');
      return;
    }
    if (closingAmount === '' || !Number.isFinite(amount) || amount < 0) {
      setClosingError('Enter a valid closing cash amount.');
      return;
    }
    setClosingBusy(true);
    setClosingError('');
    setClosingSuccess('');
    try {
      await submitCashierBranchClosing(currentDay.id, {
        closing_amount: amount,
        note: closingNote.trim() || null,
      });
      setClosingAmount('');
      setClosingNote('');
      await refresh();
      setClosingConfirmationOpen(false);
      setClosingSuccess('Closing submitted to the Branch Accountant for verification.');
    } catch (error) {
      setClosingError(error.message || 'Unable to submit closing cash.');
    } finally {
      setClosingBusy(false);
    }
  };

  const canSubmitClosing = currentDay?.status === 'open';
  const closingSubmitted = Boolean(currentDay?.closing_submitted_at || currentDay?.closing_approved_at);
  const openingAllocations = Array.isArray(currentDay?.opening_allocations) ? currentDay.opening_allocations : [];
  const acceptedOpeningAllocations = openingAllocations.filter(isAcceptedAllocation);
  const initialAllocations = acceptedOpeningAllocations.filter((allocation) => (
    !normalizeTransactionType(allocation?.allocation_type || allocation?.type).includes('additional')
  ));
  const additionalAllocations = acceptedOpeningAllocations.filter((allocation) => (
    normalizeTransactionType(allocation?.allocation_type || allocation?.type).includes('additional')
  ));
  const additionalOpeningCash = additionalAllocations.reduce((total, allocation) => {
    const amount = Number(allocation?.amount ?? allocation?.allocation_amount);
    return total + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const closingDifference = Number(currentDay?.closing_difference);
  const hasClosingDifference = currentDay?.closing_difference !== null
    && currentDay?.closing_difference !== undefined
    && currentDay?.closing_difference !== ''
    && Number.isFinite(closingDifference);
  const latestAcceptedAllocation = [...acceptedOpeningAllocations].sort((left, right) => (
    new Date(left?.accepted_at || left?.submitted_at || 0).getTime()
    - new Date(right?.accepted_at || right?.submitted_at || 0).getTime()
  )).pop();
  const extractReportRows = (reportData, key) => {
    if (!reportData) return [];
    if (Array.isArray(reportData[key])) return reportData[key];
    if (Array.isArray(reportData?.summary?.[key])) return reportData.summary[key];
    const rItems = Array.isArray(reportData?.items) ? reportData.items : [];
    return rItems.flatMap((d) => (Array.isArray(d?.[key]) ? d[key] : []));
  };

  const fetchCashierRangeReport = async (range) => {
    setRangeReportLoading(true);
    setDateFilterError('');
    try {
      const res = await getCashierBranchCashDayReport({
        from_date: range.from,
        to_date: range.to,
        limit: 50,
        offset: 0,
        bank_transaction_limit: 50,
        bank_transaction_offset: 0,
      });
      setRangeReport(unwrapObject(res));
    } catch (err) {
      setDateFilterError(err.message || 'Unable to load filtered records.');
    } finally {
      setRangeReportLoading(false);
    }
  };

  const handleApplyTopDateFilter = (e) => {
    e.preventDefault();
    if (!filterFromDate && !filterToDate) {
      setDateFilterError('');
      setAppliedRange(null);
      setRangeReport(null);
      return;
    }
    const from = filterFromDate || filterToDate;
    const to = filterToDate || filterFromDate;
    if (from > to) {
      setDateFilterError('From Date must be on or before To Date.');
      return;
    }
    const range = { from, to };
    setDateFilterError('');
    setAppliedRange(range);
    void fetchCashierRangeReport(range);
  };

  const handleClearTopDateFilter = () => {
    setFilterFromDate('');
    setFilterToDate('');
    setDateFilterError('');
    setAppliedRange(null);
    setRangeReport(null);
  };

  const rangeItems = Array.isArray(rangeReport?.items) ? rangeReport.items : [];
  const getRangeMetric = (key) => {
    if (rangeReport?.summary && rangeReport.summary[key] !== undefined && rangeReport.summary[key] !== null) {
      return rangeReport.summary[key];
    }
    if (rangeReport && rangeReport[key] !== undefined && rangeReport[key] !== null) {
      return rangeReport[key];
    }
    if (!rangeItems.length) return null;
    if (rangeItems.length === 1) return rangeItems[0]?.[key] ?? null;
    return rangeItems.reduce((sum, item) => sum + Number(item?.[key] ?? 0), 0);
  };

  const overviewDay = appliedRange && rangeReport
    ? {
        opening_amount: getRangeMetric('opening_amount'),
        total_accepted_opening_cash: getRangeMetric('total_accepted_opening_cash'),
        cash_available_amount: rangeItems.length === 1
          ? rangeItems[0]?.cash_available_amount
          : (rangeReport?.summary?.cash_available_amount ?? rangeItems[rangeItems.length - 1]?.cash_available_amount ?? null),
        expected_closing_amount: getRangeMetric('expected_closing_amount'),
        net_cash_movement: getRangeMetric('net_cash_movement'),
        total_verified_transactions: getRangeMetric('total_verified_transactions'),
        status: rangeItems.length === 1 ? rangeItems[0]?.status : currentDay?.status,
        total_investment_collections: getRangeMetric('total_investment_collections'),
        total_savings_deposits: getRangeMetric('total_savings_deposits'),
        total_savings_withdrawals: getRangeMetric('total_savings_withdrawals'),
        total_member_registration_payments: getRangeMetric('total_member_registration_payments'),
        total_share_purchase_payments: getRangeMetric('total_share_purchase_payments'),
        total_cash_received_amount: getRangeMetric('total_cash_received_amount'),
        total_cash_received_count: getRangeMetric('total_cash_received_count'),
        total_cash_withdrawal_amount: getRangeMetric('total_cash_withdrawal_amount'),
        total_cash_withdrawal_count: getRangeMetric('total_cash_withdrawal_count'),
      }
    : currentDay;

  const bankTransactions = Array.isArray(currentDay?.bank_transactions) ? currentDay.bank_transactions : [];
  const activeAllocSource = appliedRange && rangeReport
    ? extractReportRows(rangeReport, 'opening_allocations').filter(isAcceptedAllocation)
    : acceptedOpeningAllocations;
  const activeInitialAllocations = activeAllocSource.filter((allocation) => (
    !normalizeTransactionType(allocation?.allocation_type || allocation?.type).includes('additional')
  ));
  const activeAdditionalAllocations = activeAllocSource.filter((allocation) => (
    normalizeTransactionType(allocation?.allocation_type || allocation?.type).includes('additional')
  ));

  const normalizedAllocSearch = allocSearch.trim().toLowerCase();
  const matchesAllocationFilters = (allocation) => {
    if (normalizedAllocSearch) {
      const hay = [
        getAllocationType(allocation),
        allocation?.submitted_by_name,
        allocation?.submitted_by,
        allocation?.accepted_by_name,
        allocation?.accepted_by,
        allocation?.status,
        allocation?.approval_status,
      ].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(normalizedAllocSearch)) return false;
    }
    const allocDate = toISTDateKey(allocation?.accepted_at || allocation?.submitted_at || allocation?.business_date);
    if (appliedRange?.from && allocDate && allocDate < appliedRange.from) return false;
    if (appliedRange?.to && allocDate && allocDate > appliedRange.to) return false;
    return true;
  };
  const visibleInitialAllocations = activeInitialAllocations.filter(matchesAllocationFilters);
  const visibleAdditionalAllocations = activeAdditionalAllocations.filter(matchesAllocationFilters);

  const activeBankSource = appliedRange && rangeReport
    ? extractReportRows(rangeReport, 'bank_transactions')
    : bankTransactions;
  const normalizedBankSearch = bankSearch.trim().toLowerCase();
  const visibleBankTransactions = activeBankSource.filter((transaction) => {
    if (normalizedBankSearch) {
      const hay = [
        transaction?.transaction_id,
        transaction?.id,
        formatTransactionType(transaction?.transaction_type),
        transaction?.direction,
        transaction?.actor_name,
        transaction?.actor_user_id,
        transaction?.note,
      ].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(normalizedBankSearch)) return false;
    }
    const txDate = toISTDateKey(transaction?.occurred_at || transaction?.transaction_date || transaction?.business_date);
    if (appliedRange?.from && txDate && txDate < appliedRange.from) return false;
    if (appliedRange?.to && txDate && txDate > appliedRange.to) return false;
    return true;
  });
  const transactionsByType = appliedRange && rangeReport
    ? (Array.isArray(rangeReport.transactions_by_type)
      ? rangeReport.transactions_by_type
      : Array.isArray(rangeReport.summary?.transactions_by_type)
        ? rangeReport.summary.transactions_by_type
        : (Array.isArray(rangeItems[0]?.transactions_by_type) ? rangeItems[0].transactions_by_type : []))
    : (Array.isArray(currentDay?.transactions_by_type) ? currentDay.transactions_by_type : []);
  const reviewConfirmationBusy = reviewConfirmation
    ? reviewConfirmation.type === 'opening'
      ? openingBusyId === reviewConfirmation.record.id
      : reviewConfirmation.type === 'additional-opening'
        ? additionalOpeningBusyId === reviewConfirmation.record.id
        : reviewBusyId === reviewConfirmation.record.id
    : false;
  const reviewConfirmationAction = reviewConfirmation
    ? reviewConfirmation.type === 'opening'
      ? reviewConfirmation.decision === 'accepted' ? 'Accept Opening Cash' : 'Reject Opening Cash'
      : reviewConfirmation.type === 'additional-opening'
        ? reviewConfirmation.decision === 'accepted' ? 'Accept Additional Cash' : 'Reject Additional Cash'
        : reviewConfirmation.decision === 'verified' ? 'Verify Agent Collection' : 'Reject Agent Collection'
    : '';
  const reviewConfirmationError = reviewConfirmation?.type === 'opening'
    ? openingActionError
    : reviewConfirmation?.type === 'additional-opening'
      ? additionalOpeningActionError
      : reviewError;
  const canRecordDeposit = Boolean(
    currentDay?.id
    && currentDay.status === 'open'
    && savingsAccount,
  );
  const canRecordWithdrawal = Boolean(
    currentDay?.id
    && currentDay.status === 'open'
    && savingsAccount,
  );
  const registerTransactions = appliedRange && rangeReport
    ? extractReportRows(rangeReport, 'transactions')
    : (Array.isArray(currentDay?.transactions)
      ? currentDay.transactions
      : transactions);
  const normalizedTransactionSearch = recentTransactionSearch.trim().toLowerCase();
  const visibleRecentTransactions = normalizedTransactionSearch
    ? registerTransactions.filter((transaction) => [
      transaction?.member_name,
      transaction?.member_code,
      transaction?.transaction_type,
      transaction?.transaction_code,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedTransactionSearch)))
    : registerTransactions;
  const pendingAgentTransactions = transactions.filter((transaction) => (
    String(transaction?.source_type || '').toLowerCase() === 'collection_agent'
    && String(transaction?.status || '').toLowerCase() === 'pending_cashier'
  ));
  const openingRecords = pendingOpenings;
  const savingsTransactions = registerTransactions.filter((transaction) => {
    const type = normalizeTransactionType(transaction?.transaction_type);
    return ['deposit', 'withdrawal', 'savings_deposit', 'savings_withdrawal'].includes(type);
  });
  const normalizedSavingsTransactionSearch = savingsTransactionSearch.trim().toLowerCase();
  const visibleSavingsTransactions = savingsTransactions.filter((transaction) => {
    if (normalizedSavingsTransactionSearch) {
      const matchesSearch = [
        transaction?.savings_account_number,
        transaction?.account_number,
        transaction?.member_name,
        transaction?.member_code,
      ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSavingsTransactionSearch));
      if (!matchesSearch) return false;
    }
    const txDate = toISTDateKey(transaction?.transaction_date || transaction?.submitted_at || transaction?.created_at);
    if (appliedRange?.from && txDate && txDate < appliedRange.from) return false;
    if (appliedRange?.to && txDate && txDate > appliedRange.to) return false;
    return true;
  });
  const transactionDetailRecord = transactionDetails?.transaction;
  const transactionDetailFields = transactionDetailRecord ? [
    ['Transaction Code', transactionDetailRecord.transaction_code],
    ['Savings Account Number', transactionDetailRecord.savings_account_number || transactionDetailRecord.account_number],
    ['Member Name', transactionDetailRecord.member_name],
    ['Member Code', transactionDetailRecord.member_code],
    ['Scheme Code', transactionDetailRecord.scheme_code],
    ['Scheme Name', transactionDetailRecord.scheme_name],
    ['Transaction Type', formatTransactionType(transactionDetailRecord.transaction_type)],
    ['Amount', <AmountValue key="amount" amount={transactionDetailRecord.amount} transactionType={transactionDetailRecord.transaction_type} />],
    ['Reference', transactionDetailRecord.reference],
    ['Note', transactionDetailRecord.note],
    ['Submitted By', transactionDetailRecord.submitted_by_name || transactionDetailRecord.submitted_by],
    ['Submitted At', formatDate(transactionDetailRecord.submitted_at || transactionDetailRecord.transaction_date || transactionDetailRecord.created_at, true)],
    ['Reviewed By', transactionDetailRecord.reviewed_by_name || transactionDetailRecord.reviewed_by],
    ['Reviewed At', formatDate(transactionDetailRecord.reviewed_at, true)],
    ['Transaction Status', <StatusBadge key="status" value={transactionDetailRecord.status} />],
    ['Balance After', formatCurrency(transactionDetailRecord.balance_after)],
    ['Source Type', formatTransactionType(transactionDetailRecord.source_type)],
  ] : [];
  const tabs = [
    { id: 'opening', label: 'Cash Day Opening & Closing', icon: Wallet },
    { id: 'savings', label: 'Savings Transactions', icon: Search },
    { id: 'collections', label: 'Agent Collection Verification', icon: FileCheck2 },
    { id: 'overview', label: 'Cash Overview', icon: Building2 },
  ];
  const renderOpeningCashPanel = () => (
    <SectionCard title="Cash Day Opening & Closing" icon={Clock3}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/60 px-4 py-3">
        <p className="text-xs font-medium text-teal-900 sm:text-sm">
          Ready to close today&apos;s cash register? Scroll down or click the button to jump directly to the <span className="font-bold">Day Closing</span> section.
        </p>
        <button
          type="button"
          onClick={() => {
            document.getElementById('cashier-day-closing-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-teal-800 cursor-pointer"
        >
          <span>Go to Day Closing</span>
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Initial Opening Amount',
            value: currentDay ? formatCurrency(currentDay.opening_amount) : '—',
            cardClass: 'border-slate-200 bg-white',
            valueClass: 'text-slate-900',
          },
          {
            label: 'Additional Opening Cash',
            value: currentDay ? formatCurrency(additionalOpeningCash) : '—',
            cardClass: 'border-sky-200/80 bg-sky-50/40',
            valueClass: 'text-sky-900',
          },
          {
            label: 'Total Accepted Opening Cash',
            value: currentDay ? formatCurrency(currentDay.total_accepted_opening_cash) : '—',
            cardClass: 'border-teal-200/80 bg-teal-50/40',
            valueClass: 'text-teal-900',
          },
          {
            label: 'Bank Balance Before Opening',
            value: currentDay ? formatCurrency(currentDay.bank_balance_before_opening) : '—',
            cardClass: 'border-slate-200 bg-white',
            valueClass: 'text-slate-900',
          },
        ].map(({ label, value, cardClass, valueClass }) => (
          <div key={label} className={`rounded-xl border p-3 shadow-sm ${cardClass}`}>
            <p className="text-xs font-bold text-slate-600">{label}</p>
            <p className={`mt-2 text-base font-extrabold tabular-nums ${valueClass}`}>
              {currentLoading ? <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> : value}
            </p>
          </div>
        ))}
      </div>
      {currentDay && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">Current opening submission</p>
            <StatusBadge value={currentDay.opening_accepted_at ? 'accepted' : currentDay.accountant_approval_status || currentDay.status} />
          </div>
          <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Opening Amount" value={formatCurrency(currentDay.opening_amount)} />
            <Field label="Submitted At" value={formatDate(currentDay.opening_submitted_at, true)} />
            <Field label="Accepted At" value={formatDate(currentDay.opening_accepted_at, true)} />
            <Field label="Approval Status" value={currentDay.opening_accepted_at ? 'Accepted' : currentDay.accountant_approval_status || currentDay.status || '—'} />
          </dl>
        </div>
      )}
      <ErrorMessage onRetry={() => void loadPendingOpenings()}>{openingsError}</ErrorMessage>
      <ErrorMessage>{openingActionError}</ErrorMessage>
      {openingsLoading ? (
        <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading pending openings...</p>
      ) : openingRecords.length ? (
        <div className="space-y-3">
          {openingRecords.map((day) => (
            <article key={day.id} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <p className="font-bold text-slate-900">{day.branch_name || day.branch_code || 'Branch'}</p>
                <p className="mt-1 text-xs text-slate-500">Business date · {formatDate(day.business_date)}</p>
                <p className="mt-2 text-sm font-semibold text-slate-700">Opening amount · {formatCurrency(day.opening_amount)}</p>
                <label className="mt-3 grid gap-1 text-xs font-bold text-slate-600 sm:max-w-lg">
                  Review note
                  <textarea rows="2" maxLength="1000" value={openingNotes[day.id] || ''} onChange={(event) => setOpeningNotes((previous) => ({ ...previous, [day.id]: event.target.value }))} className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional review note" />
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => requestReviewConfirmation({ type: 'opening', record: day, decision: 'rejected' })} disabled={openingBusyId === day.id} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50">
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
                <button type="button" onClick={() => requestReviewConfirmation({ type: 'opening', record: day, decision: 'accepted' })} disabled={openingBusyId === day.id} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
                  {openingBusyId === day.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Accept
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No opening cash submissions are awaiting acceptance.</p>
      )}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">Additional Cash Allocations</h3>
            <p className="mt-1 text-xs text-slate-500">Review extra opening cash assigned for this business day.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadPendingAdditionalOpenings()}
            disabled={additionalOpeningsLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${additionalOpeningsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>
        <ErrorMessage onRetry={() => void loadPendingAdditionalOpenings()}>{additionalOpeningsError}</ErrorMessage>
        <ErrorMessage>{additionalOpeningActionError}</ErrorMessage>
        {additionalOpeningsLoading ? (
          <p className="flex items-center gap-2 py-4 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading additional cash allocations...
          </p>
        ) : pendingAdditionalOpenings.length ? (
          <div className="space-y-3">
            {pendingAdditionalOpenings.map((allocation) => (
              <article key={`${allocation.cash_day_id}-${allocation.id}`} className="grid gap-3 rounded-xl border border-teal-100 bg-teal-50/30 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">Additional opening · {formatDate(allocation.business_date)}</p>
                    <StatusBadge value={allocation.status} />
                  </div>
                  <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                    <Field label="Additional Cash" value={formatCurrency(allocation.amount)} />
                    <Field label="Submitted By" value={allocation.submitted_by_name || '—'} />
                    <Field label="Submitted At" value={formatDate(allocation.submitted_at, true)} />
                    <Field label="Note" value={allocation.note || '—'} />
                  </dl>
                  <label className="mt-3 grid gap-1 text-xs font-bold text-slate-600 sm:max-w-lg">
                    Review note
                    <textarea
                      rows="2"
                      maxLength="1000"
                      value={additionalOpeningNotes[allocation.id] || ''}
                      onChange={(event) => setAdditionalOpeningNotes((previous) => ({
                        ...previous,
                        [allocation.id]: event.target.value,
                      }))}
                      className="resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-teal-500"
                      placeholder="Optional review note"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => requestReviewConfirmation({ type: 'additional-opening', record: allocation, decision: 'rejected' })}
                    disabled={additionalOpeningBusyId === allocation.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => requestReviewConfirmation({ type: 'additional-opening', record: allocation, decision: 'accepted' })}
                    disabled={additionalOpeningBusyId === allocation.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {additionalOpeningBusyId === allocation.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    Accept
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No additional cash allocations are awaiting acceptance.
          </p>
        )}
      </div>

      <SectionCard title="Accepted Cash Allocations" icon={FileCheck2}>
        {(currentLoading || rangeReportLoading) ? (
          <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading accepted allocations...</p>
        ) : (acceptedOpeningAllocations.length || appliedRange) ? (
          <div className="space-y-5">
            <label className="grid gap-1 text-xs font-bold text-slate-600 sm:max-w-sm">
              Search
              <input
                type="search"
                value={allocSearch}
                onChange={(e) => setAllocSearch(e.target.value)}
                placeholder="Search type, staff, status..."
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            {[
              { title: 'Initial Allocations', allocations: visibleInitialAllocations },
              { title: 'Additional Allocations', allocations: visibleAdditionalAllocations },
            ].map(({ title, allocations }) => (
              <section key={title} className="space-y-2">
                <h3 className="text-sm font-bold text-slate-800">{title}</h3>
                {allocations.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[68rem] text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          {['Allocation Type', 'Allocation Amount', 'Submitted By', 'Submitted At', 'Accepted By', 'Accepted At', 'Approval Status', 'Bank Balance After Allocation'].map((heading) => <th key={heading} className="px-3 py-3 font-bold">{heading}</th>)}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allocations.map((allocation, index) => (
                          <tr key={allocation.id || `${title}-${allocation.accepted_at || allocation.submitted_at || index}`}>
                            <td className="px-3 py-3 capitalize text-slate-700">{getAllocationType(allocation)}</td>
                            <td className="px-3 py-3 font-semibold tabular-nums text-slate-800">{formatCurrency(allocation.amount ?? allocation.allocation_amount)}</td>
                            <td className="px-3 py-3 text-slate-600">{allocation.submitted_by_name || allocation.submitted_by || allocation.submitted_by_user_id || '—'}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(allocation.submitted_at, true)}</td>
                            <td className="px-3 py-3 text-slate-600">{allocation.accepted_by_name || allocation.accepted_by || allocation.accepted_by_user_id || '—'}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(allocation.accepted_at, true)}</td>
                            <td className="px-3 py-3"><StatusBadge value={allocation.status || allocation.approval_status || 'accepted'} /></td>
                            <td className="px-3 py-3 font-semibold tabular-nums text-slate-700">{formatCurrency(allocation.bank_balance_after)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">No accepted {title.toLowerCase()}.</p>}
              </section>
            ))}
          </div>
        ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No accepted cash allocations are available.</p>}
      </SectionCard>

      <SectionCard title="Bank Balance Summary" icon={Building2}>
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Bank Balance Before Opening" value={formatCurrency(currentDay?.bank_balance_before_opening)} />
          <Field label="Bank Balance After Initial Opening" value={formatCurrency(currentDay?.bank_balance_after_opening)} />
          <Field label="Bank Balance After All Allocations" value={formatCurrency(latestAcceptedAllocation?.bank_balance_after ?? (acceptedOpeningAllocations.length ? null : currentDay?.bank_balance_after_opening))} />
          <Field label="Bank Balance After Closing" value={formatCurrency(currentDay?.bank_balance_after_closing)} />
          <Field label="Bank Balance After Day" value={formatCurrency(currentDay?.bank_balance_after_day)} />
        </dl>
      </SectionCard>

      <SectionCard title="Bank Transaction History" icon={Building2}>
        {(currentLoading || rangeReportLoading) ? (
          <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading bank transactions...</p>
        ) : (bankTransactions.length || appliedRange) ? (
          <div className="space-y-4">
            <label className="grid gap-1 text-xs font-bold text-slate-600 sm:max-w-sm">
              Search
              <input
                type="search"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search ID, type, direction, actor, note..."
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            {visibleBankTransactions.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[62rem] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {['Transaction Type', 'Direction', 'Amount', 'Balance After', 'Actor Name', 'Transaction Date', 'Note'].map((heading) => <th key={heading} className="px-3 py-3 font-bold">{heading}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleBankTransactions.map((transaction, index) => {
                  const direction = String(transaction.direction || '').toLowerCase();
                  const isCredit = /credit|inflow|received|inbound|^in$/.test(direction);
                  const isDebit = /debit|outflow|withdrawal|outbound|^out$/.test(direction);
                  return (
                    <tr key={transaction.id || transaction.transaction_id || index}>
                      <td className="px-3 py-3 text-slate-700">{formatTransactionType(transaction.transaction_type)}</td>
                      <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${isCredit ? 'bg-emerald-50 text-emerald-700' : isDebit ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{direction || '—'}</span></td>
                      <td className="px-3 py-3 font-semibold tabular-nums"><AmountValue amount={transaction.amount} direction={transaction.direction} /></td>
                      <td className="px-3 py-3 tabular-nums text-slate-700">{formatCurrency(transaction.balance_after)}</td>
                      <td className="px-3 py-3 text-slate-600">
                        {(() => {
                          const rawActor = transaction.actor_name || transaction.actor_user_id;
                          return rawActor && String(rawActor).trim().toLowerCase() === 'super admin'
                            ? 'Head Officer'
                            : rawActor || '—';
                        })()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(transaction.occurred_at || transaction.transaction_date, true)}</td>
                      <td className="px-3 py-3 text-slate-600">{transaction.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
            ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No bank transactions match your filters.</p>}
          </div>
        ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No bank transactions are available for this cash register.</p>}
      </SectionCard>

      <div id="cashier-day-closing-section">
        <SectionCard title="Day Closing" icon={FileCheck2}>
        {currentError && <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: 'Expected Closing Amount',
              value: currentDay ? formatCurrency(currentDay.expected_closing_amount) : '—',
              cardClass: 'border-sky-200/80 bg-sky-50/40',
              valueClass: 'text-sky-900',
            },
            {
              label: 'Actual Closing Amount',
              value: closingSubmitted ? formatCurrency(currentDay?.closing_amount) : 'Not Submitted',
              cardClass: closingSubmitted ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white',
              valueClass: closingSubmitted ? 'text-emerald-700' : 'text-slate-900',
            },
            {
              label: 'Closing Difference',
              value: closingSubmitted ? formatCurrency(currentDay?.closing_difference) : '—',
              cardClass: closingSubmitted && hasClosingDifference
                ? closingDifference < 0
                  ? 'border-rose-200 bg-rose-50/50'
                  : closingDifference > 0
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-slate-200 bg-white'
                : 'border-slate-200 bg-white',
              valueClass: closingSubmitted && hasClosingDifference
                ? closingDifference < 0
                  ? 'text-rose-700'
                  : closingDifference > 0
                    ? 'text-emerald-700'
                    : 'text-slate-900'
                : 'text-slate-900',
            },
          ].map(({ label, value, cardClass, valueClass }) => (
            <div key={label} className={`rounded-xl border p-3 shadow-sm ${cardClass}`}>
              <p className="text-xs font-bold text-slate-600">{label}</p>
              <p className={`mt-2 text-base font-extrabold tabular-nums ${valueClass}`}>
                {currentLoading ? <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> : value}
              </p>
            </div>
          ))}
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="text-xs font-bold text-slate-600">Accountant Approval Status</p>
            <div className="mt-2">
              {currentLoading ? <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> : (
                <StatusBadge value={closingSubmitted
                  ? currentDay?.accountant_approval_status || (currentDay?.closing_approved_at ? 'approved' : 'pending approval')
                  : 'Not Submitted'} />
              )}
            </div>
          </div>
        </div>
        {closingSubmitted ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">Closing Information</p>
                <p className="mt-1 text-xs text-slate-500">
                  {!hasClosingDifference
                    ? 'Closing difference is not available.'
                    : closingDifference > 0
                    ? 'Physical closing is above the expected amount.'
                    : closingDifference < 0
                      ? 'Physical closing is below the expected amount.'
                      : 'Physical closing matches the expected amount.'}
                </p>
              </div>
              <StatusBadge value={currentDay?.accountant_approval_status || (currentDay?.closing_approved_at ? 'approved' : 'pending approval')} />
            </div>
            <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Physical Closing Amount" value={formatCurrency(currentDay?.closing_amount)} />
              <Field label="Closing Difference" value={formatCurrency(currentDay?.closing_difference)} />
              <Field label="Closing Submitted By" value={currentDay?.closing_submitted_by_user_id} />
              <Field label="Closing Submitted At" value={formatDate(currentDay?.closing_submitted_at, true)} />
              <Field label="Closing Approved By" value={currentDay?.closing_approved_by_user_id} />
              <Field label="Closing Approved At" value={formatDate(currentDay?.closing_approved_at, true)} />
              <Field label="Bank Balance After Closing" value={formatCurrency(currentDay?.bank_balance_after_closing)} />
            </dl>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmitClosing} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Physical Closing Amount
                <input type="number" min="0" step="0.01" value={closingAmount} onChange={(event) => setClosingAmount(event.target.value)} disabled={closingBusy || !canSubmitClosing} required className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:cursor-not-allowed disabled:bg-slate-50" placeholder="0.00" />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Note (optional)
                <input value={closingNote} onChange={(event) => setClosingNote(event.target.value)} maxLength="1000" disabled={closingBusy || !canSubmitClosing} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:cursor-not-allowed disabled:bg-slate-50" placeholder="Optional closing note" />
              </label>
              <button type="submit" disabled={closingBusy || !canSubmitClosing} className="self-end rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
                {closingBusy ? 'Submitting...' : 'Submit Closing'}
              </button>
            </form>
            {!canSubmitClosing && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {currentLoading
                  ? 'Checking the current cash register...'
                  : currentError
                    ? 'Refresh to check the current cash register before submitting closing.'
                    : 'Closing cash can be submitted after opening cash has been accepted and the register is open.'}
              </p>
            )}
            <ErrorMessage>{closingError}</ErrorMessage>
          </>
        )}
        </SectionCard>
      </div>
    </SectionCard>
  );

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
        <div className="flex w-full flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Cashier workspace</p>
            <h2 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Cash Register</h2>
            <p className="mt-1 text-sm text-slate-500">Manage daily cash operations, transactions and day closing.</p>
          </div>
          <button type="button" onClick={() => { setCurrentLoading(true); setOpeningsLoading(true); void refresh(); if (appliedRange) void fetchCashierRangeReport(appliedRange); }} disabled={currentLoading || openingsLoading || rangeReportLoading} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:mt-0">
            <RefreshCw className={`h-4 w-4 text-teal-700 ${currentLoading || openingsLoading || rangeReportLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </header>

      <div className="space-y-4">
        <section aria-label="Date range filter" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <form onSubmit={handleApplyTopDateFilter} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
              From Date
              <input
                type="date"
                value={filterFromDate}
                onChange={(e) => setFilterFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
              To Date
              <input
                type="date"
                value={filterToDate}
                onChange={(e) => setFilterToDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={rangeReportLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {rangeReportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Apply Filter
              </button>
              {(filterFromDate || filterToDate || appliedRange) && (
                <button
                  type="button"
                  onClick={handleClearTopDateFilter}
                  disabled={rangeReportLoading}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Clear
                </button>
              )}
            </div>
          </form>
          {dateFilterError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{dateFilterError}</p>}
          {appliedRange && (
            <p className="mt-2 text-xs font-semibold text-slate-500">
              Showing data for:{' '}
              <span className="text-slate-800">
                {appliedRange.from === appliedRange.to
                  ? formatDate(appliedRange.from)
                  : `${formatDate(appliedRange.from)} – ${formatDate(appliedRange.to)}`}
              </span>
            </p>
          )}
        </section>

        <section aria-label="Current cash register summary" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Current Cash Register</h3>
              {currentDay && <p className="mt-1 text-xs text-slate-500">{currentDay.branch_name || currentDay.branch_code || 'Branch'} · {formatDate(currentDay.business_date)}</p>}
            </div>
            {currentLoading ? <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> : currentDay ? <StatusBadge value={currentDay.status} /> : null}
          </div>
          {currentError && <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>}
          {!currentLoading && !currentError && !currentDay && <p className="text-xs text-slate-500">No current cash register is available.</p>}
        </section>

        <nav role="tablist" aria-label="Branch cash register sections" className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" id={`cash-register-tab-${id}`} aria-selected={activeTab === id} aria-controls={`cash-register-panel-${id}`} onClick={() => setActiveTab(id)} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm ${activeTab === id ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
      </div>

      <div id={`cash-register-panel-${activeTab}`} role="tabpanel" aria-labelledby={`cash-register-tab-${activeTab}`} className="min-w-0 space-y-5">
        {activeTab === 'overview' && (
          <>
            <SectionCard title="Cash Register Summary" icon={Wallet}>
              {(currentLoading || rangeReportLoading) ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading register summary...</p>
              ) : currentError && !appliedRange ? (
                <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
              ) : overviewDay ? (
                <div className="space-y-5">
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-800">Register Position</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        {
                          label: 'Opening Amount',
                          value: formatCurrency(overviewDay.opening_amount),
                          cardClass: 'border-slate-200 bg-white',
                          valueClass: 'text-slate-900',
                        },
                        {
                          label: 'Total Accepted Opening Cash',
                          value: formatCurrency(overviewDay.total_accepted_opening_cash),
                          cardClass: 'border-teal-200/80 bg-teal-50/40',
                          valueClass: 'text-teal-900',
                        },
                        {
                          label: 'Cash Available',
                          value: formatCurrency(overviewDay.cash_available_amount),
                          cardClass: 'border-slate-200 bg-white',
                          valueClass: 'text-slate-900',
                        },
                        {
                          label: 'Expected Closing',
                          value: formatCurrency(overviewDay.expected_closing_amount),
                          cardClass: 'border-sky-200/80 bg-sky-50/40',
                          valueClass: 'text-sky-900',
                        },
                        {
                          label: 'Net Cash Movement',
                          value: formatCurrency(overviewDay.net_cash_movement),
                          cardClass: Number(overviewDay.net_cash_movement || 0) > 0
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : Number(overviewDay.net_cash_movement || 0) < 0
                              ? 'border-rose-200 bg-rose-50/50'
                              : 'border-slate-200 bg-white',
                          valueClass: Number(overviewDay.net_cash_movement || 0) > 0
                            ? 'text-emerald-700'
                            : Number(overviewDay.net_cash_movement || 0) < 0
                              ? 'text-rose-700'
                              : 'text-slate-900',
                        },
                        {
                          label: 'Verified Transactions',
                          value: formatCount(overviewDay.total_verified_transactions),
                          cardClass: 'border-slate-200 bg-white',
                          valueClass: 'text-slate-900',
                        },
                      ].map(({ label, value, cardClass, valueClass }) => (
                        <div key={label} className={`rounded-xl border p-3 shadow-sm ${cardClass}`}>
                          <p className="text-xs font-bold text-slate-600">{label}</p>
                          <p className={`mt-2 text-base font-extrabold tabular-nums ${valueClass}`}>{value}</p>
                        </div>
                      ))}
                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <p className="text-xs font-bold text-slate-600">Register Status</p>
                        <div className="mt-2"><StatusBadge value={overviewDay.status} /></div>
                      </div>
                    </div>
                  </section>
                  <section className="space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">Collections &amp; Savings</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        {
                          label: 'Investment Collections',
                          amount: overviewDay.total_investment_collections,
                          cardClass: 'border-emerald-200 bg-emerald-50/50',
                          valueClass: 'text-emerald-700',
                        },
                        {
                          label: 'Savings Deposits',
                          amount: overviewDay.total_savings_deposits,
                          cardClass: 'border-emerald-200 bg-emerald-50/50',
                          valueClass: 'text-emerald-700',
                        },
                        {
                          label: 'Savings Withdrawals',
                          amount: overviewDay.total_savings_withdrawals,
                          cardClass: 'border-rose-200 bg-rose-50/50',
                          valueClass: 'text-rose-700',
                        },
                        {
                          label: 'Registration Collections',
                          amount: overviewDay.total_member_registration_payments,
                          cardClass: 'border-emerald-200 bg-emerald-50/50',
                          valueClass: 'text-emerald-700',
                        },
                        {
                          label: 'Share Purchase Collections',
                          amount: overviewDay.total_share_purchase_payments,
                          cardClass: 'border-emerald-200 bg-emerald-50/50',
                          valueClass: 'text-emerald-700',
                        },
                      ].map(({ label, amount, cardClass, valueClass }) => (
                        <div key={label} className={`rounded-xl border p-3 shadow-sm ${cardClass}`}>
                          <p className="text-xs font-bold text-slate-600">{label}</p>
                          <p className={`mt-2 text-base font-extrabold tabular-nums ${valueClass}`}>{formatCurrency(amount)}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No current cash register data is available.</p>}
            </SectionCard>

            <SectionCard title="Cash Movement" icon={Building2}>
              {(currentLoading || rangeReportLoading) ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading cash movement...</p>
              ) : currentError && !appliedRange ? (
                <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
              ) : overviewDay ? (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    {
                      label: 'Total Cash Received',
                      value: formatCurrency(overviewDay.total_cash_received_amount),
                      cardClass: 'border-emerald-200 bg-emerald-50/50',
                      valueClass: 'text-emerald-700',
                    },
                    {
                      label: 'Cash Received Count',
                      value: formatCount(overviewDay.total_cash_received_count),
                      cardClass: 'border-emerald-200 bg-emerald-50/50',
                      valueClass: 'text-emerald-700',
                    },
                    {
                      label: 'Total Cash Withdrawals',
                      value: formatCurrency(overviewDay.total_cash_withdrawal_amount),
                      cardClass: 'border-rose-200 bg-rose-50/50',
                      valueClass: 'text-rose-700',
                    },
                    {
                      label: 'Cash Withdrawal Count',
                      value: formatCount(overviewDay.total_cash_withdrawal_count),
                      cardClass: 'border-rose-200 bg-rose-50/50',
                      valueClass: 'text-rose-700',
                    },
                  ].map(({ label, value, cardClass, valueClass }) => (
                    <div key={label} className={`rounded-xl border p-3 shadow-sm ${cardClass}`}>
                      <p className="text-xs font-bold text-slate-600">{label}</p>
                      <p className={`mt-2 text-base font-extrabold tabular-nums ${valueClass}`}>{value}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No current cash register data is available.</p>}
            </SectionCard>

            <SectionCard title="Transaction Type Breakdown" icon={Coins}>
              {currentLoading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading transaction breakdown...</p>
              ) : currentError ? (
                <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
              ) : transactionsByType.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <tr><th className="px-3 py-3 font-bold">Transaction Type</th><th className="px-3 py-3 text-right font-bold">Transaction Count</th><th className="px-3 py-3 text-right font-bold">Total Amount</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactionsByType.map((item, index) => (
                        <tr key={item.transaction_type || item.type || index}>
                          <td className="px-3 py-3 font-semibold text-slate-800">{formatTransactionType(item.transaction_type || item.type)}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-slate-600">{formatCount(item.transaction_count ?? item.count)}</td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">{formatCurrency(item.total_amount ?? item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No transaction type breakdown is available for this register.</p>}
            </SectionCard>

            <SectionCard title="Recent Transactions" icon={Clock3}>
              <label className="grid gap-1 text-xs font-bold text-slate-600 sm:max-w-md">
                Search transactions
                <span className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={recentTransactionSearch}
                    onChange={(event) => setRecentTransactionSearch(event.target.value)}
                    aria-label="Search by member name, member code, transaction type or transaction code"
                    placeholder="Name, member code, transaction type or transaction code"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm font-normal outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  />
                </span>
              </label>
              {currentLoading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading recent transactions...</p>
              ) : currentError ? (
                <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
              ) : registerTransactions.length && !visibleRecentTransactions.length ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No transactions match: {recentTransactionSearch}</p>
              ) : visibleRecentTransactions.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[70rem] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-3 py-3 font-bold">Member Name</th>
                        <th className="px-3 py-3 font-bold">Member Code</th>
                        <th className="px-3 py-3 font-bold">Transaction Code</th>
                        <th className="px-3 py-3 font-bold">Transaction Type</th>
                        <th className="px-3 py-3 font-bold">Scheme Name</th>
                        <th className="px-3 py-3 text-right font-bold">Amount</th>
                        <th className="px-3 py-3 font-bold">Source Type</th>
                        <th className="px-3 py-3 font-bold">Submitted Date</th>
                        <th className="px-3 py-3 font-bold">Status</th>
                        <th className="px-3 py-3 font-bold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleRecentTransactions.map((transaction) => {
                        const status = String(transaction?.status || '').toLowerCase();
                        const type = normalizeTransactionType(transaction?.transaction_type);
                        const reviewTab = String(transaction?.source_type || '').toLowerCase() === 'collection_agent'
                          ? 'collections'
                          : type.includes('savings') ? 'savings' : 'collections';
                        return (
                          <tr key={transaction.id || transaction.transaction_code}>
                            <td className="px-3 py-3 font-semibold text-slate-800">{transaction.member_name || '—'}</td>
                            <td className="px-3 py-3 text-slate-600">{transaction.member_code || '—'}</td>
                            <td className="px-3 py-3 font-mono text-xs text-slate-600">{transaction.transaction_code || '—'}</td>
                            <td className="px-3 py-3 text-slate-600">{formatTransactionType(transaction.transaction_type)}</td>
                            <td className="px-3 py-3 text-slate-600">{transaction.scheme_name || '—'}</td>
                            <td className="px-3 py-3 text-right font-semibold tabular-nums"><AmountValue amount={transaction.amount} transactionType={transaction.transaction_type} /></td>
                            <td className="px-3 py-3 text-slate-600">{formatTransactionType(transaction.source_type)}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(transaction.submitted_at || transaction.transaction_date || transaction.created_at, true)}</td>
                            <td className="px-3 py-3"><StatusBadge value={transaction.status} /></td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <button type="button" onClick={() => setTransactionDetails({ transaction, kind: 'overview' })} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                  <Eye className="h-3.5 w-3.5" /> View Details
                                </button>
                                {status.includes('pending') && (
                                  <button type="button" onClick={() => setActiveTab(reviewTab)} className="whitespace-nowrap rounded-lg border border-teal-200 px-2.5 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50">
                                    Review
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
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No recent transactions are available for this cash register.</p>}
            </SectionCard>
          </>
        )}
        {activeTab === 'opening' && renderOpeningCashPanel()}
      {currentDay?.status === 'open' && (activeTab === 'savings' || activeTab === 'collections') && (
        <>
          <div className="grid gap-5">
            {activeTab === 'savings' && <SectionCard title="Savings Transactions" icon={Wallet}>
              <form onSubmit={handleLookupSavingsAccount} className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="grid gap-1 text-xs font-bold text-slate-600">
                  Savings Account Number
                  <input
                    value={savingsAccountNumber}
                    onChange={(event) => {
                      setSavingsAccountNumber(event.target.value);
                      setSavingsAccount(null);
                      setSavingsAmount('');
                      setSavingsReference('');
                      setSavingsNote('');
                      setSavingsLookupError('');
                      setSavingsTransactionError('');
                      setSavingsTransactionSuccess('');
                    }}
                    maxLength="16"
                    autoComplete="off"
                    required
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500"
                    placeholder="Enter account number"
                  />
                </label>
                <button type="submit" disabled={savingsLookupLoading || savingsTransactionBusy} className="self-end inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  {savingsLookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Search
                </button>
              </form>
              <ErrorMessage>{savingsLookupError}</ErrorMessage>
              {savingsAccount && (
                <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/50 p-3">
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:items-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Member Name</p>
                      <p className="font-bold text-slate-900">
                        {savingsAccount.member_name || '—'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-start gap-8 md:justify-start md:pl-4">
                      <div className="grid gap-1">
                        <span className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Member Photo</span>
                        {savingsAccount.member_photo_url ? (
                          <img
                            src={savingsAccount.member_photo_url}
                            alt={`${savingsAccount.member_name || 'Member'} photo`}
                            loading="lazy"
                            className="h-36 w-36 rounded-lg border border-slate-200 bg-white object-cover"
                          />
                        ) : (
                          <div className="grid h-36 w-36 place-items-center rounded-lg border border-dashed border-slate-200 bg-white px-2 text-center text-[10px] text-slate-500">
                            Not available
                          </div>
                        )}
                        {savingsAccount.member_photo_url && (
                          <button
                            type="button"
                            onClick={() => setSavingsImagePreview({ src: savingsAccount.member_photo_url, title: 'Member Photo' })}
                            className="text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                          >
                            Full view
                          </button>
                        )}
                      </div>
                      <div className="grid gap-1">
                        <span className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Member Signature</span>
                        {savingsAccount.member_signature_url ? (
                          <img
                            src={savingsAccount.member_signature_url}
                            alt={`${savingsAccount.member_name || 'Member'} signature`}
                            loading="lazy"
                            className="h-36 w-64 rounded-lg border border-slate-200 bg-white object-contain p-2"
                          />
                        ) : (
                          <div className="grid h-36 w-64 place-items-center rounded-lg border border-dashed border-slate-200 bg-white px-2 text-center text-[10px] text-slate-500">
                            Not available
                          </div>
                        )}
                        {savingsAccount.member_signature_url && (
                          <button
                            type="button"
                            onClick={() => setSavingsImagePreview({ src: savingsAccount.member_signature_url, title: 'Member Signature' })}
                            className="text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                          >
                            Full view
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-2">
                    <Field label="Account Number" value={savingsAccount.savings_account_number || savingsAccountNumber} />
                    <Field label="Scheme Name" value={savingsAccount.scheme_name} />
                    <Field label="Opened At" value={formatDate(savingsAccount.opened_at, true)} />
                    <Field label="Available Balance" value={formatCurrency(savingsAccount.current_balance)} />
                    <Field label="Member Code" value={savingsAccount.member_code} />
                    <Field label="Phone" value={savingsAccount.member_phone} />
                    <Field label="Minimum Balance" value={formatCurrency(savingsAccount.minimum_maintained_balance)} />
                    <Field label="Branch Code" value={savingsAccount.branch_code} />
                  </dl>
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Transaction Amount
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={savingsAmount}
                      onChange={(event) => {
                        setSavingsAmount(event.target.value);
                        setSavingsTransactionError('');
                      }}
                      required
                      disabled={savingsTransactionBusy}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:opacity-50"
                      placeholder="0.00"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Reference (optional)
                    <input
                      value={savingsReference}
                      onChange={(event) => setSavingsReference(event.target.value)}
                      maxLength="120"
                      disabled={savingsTransactionBusy}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:opacity-50"
                      placeholder="Reference number"
                    />
                  </label>
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Note (optional)
                    <textarea
                      value={savingsNote}
                      onChange={(event) => setSavingsNote(event.target.value)}
                      maxLength="1000"
                      rows="2"
                      disabled={savingsTransactionBusy}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:opacity-50"
                      placeholder="Add transaction details"
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => requestSavingsTransactionConfirmation('deposit')}
                      disabled={!canRecordDeposit || savingsTransactionBusy || savingsLookupLoading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingsTransactionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Record Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestSavingsTransactionConfirmation('withdrawal')}
                      disabled={!canRecordWithdrawal || savingsTransactionBusy || savingsLookupLoading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingsTransactionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Record Withdrawal
                    </button>
                  </div>
                  {!currentDay?.id || currentDay.status !== 'open' ? (
                    <p className="text-xs text-amber-700">An open cash day is required before recording transactions.</p>
                  ) : null}
                </div>
              )}
              <ErrorMessage>{savingsTransactionError}</ErrorMessage>
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-extrabold text-slate-900">Savings Account Transactions</h3>
                <label className="relative block sm:max-w-md">
                  <span className="mb-1 block text-xs font-bold text-slate-600">Search</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={savingsTransactionSearch}
                      onChange={(event) => setSavingsTransactionSearch(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
                      placeholder="Search account number, member name, or member code"
                    />
                  </div>
                </label>
                {(currentLoading || rangeReportLoading) ? (
                  <p className="flex items-center gap-2 py-3 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading savings transactions...</p>
                ) : currentError ? (
                  <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
                ) : visibleSavingsTransactions.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[62rem] text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-3 font-bold">Account Number</th>
                          <th className="px-3 py-3 font-bold">Member Name</th>
                          <th className="px-3 py-3 font-bold">Member Code</th>
                          <th className="px-3 py-3 font-bold">Transaction Type</th>
                          <th className="px-3 py-3 text-right font-bold">Amount</th>
                          <th className="px-3 py-3 text-right font-bold">Balance After</th>
                          <th className="px-3 py-3 font-bold">Transaction Date</th>
                          <th className="px-3 py-3 font-bold">Status</th>
                          <th className="px-3 py-3 font-bold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleSavingsTransactions.map((transaction) => (
                          <tr key={transaction.id || transaction.transaction_code}>
                            <td className="px-3 py-3 font-mono text-xs text-slate-600">{transaction.savings_account_number || transaction.account_number || '—'}</td>
                            <td className="px-3 py-3 font-semibold text-slate-800">{transaction.member_name || '—'}</td>
                            <td className="px-3 py-3 text-slate-600">{transaction.member_code || '—'}</td>
                            <td className="px-3 py-3 text-slate-600">{formatTransactionType(transaction.transaction_type)}</td>
                            <td className="px-3 py-3 text-right font-semibold tabular-nums"><AmountValue amount={transaction.amount} transactionType={transaction.transaction_type} /></td>
                            <td className="px-3 py-3 text-right tabular-nums text-slate-600">{formatCurrency(transaction.balance_after)}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(transaction.transaction_date || transaction.submitted_at || transaction.created_at, true)}</td>
                            <td className="px-3 py-3"><StatusBadge value={transaction.status} /></td>
                            <td className="px-3 py-3">
                              <button type="button" onClick={() => setTransactionDetails({ transaction, kind: 'savings' })} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                <Eye className="h-3.5 w-3.5" /> View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">{normalizedSavingsTransactionSearch ? 'No savings transactions match your search.' : 'No savings deposit or withdrawal transactions are available for this register.'}</p>}
              </div>
            </SectionCard>}

            {activeTab === 'collections' && <SectionCard title="Agent Collections Awaiting Review" icon={FileCheck2}>
              <p className="rounded-xl border border-teal-100 bg-teal-50/70 p-3 text-sm leading-relaxed text-teal-900">
                Collection Agent submissions appear here for Cashier review. Confirm the member and amount before verifying; reject a submission with a review note when it needs correction.
              </p>
              <ErrorMessage onRetry={() => currentDay?.id && void loadPendingCollections(currentDay.id)}>{transactionsError}</ErrorMessage>
              <ErrorMessage>{reviewError}</ErrorMessage>
              {currentLoading || transactionsLoading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading agent collections...</p>
              ) : pendingAgentTransactions.length ? (
                <div className="space-y-3">
                  {pendingAgentTransactions.map((transaction) => (
                    <article key={transaction.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{transaction.member_name} · {formatCurrency(transaction.amount)}</p>
                          <p className="mt-1 text-xs text-slate-500">{transaction.member_code || '—'} · {transaction.scheme_name || '—'} · {transaction.investment_application_code || transaction.application_code || '—'}</p>
                          <p className="text-xs text-slate-500">Transaction {transaction.transaction_code || '—'} · Submitted by {transaction.submitted_by_name || transaction.submitted_by || transaction.submitted_by_user_id || '—'} · {formatDate(transaction.submitted_at, true)}</p>
                        </div>
                        <StatusBadge value={transaction.status} />
                      </div>
                      <p className="text-xs text-slate-600">{transaction.note || 'No submission note.'}</p>
                      <label className="grid gap-1 text-xs font-bold text-slate-600">
                        Review Note
                        <input value={reviewNotes[transaction.id] || ''} onChange={(event) => setReviewNotes((previous) => ({ ...previous, [transaction.id]: event.target.value }))} maxLength="1000" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional note" />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => requestReviewConfirmation({ type: 'collection', record: transaction, decision: 'rejected' })} disabled={reviewBusyId === transaction.id} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50">Reject</button>
                        <button type="button" onClick={() => requestReviewConfirmation({ type: 'collection', record: transaction, decision: 'verified' })} disabled={reviewBusyId === transaction.id} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{reviewBusyId === transaction.id ? 'Saving...' : 'Verify'}</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No agent collections are awaiting review. New Collection Agent submissions will appear here.</p>}
            </SectionCard>}
          </div>
        </>
      )}
      {(activeTab === 'savings' || activeTab === 'collections') && currentLoading && currentDay?.status !== 'open' && (
        <SectionCard title={activeTab === 'savings' ? 'Savings Transactions' : 'Agent Collections Awaiting Review'} icon={activeTab === 'savings' ? Wallet : FileCheck2}>
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Loading current cash register...
          </p>
        </SectionCard>
      )}
      {(activeTab === 'savings' || activeTab === 'collections') && !currentLoading && currentDay?.status !== 'open' && (
        <SectionCard title={activeTab === 'savings' ? 'Savings Transactions' : 'Agent Collections Awaiting Review'} icon={activeTab === 'savings' ? Wallet : FileCheck2}>
          {currentError ? (
            <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              {activeTab === 'savings'
                ? 'Savings transactions are available after opening cash has been accepted.'
                : 'Agent collections can be reviewed when an accepted cash register is open.'}
            </p>
          )}
        </SectionCard>
      )}
      </div>
      {transactionDetailRecord && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setTransactionDetails(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-register-transaction-details-title"
            className="w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 id="cash-register-transaction-details-title" className="text-lg font-black text-slate-900">
                  {transactionDetails.kind === 'savings' ? 'Savings Transaction Details' : 'Transaction Details'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">Additional details from this transaction record.</p>
              </div>
              <button type="button" onClick={() => setTransactionDetails(null)} aria-label="Close transaction details" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </header>
            <dl className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {transactionDetailFields.map(([label, value]) => (
                <Field key={label} label={label} value={value === null || value === undefined || value === '' ? '—' : value} />
              ))}
            </dl>
          </section>
        </div>
      )}
      {(pendingSavingsTransactionType || savingsTransactionSuccess) && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={closeSavingsTransactionDialog}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="savings-transaction-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            {savingsTransactionSuccess ? (
              <div className="space-y-4 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Check className="h-6 w-6" />
                </span>
                <div>
                  <h2 id="savings-transaction-dialog-title" className="text-lg font-black text-slate-900">Transaction Successful</h2>
                  <p role="status" className="mt-2 text-sm text-slate-600">{savingsTransactionSuccess}</p>
                </div>
                <button
                  type="button"
                  onClick={closeSavingsTransactionDialog}
                  disabled={savingsTransactionBusy}
                  className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="savings-transaction-dialog-title" className="text-lg font-black text-slate-900">
                      Confirm {pendingSavingsTransactionType === 'deposit' ? 'Deposit' : 'Withdrawal'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">Review the transaction details before submitting.</p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSavingsTransactionDialog}
                    disabled={savingsTransactionBusy}
                    aria-label="Close confirmation"
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <dl className="my-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Transaction</dt>
                    <dd className="font-bold capitalize text-slate-900">{pendingSavingsTransactionType}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Account</dt>
                    <dd className="font-bold text-slate-900">{savingsAccount?.savings_account_number || savingsAccountNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Amount</dt>
                    <dd className="font-bold text-slate-900">{formatCurrency(savingsAmount)}</dd>
                  </div>
                </dl>
                <ErrorMessage>{savingsTransactionError}</ErrorMessage>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeSavingsTransactionDialog}
                    disabled={savingsTransactionBusy}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavingsTransaction(pendingSavingsTransactionType)}
                    disabled={savingsTransactionBusy}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    {savingsTransactionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    {savingsTransactionBusy ? 'Submitting...' : 'Confirm & Submit'}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {reviewConfirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!reviewConfirmationBusy) setReviewConfirmation(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-review-confirmation-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="cashier-review-confirmation-title" className="text-lg font-black text-slate-900">
                  Confirm {reviewConfirmationAction}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Please review the details before recording this decision.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewConfirmation(null)}
                disabled={reviewConfirmationBusy}
                aria-label="Close confirmation"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {reviewConfirmation.type === 'opening' ? (
              <dl className="my-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Branch</dt>
                  <dd className="text-right font-bold text-slate-900">{reviewConfirmation.record.branch_name || reviewConfirmation.record.branch_code || 'Branch'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Business Date</dt>
                  <dd className="font-bold text-slate-900">{formatDate(reviewConfirmation.record.business_date)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Opening Amount</dt>
                  <dd className="font-bold text-slate-900">{formatCurrency(reviewConfirmation.record.opening_amount)}</dd>
                </div>
              </dl>
            ) : reviewConfirmation.type === 'additional-opening' ? (
              <dl className="my-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Branch</dt>
                  <dd className="text-right font-bold text-slate-900">{currentDay?.branch_name || currentDay?.branch_code || 'Current branch'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Business Date</dt>
                  <dd className="font-bold text-slate-900">{formatDate(reviewConfirmation.record.business_date)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Additional Cash</dt>
                  <dd className="font-bold text-slate-900">{formatCurrency(reviewConfirmation.record.amount)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Submitted By</dt>
                  <dd className="text-right font-bold text-slate-900">{reviewConfirmation.record.submitted_by_name || '—'}</dd>
                </div>
                {reviewConfirmation.record.note && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Note</dt>
                    <dd className="text-right font-bold text-slate-900">{reviewConfirmation.record.note}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <dl className="my-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Member</dt>
                  <dd className="text-right font-bold text-slate-900">{reviewConfirmation.record.member_name || 'Member'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Investment Scheme</dt>
                  <dd className="text-right font-bold text-slate-900">{reviewConfirmation.record.scheme_name || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Application</dt>
                  <dd className="break-all text-right font-mono text-xs font-bold text-slate-900">{reviewConfirmation.record.investment_application_code}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Collection Amount</dt>
                  <dd className="font-bold text-slate-900">{formatCurrency(reviewConfirmation.record.amount)}</dd>
                </div>
              </dl>
            )}
            {reviewConfirmationError && <ErrorMessage>{reviewConfirmationError}</ErrorMessage>}
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              {reviewConfirmation.type === 'additional-opening' && reviewConfirmation.decision === 'accepted'
                ? 'Accepting this allocation will add the additional cash to the drawer and debit the branch bank balance.'
                : reviewConfirmation.decision === 'rejected'
                  ? 'This submission will be marked as rejected and the decision will be recorded.'
                  : 'This decision will be recorded and the relevant cash workflow will be updated.'}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewConfirmation(null)}
                disabled={reviewConfirmationBusy}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmReviewDecision()}
                disabled={reviewConfirmationBusy}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${
                  reviewConfirmation.decision === 'rejected'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {reviewConfirmationBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {reviewConfirmationBusy
                  ? 'Submitting…'
                  : `Confirm & ${reviewConfirmation.decision === 'accepted' ? 'Accept' : reviewConfirmation.decision === 'verified' ? 'Verify' : 'Reject'}`}
              </button>
            </div>
          </section>
        </div>
      )}
      {reviewSuccessMessage && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setReviewSuccessMessage('')}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-review-success-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-7 w-7" />
            </span>
            <h2 id="cashier-review-success-title" className="mt-4 text-xl font-black text-slate-900">Decision Recorded Successfully</h2>
            <p role="status" className="mt-2 text-sm text-slate-600">{reviewSuccessMessage}</p>
            <button
              type="button"
              onClick={() => setReviewSuccessMessage('')}
              className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </section>
        </div>
      )}
      {closingConfirmationOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!closingBusy) setClosingConfirmationOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-closing-confirmation-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <FileCheck2 className="h-5 w-5" />
              </span>
              <div>
                <h2 id="cashier-closing-confirmation-title" className="text-lg font-black text-slate-900">Confirm Day Closing</h2>
                <p className="mt-1 text-sm text-slate-500">Review the closing amounts before submitting them to the Branch Accountant.</p>
              </div>
            </div>
            <dl className="my-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Expected Closing</dt>
                <dd className="font-bold text-slate-900">{formatCurrency(currentDay?.expected_closing_amount)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Physical Closing Amount</dt>
                <dd className="font-bold text-slate-900">{formatCurrency(closingAmount)}</dd>
              </div>
              {closingNote.trim() && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Note</dt>
                  <dd className="max-w-[65%] break-words text-right font-medium text-slate-900">{closingNote.trim()}</dd>
                </div>
              )}
            </dl>
            <ErrorMessage>{closingError}</ErrorMessage>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClosingConfirmationOpen(false)}
                disabled={closingBusy}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmSubmitClosing()}
                disabled={closingBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {closingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {closingBusy ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </section>
        </div>
      )}
      {closingSuccess && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs" onClick={() => setClosingSuccess('')}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-closing-success-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-7 w-7" />
            </span>
            <h2 id="cashier-closing-success-title" className="mt-4 text-xl font-black text-slate-900">Closing Submitted Successfully</h2>
            <p role="status" className="mt-2 text-sm text-slate-600">{closingSuccess}</p>
            <button type="button" onClick={() => setClosingSuccess('')} className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
              Done
            </button>
          </section>
        </div>
      )}
      {savingsImagePreview && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setSavingsImagePreview(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="savings-image-preview-title"
            className="w-full max-w-6xl rounded-2xl bg-white p-3 shadow-2xl sm:p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="savings-image-preview-title" className="text-base font-bold text-slate-900">
                {savingsImagePreview.title}
              </h2>
              <button
                type="button"
                onClick={() => setSavingsImagePreview(null)}
                aria-label="Close image preview"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[85vh] items-center justify-center overflow-auto rounded-xl bg-slate-100 p-2">
              <img
                src={savingsImagePreview.src}
                alt={savingsImagePreview.title}
                className="max-h-[80vh] max-w-full object-contain"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
