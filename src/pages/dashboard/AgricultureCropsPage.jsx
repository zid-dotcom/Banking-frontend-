import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createCrop,
  deactivateCrop,
  getCrop,
  listCrops,
  updateCrop,
  updateCropStatus,
} from '../../services/agricultureCropService';

const CROP_CATEGORIES = [
  'Cereals',
  'Pulses',
  'Oilseeds',
  'Vegetables',
  'Fruits',
  'Spices',
  'Plantation Crops',
  'Cash Crops',
  'Fodder',
  'Other',
];

const EMPTY_FORM = {
  crop_code: '',
  crop_name: '',
  crop_category: 'Cereals',
  duration_days: '',
  description: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
}

function toOptionalPositiveInt(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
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

function CropFormFields({ form, setForm }) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const presetCategories = CROP_CATEGORIES.filter((c) => c !== 'Other');
  const isCustomCategory = !presetCategories.includes(form.crop_category);
  const selectValue = isCustomCategory ? 'Other' : form.crop_category;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Crop Code *
          <input
            type="text"
            required
            minLength={2}
            maxLength={30}
            placeholder="e.g. CRP-PADDY-01"
            value={form.crop_code}
            onChange={(e) => updateField('crop_code', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>
        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Crop Name *
          <input
            type="text"
            required
            minLength={2}
            maxLength={150}
            placeholder="e.g. Paddy (Jyothi)"
            value={form.crop_name}
            onChange={(e) => updateField('crop_name', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Crop Category *
          {isCustomCategory ? (
            <div className="flex gap-2">
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="Enter custom category..."
                value={form.crop_category === 'Other' ? '' : form.crop_category}
                onChange={(e) => updateField('crop_category', e.target.value || 'Other')}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => updateField('crop_category', 'Cereals')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                List
              </button>
            </div>
          ) : (
            <select
              required
              value={selectValue}
              onChange={(e) => {
                const val = e.target.value;
                updateField('crop_category', val === 'Other' ? 'Other' : val);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {CROP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </label>

        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Duration (Days)
          <input
            type="number"
            min="1"
            step="1"
            placeholder="e.g. 120"
            value={form.duration_days}
            onChange={(e) => updateField('duration_days', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>
      </div>

      <label className="grid gap-1 text-xs font-bold text-slate-700">
        Description
        <textarea
          rows={3}
          maxLength={500}
          placeholder="e.g. Short-duration high-yield paddy variety suitable for wetland cultivation."
          value={form.description}
          onChange={(e) => updateField('description', e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
        />
      </label>
    </div>
  );
}

export default function AgricultureCropsPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [skip, setSkip] = useState(0);
  const limit = 25;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editCrop, setEditCrop] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailCrop, setDetailCrop] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadCrops = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listCrops({
        search: searchTerm.trim() || undefined,
        category: categoryFilter.trim() || undefined,
        is_active:
          statusFilter === 'active'
            ? true
            : statusFilter === 'inactive'
            ? false
            : undefined,
        skip,
        limit,
      });
      setCrops(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load crops.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, categoryFilter, statusFilter, skip]);

  useEffect(() => {
    void loadCrops();
  }, [loadCrops]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const categoryValue = String(createForm.crop_category || '').trim();
    if (!categoryValue || categoryValue === 'Other') {
      showToast('Please enter a valid crop category.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createCrop({
        crop_code: String(createForm.crop_code || '').trim(),
        crop_name: String(createForm.crop_name || '').trim(),
        crop_category: categoryValue,
        description: cleanString(createForm.description),
        duration_days: toOptionalPositiveInt(createForm.duration_days),
      });
      showToast('Crop created successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadCrops();
    } catch (err) {
      showToast(err.message || 'Failed to create crop.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (crop) => {
    setEditCrop(crop);
    setEditForm({
      crop_code: crop.crop_code || '',
      crop_name: crop.crop_name || '',
      crop_category: crop.crop_category || 'Cereals',
      duration_days:
        crop.duration_days !== null && crop.duration_days !== undefined
          ? String(crop.duration_days)
          : '',
      description: crop.description || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editCrop) return;
    const categoryValue = String(editForm.crop_category || '').trim();
    if (!categoryValue || categoryValue === 'Other') {
      showToast('Please enter a valid crop category.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updateCrop(editCrop.id, {
        crop_code: cleanString(editForm.crop_code),
        crop_name: cleanString(editForm.crop_name),
        crop_category: categoryValue,
        description: cleanString(editForm.description),
        duration_days: toOptionalPositiveInt(editForm.duration_days),
      });
      showToast('Crop updated successfully.', 'success');
      setEditCrop(null);
      await loadCrops();
    } catch (err) {
      showToast(err.message || 'Failed to update crop.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (crop) => {
    const nextActive = crop.is_active === false;
    setTogglingId(crop.id);
    try {
      await updateCropStatus(crop.id, nextActive);
      showToast(
        `Crop ${crop.crop_code || crop.crop_name} ${nextActive ? 'activated' : 'deactivated'}.`,
        'success'
      );
      await loadCrops();
    } catch (err) {
      showToast(err.message || 'Failed to update crop status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeactivateFromModal = async (crop) => {
    setSubmitting(true);
    try {
      await deactivateCrop(crop.id);
      showToast(`Crop ${crop.crop_code || crop.crop_name} deactivated.`, 'success');
      setDetailCrop((prev) => (prev ? { ...prev, is_active: false } : prev));
      await loadCrops();
    } catch (err) {
      showToast(err.message || 'Failed to deactivate crop.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (crop) => {
    setDetailCrop(crop);
    setDetailLoading(true);
    try {
      const fresh = await getCrop(crop.id);
      if (fresh) setDetailCrop(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest crop details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const stats = useMemo(() => {
    const active = crops.filter((c) => c.is_active !== false).length;
    const inactive = crops.filter((c) => c.is_active === false).length;
    return { total: crops.length, active, inactive };
  }, [crops]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_crops">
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
              <Sprout className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Crop Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Manage crop codes, crop names, categories, growth duration, and active status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadCrops()}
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
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Listed Crops</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Active Crops</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inactive Crops</p>
            <p className="mt-1 text-2xl font-black text-slate-700">{stats.inactive}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by crop code, name, or description..."
                value={searchTerm}
                onChange={(e) => {
                  setSkip(0);
                  setSearchTerm(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
            <input
              type="text"
              placeholder="Filter category (e.g. Cereals)"
              value={categoryFilter}
              onChange={(e) => {
                setSkip(0);
                setCategoryFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setSkip(0);
                setStatusFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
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
              <span>Add Crop</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Crops Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Crop Code</th>
                  <th className="py-3.5 px-4">Crop Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading crops...
                    </td>
                  </tr>
                ) : crops.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-500">
                      No crops found.
                    </td>
                  </tr>
                ) : (
                  crops.map((crop) => {
                    const isActive = crop.is_active !== false;
                    return (
                      <tr key={crop.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {crop.crop_code || `ID-${crop.id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {crop.crop_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {crop.crop_category || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {crop.duration_days ? `${crop.duration_days} days` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(crop)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={togglingId === crop.id}
                            onClick={() => void handleToggleStatus(crop)}
                            className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            title={isActive ? 'Click to deactivate' : 'Click to activate'}
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                isActive ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                  isActive ? 'translate-x-4.5' : 'translate-x-1'
                                }`}
                              />
                            </span>
                            <span
                              className={`text-xs font-bold ${
                                isActive ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </span>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openEditModal(crop)}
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
              Showing {crops.length} record{crops.length === 1 ? '' : 's'} (offset {skip})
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
                disabled={crops.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Crop Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Add New Crop</h2>
                  <p className="text-xs text-slate-500">Create a crop master record.</p>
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
                <CropFormFields form={createForm} setForm={setCreateForm} />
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
                    {submitting ? 'Saving...' : 'Create Crop'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Crop Modal */}
        {editCrop && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Crop • {editCrop.crop_code || `ID-${editCrop.id}`}
                  </h2>
                  <p className="text-xs text-slate-500">Update crop master details.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditCrop(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <CropFormFields form={editForm} setForm={setEditForm} />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditCrop(null)}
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

        {/* View Crop Details Modal */}
        {detailCrop && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Crop Record</p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailCrop.crop_name || detailCrop.crop_code || `ID-${detailCrop.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      detailCrop.is_active !== false
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {detailCrop.is_active !== false ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailCrop(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading crop details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Crop Overview
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {[
                        ['Crop Code', detailCrop.crop_code, true],
                        ['Crop Name', detailCrop.crop_name],
                        ['Category', detailCrop.crop_category],
                        [
                          'Duration',
                          detailCrop.duration_days ? `${detailCrop.duration_days} days` : null,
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
                      Description &amp; Timestamps
                    </h3>
                    <div className="space-y-3 text-xs">
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          Description
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {detailCrop.description || '—'}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            Created At
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900">
                            {formatDateTime(detailCrop.created_at)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            Updated At
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900">
                            {formatDateTime(detailCrop.updated_at)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!detailLoading && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                  <p className="text-xs text-slate-500">
                    {detailCrop.is_active !== false
                      ? 'This crop is currently active.'
                      : 'This crop is currently inactive.'}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailCrop(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close
                    </button>
                    {detailCrop.is_active !== false && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDeactivateFromModal(detailCrop)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Deactivate Crop
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
