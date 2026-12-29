import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createCultivationExpense,
  getCultivationExpense,
  getExpensesByCultivation,
  listCultivationExpenses,
  updateCultivationExpense,
  updateCultivationExpenseStatus,
} from '../../services/agricultureCultivationExpenseService';
import { listCultivations } from '../../services/agricultureCultivationService';

const EXPENSE_TYPES = [
  'LABOUR',
  'IRRIGATION',
  'MACHINERY',
  'TRANSPORT',
  'ELECTRICITY',
  'OTHER',
];

const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'CREDIT'];

const UNIT_OPTIONS = ['', 'BAG', 'HOUR', 'KG', 'LITRE', 'NUMBER', 'PACKET'];

const STATUS_STYLES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
};

const EMPTY_FORM = {
  cultivation_id: '',
  expense_type: 'LABOUR',
  expense_date: '',
  description: '',
  quantity: '',
  unit: '',
  amount: '',
  payment_method: 'CASH',
  reference_number: '',
  remarks: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
}

function toOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }) {
  const key = String(status || 'PENDING').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.PENDING;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${cls}`}
    >
      {key}
    </span>
  );
}

function CultivationExpenseFormFields({ form, setForm, cultivations, isEdit = false }) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Cultivation &amp; Expense Category
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Cultivation *
            <select
              required
              disabled={isEdit}
              value={form.cultivation_id}
              onChange={(e) => updateField('cultivation_id', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
            >
              <option value="">Select cultivation...</option>
              {cultivations.map((c) => (
                <option key={c.id} value={c.id}>
                  {[c.cultivation_code || `ID-${c.id}`, c.season, c.financial_year]
                    .filter(Boolean)
                    .join(' • ')}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Expense Type *
            <select
              required
              value={form.expense_type}
              onChange={(e) => updateField('expense_type', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {EXPENSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Expense Date *
            <input
              type="date"
              required
              value={form.expense_date}
              onChange={(e) => updateField('expense_date', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Amount &amp; Payment Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Amount (₹) *
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="e.g. 2500"
              value={form.amount}
              onChange={(e) => updateField('amount', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Quantity
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Optional (e.g. 4)"
              value={form.quantity}
              onChange={(e) => updateField('quantity', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Unit
            <select
              value={form.unit}
              onChange={(e) => updateField('unit', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">None</option>
              {UNIT_OPTIONS.filter(Boolean).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Payment Method
            <select
              value={form.payment_method}
              onChange={(e) => updateField('payment_method', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
            Reference Number
            <input
              type="text"
              placeholder="e.g. TXN-984512 or Voucher No."
              value={form.reference_number}
              onChange={(e) => updateField('reference_number', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <div className="space-y-4">
        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
          Description *
          <textarea
            rows={2}
            required
            placeholder="e.g. Tractor ploughing charges for 2.5 acres"
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>

        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
          Remarks
          <textarea
            rows={2}
            placeholder="Optional remarks..."
            value={form.remarks}
            onChange={(e) => updateField('remarks', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>
      </div>
    </div>
  );
}

export default function AgricultureCultivationExpensesPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [expenses, setExpenses] = useState([]);
  const [cultivations, setCultivations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [cultivationFilter, setCultivationFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editExpense, setEditExpense] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailExpense, setDetailExpense] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusModal, setStatusModal] = useState(null);
  const [nextStatus, setNextStatus] = useState('APPROVED');
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    try {
      const cList = await listCultivations({ limit: 100 }).catch(() => []);
      setCultivations(Array.isArray(cList) ? cList : []);
    } catch {
      // ignore lookup fallback errors
    }
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data = [];
      if (cultivationFilter && !typeFilter && !paymentFilter && !statusFilter && skip === 0) {
        data = await getExpensesByCultivation(cultivationFilter);
      } else {
        data = await listCultivationExpenses({
          cultivation_id: cultivationFilter || undefined,
          expense_type: typeFilter || undefined,
          payment_method: paymentFilter || undefined,
          status: statusFilter || undefined,
          skip,
          limit,
        });
      }
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load cultivation expenses.');
    } finally {
      setLoading(false);
    }
  }, [cultivationFilter, typeFilter, paymentFilter, statusFilter, skip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const cultivationsById = useMemo(() => {
    const map = {};
    cultivations.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [cultivations]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCultivationExpense({
        cultivation_id: Number(createForm.cultivation_id),
        expense_type: createForm.expense_type,
        expense_date: createForm.expense_date,
        description: String(createForm.description || '').trim(),
        quantity: toOptionalNumber(createForm.quantity),
        unit: cleanString(createForm.unit),
        amount: Number(createForm.amount),
        payment_method: cleanString(createForm.payment_method),
        reference_number: cleanString(createForm.reference_number),
        remarks: cleanString(createForm.remarks),
      });
      showToast('Cultivation expense created successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to create cultivation expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (exp) => {
    setEditExpense(exp);
    setEditForm({
      cultivation_id: exp.cultivation_id ? String(exp.cultivation_id) : '',
      expense_type: exp.expense_type || 'LABOUR',
      expense_date: exp.expense_date || '',
      description: exp.description || '',
      quantity: exp.quantity !== null && exp.quantity !== undefined ? String(exp.quantity) : '',
      unit: exp.unit || '',
      amount: exp.amount !== null && exp.amount !== undefined ? String(exp.amount) : '',
      payment_method: exp.payment_method || 'CASH',
      reference_number: exp.reference_number || '',
      remarks: exp.remarks || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editExpense) return;
    setSubmitting(true);
    try {
      await updateCultivationExpense(editExpense.id, {
        expense_type: editForm.expense_type,
        expense_date: cleanString(editForm.expense_date),
        description: cleanString(editForm.description),
        quantity: toOptionalNumber(editForm.quantity),
        unit: cleanString(editForm.unit),
        amount: toOptionalNumber(editForm.amount),
        payment_method: cleanString(editForm.payment_method),
        reference_number: cleanString(editForm.reference_number),
        remarks: cleanString(editForm.remarks),
      });
      showToast('Cultivation expense updated successfully.', 'success');
      setEditExpense(null);
      await loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to update cultivation expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (exp) => {
    setDetailExpense(exp);
    setDetailLoading(true);
    try {
      const fresh = await getCultivationExpense(exp.id);
      if (fresh) setDetailExpense(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest expense details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    try {
      const updated = await updateCultivationExpenseStatus(statusModal.id, {
        status: nextStatus,
        rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
      });
      showToast(`Cultivation expense marked ${nextStatus}.`, 'success');
      if (detailExpense && detailExpense.id === statusModal.id) {
        setDetailExpense(
          updated || {
            ...detailExpense,
            status: nextStatus,
            rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
          }
        );
      }
      setStatusModal(null);
      setRejectionReason('');
      await loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to update expense status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const pending = expenses.filter(
      (e) => String(e.status || 'PENDING').toUpperCase() === 'PENDING'
    ).length;
    const approved = expenses.filter(
      (e) => String(e.status || '').toUpperCase() === 'APPROVED'
    ).length;
    const totalAmount = expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    return { total: expenses.length, pending, approved, totalAmount };
  }, [expenses]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_cultivation_expenses">
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed top-5 right-5 z-[110] flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
              toast.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {toast.message}
          </div>
        )}

        {/* Header Banner */}
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/90 px-3 py-1 text-xs font-bold text-teal-800">
              <Receipt className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Cultivation Expense Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Manage labour, irrigation, machinery, transportation, electricity, and other cultivation expenses.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadExpenses()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Stats */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Listed Expenses
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending</p>
            <p className="mt-1 text-2xl font-black text-amber-700">{stats.pending}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Approved
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{stats.approved}</p>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              Total Amount
            </p>
            <p className="mt-1 text-2xl font-black text-teal-800">
              {formatMoney(stats.totalAmount)}
            </p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={cultivationFilter}
              onChange={(e) => {
                setSkip(0);
                setCultivationFilter(e.target.value);
              }}
              className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Cultivations</option>
              {cultivations.map((c) => (
                <option key={c.id} value={c.id}>
                  {[c.cultivation_code || `ID-${c.id}`, c.season, c.financial_year]
                    .filter(Boolean)
                    .join(' • ')}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setSkip(0);
                setTypeFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Expense Types</option>
              {EXPENSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setSkip(0);
                setPaymentFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Payment Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setSkip(0);
                setStatusFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setCreateForm(EMPTY_FORM);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer ml-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Cultivation Expense</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[66rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Cultivation</th>
                  <th className="py-3.5 px-4">Expense Type</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading cultivation expenses...
                    </td>
                  </tr>
                ) : expenses.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="py-12 text-center text-slate-500">
                      No cultivation expense records found.
                    </td>
                  </tr>
                ) : (
                  expenses.map((exp) => {
                    const cult = cultivationsById[exp.cultivation_id];
                    return (
                      <tr key={exp.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {cult
                            ? cult.cultivation_code || `ID-${cult.id}`
                            : `Cultivation #${exp.cultivation_id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {exp.expense_type || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                          {exp.description || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {exp.expense_date || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {formatMoney(exp.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {exp.payment_method ? exp.payment_method.replace(/_/g, ' ') : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(exp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={exp.status} />
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing {expenses.length} record{expenses.length === 1 ? '' : 's'} (offset {skip})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={skip === 0}
                onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={expenses.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Add Cultivation Expense</h2>
                  <p className="text-xs text-slate-500">
                    Record labour, irrigation, machinery, or other cultivation expenses.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleCreateSubmit} className="mt-5 space-y-5">
                <CultivationExpenseFormFields
                  form={createForm}
                  setForm={setCreateForm}
                  cultivations={cultivations}
                />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Saving...' : 'Save Expense'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editExpense && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Cultivation Expense • #{editExpense.id}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Update expense amount, payment details, or description.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditExpense(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <CultivationExpenseFormFields
                  form={editForm}
                  setForm={setEditForm}
                  cultivations={cultivations}
                  isEdit
                />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditExpense(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Updating...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Details Modal */}
        {detailExpense && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Cultivation Expense
                  </p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailExpense.expense_type || `Expense #${detailExpense.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={detailExpense.status} />
                  <button
                    type="button"
                    onClick={() => setDetailExpense(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading expense details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Expense Summary
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        [
                          'Cultivation',
                          cultivationsById[detailExpense.cultivation_id]?.cultivation_code ||
                            `Cultivation #${detailExpense.cultivation_id}`,
                          true,
                        ],
                        ['Expense Type', detailExpense.expense_type],
                        ['Expense Date', detailExpense.expense_date, true],
                        ['Amount', formatMoney(detailExpense.amount)],
                        [
                          'Quantity / Unit',
                          detailExpense.quantity !== null && detailExpense.quantity !== undefined
                            ? `${detailExpense.quantity} ${detailExpense.unit || ''}`.trim()
                            : null,
                        ],
                        [
                          'Payment Method',
                          detailExpense.payment_method
                            ? detailExpense.payment_method.replace(/_/g, ' ')
                            : null,
                        ],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                            {label}
                          </dt>
                          <dd
                            className={`mt-1 text-sm font-semibold text-slate-900 break-words ${
                              mono ? 'font-mono' : ''
                            }`}
                          >
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800 mb-3">
                      Description &amp; Approval Details
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Reference Number', detailExpense.reference_number, true, false],
                        ['Status', detailExpense.status, false, false],
                        ['Approved At', formatDateTime(detailExpense.approved_at), false, false],
                        ['Description', detailExpense.description, false, true],
                        ['Remarks', detailExpense.remarks, false, true],
                        ...(detailExpense.rejection_reason
                          ? [['Rejection Reason', detailExpense.rejection_reason, false, true]]
                          : []),
                      ].map(([label, val, mono, fullWidth]) => (
                        <div
                          key={label}
                          className={`rounded-xl border border-sky-100 bg-sky-50/40 p-3 ${
                            fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
                          }`}
                        >
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            {label}
                          </dt>
                          <dd
                            className={`mt-1 text-sm font-semibold text-slate-900 break-words ${
                              mono ? 'font-mono' : ''
                            }`}
                          >
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              )}

              {!detailLoading && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                  <p className="text-xs text-slate-500">
                    Current status: <span className="font-bold">{detailExpense.status}</span>
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailExpense(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close
                    </button>
                    {!['APPROVED', 'REJECTED'].includes(
                      String(detailExpense.status || '').toUpperCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModal(detailExpense);
                          setNextStatus('APPROVED');
                          setRejectionReason(detailExpense.rejection_reason || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Update Status
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Update Status Modal */}
        {statusModal && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Update Expense Status</h2>
                  <p className="text-xs text-slate-500">
                    {statusModal.expense_type} • {formatMoney(statusModal.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleStatusSubmit} className="mt-5 space-y-4">
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Status *
                  <select
                    required
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                  >
                    <option value="APPROVED">APPROVED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </label>

                {nextStatus === 'REJECTED' && (
                  <label className="grid gap-1 text-xs font-bold text-slate-700">
                    Rejection Reason
                    <textarea
                      rows={3}
                      placeholder="Enter reason for rejection..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </label>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setStatusModal(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Updating...' : 'Save Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
