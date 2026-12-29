import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createCultivationInput,
  getCultivationInput,
  getInputsByCultivation,
  listCultivationInputs,
  updateCultivationInput,
  updateCultivationInputStatus,
} from '../../services/agricultureCultivationInputService';
import { listCultivations } from '../../services/agricultureCultivationService';
import { listAgricultureInputs } from '../../services/agricultureInputService';

const UNIT_OPTIONS = ['BAG', 'HOUR', 'KG', 'LITRE', 'NUMBER', 'PACKET'];

const STATUS_STYLES = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
};

const EMPTY_FORM = {
  cultivation_id: '',
  input_id: '',
  quantity: '',
  unit: 'KG',
  unit_price: '',
  purchase_date: '',
  supplier_name: '',
  bill_number: '',
  remarks: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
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

function CultivationInputFormFields({ form, setForm, cultivations, inputsList, isEdit = false }) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const calculatedTotal = useMemo(() => {
    const q = Number(form.quantity);
    const p = Number(form.unit_price);
    if (!Number.isFinite(q) || !Number.isFinite(p) || q <= 0 || p < 0) return null;
    return q * p;
  }, [form.quantity, form.unit_price]);

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Cultivation &amp; Input Selection
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            Agriculture Input *
            <select
              required
              disabled={isEdit}
              value={form.input_id}
              onChange={(e) => {
                const nextId = e.target.value;
                const matched = inputsList.find((i) => String(i.id) === String(nextId));
                setForm((prev) => ({
                  ...prev,
                  input_id: nextId,
                  unit: matched?.unit && UNIT_OPTIONS.includes(matched.unit) ? matched.unit : prev.unit,
                }));
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
            >
              <option value="">Select input...</option>
              {inputsList.map((i) => (
                <option key={i.id} value={i.id}>
                  {[i.input_name, i.input_code].filter(Boolean).join(' • ')}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Quantity &amp; Pricing
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Quantity *
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="e.g. 5"
              value={form.quantity}
              onChange={(e) => updateField('quantity', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Unit *
            <select
              required
              value={form.unit}
              onChange={(e) => updateField('unit', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Unit Price (₹) *
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="e.g. 450"
              value={form.unit_price}
              onChange={(e) => updateField('unit_price', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <div className="grid gap-1.5 text-xs font-bold text-slate-700">
            <span>Estimated Total</span>
            <div className="flex items-center rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-sm font-black text-teal-800">
              {calculatedTotal !== null ? formatMoney(calculatedTotal) : '—'}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Purchase &amp; Bill Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Purchase Date
            <input
              type="date"
              value={form.purchase_date}
              onChange={(e) => updateField('purchase_date', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Supplier Name
            <input
              type="text"
              maxLength={200}
              placeholder="e.g. Agro Supply Co."
              value={form.supplier_name}
              onChange={(e) => updateField('supplier_name', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Bill Number
            <input
              type="text"
              maxLength={100}
              placeholder="e.g. INV-2026-041"
              value={form.bill_number}
              onChange={(e) => updateField('bill_number', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Remarks
        <textarea
          rows={2}
          placeholder="Optional notes on input usage or purchase..."
          value={form.remarks}
          onChange={(e) => updateField('remarks', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
        />
      </label>
    </div>
  );
}

export default function AgricultureCultivationInputsPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [records, setRecords] = useState([]);
  const [cultivations, setCultivations] = useState([]);
  const [inputsList, setInputsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [cultivationFilter, setCultivationFilter] = useState('');
  const [inputFilter, setInputFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editRecord, setEditRecord] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailRecord, setDetailRecord] = useState(null);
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
      const [cList, iList] = await Promise.all([
        listCultivations({ limit: 100 }).catch(() => []),
        listAgricultureInputs({ limit: 200 }).catch(() => []),
      ]);
      setCultivations(Array.isArray(cList) ? cList : []);
      setInputsList(Array.isArray(iList) ? iList : []);
    } catch {
      // ignore lookup fallback errors
    }
  }, []);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data = [];
      if (cultivationFilter && !inputFilter && !statusFilter && skip === 0) {
        data = await getInputsByCultivation(cultivationFilter);
      } else {
        data = await listCultivationInputs({
          cultivation_id: cultivationFilter || undefined,
          input_id: inputFilter || undefined,
          status: statusFilter || undefined,
          skip,
          limit,
        });
      }
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load cultivation inputs.');
    } finally {
      setLoading(false);
    }
  }, [cultivationFilter, inputFilter, statusFilter, skip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const cultivationsById = useMemo(() => {
    const map = {};
    cultivations.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [cultivations]);

  const inputsById = useMemo(() => {
    const map = {};
    inputsList.forEach((i) => {
      map[i.id] = i;
    });
    return map;
  }, [inputsList]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCultivationInput({
        cultivation_id: Number(createForm.cultivation_id),
        input_id: Number(createForm.input_id),
        quantity: Number(createForm.quantity),
        unit: createForm.unit,
        unit_price: Number(createForm.unit_price),
        purchase_date: cleanString(createForm.purchase_date),
        supplier_name: cleanString(createForm.supplier_name),
        bill_number: cleanString(createForm.bill_number),
        remarks: cleanString(createForm.remarks),
      });
      showToast('Cultivation input added successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to create cultivation input.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (rec) => {
    setEditRecord(rec);
    setEditForm({
      cultivation_id: rec.cultivation_id ? String(rec.cultivation_id) : '',
      input_id: rec.input_id ? String(rec.input_id) : '',
      quantity: rec.quantity !== null && rec.quantity !== undefined ? String(rec.quantity) : '',
      unit: rec.unit || 'KG',
      unit_price:
        rec.unit_price !== null && rec.unit_price !== undefined ? String(rec.unit_price) : '',
      purchase_date: rec.purchase_date || '',
      supplier_name: rec.supplier_name || '',
      bill_number: rec.bill_number || '',
      remarks: rec.remarks || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      await updateCultivationInput(editRecord.id, {
        quantity: Number(editForm.quantity),
        unit: editForm.unit,
        unit_price: Number(editForm.unit_price),
        purchase_date: cleanString(editForm.purchase_date),
        supplier_name: cleanString(editForm.supplier_name),
        bill_number: cleanString(editForm.bill_number),
        remarks: cleanString(editForm.remarks),
      });
      showToast('Cultivation input updated successfully.', 'success');
      setEditRecord(null);
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to update cultivation input.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (rec) => {
    setDetailRecord(rec);
    setDetailLoading(true);
    try {
      const fresh = await getCultivationInput(rec.id);
      if (fresh) setDetailRecord(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest cultivation input details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    try {
      const updated = await updateCultivationInputStatus(statusModal.id, {
        status: nextStatus,
        rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
      });
      showToast(`Cultivation input marked ${nextStatus}.`, 'success');
      if (detailRecord && detailRecord.id === statusModal.id) {
        setDetailRecord(
          updated || {
            ...detailRecord,
            status: nextStatus,
            rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
          }
        );
      }
      setStatusModal(null);
      setRejectionReason('');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const pending = records.filter(
      (r) => String(r.status || 'PENDING').toUpperCase() === 'PENDING'
    ).length;
    const approved = records.filter(
      (r) => String(r.status || '').toUpperCase() === 'APPROVED'
    ).length;
    const totalCost = records.reduce((acc, r) => acc + (Number(r.total_amount) || 0), 0);
    return { total: records.length, pending, approved, totalCost };
  }, [records]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_cultivation_inputs">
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
              <PackageCheck className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Cultivation Inputs
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Track seeds, fertilizers, pesticides, purchase bills, and input approvals per cultivation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadRecords()}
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
              Listed Records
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
              Total Input Cost
            </p>
            <p className="mt-1 text-2xl font-black text-teal-800">{formatMoney(stats.totalCost)}</p>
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
              value={inputFilter}
              onChange={(e) => {
                setSkip(0);
                setInputFilter(e.target.value);
              }}
              className="flex-1 min-w-[180px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Inputs</option>
              {inputsList.map((i) => (
                <option key={i.id} value={i.id}>
                  {[i.input_name, i.input_code].filter(Boolean).join(' • ')}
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
              <span>Add Cultivation Input</span>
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
            <table className="w-full min-w-[64rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Cultivation</th>
                  <th className="py-3.5 px-4">Input</th>
                  <th className="py-3.5 px-4">Quantity</th>
                  <th className="py-3.5 px-4">Unit Price</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Purchase Date</th>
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
                      Loading cultivation inputs...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="py-12 text-center text-slate-500">
                      No cultivation input records found.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => {
                    const cult = cultivationsById[rec.cultivation_id];
                    const inp = inputsById[rec.input_id];
                    return (
                      <tr key={rec.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {cult
                            ? cult.cultivation_code || `ID-${cult.id}`
                            : `Cultivation #${rec.cultivation_id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {inp ? inp.input_name : `Input #${rec.input_id}`}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          {rec.quantity} {rec.unit}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {formatMoney(rec.unit_price)}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {formatMoney(rec.total_amount)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {rec.purchase_date || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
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
              Showing {records.length} record{records.length === 1 ? '' : 's'} (offset {skip})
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
                disabled={records.length < limit}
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
                  <h2 className="text-lg font-black text-slate-900">Add Cultivation Input</h2>
                  <p className="text-xs text-slate-500">
                    Record agricultural input usage and purchase cost for a cultivation.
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
                <CultivationInputFormFields
                  form={createForm}
                  setForm={setCreateForm}
                  cultivations={cultivations}
                  inputsList={inputsList}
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
                    {submitting ? 'Saving...' : 'Save Input Record'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editRecord && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Cultivation Input • #{editRecord.id}
                  </h2>
                  <p className="text-xs text-slate-500">Update quantity, pricing, or bill details.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditRecord(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <CultivationInputFormFields
                  form={editForm}
                  setForm={setEditForm}
                  cultivations={cultivations}
                  inputsList={inputsList}
                  isEdit
                />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditRecord(null)}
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
        {detailRecord && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Cultivation Input Record
                  </p>
                  <h2 className="text-lg font-black text-slate-900">
                    {inputsById[detailRecord.input_id]?.input_name || `Input #${detailRecord.input_id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={detailRecord.status} />
                  <button
                    type="button"
                    onClick={() => setDetailRecord(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading record details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Input &amp; Cost Summary
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        [
                          'Cultivation',
                          cultivationsById[detailRecord.cultivation_id]?.cultivation_code ||
                            `Cultivation #${detailRecord.cultivation_id}`,
                          true,
                        ],
                        [
                          'Input Item',
                          inputsById[detailRecord.input_id]?.input_name ||
                            `Input #${detailRecord.input_id}`,
                        ],
                        ['Quantity', `${detailRecord.quantity} ${detailRecord.unit}`],
                        ['Unit Price', formatMoney(detailRecord.unit_price)],
                        ['Total Amount', formatMoney(detailRecord.total_amount)],
                        ['Purchase Date', detailRecord.purchase_date, true],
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
                      Supplier &amp; Approval Details
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Supplier Name', detailRecord.supplier_name],
                        ['Bill Number', detailRecord.bill_number, true],
                        ['Status', detailRecord.status],
                        ['Approved At', formatDateTime(detailRecord.approved_at)],
                        ['Created At', formatDateTime(detailRecord.created_at)],
                        ['Remarks', detailRecord.remarks, false, true],
                        ...(detailRecord.rejection_reason
                          ? [['Rejection Reason', detailRecord.rejection_reason, false, true]]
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
                    Current status: <span className="font-bold">{detailRecord.status}</span>
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailRecord(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close
                    </button>
                    {!['APPROVED', 'REJECTED'].includes(
                      String(detailRecord.status || '').toUpperCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModal(detailRecord);
                          setNextStatus('APPROVED');
                          setRejectionReason(detailRecord.rejection_reason || '');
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
                  <h2 className="text-lg font-black text-slate-900">Update Input Status</h2>
                  <p className="text-xs text-slate-500">
                    {inputsById[statusModal.input_id]?.input_name || `Record #${statusModal.id}`}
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
