import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  FileImage,
  Landmark,
  Loader2,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffCashDayTabs from '../../components/dashboard/StaffCashDayTabs';
import {
  BankOutflowDetailsModal,
  BankOutflowTable,
} from '../../components/dashboard/BankOutflowDetailsModal';
import {
  getAccountantBranchBankBalance,
  getAccountantBranchCashDaySummary,
  getAccountantMemberRegistrationBankDetails,
  submitAccountantBranchBankOutflow,
} from '../../services/branchCashDayApiService';

const PAGE_LIMIT = 10;
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const OUTFLOW_TRANSACTION_TYPES = [
  { value: 'head_office_transfer', label: 'Head Office Transfer' },
  { value: 'staff_salary', label: 'Staff Salary' },
  { value: 'other_expense', label: 'Other Expense' },
];

const OUTFLOW_TYPE_LABELS = Object.fromEntries(
  OUTFLOW_TRANSACTION_TYPES.map((item) => [item.value, item.label]),
);

function readStaffUser() {
  try {
    const cached = localStorage.getItem('staff_user');
    return cached ? JSON.parse(cached) : {};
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

export default function AccountantBankOutflows() {
  const [user] = useState(readStaffUser);
  const [bankData, setBankData] = useState(null);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankError, setBankError] = useState('');

  const [summaryData, setSummaryData] = useState(null);
  const [outflowOffset, setOutflowOffset] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);
  const [dateFilterError, setDateFilterError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const [configuredBankDetails, setConfiguredBankDetails] = useState(null);
  const [selectedAccountOption, setSelectedAccountOption] = useState('');

  const [transactionType, setTransactionType] = useState('head_office_transfer');
  const [amount, setAmount] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [destinationAccountNumber, setDestinationAccountNumber] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [description, setDescription] = useState('');
  const [paymentProofFile, setPaymentProofFile] = useState(null);
  const [proofInputKey, setProofInputKey] = useState(0);
  const [formError, setFormError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedOutflow, setSelectedOutflow] = useState(null);

  const loadBankBalance = useCallback(async () => {
    setBankLoading(true);
    setBankError('');
    try {
      const res = await getAccountantBranchBankBalance();
      setBankData(unwrapObject(res));
    } catch (err) {
      setBankError(err.message || 'Unable to load branch bank balance.');
    } finally {
      setBankLoading(false);
    }
  }, []);

  const loadOutflowHistory = useCallback(async (offset = outflowOffset, range = appliedRange) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await getAccountantBranchCashDaySummary({
        bank_outflow_limit: PAGE_LIMIT,
        bank_outflow_offset: offset,
        ...(range?.from_date ? { from_date: range.from_date } : {}),
        ...(range?.to_date ? { to_date: range.to_date } : {}),
      });
      setSummaryData(unwrapObject(res));
    } catch (err) {
      setHistoryError(err.message || 'Unable to load bank outflow history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [appliedRange, outflowOffset]);

  const loadConfiguredBankDetails = useCallback(async () => {
    try {
      const res = await getAccountantMemberRegistrationBankDetails();
      const details = unwrapObject(res);
      if (details?.account_number) {
        setConfiguredBankDetails(details);
      }
    } catch {
      // Keep manual state safe if configured bank details are unavailable
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadBankBalance();
      void loadOutflowHistory(outflowOffset, appliedRange);
      void loadConfiguredBankDetails();
    }, 0);
    return () => window.clearTimeout(t);
  }, [appliedRange, loadBankBalance, loadConfiguredBankDetails, loadOutflowHistory, outflowOffset]);

  const handleApplyDateFilter = (e) => {
    e.preventDefault();
    if (!fromDate && !toDate) {
      setDateFilterError('');
      setOutflowOffset(0);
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
    setOutflowOffset(0);
    setAppliedRange({ from_date: effectiveFrom, to_date: effectiveTo });
  };

  const handleClearDateFilter = () => {
    setFromDate('');
    setToDate('');
    setDateFilterError('');
    setOutflowOffset(0);
    setAppliedRange(null);
  };

  const handleAccountSelectChange = (option) => {
    setSelectedAccountOption(option);
    if (option === 'head_office' && configuredBankDetails?.account_number) {
      setDestinationAccountNumber(configuredBankDetails.account_number);
    } else {
      setDestinationAccountNumber('');
    }
  };

  const handleProofFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setPaymentProofFile(null);
      return;
    }
    if (!ALLOWED_PROOF_TYPES.has(file.type)) {
      setPaymentProofFile(null);
      setProofInputKey((k) => k + 1);
      setFormError('Payment proof must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_PROOF_SIZE_BYTES) {
      setPaymentProofFile(null);
      setProofInputKey((k) => k + 1);
      setFormError('Payment proof image must be 5 MB or smaller.');
      return;
    }
    setFormError('');
    setPaymentProofFile(file);
  };

  const validateOutflowForm = () => {
    if (!OUTFLOW_TYPE_LABELS[transactionType]) {
      return 'Select a valid outflow transaction type.';
    }
    const numericAmount = Number(amount);
    if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return 'Enter a valid outflow amount greater than zero.';
    }
    const trimmedPayee = payeeName.trim();
    if (!trimmedPayee) {
      return 'Enter a payee name.';
    }
    const trimmedDestAccount = destinationAccountNumber.trim();
    if (!trimmedDestAccount) {
      return 'Enter a destination account number.';
    }
    const trimmedUtr = utrNumber.trim();
    if (trimmedUtr.length < 3) {
      return 'UTR number must be at least 3 characters.';
    }
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      return 'Enter a description for this bank outflow.';
    }
    if (!paymentProofFile) {
      return 'Upload a payment proof image (PNG, JPEG, or WebP; max 5 MB).';
    }
    if (!ALLOWED_PROOF_TYPES.has(paymentProofFile.type)) {
      return 'Payment proof must be a PNG, JPEG, or WebP image.';
    }
    if (paymentProofFile.size > MAX_PROOF_SIZE_BYTES) {
      return 'Payment proof image must be 5 MB or smaller.';
    }
    return '';
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    const validationError = validateOutflowForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError('');
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    const validationError = validateOutflowForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    const numericAmount = Number(amount);
    setSubmitting(true);
    setFormError('');
    try {
      const formData = new FormData();
      formData.append('transaction_type', transactionType);
      formData.append('amount', String(numericAmount));
      formData.append('payee_name', payeeName.trim());
      formData.append('destination_account_number', destinationAccountNumber.trim());
      formData.append('utr_number', utrNumber.trim());
      formData.append('description', description.trim());
      formData.append('payment_proof', paymentProofFile);

      await submitAccountantBranchBankOutflow(formData);
      setConfirmOpen(false);
      setAmount('');
      setPayeeName('');
      setSelectedAccountOption('');
      setDestinationAccountNumber('');
      setUtrNumber('');
      setDescription('');
      setPaymentProofFile(null);
      setProofInputKey((k) => k + 1);
      setSuccessMessage(`Bank outflow of ${formatCurrency(numericAmount)} submitted for Branch Manager approval.`);
      setOutflowOffset(0);
      await Promise.all([loadBankBalance(), loadOutflowHistory(0)]);
    } catch (err) {
      setFormError(err.message || 'Unable to record bank outflow.');
    } finally {
      setSubmitting(false);
    }
  };

  const branchName = user?.branch?.name || bankData?.branch_name || 'Branch';
  const branchCode = user?.branch?.branch_code || bankData?.branch_code || '—';
  const rawOutflows = Array.isArray(summaryData?.bank_outflows) ? summaryData.bank_outflows : [];
  const bankOutflows = appliedRange
    ? rawOutflows.filter((row) => {
        const raw = String(row?.business_date || row?.submitted_at || row?.created_at || '').trim();
        if (!raw) return true;
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw)
          ? raw
          : new Date(/(?:z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`).toLocaleDateString('en-CA', {
              timeZone: 'Asia/Kolkata',
            });
        return iso >= appliedRange.from_date && iso <= appliedRange.to_date;
      })
    : rawOutflows;
  const totalCount =
    appliedRange && bankOutflows.length < rawOutflows.length
      ? bankOutflows.length
      : Number(summaryData?.total_bank_outflow_count ?? bankOutflows.length);
  const totalAmount = summaryData?.total_bank_outflow_amount;

  return (
    <DashboardLayout role="staff" user={user} activeTab="bank_outflows">
      <div className="space-y-5">
        <StaffCashDayTabs />
        {/* Header */}
        <header className="flex flex-col gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-[#e6fbf6] to-[#d6f5ee] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                <ArrowUpRight className="h-3.5 w-3.5 text-teal-600" />
                Branch Accountant Portal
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
              Record branch bank account outflows and review outflow history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadBankBalance();
              void loadOutflowHistory(outflowOffset);
            }}
            disabled={bankLoading || historyLoading}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-teal-300 bg-white px-4 py-2.5 text-xs font-bold text-teal-800 shadow-2xs hover:bg-teal-50 disabled:opacity-50 sm:self-center"
          >
            <RefreshCw className={`h-4 w-4 ${bankLoading || historyLoading ? 'animate-spin' : ''}`} />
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

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Bank Outflow Count</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black tabular-nums text-slate-900">
              {historyLoading && !summaryData ? 'Loading...' : formatCount(totalCount, '0')}
            </p>
          </article>

          <article className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-rose-700">Total Bank Outflow Amount</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black tabular-nums text-rose-700">
              {historyLoading && !summaryData ? 'Loading...' : formatCurrency(totalAmount)}
            </p>
          </article>
        </section>

        {bankError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{bankError}</span>
          </div>
        )}

        {/* Record Bank Outflow Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-black text-slate-900">Record Bank Outflow</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Deduct an approved bank outflow from the branch bank account.
          </p>

          <form onSubmit={handleRequestSubmit} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Transaction Type
              <select
                required
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              >
                {OUTFLOW_TRANSACTION_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Outflow Amount (₹)
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Payee Name
              <input
                type="text"
                required
                maxLength={150}
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="Recipient or payee name"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Select Bank Account
              <select
                required
                value={selectedAccountOption}
                onChange={(e) => handleAccountSelectChange(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              >
                <option value="">Select Bank Account</option>
                {configuredBankDetails?.account_number && (
                  <option value="head_office">
                    {configuredBankDetails.bank_name} — {configuredBankDetails.account_number}
                  </option>
                )}
              </select>
              {selectedAccountOption === 'head_office' && configuredBankDetails?.ifsc_code && (
                <span className="text-[11px] font-medium text-teal-700">
                  IFSC: {configuredBankDetails.ifsc_code}
                </span>
              )}
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Destination Account Number
              <input
                type="text"
                required
                readOnly
                maxLength={80}
                value={destinationAccountNumber}
                placeholder="Select a bank account to autofill"
                className="cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-700 outline-none"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              UTR Number
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                placeholder="Bank transfer UTR / reference"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Description
              <input
                type="text"
                required
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Reason or details for this bank outflow"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-3">
              Payment Proof (PNG, JPEG, or WebP · Max 5 MB)
              <input
                key={proofInputKey}
                type="file"
                required
                accept="image/png,image/jpeg,image/webp"
                onChange={handleProofFileChange}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-teal-800 hover:file:bg-teal-100"
              />
              {paymentProofFile && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <FileImage className="h-3.5 w-3.5" />
                  {paymentProofFile.name} ({(paymentProofFile.size / 1024).toFixed(1)} KB)
                </span>
              )}
            </label>
            <div className="flex justify-end sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit Outflow
              </button>
            </div>
          </form>
          {formError && (
            <p role="alert" className="mt-3 text-xs font-semibold text-rose-700">
              {formError}
            </p>
          )}
        </section>

        {/* Outflow History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-base font-black text-slate-900">Bank Outflow History</h2>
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
                disabled={historyLoading}
                className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Apply
              </button>
              {(fromDate || toDate || appliedRange) && (
                <button
                  type="button"
                  onClick={handleClearDateFilter}
                  disabled={historyLoading}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Clear
                </button>
              )}
            </form>
          </div>
          {dateFilterError && (
            <p role="alert" className="mb-3 text-xs font-semibold text-rose-700">
              {dateFilterError}
            </p>
          )}
          {historyError && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{historyError}</span>
            </div>
          )}
          {historyLoading && !bankOutflows.length ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              Loading bank outflows...
            </div>
          ) : (
            <>
              <BankOutflowTable
                rows={bankOutflows}
                onViewDetails={setSelectedOutflow}
                emptyMessage="No bank outflows recorded yet."
              />

              {(outflowOffset > 0 || totalCount > PAGE_LIMIT) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Showing {formatCount(outflowOffset + 1)}–{formatCount(outflowOffset + bankOutflows.length)} of{' '}
                    {formatCount(totalCount)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOutflowOffset(Math.max(0, outflowOffset - PAGE_LIMIT))}
                      disabled={historyLoading || outflowOffset === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutflowOffset(outflowOffset + PAGE_LIMIT)}
                      disabled={historyLoading || outflowOffset + bankOutflows.length >= totalCount}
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

        {/* Confirmation Modal */}
        {confirmOpen && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !submitting) setConfirmOpen(false);
            }}
          >
            <section role="dialog" aria-modal="true" className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-slate-900">Confirm Bank Outflow</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Confirm recording this outflow from the branch bank account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={submitting}
                  className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Transaction Type</dt>
                  <dd className="font-bold text-slate-800">
                    {OUTFLOW_TYPE_LABELS[transactionType] || humanizeKey(transactionType)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Outflow Amount</dt>
                  <dd className="font-black text-rose-700">{formatCurrency(Number(amount))}</dd>
                </div>
                {payeeName.trim() && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <dt className="text-slate-500">Payee Name</dt>
                    <dd className="font-semibold text-slate-800">{payeeName.trim()}</dd>
                  </div>
                )}
                {destinationAccountNumber.trim() && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <dt className="text-slate-500">Destination Account</dt>
                    <dd className="font-semibold text-slate-800">{destinationAccountNumber.trim()}</dd>
                  </div>
                )}
                {utrNumber.trim() && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <dt className="text-slate-500">UTR Number</dt>
                    <dd className="font-semibold text-slate-800">{utrNumber.trim()}</dd>
                  </div>
                )}
                {description.trim() && (
                  <div className="border-t border-slate-200 pt-2">
                    <dt className="text-xs font-bold uppercase text-slate-400">Description</dt>
                    <dd className="mt-1 text-slate-800">{description.trim()}</dd>
                  </div>
                )}
                {paymentProofFile && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <dt className="text-slate-500">Payment Proof</dt>
                    <dd className="truncate pl-4 font-semibold text-emerald-700">{paymentProofFile.name}</dd>
                  </div>
                )}
              </dl>
              {formError && <p role="alert" className="text-xs font-semibold text-rose-700">{formError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmSubmit()}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm Outflow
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
              <h2 className="text-lg font-black text-slate-900">Outflow Recorded</h2>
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
