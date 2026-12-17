import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Loader2, RefreshCw, Search, Send, TrendingUp, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import {
  getCollectionAgentApprovedInvestmentEnrollments,
  getCollectionAgentCashDayTransactions,
  getCollectionAgentCurrentCashDay,
  submitCollectionAgentInvestmentCollections,
} from '../../services/investmentEnrollmentApiService';

function readStaffUser() {
  try {
    return JSON.parse(localStorage.getItem('staff_user') || '{}');
  } catch {
    return {};
  }
}

function unwrapObject(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function getApprovedEnrollmentList(response) {
  if (Array.isArray(response)) return response;
  const enrollments = response?.approved_enrollments
    || response?.enrollments
    || response?.items
    || response?.data?.approved_enrollments
    || response?.data?.enrollments
    || response?.data?.items
    || response?.data;
  if (!Array.isArray(enrollments)) {
    throw new Error('The approved investment enrollments API returned an unexpected response.');
  }
  return enrollments;
}

function getSubmittedTransactionList(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object') {
    if (Array.isArray(value.transactions)) return value.transactions;
    if (Array.isArray(value.items)) return value.items;
    value = value.data;
  }
  if (Array.isArray(value)) return value;
  throw new Error('The submitted collections API returned an unexpected response.');
}

function getSubmittedTransactionDetailEntries(record, prefix = '') {
  if (!record || typeof record !== 'object') return [];
  return Object.entries(record).flatMap(([key, value]) => {
    const normalizedKey = key.toLowerCase().replace(/[-\s]/g, '_');
    const isInternalId = normalizedKey === 'id'
      || normalizedKey.endsWith('_id')
      || normalizedKey.endsWith('userid');
    const isNumericActorId = /^(created|updated|submitted|verified|reviewed|approved|collected|received)_by$/.test(normalizedKey)
      && (typeof value === 'number' || /^\d+$/.test(String(value ?? '')));
    if (isInternalId || isNumericActorId || value === undefined) return [];

    const label = key
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
    const detailLabel = prefix ? `${prefix} · ${label}` : label;
    if (Array.isArray(value)) {
      return value.flatMap((item, index) => {
        const itemLabel = `${detailLabel} ${index + 1}`;
        return item && typeof item === 'object'
          ? getSubmittedTransactionDetailEntries(item, itemLabel)
          : [[itemLabel, item]];
      });
    }
    if (typeof value === 'object') {
      return getSubmittedTransactionDetailEntries(value, detailLabel);
    }
    return [[detailLabel, value]];
  });
}

function formatTransactionDetailValue(label, value) {
  if (value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /date|time|\bat\b/i.test(label)) return formatDateTime(value);
  if (/amount|balance|total|fee/i.test(label) && Number.isFinite(Number(value))) return formatCurrency(value);
  if (typeof value === 'string') return value.replace(/_/g, ' ');
  return String(value);
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function formatTodayDate(date) {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatPercent(value) {
  if (value === null || value === undefined || value === '') return '—';
  const formatted = String(value);
  return formatted.includes('%') ? formatted : `${formatted}%`;
}

function getPaymentReceiver(payment) {
  const receiver = payment?.received_by;
  if (typeof receiver === 'string') return receiver;
  if (!receiver || typeof receiver !== 'object') return '';
  return [receiver.name, receiver.staff_code, receiver.role].filter(Boolean).join(' · ');
}

function DetailField({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value === '' || value === null || value === undefined ? '—' : value}</dd>
    </div>
  );
}

function ErrorMessage({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export default function CollectionAgentInvestmentCollections() {
  const [user] = useState(readStaffUser);
  const [todayDate, setTodayDate] = useState(() => new Date());
  const roleName = [
    user.role_code,
    user.staff_role?.code,
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    user.staff_role_name,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  const isAuthorized = roleName.includes('collection agent')
    || roleName.includes('collection')
    || roleName.includes('field agent');

  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);
  const [enrollmentsError, setEnrollmentsError] = useState('');
  const [cashDay, setCashDay] = useState(null);
  const cashDayIdRef = useRef(null);
  const [cashDayLoading, setCashDayLoading] = useState(true);
  const [cashDayError, setCashDayError] = useState('');
  const [submittedTransactions, setSubmittedTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [collectionAmount, setCollectionAmount] = useState('');
  const [collectionReference, setCollectionReference] = useState('');
  const [collectionNote, setCollectionNote] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let timeoutId;
    const updateAtNextLocalMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timeoutId = window.setTimeout(() => {
        setTodayDate(new Date());
        updateAtNextLocalMidnight();
      }, nextMidnight.getTime() - now.getTime() + 50);
    };
    updateAtNextLocalMidnight();
    return () => window.clearTimeout(timeoutId);
  }, []);

  const loadApprovedEnrollments = useCallback(async () => {
    try {
      const response = await getCollectionAgentApprovedInvestmentEnrollments();
      setEnrollments(getApprovedEnrollmentList(response));
      setEnrollmentsError('');
    } catch (error) {
      setEnrollmentsError(error.message || 'Unable to load approved investment enrollments.');
    } finally {
      setEnrollmentsLoading(false);
    }
  }, []);

  const loadSubmittedTransactions = useCallback(async (cashDayId) => {
    if (!cashDayId) {
      setTransactionsError('A current cash day is required to view submitted collections.');
      return;
    }
    const requestedCashDayId = String(cashDayId);
    setTransactionsLoading(true);
    setTransactionsError('');
    try {
      const response = await getCollectionAgentCashDayTransactions(requestedCashDayId);
      if (cashDayIdRef.current !== requestedCashDayId) return;
      setSubmittedTransactions(getSubmittedTransactionList(response));
    } catch (error) {
      if (cashDayIdRef.current !== requestedCashDayId) return;
      setTransactionsError(error.message || 'Unable to load submitted collections.');
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  const loadCashDay = useCallback(async () => {
    try {
      const current = unwrapObject(await getCollectionAgentCurrentCashDay());
      if (!current?.cash_day_id) throw new Error('The current cash day response did not include a cash day ID.');
      const currentCashDayId = String(current.cash_day_id);
      if (cashDayIdRef.current !== currentCashDayId) {
        setSubmittedTransactions([]);
        setTransactionsError('');
      }
      cashDayIdRef.current = currentCashDayId;
      setCashDay(current);
      void loadSubmittedTransactions(currentCashDayId);
    } catch (error) {
      cashDayIdRef.current = null;
      setCashDay(null);
      setSubmittedTransactions([]);
      setCashDayError(error.message || 'Unable to load today’s collection cash day.');
    } finally {
      setCashDayLoading(false);
    }
  }, [loadSubmittedTransactions]);

  const refreshPage = useCallback(() => {
    setEnrollmentsLoading(true);
    setEnrollmentsError('');
    setCashDayLoading(true);
    setCashDayError('');
    return Promise.all([loadApprovedEnrollments(), loadCashDay()]);
  }, [loadApprovedEnrollments, loadCashDay]);

  useEffect(() => {
    if (isAuthorized) {
      void Promise.resolve().then(() => Promise.all([
        loadApprovedEnrollments(),
        loadCashDay(),
      ]));
    }
  }, [isAuthorized, loadApprovedEnrollments, loadCashDay]);

  const filteredEnrollments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return enrollments;
    return enrollments.filter((enrollment) => [
      enrollment.application_code,
      enrollment.member_code,
      enrollment.member_name,
      enrollment.scheme_code,
      enrollment.scheme_name,
      enrollment.payment_frequency,
    ].some((value) => String(value ?? '').toLowerCase().includes(query)));
  }, [enrollments, search]);

  const hasOpenCashDay = Boolean(cashDay?.cash_day_id && cashDay.status === 'open');
  const selectedTransactionDetailEntries = selectedTransaction
    ? getSubmittedTransactionDetailEntries(selectedTransaction)
    : [];

  const openCollectionForm = (enrollment) => {
    setSelectedEnrollment(enrollment);
    setCollectionAmount(enrollment.installment_amount || '');
    setCollectionReference('');
    setCollectionNote('');
    setSubmitError('');
    setSuccessMessage('');
  };

  const closeCollectionForm = () => {
    if (submitting) return;
    setSelectedEnrollment(null);
    setSubmitError('');
  };

  const handleSubmitCollection = async (event) => {
    event.preventDefault();
    const amount = Number(collectionAmount);
    const applicationCode = String(selectedEnrollment?.application_code || '').trim();
    if (!hasOpenCashDay) {
      setSubmitError('An open cash day is required before recording a collection.');
      return;
    }
    if (!applicationCode) {
      setSubmitError('The selected enrollment does not have an application code.');
      return;
    }
    if (collectionAmount === '' || !Number.isFinite(amount) || amount <= 0) {
      setSubmitError('Enter a valid collection amount greater than zero.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    setSuccessMessage('');
    try {
      await submitCollectionAgentInvestmentCollections(cashDay.cash_day_id, [{
        investment_application_code: applicationCode,
        amount,
        reference: collectionReference.trim() || null,
        note: collectionNote.trim() || null,
      }]);
      setSelectedEnrollment(null);
      setSuccessMessage(`Collection submitted for ${selectedEnrollment.member_name} and sent to the Cashier for review.`);
      await Promise.all([
        loadApprovedEnrollments(),
        loadSubmittedTransactions(cashDay.cash_day_id),
      ]);
    } catch (error) {
      setSubmitError(error.message || 'Unable to submit this investment collection.');
    } finally {
      setSubmitting(false);
    }
  };

  const banner = (
    <StaffPageBanner
      portalLabel="Collection Agent Portal"
      moduleLabel="Investment Collections"
      moduleIcon={TrendingUp}
      title="Investment Collections"
      description="View approved investment enrollments in your branch and submit member collections for Cashier review."
      chips={[
        { icon: TrendingUp, label: 'Approved Enrollments', value: enrollmentsLoading ? 'Loading' : String(enrollments.length) },
        { icon: TrendingUp, label: 'Cash Day', value: cashDayLoading ? 'Loading' : (cashDay?.business_date || 'Unavailable') },
      ]}
      imageAlt="Investment collections"
    />
  );

  return (
    <DashboardLayout role="staff" user={user} activeTab="collection_agent_collections">
      <div className="space-y-6">
        {banner}
        {!isAuthorized ? (
          <section className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            This page is available only to Collection Agents.
          </section>
        ) : (
          <>
            <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-black text-slate-900">Today’s Collection Cash Day</h2>
                  {cashDayLoading ? (
                    <p className="mt-1 flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />Checking today’s cash day…</p>
                  ) : cashDayError ? (
                    <p className="mt-1 text-sm text-rose-700">{cashDayError}</p>
                  ) : (
                    <p className="mt-1 text-sm text-slate-600">
                      Business date: <strong>{cashDay.business_date}</strong>
                      <span className="mx-2">·</span>
                      Status: <strong className={hasOpenCashDay ? 'text-emerald-700' : 'text-amber-700'}>{cashDay.status.replace(/_/g, ' ')}</strong>
                    </p>
                  )}
                  {!cashDayLoading && !cashDayError && (
                    <p className="mt-2 rounded-lg border border-teal-100 bg-white/70 px-3 py-2 text-xs leading-relaxed text-teal-900">
                      {hasOpenCashDay
                        ? 'The branch cash day is open. Select Record Collection beside an approved member to submit a payment.'
                        : 'Collection recording is available after the Branch Accountant submits opening cash and the Cashier accepts it, opening the branch cash day.'}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="rounded-xl border border-teal-100 bg-white px-3 py-2 text-sm text-slate-600">
                    Today: <strong className="text-slate-900">{formatTodayDate(todayDate)}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshPage()}
                    disabled={enrollmentsLoading || cashDayLoading}
                    className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
                  >
                    {enrollmentsLoading || cashDayLoading
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <RefreshCw className="h-4 w-4" />}
                    Refresh
                  </button>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Approved Investment Members</h2>
                  <p className="mt-1 text-sm text-slate-500">Approved enrollments for your branch, with installment and payment history.</p>
                </div>
                <label className="relative w-full sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
                    placeholder="Search member, scheme, or code"
                    aria-label="Search approved enrollments"
                  />
                </label>
              </div>
              
              <div className="p-4 sm:p-5">
                <ErrorMessage>{enrollmentsError}</ErrorMessage>
                {enrollmentsLoading ? (
                  <p className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-teal-700" />Loading approved members…</p>
                ) : enrollmentsError ? null : filteredEnrollments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                    {search ? 'No approved enrollments match your search.' : 'There are no approved investment enrollments for your branch.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1040px] border-collapse border border-slate-300 text-left text-sm">
                      <thead>
                        <tr className="bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                          <th className="border-b border-r border-slate-300 px-3 py-3">Application</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Member</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Investment Scheme</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Frequency</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Installment</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Paid / Installments</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Enrollment Date</th>
                          <th className="border-b border-slate-300 px-3 py-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEnrollments.map((enrollment) => {
                          return (
                            <tr key={enrollment.application_code} className="align-top transition-colors hover:bg-teal-50/30">
                              <td className="max-w-40 break-all border-b border-r border-slate-300 px-3 py-4 font-mono text-xs font-bold text-slate-800" title={enrollment.application_code}>{enrollment.application_code}</td>
                              <td className="border-b border-r border-slate-300 px-3 py-4">
                                <p className="font-bold text-slate-900">{enrollment.member_name}</p>
                                <p className="mt-1 text-xs text-slate-500">{enrollment.member_code}</p>
                              </td>
                              <td className="border-b border-r border-slate-300 px-3 py-4">
                                <p className="font-semibold text-slate-800">{enrollment.scheme_name}</p>
                                <p className="mt-1 text-xs text-slate-500">{enrollment.scheme_code}</p>
                              </td>
                              <td className="border-b border-r border-slate-300 px-3 py-4 capitalize text-slate-700">{enrollment.payment_frequency}</td>
                              <td className="border-b border-r border-slate-300 px-3 py-4 font-semibold text-slate-800">{formatCurrency(enrollment.installment_amount)}</td>
                              <td className="border-b border-r border-slate-300 px-3 py-4">
                                <p className="font-semibold text-slate-800">{formatCurrency(enrollment.total_amount_paid)}</p>
                                <p className="mt-1 text-xs text-slate-500">{enrollment.installments_paid || 0} paid</p>
                              </td>
                              <td className="border-b border-r border-slate-300 px-3 py-4 text-xs text-slate-600">{formatDateTime(enrollment.created_at)}</td>
                              <td className="border-b border-slate-300 px-3 py-4">
                                <div className="flex flex-wrap justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDetails(enrollment)}
                                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    View Details
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openCollectionForm(enrollment)}
                                    disabled={!hasOpenCashDay || cashDayLoading}
                                    title={!hasOpenCashDay ? 'An open cash day is required' : undefined}
                                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    Record Collection
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Submitted Collections</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Transactions submitted for this cash day{cashDay?.business_date ? ` (${cashDay.business_date})` : ''}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadSubmittedTransactions(cashDay?.cash_day_id)}
                  disabled={transactionsLoading || !cashDay?.cash_day_id}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {transactionsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Refresh Transactions
                </button>
              </div>
              <div className="p-4 sm:p-5">
                <ErrorMessage>{transactionsError}</ErrorMessage>
                {transactionsLoading ? (
                  <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-teal-700" />Loading submitted collections…</p>
                ) : transactionsError ? null : submittedTransactions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                    No collections have been submitted for this cash day.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1020px] border-collapse border border-slate-300 text-left text-sm">
                      <thead>
                        <tr className="bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                          <th className="border-b border-r border-slate-300 px-3 py-3">Transaction</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Application</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Member</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Amount</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Reference</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Status</th>
                          <th className="border-b border-r border-slate-300 px-3 py-3">Submitted</th>
                          <th className="border-b border-slate-300 px-3 py-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {submittedTransactions.map((transaction, index) => (
                          <tr key={transaction.id || transaction.transaction_id || `${transaction.investment_application_code || 'collection'}-${index}`} className="align-top hover:bg-teal-50/30">
                            <td className="border-b border-r border-slate-300 px-3 py-3 font-mono text-xs font-semibold">{transaction.transaction_code || transaction.transaction_number || '—'}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3 font-mono text-xs">{transaction.investment_application_code || transaction.application_code || '—'}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3">{transaction.member_name || transaction.member?.full_name || transaction.member?.name || '—'}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3 font-semibold">{formatCurrency(transaction.amount)}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3">{transaction.reference || '—'}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3 capitalize">{String(transaction.status || 'submitted').replace(/_/g, ' ')}</td>
                            <td className="border-b border-r border-slate-300 px-3 py-3 text-xs">{formatDateTime(transaction.created_at || transaction.submitted_at || transaction.transaction_date)}</td>
                            <td className="border-b border-slate-300 px-3 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedTransaction(transaction)}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {selectedTransaction && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedTransaction(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="submitted-collection-details-title"
            className="w-full max-w-5xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="submitted-collection-details-title" className="text-xl font-black text-slate-900">Submitted Collection Details</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedTransaction.transaction_code || selectedTransaction.transaction_number || 'Collection'}{selectedTransaction.member_name ? ` · ${selectedTransaction.member_name}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTransaction(null)}
                aria-label="Close submitted collection details"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="mt-4 max-h-[75vh] space-y-4 overflow-y-auto pr-1">
              <p className="text-xs text-slate-500">Transaction details are shown without internal system and user ID fields.</p>
              {selectedTransactionDetailEntries.length ? (
                <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedTransactionDetailEntries.map(([label, value], index) => (
                    <DetailField key={`${label}-${index}`} label={label} value={formatTransactionDetailValue(label, value)} />
                  ))}
                </dl>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  No displayable transaction details are available.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {selectedDetails && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedDetails(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-enrollment-details-title"
            className="w-full max-w-5xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="investment-enrollment-details-title" className="text-xl font-black text-slate-900">Investment Enrollment Details</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedDetails.application_code} · {selectedDetails.member_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                aria-label="Close enrollment details"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="mt-4 max-h-[75vh] space-y-5 overflow-y-auto pr-1">
              <section>
                <h3 className="mb-3 text-sm font-black text-slate-800">Member & Enrollment</h3>
                <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailField label="Application Code" value={selectedDetails.application_code} />
                  <DetailField label="Member Name" value={selectedDetails.member_name} />
                  <DetailField label="Member Code" value={selectedDetails.member_code} />
                  <DetailField label="Application Status" value={String(selectedDetails.application_status || '').replace(/_/g, ' ')} />
                  <DetailField label="Workflow Stage" value={String(selectedDetails.workflow_stage || '').replace(/_/g, ' ')} />
                  <DetailField label="Payment Method" value={selectedDetails.payment_method} />
                  <DetailField label="Enrollment Date" value={formatDateTime(selectedDetails.created_at)} />
                  <DetailField label="Branch Name" value={selectedDetails.branch_name} />
                  <DetailField label="Branch Code" value={selectedDetails.branch_code} />
                  <DetailField label="Submitted By" value={getPaymentReceiver({ received_by: selectedDetails.submitted_by })} />
                </dl>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-black text-slate-800">Investment Scheme</h3>
                <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailField label="Scheme Name" value={selectedDetails.scheme_name} />
                  <DetailField label="Scheme Code" value={selectedDetails.scheme_code} />
                  <DetailField label="Scheme Description" value={selectedDetails.scheme_description} />
                  <DetailField label="Payment Frequency" value={String(selectedDetails.payment_frequency || '').replace(/_/g, ' ')} />
                  <DetailField label="Installment Amount" value={formatCurrency(selectedDetails.installment_amount)} />
                  <DetailField label="Daily Amount" value={formatCurrency(selectedDetails.daily_amount)} />
                  <DetailField label="Weekly Amount" value={formatCurrency(selectedDetails.weekly_amount)} />
                  <DetailField label="Monthly Amount" value={formatCurrency(selectedDetails.monthly_amount)} />
                  <DetailField label="Term (Months)" value={selectedDetails.term_months} />
                  <DetailField label="Annual Interest Rate" value={formatPercent(selectedDetails.annual_interest_rate)} />
                  <DetailField label="Interest Method" value={String(selectedDetails.interest_method || '').replace(/_/g, ' ')} />
                  <DetailField label="Early Withdrawal Allowed" value={selectedDetails.early_withdrawal_allowed ? 'Yes' : 'No'} />
                  <DetailField label="Early Withdrawal Penalty" value={formatPercent(selectedDetails.early_withdrawal_penalty_percent)} />
                  <DetailField label="Installments Paid" value={selectedDetails.installments_paid} />
                  <DetailField label="Total Amount Paid" value={formatCurrency(selectedDetails.total_amount_paid)} />
                </dl>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-black text-slate-800">Payment History</h3>
                {Array.isArray(selectedDetails.payments) && selectedDetails.payments.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Installment</th>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Amount</th>
                          <th className="border-b border-r border-slate-200 px-3 py-2.5">Paid At</th>
                          <th className="border-b border-slate-200 px-3 py-2.5">Received By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDetails.payments.map((payment, index) => (
                          <tr key={`${payment.installment_number}-${payment.paid_at}-${index}`} className="border-b border-slate-100 last:border-b-0">
                            <td className="border-r border-slate-100 px-3 py-2.5">#{payment.installment_number}</td>
                            <td className="border-r border-slate-100 px-3 py-2.5 font-semibold">{formatCurrency(payment.amount)}</td>
                            <td className="border-r border-slate-100 px-3 py-2.5 text-xs">{formatDateTime(payment.paid_at)}</td>
                            <td className="px-3 py-2.5">{getPaymentReceiver(payment) || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">No payment history is available for this enrollment.</p>
                )}
              </section>

              <section>
                <WorkflowAuditTimeline
                  value={selectedDetails.workflow_audit}
                  fallbackCreatedAt={selectedDetails.created_at}
                />
              </section>
            </div>
          </section>
        </div>
      )}

      {selectedEnrollment && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={closeCollectionForm}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-investment-collection-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="record-investment-collection-title" className="text-lg font-black text-slate-900">Record Collection</h2>
                <p className="mt-1 text-sm text-slate-500">Submit this member’s investment payment for Cashier review.</p>
              </div>
              <button
                type="button"
                onClick={closeCollectionForm}
                disabled={submitting}
                aria-label="Close collection form"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-4 rounded-xl border border-teal-100 bg-teal-50/60 p-4">
              <p className="font-bold text-slate-900">{selectedEnrollment.member_name}</p>
              <p className="mt-1 text-xs text-slate-600">
                {selectedEnrollment.member_code} · {selectedEnrollment.scheme_name} · {selectedEnrollment.application_code}
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {String(selectedEnrollment.payment_frequency || '').replace(/_/g, ' ')} installment: <strong>{formatCurrency(selectedEnrollment.installment_amount)}</strong>
              </p>
            </div>

            <form onSubmit={handleSubmitCollection} className="space-y-4">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Collection Amount
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={collectionAmount}
                  onChange={(event) => {
                    setCollectionAmount(event.target.value);
                    setSubmitError('');
                  }}
                  required
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:bg-slate-50"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Reference (optional)
                <input
                  value={collectionReference}
                  onChange={(event) => setCollectionReference(event.target.value)}
                  maxLength="120"
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:bg-slate-50"
                  placeholder="Receipt or payment reference"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Note (optional)
                <textarea
                  value={collectionNote}
                  onChange={(event) => setCollectionNote(event.target.value)}
                  maxLength="1000"
                  rows="3"
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500 disabled:bg-slate-50"
                  placeholder="Add collection details"
                />
              </label>
              <ErrorMessage>{submitError}</ErrorMessage>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCollectionForm}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !hasOpenCashDay}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Submitting…' : 'Submit Collection'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {successMessage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setSuccessMessage('')}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-success-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 id="collection-success-title" className="mt-4 text-xl font-black text-slate-900">Collection Submitted Successfully</h2>
            <p role="status" className="mt-2 text-sm text-slate-600">{successMessage}</p>
            <button
              type="button"
              onClick={() => setSuccessMessage('')}
              className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
