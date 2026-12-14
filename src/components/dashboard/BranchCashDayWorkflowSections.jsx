import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  FileCheck2,
  Loader2,
  RefreshCw,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import {
  correctAccountantBranchOpening,
  createCashierBranchCollection,
  decideAccountantBranchClosing,
  decideCashierBranchCollection,
  decideCashierBranchOpening,
  getAccountantBranchCashDay,
  getAccountantBranchHolidays,
  getAccountantPendingBranchClosings,
  getAccountantTodayBranchCashDays,
  getCashierCurrentBranchCashDay,
  getCashierPendingBranchCollections,
  getCashierPendingBranchOpenings,
  markAccountantBranchHoliday,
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

function formatDate(value, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', includeTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusBadge({ value }) {
  const normalized = String(value || '').toLowerCase();
  const tone = /approved|accepted|verified|open/.test(normalized)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /rejected|correction/.test(normalized)
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : /holiday/.test(normalized)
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
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value ?? '—'}</dd>
    </div>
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

export function AccountantBranchCashDayPanel() {
  const [pendingClosings, setPendingClosings] = useState([]);
  const [loadingClosings, setLoadingClosings] = useState(true);
  const [closingsError, setClosingsError] = useState('');
  const [todayCashDays, setTodayCashDays] = useState([]);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState('');
  const [openingDate, setOpeningDate] = useState(todayISO);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingBusy, setOpeningBusy] = useState(false);
  const [openingError, setOpeningError] = useState('');
  const [openingSuccess, setOpeningSuccess] = useState('');
  const [submittedOpening, setSubmittedOpening] = useState(null);
  const [correctionAmount, setCorrectionAmount] = useState('');
  const [correctionBusy, setCorrectionBusy] = useState(false);
  const [correctionError, setCorrectionError] = useState('');
  const [decisionNotes, setDecisionNotes] = useState({});
  const [busyDayId, setBusyDayId] = useState(null);
  const [decisionError, setDecisionError] = useState('');
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loadingDetailsId, setLoadingDetailsId] = useState(null);
  const [detailsError, setDetailsError] = useState('');

  const loadPendingClosings = useCallback(async () => {
    try {
      setPendingClosings(unwrapList(await getAccountantPendingBranchClosings()));
      setClosingsError('');
    } catch (error) {
      setClosingsError(error.message || 'Unable to load cash days awaiting closing review.');
    } finally {
      setLoadingClosings(false);
    }
  }, []);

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

  const handleSubmitOpening = async (event) => {
    event.preventDefault();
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
      return;
    }
    setDecisionError('');
    setBusyDayId(day.id);
    try {
      await decideAccountantBranchClosing(day.id, { decision, note: note || null });
      if (selectedDetails?.id === day.id) setSelectedDetails(null);
      await loadPendingClosings();
    } catch (error) {
      setDecisionError(error.message || 'Unable to submit the closing decision.');
    } finally {
      setBusyDayId(null);
    }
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

  return (
    <div className="space-y-5">
      <header className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Branch Accountant</p>
        <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Cash Day Management</h1>
        <p className="mt-2 text-sm text-slate-600">Submit opening cash and review Cashier day closings.</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-2">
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
          {openingSuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{openingSuccess}</p>}
          {submittedOpening && (
            <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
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

        <SectionCard
          title="Today's Branch Cash Days"
          icon={CalendarDays}
          action={
            <button
              type="button"
              onClick={() => {
                setTodayLoading(true);
                setTodayError('');
                fetchAccountantTodayCashDays()
                  .then(setTodayCashDays)
                  .catch((error) => setTodayError(error.message || "Unable to load today's branch cash days."))
                  .finally(() => setTodayLoading(false));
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
            <div className="grid gap-3 md:grid-cols-2">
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
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No branch cash day records are available for today.</p>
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
                    <button type="button" onClick={() => void handleClosingDecision(day, 'needs_correction')} disabled={busyDayId === day.id} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50">
                      Return for Correction
                    </button>
                    <button type="button" onClick={() => void handleClosingDecision(day, 'approved')} disabled={busyDayId === day.id} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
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

  const handleApplyHolidayFilters = (event) => {
    event.preventDefault();
    if (fromDate && toDate && fromDate > toDate) {
      setHolidaysError('The start date must be on or before the end date.');
      return;
    }
    void loadHolidays({ ...holidayQuery, from_date: fromDate || undefined, to_date: toDate || undefined, offset: 0 });
  };

  const handleMarkHoliday = async (event) => {
    event.preventDefault();
    const reason = holidayReason.trim();
    if (!holidayDate || !reason) {
      setHolidayError('Select a business date and provide a holiday reason.');
      return;
    }
    setHolidayBusy(true);
    setHolidayError('');
    setHolidaySuccess('');
    try {
      await markAccountantBranchHoliday({ business_date: holidayDate, reason });
      setHolidaySuccess(`Holiday recorded for ${formatDate(holidayDate)}.`);
      setHolidayReason('');
      await loadHolidays(holidayQuery);
    } catch (error) {
      setHolidayError(error.message || 'Unable to mark the branch holiday.');
    } finally {
      setHolidayBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Branch Accountant</p>
        <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Holiday Management</h1>
        <p className="mt-2 text-sm text-slate-600">Record a holiday for your branch with the business date and reason.</p>
      </header>
      <SectionCard title="Mark Branch Holiday" icon={CalendarDays}>
        <form onSubmit={handleMarkHoliday} className="space-y-3">
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Business Date
            <input type="date" value={holidayDate} onChange={(event) => setHolidayDate(event.target.value)} required className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Reason
            <textarea rows="3" maxLength="1000" value={holidayReason} onChange={(event) => setHolidayReason(event.target.value)} required placeholder="Enter the reason for the holiday" className="resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500" />
          </label>
          <button type="submit" disabled={holidayBusy} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            {holidayBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />} Mark Holiday
          </button>
        </form>
        <ErrorMessage>{holidayError}</ErrorMessage>
        {holidaySuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{holidaySuccess}</p>}
      </SectionCard>
      <SectionCard
        title="Marked Branch Holidays"
        icon={CalendarDays}
        action={
          <button type="button" onClick={() => void loadHolidays(holidayQuery)} disabled={holidaysLoading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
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
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <tr><th className="px-4 py-3">Business Date</th><th className="px-4 py-3">Reason</th></tr>
                </thead>
                <tbody>
                  {holidays.map((holiday, index) => (
                    <tr key={holiday.id ?? `${holiday.business_date || holiday.holiday_date || holiday.date}-${index}`} className="border-t border-slate-100">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{formatDate(holiday.business_date || holiday.holiday_date || holiday.date)}</td>
                      <td className="px-4 py-3 text-slate-600">{holiday.reason || holiday.holiday_reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                Showing {holidayQuery.offset + 1}–{holidayQuery.offset + holidays.length}
                {holidayTotal !== null ? ` of ${holidayTotal}` : ''}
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
    </div>
  );
}

export function CashierBranchCashDayPanel({ onCurrentDayChange }) {
  const [currentDay, setCurrentDay] = useState(null);
  const [currentLoading, setCurrentLoading] = useState(true);
  const [currentError, setCurrentError] = useState('');
  const [pendingOpenings, setPendingOpenings] = useState([]);
  const [openingsLoading, setOpeningsLoading] = useState(true);
  const [openingsError, setOpeningsError] = useState('');
  const [openingNotes, setOpeningNotes] = useState({});
  const [openingBusyId, setOpeningBusyId] = useState(null);
  const [openingActionError, setOpeningActionError] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');
  const [transactionApplicationCode, setTransactionApplicationCode] = useState('');
  const [transactionAmount, setTransactionAmount] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [transactionNote, setTransactionNote] = useState('');
  const [transactionBusy, setTransactionBusy] = useState(false);
  const [transactionError, setTransactionError] = useState('');
  const [transactionSuccess, setTransactionSuccess] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewBusyId, setReviewBusyId] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [closingAmount, setClosingAmount] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [closingBusy, setClosingBusy] = useState(false);
  const [closingError, setClosingError] = useState('');
  const [closingSuccess, setClosingSuccess] = useState('');

  const loadCurrentDay = useCallback(async () => {
    try {
      const day = unwrapObject(await getCashierCurrentBranchCashDay());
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
  }, []);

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
    const [day] = await Promise.all([loadCurrentDay(), loadPendingOpenings()]);
    if (day?.id && day.status === 'open') await loadPendingCollections(day.id);
  }, [loadCurrentDay, loadPendingCollections, loadPendingOpenings]);

  useEffect(() => {
    let active = true;
    getCashierCurrentBranchCashDay()
      .then((response) => {
        const day = unwrapObject(response);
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

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (onCurrentDayChange) onCurrentDayChange(currentDay, currentLoading, currentError);
  }, [currentDay, currentError, currentLoading, onCurrentDayChange]);

  const handleOpeningDecision = async (day, decision) => {
    setOpeningActionError('');
    setOpeningBusyId(day.id);
    try {
      await decideCashierBranchOpening(day.id, {
        decision,
        note: String(openingNotes[day.id] || '').trim() || null,
      });
      await refresh();
    } catch (error) {
      setOpeningActionError(error.message || 'Unable to submit the opening decision.');
    } finally {
      setOpeningBusyId(null);
    }
  };

  const handleSubmitCollection = async (event) => {
    event.preventDefault();
    const amount = Number(transactionAmount);
    if (!currentDay?.id || currentDay.status !== 'open') {
      setTransactionError('An accepted, open cash day is required to record a collection.');
      return;
    }
    if (!transactionApplicationCode.trim() || !Number.isFinite(amount) || amount <= 0) {
      setTransactionError('Enter an investment application code and a valid amount.');
      return;
    }
    setTransactionBusy(true);
    setTransactionError('');
    setTransactionSuccess('');
    try {
      await createCashierBranchCollection(currentDay.id, {
        investment_application_code: transactionApplicationCode.trim(),
        amount,
        reference: transactionReference.trim() || null,
        note: transactionNote.trim() || null,
      });
      setTransactionSuccess('Investment collection recorded.');
      setTransactionApplicationCode('');
      setTransactionAmount('');
      setTransactionReference('');
      setTransactionNote('');
      await refresh();
    } catch (error) {
      setTransactionError(error.message || 'Unable to record the investment collection.');
    } finally {
      setTransactionBusy(false);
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
    } catch (error) {
      setReviewError(error.message || 'Unable to review the collection.');
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleSubmitClosing = async (event) => {
    event.preventDefault();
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
      setClosingSuccess('Closing submitted to the Branch Accountant for verification.');
      setClosingAmount('');
      setClosingNote('');
      await refresh();
    } catch (error) {
      setClosingError(error.message || 'Unable to submit closing cash.');
    } finally {
      setClosingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Cashier</p>
            <h2 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Cash Register</h2>
            <p className="mt-2 text-sm text-slate-600">Accept opening cash, record investment collections, review agent collections, and submit the day closing.</p>
          </div>
          <button type="button" onClick={() => { setCurrentLoading(true); setOpeningsLoading(true); void refresh(); }} disabled={currentLoading || openingsLoading} className="inline-flex items-center gap-2 rounded-xl border border-white bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 text-teal-700 ${currentLoading || openingsLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Current Cash Register" icon={Building2}>
          {currentLoading ? (
            <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading current register...</p>
          ) : currentError ? (
            <ErrorMessage onRetry={() => void refresh()}>{currentError}</ErrorMessage>
          ) : currentDay ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">{currentDay.branch_name || currentDay.branch_code || 'Branch'} · {formatDate(currentDay.business_date)}</p>
                <StatusBadge value={currentDay.status} />
              </div>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Field label="Opening Amount" value={formatCurrency(currentDay.opening_amount)} />
                <Field label="Investment Collections" value={formatCurrency(currentDay.total_investment_collections)} />
                <Field label="Expected Closing" value={formatCurrency(currentDay.expected_closing_amount)} />
              </dl>
            </>
          ) : <p className="text-sm text-slate-500">No current cash register is available.</p>}
        </SectionCard>

        <SectionCard title="Opening Cash Awaiting Acceptance" icon={Clock3}>
          <ErrorMessage onRetry={() => void loadPendingOpenings()}>{openingsError}</ErrorMessage>
          <ErrorMessage>{openingActionError}</ErrorMessage>
          {openingsLoading ? (
            <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading pending openings...</p>
          ) : pendingOpenings.length ? (
            <div className="space-y-3">
              {pendingOpenings.map((day) => (
                <article key={day.id} className="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">{day.branch_name || day.branch_code || 'Branch'} · {formatDate(day.business_date)}</p>
                    <StatusBadge value={day.status} />
                  </div>
                  <Field label="Submitted Opening Amount" value={formatCurrency(day.opening_amount)} />
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Decision Note
                    <textarea rows="2" maxLength="1000" value={openingNotes[day.id] || ''} onChange={(event) => setOpeningNotes((previous) => ({ ...previous, [day.id]: event.target.value }))} className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional note" />
                  </label>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => void handleOpeningDecision(day, 'rejected')} disabled={openingBusyId === day.id} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50">
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                    <button type="button" onClick={() => void handleOpeningDecision(day, 'accepted')} disabled={openingBusyId === day.id} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
                      {openingBusyId === day.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Accept
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No branch opening is awaiting acceptance.</p>
          )}
        </SectionCard>
      </div>

      {currentDay?.status === 'open' && (
        <>
          <div className="grid gap-5 xl:grid-cols-2">
            <SectionCard title="Record Collection" icon={Wallet}>
              <form onSubmit={handleSubmitCollection} className="space-y-3">
                <label className="grid gap-1 text-xs font-bold text-slate-600">
                  Investment Application Code
                  <input value={transactionApplicationCode} onChange={(event) => setTransactionApplicationCode(event.target.value)} maxLength="50" required className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="Enter application code" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Amount
                    <input type="number" min="0.01" step="0.01" value={transactionAmount} onChange={(event) => setTransactionAmount(event.target.value)} required className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="0.00" />
                  </label>
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Reference
                    <input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} maxLength="120" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional reference" />
                  </label>
                </div>
                <label className="grid gap-1 text-xs font-bold text-slate-600">
                  Note
                  <textarea rows="2" maxLength="1000" value={transactionNote} onChange={(event) => setTransactionNote(event.target.value)} className="resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional note" />
                </label>
                <button type="submit" disabled={transactionBusy} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">
                  {transactionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Record Collection
                </button>
              </form>
              <ErrorMessage>{transactionError}</ErrorMessage>
              {transactionSuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{transactionSuccess}</p>}
            </SectionCard>

            <SectionCard title="Agent Collections Awaiting Review" icon={FileCheck2}>
              <ErrorMessage onRetry={() => void loadPendingCollections(currentDay.id)}>{transactionsError}</ErrorMessage>
              <ErrorMessage>{reviewError}</ErrorMessage>
              {transactionsLoading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading agent collections...</p>
              ) : transactions.length ? (
                <div className="space-y-3">
                  {transactions.map((transaction) => (
                    <article key={transaction.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{transaction.member_name} · {formatCurrency(transaction.amount)}</p>
                          <p className="mt-1 text-xs text-slate-500">{transaction.scheme_name} · {transaction.investment_application_code}</p>
                          <p className="text-xs text-slate-500">Submitted by {transaction.submitted_by_name} · {formatDate(transaction.submitted_at, true)}</p>
                        </div>
                        <StatusBadge value={transaction.status} />
                      </div>
                      {transaction.note && <p className="text-xs text-slate-600">{transaction.note}</p>}
                      <label className="grid gap-1 text-xs font-bold text-slate-600">
                        Review Note
                        <input value={reviewNotes[transaction.id] || ''} onChange={(event) => setReviewNotes((previous) => ({ ...previous, [transaction.id]: event.target.value }))} maxLength="1000" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional note" />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => void handleCollectionDecision(transaction, 'rejected')} disabled={reviewBusyId === transaction.id} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50">Reject</button>
                        <button type="button" onClick={() => void handleCollectionDecision(transaction, 'verified')} disabled={reviewBusyId === transaction.id} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{reviewBusyId === transaction.id ? 'Saving...' : 'Verify'}</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No agent collections are awaiting review.</p>}
            </SectionCard>
          </div>

          <SectionCard title="Submit Cash Day Closing" icon={FileCheck2}>
            <form onSubmit={handleSubmitClosing} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Physical Closing Amount
                <input type="number" min="0" step="0.01" value={closingAmount} onChange={(event) => setClosingAmount(event.target.value)} required className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="0.00" />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Note
                <input value={closingNote} onChange={(event) => setClosingNote(event.target.value)} maxLength="1000" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500" placeholder="Optional closing note" />
              </label>
              <button type="submit" disabled={closingBusy} className="self-end rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">
                {closingBusy ? 'Submitting...' : 'Submit Closing'}
              </button>
            </form>
            <ErrorMessage>{closingError}</ErrorMessage>
            {closingSuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{closingSuccess}</p>}
          </SectionCard>
        </>
      )}
      {closingSuccess && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{closingSuccess}</p>
      )}
      {!currentLoading && currentDay && currentDay.status !== 'open' && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The register is {String(currentDay.status).replace(/[_-]+/g, ' ')}. Collection and closing actions are available only after the opening cash is accepted and the day is open.
        </p>
      )}
    </div>
  );
}
