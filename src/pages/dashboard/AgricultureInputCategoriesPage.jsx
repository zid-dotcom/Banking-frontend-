import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createInputCategory,
  deleteInputCategory,
  getInputCategory,
  listInputCategories,
  updateInputCategory,
  updateInputCategoryStatus,
} from '../../services/agricultureInputCategoryService';

const EMPTY_FORM = {
  category_name: '',
  description: '',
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

function InputCategoryFormFields({ form, setForm }) {
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-4">
      <label className="grid gap-1 text-xs font-bold text-slate-700">
        Category Name *
        <input
          type="text"
          required
          minLength={2}
          maxLength={100}
          placeholder="e.g. Seeds, Fertilizers, Pesticides, Farm Tools"
          value={form.category_name}
          onChange={(e) => updateField('category_name', e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
        />
      </label>

      <label className="grid gap-1 text-xs font-bold text-slate-700">
        Description
        <textarea
          rows={3}
          maxLength={500}
          placeholder="e.g. Certified hybrid and high-yielding crop seeds for seasonal cultivation."
          value={form.description}
          onChange={(e) => updateField('description', e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
        />
      </label>
    </div>
  );
}

export default function AgricultureInputCategoriesPage() {
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editCategory, setEditCategory] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailCategory, setDetailCategory] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listInputCategories({
        search: searchTerm.trim() || undefined,
        is_active:
          statusFilter === 'active'
            ? true
            : statusFilter === 'inactive'
            ? false
            : undefined,
        skip,
        limit,
      });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load input categories.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter, skip]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createInputCategory({
        category_name: String(createForm.category_name || '').trim(),
        description: cleanString(createForm.description),
      });
      showToast('Input category created successfully.', 'success');
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      await loadCategories();
    } catch (err) {
      showToast(err.message || 'Failed to create input category.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (cat) => {
    setEditCategory(cat);
    setEditForm({
      category_name: cat.category_name || '',
      description: cat.description || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editCategory) return;
    setSubmitting(true);
    try {
      await updateInputCategory(editCategory.id, {
        category_name: cleanString(editForm.category_name),
        description: cleanString(editForm.description),
      });
      showToast('Input category updated successfully.', 'success');
      setEditCategory(null);
      await loadCategories();
    } catch (err) {
      showToast(err.message || 'Failed to update input category.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    const nextActive = cat.is_active === false;
    setTogglingId(cat.id);
    try {
      await updateInputCategoryStatus(cat.id, nextActive);
      showToast(
        `Category "${cat.category_name}" ${nextActive ? 'activated' : 'deactivated'}.`,
        'success'
      );
      await loadCategories();
    } catch (err) {
      showToast(err.message || 'Failed to update category status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteInputCategory(deleteTarget.id);
      showToast(`Category "${deleteTarget.category_name}" deleted.`, 'success');
      if (detailCategory && detailCategory.id === deleteTarget.id) {
        setDetailCategory(null);
      }
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      showToast(err.message || 'Failed to delete input category.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (cat) => {
    setDetailCategory(cat);
    setDetailLoading(true);
    try {
      const fresh = await getInputCategory(cat.id);
      if (fresh) setDetailCategory(fresh);
    } catch (err) {
      showToast(err.message || 'Failed to fetch latest category details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const stats = useMemo(() => {
    const active = categories.filter((c) => c.is_active !== false).length;
    const inactive = categories.filter((c) => c.is_active === false).length;
    return { total: categories.length, active, inactive };
  }, [categories]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_input_categories">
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
              <Layers className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Input Category Management
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Create and manage agriculture input categories such as seeds, fertilizers, and farm tools.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadCategories()}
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
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Listed Categories</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Active Categories</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inactive Categories</p>
            <p className="mt-1 text-2xl font-black text-slate-700">{stats.inactive}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by category name or description..."
                value={searchTerm}
                onChange={(e) => {
                  setSkip(0);
                  setSearchTerm(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer sm:ml-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Input Category</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Categories Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Category Name</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="5" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading input categories...
                    </td>
                  </tr>
                ) : categories.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-12 text-center text-slate-500">
                      No input categories found.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => {
                    const isActive = cat.is_active !== false;
                    return (
                      <tr key={cat.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {cat.category_name || `Category #${cat.id}`}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-md truncate">
                          {cat.description || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(cat)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={togglingId === cat.id}
                            onClick={() => void handleToggleStatus(cat)}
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
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(cat)}
                              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(cat)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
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
              Showing {categories.length} record{categories.length === 1 ? '' : 's'} (offset {skip})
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
                disabled={categories.length < limit}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Input Category Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Add Input Category</h2>
                  <p className="text-xs text-slate-500">Create a new agriculture input category.</p>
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
                <InputCategoryFormFields form={createForm} setForm={setCreateForm} />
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
                    {submitting ? 'Saving...' : 'Create Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Input Category Modal */}
        {editCategory && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Edit Input Category • {editCategory.category_name}
                  </h2>
                  <p className="text-xs text-slate-500">Update category name or description.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditCategory(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-5">
                <InputCategoryFormFields form={editForm} setForm={setEditForm} />
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditCategory(null)}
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

        {/* View Input Category Details Modal */}
        {detailCategory && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Input Category</p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailCategory.category_name || `Category #${detailCategory.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      detailCategory.is_active !== false
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {detailCategory.is_active !== false ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailCategory(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading category details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Category Details
                    </h3>
                    <div className="space-y-3 text-xs">
                      <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                          Category Name
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {detailCategory.category_name || '—'}
                        </div>
                      </div>
                      <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                          Description
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {detailCategory.description || '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800 mb-3">
                      Timestamps
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          Created At
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {formatDateTime(detailCategory.created_at)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          Updated At
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {formatDateTime(detailCategory.updated_at)}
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
                    onClick={() => setDetailCategory(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-900">Delete Input Category</h2>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-4 text-sm text-slate-600">
                Are you sure you want to delete{' '}
                <span className="font-bold text-slate-900">{deleteTarget.category_name}</span>? This
                action cannot be undone.
              </p>
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDeleteConfirm()}
                  className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Deleting...' : 'Delete Category'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
