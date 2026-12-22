import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Landmark,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  BankOutflowDetailsModal,
  BankOutflowTable,
} from '../../components/dashboard/BankOutflowDetailsModal';
import {
  decideBranchManagerBranchBankOutflow,
  getBranchManagerBranchBankBalance,
  getBranchManagerBranchBankOutflows,
  getBranchManagerBranchCashDaySummary,
} from '../../services/branchCashDayApiService';

const PAGE_LIMIT = 20;

function readPortalUser(portalRole) {
  const keys = portalRole === 'staff' ? ['staff_user'] : ['branch_user', 'branch_manager_user'];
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

function unwrapObject(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data !== undefined) {
    value = value.data;
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function unwrapList(response) {
  const obj = unwrapObject(response);
  if (Array.isArray(response)) return response;
  if (Array.isArray(obj?.items)) return obj.items;
  if (Array.isArray(obj?.outflows)) return obj.outflows;
  if (Array.isArray(obj?.bank_outflows)) return obj.bank_outflows;
  return [];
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

function formatCount(value, fallback = '0') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? new Intl.NumberFormat('en-IN').format(num) : String(value);
}

function formatDate(value, includeTime = false) {
  if (!value) return '—';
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

function humanizeKey(key) {
  return String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function StatusPill({ value }) {
  const norm = String(value || '').trim().toLowerCase();
  const tone =
    norm === 'approved'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : norm === 'rejected'
        ? 'bg-rose-50 text-rose-700 ring-rose-200'
        : 'bg-amber-50 text-amber-800 ring-amber-200';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {norm ? norm.replace(/[_-]+/g, ' ') : 'Pending'}
    </span>
  );
}

export default function BranchManagerBankOutflows({ portalRole = 'branch_manager' }) {
  const layoutRole = portalRole === 'staff' ? 'staff' : 'branch_manager';
  const [user] = useState(() => readPortalUser(portalRole));

  const [bankData, setBankData] = useState(null);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankError, setBankError] = useState('');

  const [summaryData, setSummaryData] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);
  const [dateFilterError, setDateFilterError] = useState('');
  const [offset, setOffset] = useState(0);
  const [outflowsResponse, setOutflowsResponse] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [decisionModal, setDecisionModal] = useState(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedOutflow, setSelectedOutflow] = useState(null);

  const loadBankAndSummary = useCallback(async () => {
    setBankLoading(true);
    setBankError('');
    try {
      const [balRes, sumRes] = await Promise.all([
        getBranchManagerBranchBankBalance(),
        getBranchManagerBranchCashDaySummary({ bank_outflow_limit: 50, bank_outflow_offset: 0 }),
      ]);
      setBankData(unwrapObject(balRes));
      setSummaryData(unwrapObject(sumRes));
    } catch (err) {
      setBankError(err.message || 'Unable to load branch bank balance.');
    } finally {
      setBankLoading(false);
    }
  }, []);

  const loadOutflows = useCallback(async (nextOffset = offset, nextStatus = statusFilter, range = appliedRange) => {
    setListLoading(true);
    setListError('');
    try {
      const res = await getBranchManagerBranchBankOutflows({
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(range?.from_date ? { from_date: range.from_date } : {}),
        ...(range?.to_date ? { to_date: range.to_date } : {}),
        limit: PAGE_LIMIT,
        offset: nextOffset,
      });
      setOutflowsResponse(res);
    } catch (err) {
      setListError(err.message || 'Unable to load branch bank outflows.');
    } finally {
      setListLoading(false);
    }
  }, [appliedRange, offset, statusFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadBankAndSummary();
      void loadOutflows(offset, statusFilter, appliedRange);
    }, 0);
    return () => window.clearTimeout(t);
  }, [appliedRange, loadBankAndSummary, loadOutflows, offset, statusFilter]);

  const handleApplyDateFilter = (e) => {
    e.preventDefault();
    if (!fromDate && !toDate) {
      setDateFilterError('');
      setOffset(0);
      setAppliedRange(null);
      return;
    }
    const effectiveFrom = fromDate || toDate;
    const effectiveTo = toDate || fromDate;
    if (effectiveFrom > effectiveTo) {
      setDateFilterError('From Date must be on or before To Date.');
      return;
    }
    setDateFilterError('');
    setOffset(0);
    setAppliedRange({ from_date: effectiveFrom, to_date: effectiveTo });
  };

  const handleClearDateFilter = () => {
    setFromDate('');
    setToDate('');
    setDateFilterError('');
    setOffset(0);
    setAppliedRange(null);
  };

  const openDecisionModal = (row, decision) => {
    setDecisionModal({ row, decision });
    setDecisionNote('');
    setDecisionError('');
  };

  const handleConfirmDecision = async () => {
    if (!decisionModal) return;
    const { row, decision } = decisionModal;
    const trimmedNote = decisionNote.trim();
    if (decision === 'rejected' && !trimmedNote) {
      setDecisionError('Please provide a reason when rejecting an outflow.');
      return;
    }
    setDecisionBusy(true);
    setDecisionError('');
    try {
      await decideBranchManagerBranchBankOutflow(row.id, {
        decision,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
      setDecisionModal(null);
      setSuccessMessage(
        `Bank outflow of ${formatCurrency(row.amount)} has been ${decision === 'approved' ? 'approved' : 'rejected'}.`,
      );
      await Promise.all([loadBankAndSummary(), loadOutflows(offset, statusFilter)]);
    } catch (err) {
      setDecisionError(err.message || 'Unable to submit decision.');
    } finally {
      setDecisionBusy(false);
    }
  };

  const branchName = user?.branch?.name || bankData?.branch_name || 'Branch';
  const branchCode = user?.branch?.branch_code || bankData?.branch_code || '—';

  const listItems = unwrapList(outflowsResponse);
  const summaryBankOutflows = Array.isArray(summaryData?.bank_outflows) ? summaryData.bank_outflows : [];
  const rawOutflowRows = listItems.length > 0 || statusFilter
    ? listItems
    : summaryBankOutflows;
  const outflowRows = rawOutflowRows.filter((row) => {
    if (statusFilter && String(row?.status || '').trim().toLowerCase() !== statusFilter) {
      return false;
    }
    if (appliedRange) {
      const raw = String(row?.business_date || row?.submitted_at || row?.created_at || '').trim();
      if (raw) {
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw)
          ? raw
          : new Date(/(?:z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`).toLocaleDateString('en-CA', {
              timeZone: 'Asia/Kolkata',
            });
        if (iso < appliedRange.from_date || iso > appliedRange.to_date) return false;
      }
    }
    return true;
  });

  const apiTotalCount = Number(
    unwrapObject(outflowsResponse)?.total ??
      unwrapObject(outflowsResponse)?.total_count ??
      outflowRows.length,
  );
  const totalCount =
    (statusFilter || appliedRange) && outflowRows.length < rawOutflowRows.length
      ? outflowRows.length
      : apiTotalCount;
  const approvedCount = Number(summaryData?.total_bank_outflow_count ?? 0);
  const approvedAmount = summaryData?.total_bank_outflow_amount;
  const pendingCount = Number(summaryData?.total_pending_bank_outflow_count ?? 0);
  const pendingAmount = summaryData?.total_pending_bank_outflow_amount;

  return (
    <DashboardLayout role={layoutRole} user={user} activeTab="bank_outflows">
      <div className="space-y-5">
        {/* Header */}
        <header className="flex flex-col gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-[#e6fbf6] to-[#d6f5ee] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                <ArrowUpRight className="h-3.5 w-3.5 text-teal-600" />
                Branch Manager Portal
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                <Building2 className="h-3.5 w-3.5 text-teal-600" />
                {branchName} ({branchCode})
              </span>
            </div>
            <h1 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              Branch Bank Outflows
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Review, approve, or reject branch bank outflow requests and inspect payment proofs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadBankAndSummary();
              void loadOutflows(offset, statusFilter);
            }}
            disabled={bankLoading || listLoading}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-teal-300 bg-white px-4 py-2.5 text-xs font-bold text-teal-800 shadow-2xs hover:bg-teal-50 disabled:opacity-50 sm:self-center"
          >
            <RefreshCw className={`h-4 w-4 ${bankLoading || listLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        {/* Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Current Bank Balance</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Landmark className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black tabular-nums text-slate-900">
              {bankLoading && !bankData ? 'Loading...' : formatCurrency(bankData?.current_balance)}
            </p>
          </article>

          <article className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-amber-800">Pending Bank Outflows</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Clock3 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black tabular-nums text-amber-700">
              {bankLoading && !summaryData ? 'Loading...' : formatCurrency(pendingAmount, '₹0.00')}
            </p>
            <p className="mt-1 text-xs text-slate-500">{formatCount(pendingCount)} awaiting approval</p>
          </article>

          <article className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-rose-700">Approved Bank Outflows</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black tabular-nums text-rose-700">
              {bankLoading && !summaryData ? 'Loading...' : formatCurrency(approvedAmount, '₹0.00')}
            </p>
            <p className="mt-1 text-xs text-slate-500">{formatCount(approvedCount)} approved outflow(s)</p>
          </article>
        </section>

        {bankError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{bankError}</span>
          </div>
        )}

        {/* Bank Outflows Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-base font-black text-slate-900">Bank Outflow Requests &amp; History</h2>
            <div className="flex flex-wrap items-end gap-2">
              <form onSubmit={handleApplyDateFilter} className="flex flex-wrap items-end gap-2">
                <label className="grid gap-1 text-[11px] font-bold text-slate-600">
                  From Date
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-normal text-slate-800 outline-none focus:border-teal-500"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold text-slate-600">
                  To Date
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-normal text-slate-800 outline-none focus:border-teal-500"
                  />
                </label>
                <button
                  type="submit"
                  disabled={listLoading}
                  className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  Apply
                </button>
                {(fromDate || toDate || appliedRange) && (
                  <button
                    type="button"
                    onClick={handleClearDateFilter}
                    disabled={listLoading}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Clear
                  </button>
                )}
              </form>
              <label className="grid gap-1 text-[11px] font-bold text-slate-600">
                Status
                <select
                  id="outflow-status-filter"
                  value={statusFilter}
                  onChange={(e) => {
                    setOffset(0);
                    setStatusFilter(e.target.value);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-teal-500"
                >
                  <option value="">All</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
            </div>
          </div>
          {dateFilterError && (
            <p role="alert" className="mb-3 text-xs font-semibold text-rose-700">
              {dateFilterError}
            </p>
          )}

          {listError && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{listError}</span>
            </div>
          )}

          {listLoading && !outflowRows.length ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              Loading bank outflows...
            </div>
          ) : (
            <>
              <BankOutflowTable
                rows={outflowRows}
                onViewDetails={setSelectedOutflow}
                emptyMessage="No bank outflows found."
                renderExtraActions={(row) => {
                  const statusNorm = String(row?.status || '').trim().toLowerCase();
                  const isPending = !statusNorm || statusNorm === 'pending';
                  if (!isPending || !row?.id) return null;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => openDecisionModal(row, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openDecisionModal(row, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  );
                }}
              />

              {(offset > 0 || totalCount > PAGE_LIMIT) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Showing {formatCount(offset + 1)}–{formatCount(offset + outflowRows.length)} of {formatCount(totalCount)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                      disabled={listLoading || offset === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setOffset(offset + PAGE_LIMIT)}
                      disabled={listLoading || offset + outflowRows.length >= totalCount}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Decision Modal */}
        {decisionModal && (
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/50 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !decisionBusy) setDecisionModal(null);
            }}
          >
            <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    {decisionModal.decision === 'approved' ? 'Approve Bank Outflow' : 'Reject Bank Outflow'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {decisionModal.decision === 'approved'
                      ? 'Approving this outflow will debit the branch bank ledger.'
                      : 'Provide a reason for rejecting this bank outflow.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  disabled={decisionBusy}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <dl className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Type</dt>
                  <dd className="font-bold text-slate-800">{humanizeKey(decisionModal.row.transaction_type)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-black text-rose-700">{formatCurrency(decisionModal.row.amount)}</dd>
                </div>
                {decisionModal.row.payee_name && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Payee</dt>
                    <dd className="font-semibold text-slate-800">{decisionModal.row.payee_name}</dd>
                  </div>
                )}
              </dl>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                {decisionModal.decision === 'rejected' ? 'Rejection Reason' : 'Note (optional)'}
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={decisionModal.decision === 'rejected' ? 'Enter reason for rejection' : 'Optional approval note'}
                  className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              {decisionError && <p role="alert" className="text-xs font-semibold text-rose-700">{decisionError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  disabled={decisionBusy}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDecision()}
                  disabled={decisionBusy}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${
                    decisionModal.decision === 'approved'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-rose-700 hover:bg-rose-800'
                  }`}
                >
                  {decisionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {decisionModal.decision === 'approved' ? 'Confirm Approve' : 'Confirm Reject'}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Success Modal */}
        {successMessage && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
            <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-2xl">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-6 w-6" />
              </span>
              <h2 className="text-lg font-black text-slate-900">Decision Recorded</h2>
              <p className="text-sm text-slate-600">{successMessage}</p>
              <button
                type="button"
                onClick={() => setSuccessMessage('')}
                className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
              >
                Done
              </button>
            </section>
          </div>
        )}

        <BankOutflowDetailsModal outflow={selectedOutflow} onClose={() => setSelectedOutflow(null)} />
      </div>
    </DashboardLayout>
  );
}
