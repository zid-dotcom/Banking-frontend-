import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createCultivation,
  getCropCultivations,
  getCultivationById,
  getFarmerCultivations,
  getLandCultivations,
  listCultivations,
  submitCultivation,
  updateCultivation,
  updateCultivationStatus,
} from '../../services/agricultureCultivationService';
import { listCrops } from '../../services/agricultureCropService';
import { listFarmers } from '../../services/agricultureFarmerService';
import { listLand } from '../../services/agricultureLandService';

const SEASON_OPTIONS = ['KHARIF', 'RABI', 'SUMMER'];

const AREA_UNITS = [
  { label: 'Acres', value: 'ACRE' },
  { label: 'Hectares', value: 'HECTARE' },
  { label: 'Cents', value: 'CENT' },
];

const YIELD_UNITS = ['KG', 'QUINTAL', 'TON'];

const STATUS_OPTIONS = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'IN_PROGRESS',
  'HARVESTED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
];

const STATUS_STYLES = {
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-700',
  SUBMITTED: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  IN_PROGRESS: 'border-sky-200 bg-sky-50 text-sky-700',
  HARVESTED: 'border-teal-200 bg-teal-50 text-teal-700',
  COMPLETED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-200 bg-slate-100 text-slate-500',
};

const EMPTY_FORM = {
  farmer_id: '',
  land_id: '',
  crop_id: '',
  season: 'KHARIF',
  financial_year: '2025-26',
  start_date: '',
  expected_harvest_date: '',
  actual_harvest_date: '',
  cultivated_area: '',
  area_unit: 'ACRE',
  expected_yield: '',
  actual_yield: '',
  yield_unit: 'KG',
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
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${cls}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}

function CultivationFormFields({
  form,
  setForm,
  farmers,
  lands,
  crops,
  isEdit = false,
}) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const filteredLands = useMemo(() => {
    if (!form.farmer_id) return lands;
    return lands.filter(
      (l) => String(l.farmer_id ?? l.farmer?.id ?? '') === String(form.farmer_id)
    );
  }, [lands, form.farmer_id]);

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Farmer, Land &amp; Crop
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Farmer *
            <select
              required
              disabled={isEdit}
              value={form.farmer_id}
              onChange={(e) => {
                const nextFarmerId = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  farmer_id: nextFarmerId,
                  land_id: '',
                }));
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
            >
              <option value="">Select farmer...</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {[f.bank_account_holder_name, f.farmer_code || `ID-${f.id}`]
                    .filter(Boolean)
                    .join(' • ')}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Land *
            <select
              required
              disabled={isEdit}
              value={form.land_id}
              onChange={(e) => updateField('land_id', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
            >
              <option value="">
                {form.farmer_id && filteredLands.length === 0
                  ? 'No land registered for this farmer'
                  : 'Select land...'}
              </option>
              {filteredLands.map((l) => (
                <option key={l.id} value={l.id}>
                  {[l.village, l.survey_number || `Land #${l.id}`].filter(Boolean).join(' • ')}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Crop *
            <select
              required
              disabled={isEdit}
              value={form.crop_id}
              onChange={(e) => updateField('crop_id', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
            >
              <option value="">Select crop...</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {[c.crop_name, c.crop_code].filter(Boolean).join(' • ')}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Season &amp; Schedule
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Season *
            <select
              required
              value={form.season}
              onChange={(e) => updateField('season', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {SEASON_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Financial Year
            <input
              type="text"
              maxLength={20}
              placeholder="e.g. 2025-26"
              value={form.financial_year}
              onChange={(e) => updateField('financial_year', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Start Date *
            <input
              type="date"
              required
              value={form.start_date}
              onChange={(e) => updateField('start_date', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Expected Harvest Date
            <input
              type="date"
              value={form.expected_harvest_date}
              onChange={(e) => updateField('expected_harvest_date', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Area &amp; Yield Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Cultivated Area *
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="e.g. 1.5"
              value={form.cultivated_area}
              onChange={(e) => updateField('cultivated_area', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Area Unit
            <select
              value={form.area_unit}
              onChange={(e) => updateField('area_unit', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {AREA_UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Expected Yield
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g. 1200"
              value={form.expected_yield}
              onChange={(e) => updateField('expected_yield', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-bold text-slate-700">
            Yield Unit
            <select
              value={form.yield_unit}
              onChange={(e) => updateField('yield_unit', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {YIELD_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>

          {isEdit && (
            <>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Actual Harvest Date
                <input
                  type="date"
                  value={form.actual_harvest_date}
                  onChange={(e) => updateField('actual_harvest_date', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Actual Yield ({form.yield_unit || 'KG'})
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 1150"
                  value={form.actual_yield}
                  onChange={(e) => updateField('actual_yield', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <div>
        <label className="grid gap-1.5 text-xs font-bold text-slate-700">
          Remarks
          <textarea
            rows={2}
            placeholder="Optional cultivation notes..."
            value={form.remarks}
            onChange={(e) => updateField('remarks', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>
      </div>
    </div>
  );
}

export default function AgricultureCultivationsPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [cultivations, setCultivations] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [lands, setLands] = useState([]);
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [farmerFilter, setFarmerFilter] = useState('');
  const [landFilter, setLandFilter] = useState('');
  const [cropFilter, setCropFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editCultivation, setEditCultivation] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailCultivation, setDetailCultivation] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusModal, setStatusModal] = useState(null);
  const [submitConfirm, setSubmitConfirm] = useState(null);
  const [nextStatus, setNextStatus] = useState('APPROVED');
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    try {
      const [fList, lList, cList] = await Promise.all([
        listFarmers({ limit: 200 }).catch(() => []),
        listLand({ limit: 200 }).catch(() => []),
        listCrops({ limit: 200 }).catch(() => []),
      ]);
      setFarmers(Array.isArray(fList) ? fList : []);
      setLands(Array.isArray(lList) ? lList : []);
      setCrops(Array.isArray(cList) ? cList : []);
    } catch {
      // ignore lookup fallback errors
    }
  }, []);

  const loadCultivations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data = [];
      const hasSearchOrStatus = Boolean(searchTerm.trim() || statusFilter);
      if (farmerFilter && !landFilter && !cropFilter && !hasSearchOrStatus && skip === 0) {
        data = await getFarmerCultivations(farmerFilter);
      } else if (landFilter && !farmerFilter && !cropFilter && !hasSearchOrStatus && skip === 0) {
        data = await getLandCultivations(landFilter);
      } else if (cropFilter && !farmerFilter && !landFilter && !hasSearchOrStatus && skip === 0) {
        data = await getCropCultivations(cropFilter);
      } else {
        data = await listCultivations({
          farmer_id: farmerFilter || undefined,
          land_id: landFilter || undefined,
          crop_id: cropFilter || undefined,
          status: statusFilter || undefined,
          search: searchTerm.trim() || undefined,
          skip,
          limit,
        });
      }
      setCultivations(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load cultivations.');
    } finally {
      setLoading(false);
    }
  }, [farmerFilter, landFilter, cropFilter, statusFilter, searchTerm, skip]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadCultivations();
  }, [loadCultivations]);

  const farmersById = useMemo(() => {
    const map = {};
    farmers.forEach((f) => {
      map[f.id] = f;
    });
    return map;
  }, [farmers]);

  const landsById = useMemo(() => {
    const map = {};
    lands.forEach((l) => {
      map[l.id] = l;
    });
    return map;
  }, [lands]);

  const cropsById = useMemo(() => {
    const map = {};
    crops.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [crops]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const seasonVal = String(createForm.season || '').trim();
    if (!seasonVal || seasonVal === 'Other') {
      showToast('Please enter a valid cultivation season.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createCultivation({
        farmer_id: Number(createForm.farmer_id),
        land_id: Number(createForm.land_id),
        crop_id: Number(createForm.crop_id),
        season: seasonVal,
        financial_year: cleanString(createForm.financial_year),
        start_date: createForm.start_date,
        expected_harvest_date: cleanString(createForm.expected_harvest_date),
        cultivated_area: Number(createForm.cultivated_area),
        area_unit: createForm.area_unit || 'ACRE',
        expected_yield: toOptionalNumber(createForm.expected_yield),
        yield_unit: createForm.yield_unit || 'KG',
        remarks: cleanString(createForm.remarks),
      });
      showToast('Cultivation record created successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadCultivations();
    } catch (err) {
      showToast(err.message || 'Failed to create cultivation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (item) => {
    setEditCultivation(item);
    setEditForm({
      farmer_id: item.farmer_id ? String(item.farmer_id) : '',
      land_id: item.land_id ? String(item.land_id) : '',
      crop_id: item.crop_id ? String(item.crop_id) : '',
      season: item.season || 'KHARIF',
      financial_year: item.financial_year || '',
      start_date: item.start_date || '',
      expected_harvest_date: item.expected_harvest_date || '',
      actual_harvest_date: item.actual_harvest_date || '',
      cultivated_area:
        item.cultivated_area !== null && item.cultivated_area !== undefined
          ? String(item.cultivated_area)
          : '',
      area_unit: item.area_unit || 'ACRE',
      expected_yield:
        item.expected_yield !== null && item.expected_yield !== undefined
          ? String(item.expected_yield)
          : '',
      actual_yield:
        item.actual_yield !== null && item.actual_yield !== undefined
          ? String(item.actual_yield)
          : '',
      yield_unit: item.yield_unit || 'KG',
      remarks: item.remarks || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editCultivation) return;
    const seasonVal = String(editForm.season || '').trim();
    if (!seasonVal || seasonVal === 'Other') {
      showToast('Please enter a valid cultivation season.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updateCultivation(editCultivation.id, {
        season: seasonVal,
        financial_year: cleanString(editForm.financial_year),
        start_date: cleanString(editForm.start_date),
        expected_harvest_date: cleanString(editForm.expected_harvest_date),
        actual_harvest_date: cleanString(editForm.actual_harvest_date),
        cultivated_area: toOptionalNumber(editForm.cultivated_area),
        area_unit: cleanString(editForm.area_unit),
        expected_yield: toOptionalNumber(editForm.expected_yield),
        actual_yield: toOptionalNumber(editForm.actual_yield),
        yield_unit: cleanString(editForm.yield_unit),
        remarks: cleanString(editForm.remarks),
      });
      showToast('Cultivation updated successfully.', 'success');
      setEditCultivation(null);
      await loadCultivations();
    } catch (err) {
      showToast(err.message || 'Failed to update cultivation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (item) => {
    setDetailCultivation(item);
    setDetailLoading(true);
    try {
      const fresh = await getCultivationById(item.id);
      if (fresh) setDetailCultivation(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest cultivation details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSubmitCultivation = async (item) => {
    setSubmitting(true);
    try {
      const updated = await submitCultivation(item.id);
      showToast('Cultivation submitted for approval.', 'success');
      if (detailCultivation && detailCultivation.id === item.id) {
        setDetailCultivation(updated || { ...detailCultivation, status: 'SUBMITTED' });
      }
      setSubmitConfirm(null);
      await loadCultivations();
    } catch (err) {
      showToast(err.message || 'Failed to submit cultivation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    try {
      const updated = await updateCultivationStatus(statusModal.id, {
        status: nextStatus,
        rejection_reason:
          nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
      });
      showToast(`Cultivation status updated to ${nextStatus}.`, 'success');
      if (detailCultivation && detailCultivation.id === statusModal.id) {
        setDetailCultivation(
          updated || {
            ...detailCultivation,
            status: nextStatus,
            rejection_reason:
              nextStatus === 'REJECTED' ? cleanString(rejectionReason) : null,
          }
        );
      }
      setStatusModal(null);
      setRejectionReason('');
      await loadCultivations();
    } catch (err) {
      showToast(err.message || 'Failed to update cultivation status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const submitted = cultivations.filter((c) =>
      ['DRAFT', 'SUBMITTED'].includes(String(c.status || '').toUpperCase())
    ).length;
    const active = cultivations.filter((c) =>
      ['APPROVED', 'IN_PROGRESS', 'HARVESTED', 'COMPLETED'].includes(
        String(c.status || '').toUpperCase()
      )
    ).length;
    return { total: cultivations.length, submitted, active };
  }, [cultivations]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_cultivations">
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
              <ClipboardList className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Cultivation Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Register farmer cultivations, monitor seasons and yields, and manage approvals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadCultivations()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Stats */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Listed Cultivations
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Draft / Submitted
            </p>
            <p className="mt-1 text-2xl font-black text-amber-700">{stats.submitted}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Approved &amp; Active
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{stats.active}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search cultivation code, season, remarks..."
                value={searchTerm}
                onChange={(e) => {
                  setSkip(0);
                  setSearchTerm(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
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
                  {[f.bank_account_holder_name, f.farmer_code || `ID-${f.id}`]
                    .filter(Boolean)
                    .join(' • ')}
                </option>
              ))}
            </select>
            <select
              value={landFilter}
              onChange={(e) => {
                setSkip(0);
                setLandFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Lands</option>
              {lands.map((l) => (
                <option key={l.id} value={l.id}>
                  {[l.village, l.survey_number || `Land #${l.id}`].filter(Boolean).join(' • ')}
                </option>
              ))}
            </select>
            <select
              value={cropFilter}
              onChange={(e) => {
                setSkip(0);
                setCropFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Crops</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.crop_name}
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
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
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
              <span>Add Cultivation</span>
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
            <table className="w-full min-w-[74rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Farmer</th>
                  <th className="py-3.5 px-4">Farmer Code</th>
                  <th className="py-3.5 px-4">Land</th>
                  <th className="py-3.5 px-4">Survey No.</th>
                  <th className="py-3.5 px-4">Crop</th>
                  <th className="py-3.5 px-4">Season</th>
                  <th className="py-3.5 px-4">Financial Year</th>
                  <th className="py-3.5 px-4">Cultivated Area</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="12" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading cultivations...
                    </td>
                  </tr>
                ) : cultivations.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="py-12 text-center text-slate-500">
                      No cultivation records found.
                    </td>
                  </tr>
                ) : (
                  cultivations.map((item) => {
                    const farmer = farmersById[item.farmer_id];
                    const land = landsById[item.land_id];
                    const crop = cropsById[item.crop_id];
                    return (
                      <tr key={item.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {item.cultivation_code || `ID-${item.id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {farmer ? farmer.bank_account_holder_name || '—' : `Farmer #${item.farmer_id}`}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700">
                          {farmer ? farmer.farmer_code || `ID-${farmer.id}` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {land ? land.village || '—' : `Land #${item.land_id}`}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700">
                          {land ? land.survey_number || `Land #${land.id}` : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {crop ? crop.crop_name : `Crop #${item.crop_id}`}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {item.season || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {item.financial_year || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {item.cultivated_area !== null && item.cultivated_area !== undefined
                            ? `${item.cultivated_area} ${item.area_unit || 'ACRE'}`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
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

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing {cultivations.length} record{cultivations.length === 1 ? '' : 's'} (offset{' '}
              {skip})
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
                disabled={cultivations.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Cultivation Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Add Cultivation Record</h2>
                  <p className="text-xs text-slate-500">
                    Register a new farmer cultivation plan.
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
                <CultivationFormFields
                  form={createForm}
                  setForm={setCreateForm}
                  farmers={farmers}
                  lands={lands}
                  crops={crops}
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
                    {submitting ? 'Saving...' : 'Create Cultivation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Cultivation Modal */}
        {editCultivation && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Cultivation • {editCultivation.cultivation_code || `ID-${editCultivation.id}`}
                  </h2>
                  <p className="text-xs text-slate-500">Update cultivation schedule and yields.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditCultivation(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <CultivationFormFields
                  form={editForm}
                  setForm={setEditForm}
                  farmers={farmers}
                  lands={lands}
                  crops={crops}
                  isEdit
                />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditCultivation(null)}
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

        {/* View Cultivation Details Modal */}
        {detailCultivation && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Cultivation Record
                  </p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailCultivation.cultivation_code || `ID-${detailCultivation.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={detailCultivation.status} />
                  <button
                    type="button"
                    onClick={() => setDetailCultivation(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading cultivation details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Cultivation Overview
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Cultivation Code', detailCultivation.cultivation_code, true],
                        [
                          'Farmer',
                          farmersById[detailCultivation.farmer_id]
                            ? farmersById[detailCultivation.farmer_id].bank_account_holder_name || '—'
                            : `Farmer #${detailCultivation.farmer_id}`,
                        ],
                        [
                          'Farmer Code',
                          farmersById[detailCultivation.farmer_id]
                            ? farmersById[detailCultivation.farmer_id].farmer_code ||
                              `ID-${farmersById[detailCultivation.farmer_id].id}`
                            : null,
                          true,
                        ],
                        [
                          'Land',
                          landsById[detailCultivation.land_id]
                            ? [
                                landsById[detailCultivation.land_id].village,
                                landsById[detailCultivation.land_id].survey_number ||
                                  `Land #${landsById[detailCultivation.land_id].id}`,
                              ]
                                .filter(Boolean)
                                .join(' • ')
                            : `Land #${detailCultivation.land_id}`,
                        ],
                        [
                          'Crop',
                          cropsById[detailCultivation.crop_id]
                            ? cropsById[detailCultivation.crop_id].crop_name
                            : `Crop #${detailCultivation.crop_id}`,
                        ],
                        ['Season', detailCultivation.season],
                        ['Financial Year', detailCultivation.financial_year],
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
                      Schedule &amp; Yield
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Start Date', detailCultivation.start_date, true],
                        ['Expected Harvest Date', detailCultivation.expected_harvest_date, true],
                        ['Actual Harvest Date', detailCultivation.actual_harvest_date, true],
                        [
                          'Cultivated Area',
                          detailCultivation.cultivated_area !== null &&
                          detailCultivation.cultivated_area !== undefined
                            ? `${detailCultivation.cultivated_area} ${detailCultivation.area_unit || ''}`
                            : null,
                        ],
                        [
                          'Expected Yield',
                          detailCultivation.expected_yield !== null &&
                          detailCultivation.expected_yield !== undefined
                            ? `${detailCultivation.expected_yield} ${detailCultivation.yield_unit || ''}`
                            : null,
                        ],
                        [
                          'Actual Yield',
                          detailCultivation.actual_yield !== null &&
                          detailCultivation.actual_yield !== undefined
                            ? `${detailCultivation.actual_yield} ${detailCultivation.yield_unit || ''}`
                            : null,
                        ],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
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

                  <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-3">
                      Status, Remarks &amp; Timestamps
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Status', detailCultivation.status],
                        ['Approved At', formatDateTime(detailCultivation.approved_at)],
                        ['Created At', formatDateTime(detailCultivation.created_at)],
                        ['Remarks', detailCultivation.remarks, true],
                        ...(detailCultivation.rejection_reason
                          ? [['Rejection Reason', detailCultivation.rejection_reason, true]]
                          : []),
                      ].map(([label, val, fullWidth]) => (
                        <div
                          key={label}
                          className={`rounded-xl border border-amber-100 bg-amber-50/40 p-3 ${
                            fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
                          }`}
                        >
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-amber-700/80">
                            {label}
                          </dt>
                          <dd className="mt-1 text-sm font-semibold text-slate-900 break-words">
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
                    Current status: <span className="font-bold">{detailCultivation.status}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailCultivation(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close
                    </button>
                    {String(detailCultivation.status || '').toUpperCase() === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setSubmitConfirm(detailCultivation)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Submit Cultivation
                      </button>
                    )}
                    {!['DRAFT', 'APPROVED', 'REJECTED'].includes(
                      String(detailCultivation.status || '').toUpperCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModal(detailCultivation);
                          setNextStatus(
                            String(detailCultivation.status || '').toUpperCase() === 'REJECTED'
                              ? 'REJECTED'
                              : 'APPROVED'
                          );
                          setRejectionReason(detailCultivation.rejection_reason || '');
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

        {/* Submit Cultivation Confirmation Modal */}
        {submitConfirm && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Confirm Submission</h2>
                  <p className="text-xs text-slate-500">
                    {submitConfirm.cultivation_code || `ID-${submitConfirm.id}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmitConfirm(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-4 text-sm text-slate-600">
                Are you sure you want to submit cultivation{' '}
                <span className="font-bold text-slate-900">
                  {submitConfirm.cultivation_code || `ID-${submitConfirm.id}`}
                </span>{' '}
                for approval?
              </p>
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSubmitConfirm(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitCultivation(submitConfirm)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Submitting...' : 'Confirm Submit'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Update Status Modal */}
        {statusModal && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Update Cultivation Status</h2>
                  <p className="text-xs text-slate-500">
                    {statusModal.cultivation_code || `ID-${statusModal.id}`}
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
