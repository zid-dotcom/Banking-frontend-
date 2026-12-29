import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createAgricultureInput,
  deactivateAgricultureInput,
  getAgricultureInput,
  getInputMasterCategories,
  listAgricultureInputs,
  updateAgricultureInput,
} from '../../services/agricultureInputService';

const UNIT_OPTIONS = [
  'BAG',
  'HOUR',
  'KG',
  'LITRE',
  'NUMBER',
  'PACKET',
];

const EMPTY_FORM = {
  input_name: '',
  category_id: '',
  unit: 'KG',
  description: '',
  status: 'ACTIVE',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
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

function InputFormFields({ form, setForm, categories, isEdit = false }) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Input Name *
          <input
            type="text"
            required
            minLength={2}
            maxLength={150}
            placeholder="e.g. Urea Fertilizer 50kg"
            value={form.input_name}
            onChange={(e) => updateField('input_name', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          />
        </label>

        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Category *
          <select
            required
            value={form.category_id}
            onChange={(e) => updateField('category_id', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          >
            <option value="">Select category...</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.category_name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-bold text-slate-700">
          Unit *
          <select
            required
            value={form.unit}
            onChange={(e) => updateField('unit', e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
          >
            {UNIT_OPTIONS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </label>

        {isEdit && (
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Status
            <select
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </label>
        )}
      </div>

      <label className="grid gap-1 text-xs font-bold text-slate-700">
        Description
        <textarea
          rows={3}
          placeholder="e.g. Nitrogen-rich fertilizer suitable for paddy and vegetable crops."
          value={form.description}
          onChange={(e) => updateField('description', e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
        />
      </label>
    </div>
  );
}

export default function AgricultureInputsPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [inputs, setInputs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 25;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editInput, setEditInput] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailInput, setDetailInput] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const data = await getInputMasterCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch {
      setCategories([]);
    }
  }, []);

  const loadInputs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAgricultureInputs({
        search: searchTerm.trim() || undefined,
        category_id: categoryFilter || undefined,
        unit: unitFilter || undefined,
        status: statusFilter || undefined,
        skip,
        limit,
      });
      setInputs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load agriculture inputs.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, categoryFilter, unitFilter, statusFilter, skip]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadInputs();
  }, [loadInputs]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const unitValue = String(createForm.unit || '').trim();
    if (!unitValue || unitValue === 'Other') {
      showToast('Please enter a valid measurement unit.', 'error');
      return;
    }
    if (!createForm.category_id) {
      showToast('Please select a category.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createAgricultureInput({
        input_name: String(createForm.input_name || '').trim(),
        category_id: Number(createForm.category_id),
        unit: unitValue,
        description: cleanString(createForm.description),
      });
      showToast('Agriculture input created successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadInputs();
    } catch (err) {
      showToast(err.message || 'Failed to create agriculture input.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (item) => {
    setEditInput(item);
    setEditForm({
      input_name: item.input_name || '',
      category_id: item.category_id ? String(item.category_id) : '',
      unit: item.unit || 'KG',
      description: item.description || '',
      status: String(item.status || 'ACTIVE').toUpperCase(),
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editInput) return;
    const unitValue = String(editForm.unit || '').trim();
    if (!unitValue || unitValue === 'Other') {
      showToast('Please enter a valid measurement unit.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updateAgricultureInput(editInput.id, {
        input_name: cleanString(editForm.input_name),
        category_id: editForm.category_id ? Number(editForm.category_id) : null,
        unit: unitValue,
        description: cleanString(editForm.description),
        status: cleanString(editForm.status),
      });
      showToast('Agriculture input updated successfully.', 'success');
      setEditInput(null);
      await loadInputs();
    } catch (err) {
      showToast(err.message || 'Failed to update agriculture input.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const isActive = String(item.status || 'ACTIVE').toUpperCase() !== 'INACTIVE';
    setTogglingId(item.id);
    try {
      if (isActive) {
        await deactivateAgricultureInput(item.id);
        showToast(`Input "${item.input_name}" deactivated.`, 'success');
      } else {
        await updateAgricultureInput(item.id, { status: 'ACTIVE' });
        showToast(`Input "${item.input_name}" activated.`, 'success');
      }
      await loadInputs();
    } catch (err) {
      showToast(err.message || 'Failed to update input status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleViewDetails = async (item) => {
    setDetailInput(item);
    setDetailLoading(true);
    try {
      const fresh = await getAgricultureInput(item.id);
      if (fresh) setDetailInput(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest input details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const stats = useMemo(() => {
    const active = inputs.filter(
      (i) => String(i.status || 'ACTIVE').toUpperCase() !== 'INACTIVE'
    ).length;
    const inactive = inputs.filter(
      (i) => String(i.status || '').toUpperCase() === 'INACTIVE'
    ).length;
    return { total: inputs.length, active, inactive };
  }, [inputs]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_inputs">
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
              <Package className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Input Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Create and manage agricultural inputs, categories, and measurement units.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadInputs()}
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
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Listed Inputs</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Active Inputs</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inactive Inputs</p>
            <p className="mt-1 text-2xl font-black text-slate-700">{stats.inactive}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by input code, name, or description..."
                value={searchTerm}
                onChange={(e) => {
                  setSkip(0);
                  setSearchTerm(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setSkip(0);
                setCategoryFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.category_name}
                </option>
              ))}
            </select>
            <select
              value={unitFilter}
              onChange={(e) => {
                setSkip(0);
                setUnitFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">All Units</option>
              {UNIT_OPTIONS.filter((u) => u !== 'Other').map((u) => (
                <option key={u} value={u}>
                  {u}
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
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setCreateForm(EMPTY_FORM);
                setCreateOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer sm:ml-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Input</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Inputs Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Input Code</th>
                  <th className="py-3.5 px-4">Input Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Unit</th>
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
                      Loading agriculture inputs...
                    </td>
                  </tr>
                ) : inputs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-500">
                      No agriculture inputs found.
                    </td>
                  </tr>
                ) : (
                  inputs.map((item) => {
                    const isActive =
                      String(item.status || 'ACTIVE').toUpperCase() !== 'INACTIVE';
                    return (
                      <tr key={item.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {item.input_code || `ID-${item.id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {item.input_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {item.category_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {item.unit || '—'}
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
                          <button
                            type="button"
                            disabled={togglingId === item.id}
                            onClick={() => void handleToggleStatus(item)}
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
              Showing {inputs.length} record{inputs.length === 1 ? '' : 's'} (offset {skip})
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
                disabled={inputs.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Input Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Add Agriculture Input</h2>
                  <p className="text-xs text-slate-500">Create a new agricultural input item.</p>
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
                <InputFormFields
                  form={createForm}
                  setForm={setCreateForm}
                  categories={categories}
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
                    {submitting ? 'Saving...' : 'Create Input'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Input Modal */}
        {editInput && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Input • {editInput.input_code || `ID-${editInput.id}`}
                  </h2>
                  <p className="text-xs text-slate-500">Update agricultural input details.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditInput(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <InputFormFields
                  form={editForm}
                  setForm={setEditForm}
                  categories={categories}
                  isEdit
                />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditInput(null)}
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

        {/* View Input Details Modal */}
        {detailInput && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Agriculture Input</p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailInput.input_name || detailInput.input_code || `ID-${detailInput.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      String(detailInput.status || 'ACTIVE').toUpperCase() !== 'INACTIVE'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {detailInput.status || 'ACTIVE'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailInput(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading input details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Input Overview
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {[
                        ['Input Code', detailInput.input_code, true],
                        ['Input Name', detailInput.input_name],
                        ['Category', detailInput.category_name],
                        ['Unit', detailInput.unit],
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
                          {detailInput.description || '—'}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            Created At
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900">
                            {formatDateTime(detailInput.created_at)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                            Updated At
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900">
                            {formatDateTime(detailInput.updated_at)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!detailLoading && (
                <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setDetailInput(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
