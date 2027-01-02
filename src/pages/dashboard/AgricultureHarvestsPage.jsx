import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Wheat,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createHarvest,
  getCultivationHarvests,
  getCultivationHarvestSummary,
  getFarmerHarvests,
  getHarvestById,
  listHarvests,
  submitHarvest,
  updateHarvest,
  updateHarvestStatus,
} from '../../services/agricultureHarvestService';
import { listCultivations } from '../../services/agricultureCultivationService';
import { listFarmers } from '../../services/agricultureFarmerService';

const QUALITY_GRADES = ['GRADE_A', 'GRADE_B', 'GRADE_C', 'OTHER'];
const STORAGE_TYPES = [
  { value: 'WAREHOUSE', label: 'Warehouse' },
  { value: 'COLD_STORAGE', label: 'Cold Storage' },
  { value: 'GODOWN', label: 'Godown' },
  { value: 'SILO', label: 'Silo' },
  { value: 'OPEN_YARD', label: 'Open Yard' },
  { value: 'FARM_STORAGE', label: 'Farm Storage' },
  { value: 'OTHER', label: 'Other' },
];
const UNITS = ['KG', 'QUINTAL', 'TONNE', 'BAG', 'CRATE', 'LITRE', 'UNIT'];

function formatQualityGrade(value) {
  if (!value) return '—';
  const map = {
    GRADE_A: 'Grade A',
    GRADE_B: 'Grade B',
    GRADE_C: 'Grade C',
    OTHER: 'Other',
  };
  const key = String(value).trim().toUpperCase();
  return (
    map[key] ||
    String(value)
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function formatStorageType(value) {
  if (!value) return '—';
  const matched = STORAGE_TYPES.find(
    (s) => s.value.toLowerCase() === String(value).trim().toLowerCase()
  );
  if (matched) return matched.label;
  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
const HARVEST_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED'];
const UPDATE_STATUSES = ['APPROVED', 'REJECTED'];

const STATUS_STYLES = {
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-600',
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-300 bg-slate-100 text-slate-700',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  cultivation_id: '',
  harvest_date: todayIso(),
  harvested_quantity: '',
  marketable_quantity: '',
  damaged_quantity: '',
  rejected_quantity: '',
  unit: 'KG',
  quality_grade: '',
  moisture_percentage: '',
  storage_type: '',
  storage_location: '',
  storage_remarks: '',
  remarks: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
}

function toOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function extractFarmersList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.farmers)) return data.farmers;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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
  const key = String(status || 'DRAFT').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.DRAFT;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase whitespace-nowrap ${cls}`}>
      {key}
    </span>
  );
}

function ModalShell({ title, subtitle, onClose, maxWidth = 'max-w-3xl', children }) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} max-h-[90vh] overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl flex flex-col`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-teal-100 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] px-6 py-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-white/80 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto p-6">{children}</div>
      </section>
    </div>
  );
}

function HarvestFormFields({ form, setForm, cultivations, isEdit = false }) {
  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <label className="grid gap-1.5 text-xs font-bold text-slate-700 lg:col-span-2">
        Cultivation *
        <select
          required
          disabled={isEdit}
          value={form.cultivation_id}
          onChange={(e) => update('cultivation_id', e.target.value)}
          className={INPUT_CLASS}
        >
          <option value="">Select cultivation...</option>
          {cultivations.map((c) => (
            <option key={c.id} value={c.id}>
              {[c.cultivation_code || `ID-${c.id}`, c.season, c.financial_year].filter(Boolean).join(' • ')}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Harvest Date *
        <input
          type="date"
          required
          value={form.harvest_date}
          onChange={(e) => update('harvest_date', e.target.value)}
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Harvested Quantity *
        <input
          type="number"
          step="0.01"
          min="0.01"
          required
          value={form.harvested_quantity}
          onChange={(e) => update('harvested_quantity', e.target.value)}
          placeholder="e.g. 500"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Unit
        <select value={form.unit} onChange={(e) => update('unit', e.target.value)} className={INPUT_CLASS}>
          {UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Quality Grade *
        <select
          required
          value={form.quality_grade}
          onChange={(e) => update('quality_grade', e.target.value)}
          className={INPUT_CLASS}
        >
          <option value="" disabled>Please select quality grade</option>
          {QUALITY_GRADES.map((g) => (
            <option key={g} value={g}>{formatQualityGrade(g)}</option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Marketable Quantity
        <input
          type="number"
          step="0.01"
          min="0"
          value={form.marketable_quantity}
          onChange={(e) => update('marketable_quantity', e.target.value)}
          placeholder="e.g. 450"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Damaged Quantity
        <input
          type="number"
          step="0.01"
          min="0"
          value={form.damaged_quantity}
          onChange={(e) => update('damaged_quantity', e.target.value)}
          placeholder="e.g. 20"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Rejected Quantity
        <input
          type="number"
          step="0.01"
          min="0"
          value={form.rejected_quantity}
          onChange={(e) => update('rejected_quantity', e.target.value)}
          placeholder="e.g. 10"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Moisture (%)
        <input
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={form.moisture_percentage}
          onChange={(e) => update('moisture_percentage', e.target.value)}
          placeholder="e.g. 12.5"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Storage Type
        <select
          value={form.storage_type}
          onChange={(e) => update('storage_type', e.target.value)}
          className={INPUT_CLASS}
        >
          <option value="">Please select storage type</option>
          {form.storage_type &&
            !STORAGE_TYPES.some(
              (s) => s.value.toLowerCase() === String(form.storage_type).trim().toLowerCase()
            ) && (
              <option value={form.storage_type}>{formatStorageType(form.storage_type)}</option>
            )}
          {STORAGE_TYPES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        Storage Location *
        <input
          type="text"
          required
          maxLength={250}
          value={form.storage_location}
          onChange={(e) => update('storage_location', e.target.value)}
          placeholder="e.g. Kozhikode Warehouse"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
        Storage Remarks
        <textarea
          rows={2}
          value={form.storage_remarks}
          onChange={(e) => update('storage_remarks', e.target.value)}
          placeholder="e.g. Stored in ventilated dry bags"
          className={INPUT_CLASS}
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
        Remarks
        <textarea
          rows={2}
          value={form.remarks}
          onChange={(e) => update('remarks', e.target.value)}
          placeholder="e.g. First seasonal harvest batch"
          className={INPUT_CLASS}
        />
      </label>
    </div>
  );
}

export default function AgricultureHarvestsPage() {
  const user = useMemo(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('superadmin_user') || 'null') ||
        JSON.parse(localStorage.getItem('user') || '{}')
      );
    } catch {
      return {};
    }
  }, []);

  const [harvests, setHarvests] = useState([]);
  const [cultivations, setCultivations] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [cultivationFilter, setCultivationFilter] = useState('');
  const [farmerFilter, setFarmerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 10;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editRecord, setEditRecord] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailModal, setDetailModal] = useState(null);
  const [confirmSubmitRecord, setConfirmSubmitRecord] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [nextStatus, setNextStatus] = useState('APPROVED');
  const [rejectionReason, setRejectionReason] = useState('');

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    const [cList, fList] = await Promise.all([
      listCultivations({ limit: 100 }).catch(() => []),
      listFarmers({ limit: 100 }).catch(() => []),
    ]);
    setCultivations(Array.isArray(cList) ? cList : []);
    setFarmers(extractFarmersList(fList));
  }, []);

  const loadHarvests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data;
      if (cultivationFilter && !farmerFilter && !statusFilter && !gradeFilter && skip === 0) {
        data = await getCultivationHarvests(cultivationFilter);
      } else if (farmerFilter && !cultivationFilter && !statusFilter && !gradeFilter && skip === 0) {
        data = await getFarmerHarvests(farmerFilter);
      } else {
        data = await listHarvests({
          cultivation_id: cultivationFilter || undefined,
          farmer_id: farmerFilter || undefined,
          status: statusFilter || undefined,
          quality_grade: gradeFilter || undefined,
          skip,
          limit,
        });
      }
      setHarvests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load harvests.');
    } finally {
      setLoading(false);
    }
  }, [cultivationFilter, farmerFilter, statusFilter, gradeFilter, skip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadHarvests();
  }, [loadHarvests]);

  const cultivationsById = useMemo(
    () => Object.fromEntries(cultivations.map((c) => [String(c.id), c])),
    [cultivations]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createHarvest({
        cultivation_id: Number(createForm.cultivation_id),
        harvest_date: createForm.harvest_date,
        harvested_quantity: Number(createForm.harvested_quantity),
        marketable_quantity: toOptionalNumber(createForm.marketable_quantity) ?? 0,
        damaged_quantity: toOptionalNumber(createForm.damaged_quantity) ?? 0,
        rejected_quantity: toOptionalNumber(createForm.rejected_quantity) ?? 0,
        unit: createForm.unit || 'KG',
        quality_grade: createForm.quality_grade,
        moisture_percentage: toOptionalNumber(createForm.moisture_percentage),
        storage_type: cleanString(createForm.storage_type),
        storage_location: cleanString(createForm.storage_location),
        storage_remarks: cleanString(createForm.storage_remarks),
        remarks: cleanString(createForm.remarks),
      });
      showToast('Harvest record created successfully.');
      setCreateOpen(false);
      setCreateForm({ ...EMPTY_FORM, harvest_date: todayIso() });
      await loadHarvests();
    } catch (err) {
      showToast(err.message || 'Failed to create harvest record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (h) => {
    setEditRecord(h);
    setEditForm({
      cultivation_id: h.cultivation_id ? String(h.cultivation_id) : '',
      harvest_date: h.harvest_date || '',
      harvested_quantity: h.harvested_quantity !== undefined && h.harvested_quantity !== null ? String(h.harvested_quantity) : '',
      marketable_quantity: h.marketable_quantity !== undefined && h.marketable_quantity !== null ? String(h.marketable_quantity) : '',
      damaged_quantity: h.damaged_quantity !== undefined && h.damaged_quantity !== null ? String(h.damaged_quantity) : '',
      rejected_quantity: h.rejected_quantity !== undefined && h.rejected_quantity !== null ? String(h.rejected_quantity) : '',
      unit: h.unit || 'KG',
      quality_grade: h.quality_grade || 'OTHER',
      moisture_percentage: h.moisture_percentage !== undefined && h.moisture_percentage !== null ? String(h.moisture_percentage) : '',
      storage_type: h.storage_type || '',
      storage_location: h.storage_location || '',
      storage_remarks: h.storage_remarks || '',
      remarks: h.remarks || '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      await updateHarvest(editRecord.id, {
        harvest_date: cleanString(editForm.harvest_date),
        harvested_quantity: toOptionalNumber(editForm.harvested_quantity),
        marketable_quantity: toOptionalNumber(editForm.marketable_quantity),
        damaged_quantity: toOptionalNumber(editForm.damaged_quantity),
        rejected_quantity: toOptionalNumber(editForm.rejected_quantity),
        unit: cleanString(editForm.unit),
        quality_grade: cleanString(editForm.quality_grade),
        moisture_percentage: toOptionalNumber(editForm.moisture_percentage),
        storage_type: cleanString(editForm.storage_type),
        storage_location: cleanString(editForm.storage_location),
        storage_remarks: cleanString(editForm.storage_remarks),
        remarks: cleanString(editForm.remarks),
      });
      showToast('Harvest record updated successfully.');
      setEditRecord(null);
      await loadHarvests();
    } catch (err) {
      showToast(err.message || 'Failed to update harvest record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (h) => {
    setDetailModal({ data: h, summary: null, loading: true, summaryLoading: Boolean(h.cultivation_id) });
    try {
      const [fresh, summary] = await Promise.all([
        getHarvestById(h.id).catch(() => h),
        h.cultivation_id ? getCultivationHarvestSummary(h.cultivation_id).catch(() => null) : Promise.resolve(null),
      ]);
      setDetailModal({ data: fresh || h, summary, loading: false, summaryLoading: false });
    } catch (err) {
      showToast(err.message || 'Failed to load harvest details.', 'error');
      setDetailModal({ data: h, summary: null, loading: false, summaryLoading: false });
    }
  };

  const handleConfirmSubmitHarvest = async () => {
    if (!confirmSubmitRecord) return;
    setSubmitting(true);
    try {
      const updated = await submitHarvest(confirmSubmitRecord.id);
      showToast('Harvest submitted for approval.');
      if (detailModal && detailModal.data?.id === confirmSubmitRecord.id) {
        setDetailModal((prev) => ({
          ...prev,
          data: updated || { ...prev.data, status: 'SUBMITTED' },
        }));
      }
      setConfirmSubmitRecord(null);
      await loadHarvests();
    } catch (err) {
      showToast(err.message || 'Failed to submit harvest.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusSave = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    try {
      const updated = await updateHarvestStatus(statusModal.id, {
        status: nextStatus,
        rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
      });
      showToast(`Harvest marked ${nextStatus}.`);
      if (detailModal && detailModal.data?.id === statusModal.id) {
        setDetailModal((prev) => ({
          ...prev,
          data: updated || {
            ...prev.data,
            status: nextStatus,
            rejection_reason: nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
          },
        }));
      }
      setStatusModal(null);
      setRejectionReason('');
      await loadHarvests();
    } catch (err) {
      showToast(err.message || 'Failed to update harvest status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const totalQty = harvests.reduce((acc, h) => acc + (Number(h.harvested_quantity) || 0), 0);
    const marketableQty = harvests.reduce((acc, h) => acc + (Number(h.marketable_quantity) || 0), 0);
    const approved = harvests.filter((h) => String(h.status || '').toUpperCase() === 'APPROVED').length;
    return { total: harvests.length, approved, totalQty, marketableQty };
  }, [harvests]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_harvests">
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed top-5 right-5 z-[120] flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
              toast.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{toast.message}</span>
          </div>
        )}

        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/90 px-3 py-1 text-xs font-bold text-teal-800">
              <Wheat className="h-3.5 w-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Harvest Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Record harvest yields, quality grading, storage details, submissions, and approvals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadHarvests()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Listed Harvests</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Approved</p>
            <p className="mt-1 text-2xl font-black text-emerald-800">{stats.approved}</p>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Harvested Qty</p>
            <p className="mt-1 text-2xl font-black text-teal-800">{stats.totalQty.toLocaleString('en-IN')}</p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">Marketable Qty</p>
            <p className="mt-1 text-2xl font-black text-sky-800">{stats.marketableQty.toLocaleString('en-IN')}</p>
          </div>
        </section>

        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
          <select
            value={cultivationFilter}
            onChange={(e) => {
              setSkip(0);
              setCultivationFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
          >
            <option value="">All Cultivations</option>
            {cultivations.map((c) => (
              <option key={c.id} value={c.id}>
                {[c.cultivation_code || `ID-${c.id}`, c.season, c.financial_year].filter(Boolean).join(' • ')}
              </option>
            ))}
          </select>

          <select
            value={farmerFilter}
            onChange={(e) => {
              setSkip(0);
              setFarmerFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
          >
            <option value="">All Farmers</option>
            {farmers.map((f) => (
              <option key={f.id} value={f.id}>
                {f.full_name || f.farmer_name || f.member_name || f.name || f.farmer_code || `Farmer #${f.id}`}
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
            {HARVEST_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => {
              setSkip(0);
              setGradeFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
          >
            <option value="">All Quality Grades</option>
            {QUALITY_GRADES.map((g) => (
              <option key={g} value={g}>{formatQualityGrade(g)}</option>
            ))}
          </select>

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Record Harvest</span>
            </button>
          </div>
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm border-collapse">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Code / ID</th>
                  <th className="px-4 py-3.5">Cultivation</th>
                  <th className="px-4 py-3.5">Harvest Date</th>
                  <th className="px-4 py-3.5">Harvested</th>
                  <th className="px-4 py-3.5">Marketable</th>
                  <th className="px-4 py-3.5">Grade</th>
                  <th className="px-4 py-3.5 text-center">Details</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" />
                      Loading harvests...
                    </td>
                  </tr>
                ) : harvests.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      No harvest records found. Click <strong>Record Harvest</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  harvests.map((h) => {
                    const cult = cultivationsById[String(h.cultivation_id)];
                    return (
                      <tr key={h.id} className="hover:bg-teal-50/20">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700">
                          {h.harvest_code || `#${h.id}`}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-teal-800">
                          {cult?.cultivation_code || `Cultivation #${h.cultivation_id}`}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(h.harvest_date)}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                          {h.harvested_quantity} {h.unit || 'KG'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {h.marketable_quantity ?? 0} {h.unit || 'KG'}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-bold text-slate-700">
                          {formatQualityGrade(h.quality_grade)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => void openDetail(h)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={h.status} />
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => openEdit(h)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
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
              Showing {harvests.length} record{harvests.length === 1 ? '' : 's'} (offset {skip})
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
                disabled={harvests.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {createOpen && (
        <ModalShell title="Record Harvest" subtitle="Enter harvest yield, quality grade, and storage details." onClose={() => !submitting && setCreateOpen(false)}>
          <form onSubmit={handleCreate} className="space-y-4">
            <HarvestFormFields form={createForm} setForm={setCreateForm} cultivations={cultivations} />
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Harvest</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {editRecord && (
        <ModalShell title={`Edit Harvest • ${editRecord.harvest_code || `#${editRecord.id}`}`} subtitle="Update harvest quantities, quality grade, or storage details." onClose={() => !submitting && setEditRecord(null)}>
          <form onSubmit={handleEdit} className="space-y-4">
            <HarvestFormFields form={editForm} setForm={setEditForm} cultivations={cultivations} isEdit />
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setEditRecord(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Harvest</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {detailModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Harvest Management
                </p>
                <h2 className="text-lg font-black text-slate-900">
                  {detailModal.data?.harvest_code || `Harvest #${detailModal.data?.id}`}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={detailModal.data?.status} />
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {detailModal.loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-600" />
                Loading harvest details...
              </div>
            ) : (
              <div className="space-y-5 overflow-y-auto p-6">
                <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                    Harvest Summary
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      [
                        'Cultivation',
                        cultivationsById[String(detailModal.data?.cultivation_id)]?.cultivation_code ||
                          `Cultivation #${detailModal.data?.cultivation_id}`,
                        true,
                      ],
                      ['Harvest Date', formatDate(detailModal.data?.harvest_date), true],
                      [
                        'Quality Grade',
                        formatQualityGrade(detailModal.data?.quality_grade),
                        false,
                      ],
                      [
                        'Harvested Qty',
                        `${detailModal.data?.harvested_quantity ?? '—'} ${detailModal.data?.unit ?? ''}`.trim(),
                        false,
                      ],
                      [
                        'Marketable Qty',
                        `${detailModal.data?.marketable_quantity ?? 0} ${detailModal.data?.unit ?? ''}`.trim(),
                        false,
                      ],
                      [
                        'Damaged Qty',
                        `${detailModal.data?.damaged_quantity ?? 0} ${detailModal.data?.unit ?? ''}`.trim(),
                        false,
                      ],
                      [
                        'Rejected Qty',
                        `${detailModal.data?.rejected_quantity ?? 0} ${detailModal.data?.unit ?? ''}`.trim(),
                        false,
                      ],
                      ['Moisture (%)', detailModal.data?.moisture_percentage, false],
                      ['Storage Type', formatStorageType(detailModal.data?.storage_type), false],
                      ['Storage Location', detailModal.data?.storage_location, false],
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
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-800">
                    Storage Notes &amp; Approval Details
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Status', detailModal.data?.status, false, false],
                      ['Created At', formatDateTime(detailModal.data?.created_at), false, false],
                      ['Approved At', formatDateTime(detailModal.data?.approved_at), false, false],
                      ['Storage Remarks', detailModal.data?.storage_remarks, false, true],
                      ['Remarks', detailModal.data?.remarks, false, true],
                      ...(detailModal.data?.rejection_reason
                        ? [['Rejection Reason', detailModal.data.rejection_reason, false, true]]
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

                {detailModal.summary && Object.keys(detailModal.summary).length > 0 && (
                  <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Cultivation Harvest Summary
                    </h3>
                    <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      {Object.entries(detailModal.summary)
                        .filter(([key]) => key !== 'cultivation_id')
                        .map(([key, value]) => (
                          <div key={key} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/80">
                              {key.replace(/_/g, ' ')}
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-slate-900 break-words">
                              {value !== null && value !== undefined && typeof value !== 'object'
                                ? String(value)
                                : value
                                ? JSON.stringify(value)
                                : '—'}
                            </dd>
                          </div>
                        ))}
                    </dl>
                  </div>
                )}
              </div>
            )}

            {!detailModal.loading && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                <p className="text-xs text-slate-500">
                  Current status: <span className="font-bold">{detailModal.data?.status}</span>
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  {String(detailModal.data?.status || 'DRAFT').toUpperCase() === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmSubmitRecord(detailModal.data)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Submit Harvest</span>
                    </button>
                  )}
                  {!['APPROVED', 'REJECTED'].includes(
                    String(detailModal.data?.status || '').toUpperCase()
                  ) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusModal(detailModal.data);
                        setNextStatus('APPROVED');
                        setRejectionReason(detailModal.data?.rejection_reason || '');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Update Status</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmSubmitRecord && (
        <ModalShell
          title="Confirm Submit Harvest"
          onClose={() => !submitting && setConfirmSubmitRecord(null)}
          maxWidth="max-w-md"
        >
          <p className="text-sm text-slate-600">
            Are you sure you want to submit harvest{' '}
            <span className="font-mono font-bold text-slate-900">
              {confirmSubmitRecord.harvest_code || `#${confirmSubmitRecord.id}`}
            </span>{' '}
            for approval?
          </p>
          <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmSubmitRecord(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmSubmitHarvest()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Confirm Submit</span>
            </button>
          </div>
        </ModalShell>
      )}

      {statusModal && (
        <ModalShell title="Update Harvest Status" onClose={() => !submitting && setStatusModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleStatusSave} className="space-y-4">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Status *
              <select required value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className={INPUT_CLASS}>
                {UPDATE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'APPROVED' ? 'Approved' : 'Rejected'}
                  </option>
                ))}
              </select>
            </label>
            {nextStatus === 'REJECTED' && (
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Rejection Reason
                <textarea rows={3} value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Enter rejection reason" className={INPUT_CLASS} />
              </label>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setStatusModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Status</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </DashboardLayout>
  );
}
