import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Pencil,
  PlusCircle,
  RefreshCw,
  Search,
  Sprout,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createFarmer,
  deactivateFarmer,
  getEligibleFarmerMembers,
  getFarmer,
  listFarmers,
  updateFarmer,
} from '../../services/agricultureFarmerService';
import { getOffices } from '../../services/superadminApiService';

const EMPTY_FORM = {
  member_application_id: '',
  farming_type: '',
  occupation: '',
  agricultural_experience_years: '',
  village: '',
  panchayat: '',
  taluk: '',
  district: '',
  state: '',
  pincode: '',
  alternative_phone: '',
  remarks: '',
  bank_account_holder_name: '',
  bank_name: '',
  bank_branch: '',
  bank_account_number: '',
  bank_ifsc_code: '',
  bank_account_type: 'savings',
  status: 'active',
};

function extractList(response, keys = ['items', 'farmers', 'members', 'results', 'data']) {
  if (Array.isArray(response)) return response;
  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
    if (Array.isArray(response?.data?.[key])) return response.data[key];
  }
  return [];
}

function getStoredUser(portal) {
  try {
    const raw =
      portal === 'super_admin'
        ? localStorage.getItem('superadmin_user')
        : localStorage.getItem('staff_user') || localStorage.getItem('user');
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function toNullableNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function cleanString(val) {
  const trimmed = String(val ?? '').trim();
  return trimmed === '' ? null : trimmed;
}

function buildCreatePayload(form) {
  return {
    member_application_id: Number(form.member_application_id),
    farming_type: cleanString(form.farming_type),
    occupation: cleanString(form.occupation),
    agricultural_experience_years: toNullableNumber(form.agricultural_experience_years),
    village: cleanString(form.village),
    panchayat: cleanString(form.panchayat),
    taluk: cleanString(form.taluk),
    district: cleanString(form.district),
    state: cleanString(form.state),
    pincode: cleanString(form.pincode),
    alternative_phone: cleanString(form.alternative_phone),
    remarks: cleanString(form.remarks),
    bank_account_holder_name: cleanString(form.bank_account_holder_name),
    bank_name: cleanString(form.bank_name),
    bank_branch: cleanString(form.bank_branch),
    bank_account_number: cleanString(form.bank_account_number),
    bank_ifsc_code: cleanString(form.bank_ifsc_code),
    bank_account_type: cleanString(form.bank_account_type),
  };
}

function buildUpdatePayload(form) {
  return {
    farming_type: cleanString(form.farming_type),
    occupation: cleanString(form.occupation),
    agricultural_experience_years: toNullableNumber(form.agricultural_experience_years),
    village: cleanString(form.village),
    panchayat: cleanString(form.panchayat),
    taluk: cleanString(form.taluk),
    district: cleanString(form.district),
    state: cleanString(form.state),
    pincode: cleanString(form.pincode),
    alternative_phone: cleanString(form.alternative_phone),
    remarks: cleanString(form.remarks),
    status: cleanString(form.status) || 'active',
    bank_account_holder_name: cleanString(form.bank_account_holder_name),
    bank_name: cleanString(form.bank_name),
    bank_branch: cleanString(form.bank_branch),
    bank_account_number: cleanString(form.bank_account_number),
    bank_ifsc_code: cleanString(form.bank_ifsc_code),
    bank_account_type: cleanString(form.bank_account_type),
  };
}

const FARMING_TYPE_OPTIONS = [
  { label: 'Land Owner', value: 'OWNER' },
  { label: 'Tenant Farmer', value: 'TENANT' },
  { label: 'Lease Farmer', value: 'LEASEHOLDER' },
  { label: 'Sharecropper', value: 'SHARECROPPER' },
  { label: 'Other', value: 'OTHER' },
];
const PRESET_FARMING_VALUES = ['OWNER', 'TENANT', 'LEASEHOLDER', 'SHARECROPPER'];

function formatFarmingTypeLabel(value) {
  if (!value) return '—';
  const match = FARMING_TYPE_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value;
}

function FarmerFormFields({ form, setForm, isEdit }) {
  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const [customFarmingMode, setCustomFarmingMode] = useState(false);
  const isOtherSelected =
    customFarmingMode ||
    form.farming_type === 'OTHER' ||
    (Boolean(form.farming_type) && !PRESET_FARMING_VALUES.includes(form.farming_type));

  return (
    <div className="space-y-5">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Farming &amp; Profile Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="grid gap-1 text-xs font-bold text-slate-700">
            <span>Farming Type</span>
            {isOtherSelected ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. Contract Farming"
                  value={form.farming_type === 'OTHER' ? '' : form.farming_type}
                  onChange={(e) => updateField('farming_type', e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                />
                <button
                  type="button"
                  title="Back to dropdown"
                  onClick={() => {
                    setCustomFarmingMode(false);
                    updateField('farming_type', '');
                  }}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  List
                </button>
              </div>
            ) : (
              <select
                value={form.farming_type}
                onChange={(e) => {
                  if (e.target.value === 'OTHER') {
                    setCustomFarmingMode(true);
                    updateField('farming_type', '');
                  } else {
                    setCustomFarmingMode(false);
                    updateField('farming_type', e.target.value);
                  }
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              >
                <option value="">Select Farming Type</option>
                {FARMING_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Occupation
            <input
              type="text"
              placeholder="e.g. Full-time Farmer"
              value={form.occupation}
              onChange={(e) => updateField('occupation', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Experience (Years)
            <input
              type="number"
              min="0"
              placeholder="e.g. 10"
              value={form.agricultural_experience_years}
              onChange={(e) => updateField('agricultural_experience_years', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Alternative Phone
            <input
              type="tel"
              placeholder="e.g. 9876543210"
              value={form.alternative_phone}
              onChange={(e) => updateField('alternative_phone', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          {isEdit && (
            <label className="grid gap-1 text-xs font-bold text-slate-700">
              Status
              <select
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
          )}
          <label className="grid gap-1 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
            Remarks
            <textarea
              rows={2}
              placeholder="Optional notes about farm or crops..."
              value={form.remarks}
              onChange={(e) => updateField('remarks', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white resize-none"
            />
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Address &amp; Location
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Village
            <input
              type="text"
              placeholder="e.g. Villiappally"
              value={form.village}
              onChange={(e) => updateField('village', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Panchayat
            <input
              type="text"
              placeholder="e.g. Villiappally Grama Panchayat"
              value={form.panchayat}
              onChange={(e) => updateField('panchayat', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Taluk
            <input
              type="text"
              placeholder="e.g. Vadakara"
              value={form.taluk}
              onChange={(e) => updateField('taluk', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            District
            <input
              type="text"
              placeholder="e.g. Kozhikode"
              value={form.district}
              onChange={(e) => updateField('district', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            State
            <input
              type="text"
              placeholder="e.g. Kerala"
              value={form.state}
              onChange={(e) => updateField('state', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Pincode
            <input
              type="text"
              maxLength={10}
              placeholder="e.g. 673542"
              value={form.pincode}
              onChange={(e) => updateField('pincode', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Bank Account Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Account Holder Name
            <input
              type="text"
              placeholder="e.g. Suresh Kumar"
              value={form.bank_account_holder_name}
              onChange={(e) => updateField('bank_account_holder_name', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Bank Name
            <input
              type="text"
              placeholder="e.g. State Bank of India"
              value={form.bank_name}
              onChange={(e) => updateField('bank_name', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Bank Branch
            <input
              type="text"
              placeholder="e.g. Vadakara Main"
              value={form.bank_branch}
              onChange={(e) => updateField('bank_branch', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Account Number
            <input
              type="text"
              placeholder="e.g. 304512890012"
              value={form.bank_account_number}
              onChange={(e) => updateField('bank_account_number', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            IFSC Code
            <input
              type="text"
              placeholder="e.g. SBIN0001234"
              value={form.bank_ifsc_code}
              onChange={(e) => updateField('bank_ifsc_code', e.target.value.toUpperCase())}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Account Type
            <select
              value={form.bank_account_type}
              onChange={(e) => updateField('bank_account_type', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="savings">Savings</option>
              <option value="current">Current</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}

export default function AgricultureFarmersPage({ portal = 'super_admin' }) {
  const [user] = useState(() => getStoredUser(portal));
  const [farmers, setFarmers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  // Create Modal + Eligible Members
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [eligibleMembers, setEligibleMembers] = useState([]);
  const [eligibleSearch, setEligibleSearch] = useState('');
  const [eligibleLoading, setEligibleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal
  const [detailFarmer, setDetailFarmer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit Modal
  const [editFarmer, setEditFarmer] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);

  // Deactivate busy state
  const [deactivatingId, setDeactivatingId] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setSkip(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (portal !== 'super_admin') return;
    getOffices({ office_type: 'branch' })
      .then((list) => {
        if (Array.isArray(list)) {
          setBranches(list.filter((o) => o.id || o.code));
        }
      })
      .catch(() => {});
  }, [portal]);

  const loadFarmers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listFarmers({
        search,
        status: statusFilter,
        branch_office_id: branchFilter,
        skip,
        limit,
      });
      setFarmers(extractList(response));
    } catch (err) {
      setError(err.message || 'Unable to load farmers.');
      setFarmers([]);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, branchFilter, skip]);

  useEffect(() => {
    void loadFarmers();
  }, [loadFarmers]);

  const loadEligibleMembers = useCallback(async (query = '') => {
    setEligibleLoading(true);
    try {
      const response = await getEligibleFarmerMembers({
        search: query,
        branch_office_id: branchFilter,
        skip: 0,
        limit: 50,
      });
      const list = extractList(response);
      setEligibleMembers(list);
      if (String(query).trim()) {
        if (list.length > 0) {
          const first = list[0];
          const firstId = String(first.id ?? first.member_application_id ?? '');
          setCreateForm((prev) => ({
            ...prev,
            member_application_id: firstId,
            bank_account_holder_name:
              first?.full_name || first?.member_name || prev.bank_account_holder_name || '',
          }));
        } else {
          setCreateForm((prev) => ({
            ...prev,
            member_application_id: '',
          }));
        }
      }
    } catch (err) {
      showToast(err.message || 'Unable to load eligible members.', 'error');
      setEligibleMembers([]);
    } finally {
      setEligibleLoading(false);
    }
  }, [branchFilter]);

  const openCreateModal = () => {
    setCreateForm(EMPTY_FORM);
    setEligibleSearch('');
    setCreateOpen(true);
    void loadEligibleMembers('');
  };

  const handleSelectEligibleMember = (memberId) => {
    const selected = eligibleMembers.find(
      (m) => String(m.id ?? m.member_application_id) === String(memberId),
    );
    setCreateForm((prev) => ({
      ...prev,
      member_application_id: memberId,
      bank_account_holder_name:
        prev.bank_account_holder_name || selected?.full_name || selected?.member_name || '',
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.member_application_id) {
      showToast('Please select an eligible approved member.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createFarmer(buildCreatePayload(createForm));
      showToast('Farmer registered successfully.', 'success');
      setCreateOpen(false);
      await loadFarmers();
    } catch (err) {
      showToast(err.message || 'Failed to register farmer.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (farmer) => {
    setDetailFarmer(farmer);
    setDetailLoading(true);
    try {
      const fresh = await getFarmer(farmer.id);
      setDetailFarmer(fresh?.farmer || fresh?.data || fresh);
    } catch (err) {
      showToast(err.message || 'Unable to fetch full farmer details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenEdit = async (farmer) => {
    setEditFarmer(farmer);
    const fillFrom = (f) => ({
      member_application_id: f.member_application_id || '',
      farming_type: f.farming_type || '',
      occupation: f.occupation || '',
      agricultural_experience_years:
        f.agricultural_experience_years !== null && f.agricultural_experience_years !== undefined
          ? String(f.agricultural_experience_years)
          : '',
      village: f.village || '',
      panchayat: f.panchayat || '',
      taluk: f.taluk || '',
      district: f.district || '',
      state: f.state || '',
      pincode: f.pincode || '',
      alternative_phone: f.alternative_phone || '',
      remarks: f.remarks || '',
      bank_account_holder_name: f.bank_account_holder_name || '',
      bank_name: f.bank_name || '',
      bank_branch: f.bank_branch || '',
      bank_account_number: f.bank_account_number || '',
      bank_ifsc_code: f.bank_ifsc_code || '',
      bank_account_type: f.bank_account_type || 'savings',
      status: f.status || 'active',
    });
    setEditForm(fillFrom(farmer));
    try {
      const fresh = await getFarmer(farmer.id);
      setEditForm(fillFrom(fresh?.farmer || fresh?.data || fresh));
    } catch {
      // Keep initial row data if fetch fails
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editFarmer) return;
    setSubmitting(true);
    try {
      await updateFarmer(editFarmer.id, buildUpdatePayload(editForm));
      showToast(`Updated farmer ${editFarmer.farmer_code || editFarmer.id}.`, 'success');
      setEditFarmer(null);
      await loadFarmers();
    } catch (err) {
      showToast(err.message || 'Failed to update farmer.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (farmer) => {
    const isActive = String(farmer.status || '').toLowerCase() === 'active';
    const nextStatus = isActive ? 'inactive' : 'active';
    if (isActive && !window.confirm(`Deactivate farmer ${farmer.farmer_code || farmer.id}?`)) {
      return;
    }
    setDeactivatingId(farmer.id);
    try {
      if (isActive) {
        await deactivateFarmer(farmer.id);
      } else {
        await updateFarmer(farmer.id, { status: 'active' });
      }
      setFarmers((prev) =>
        prev.map((item) =>
          item.id === farmer.id ? { ...item, status: nextStatus } : item,
        ),
      );
      showToast(`Farmer ${farmer.farmer_code || farmer.id} marked ${nextStatus}.`, 'success');
      await loadFarmers();
    } catch (err) {
      showToast(err.message || 'Failed to update farmer status.', 'error');
    } finally {
      setDeactivatingId(null);
    }
  };

  const stats = useMemo(() => {
    const active = farmers.filter((f) => String(f.status || '').toLowerCase() === 'active').length;
    return {
      total: farmers.length,
      active,
      inactive: farmers.length - active,
    };
  }, [farmers]);

  return (
    <DashboardLayout role={portal} user={user} activeTab="agriculture_farmers">
      <div className="space-y-6 pb-12">
        {toast && (
          <div
            className={`fixed top-5 right-5 z-[110] flex items-center gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold shadow-xl ${
              toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Banner */}
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/90 px-3 py-1 text-xs font-bold text-teal-800">
              <Sprout className="w-3.5 h-3.5 text-teal-600" />
              <span>
                {(() => {
                  if (portal === 'super_admin') return 'Super Admin Portal';
                  const rawRole =
                    user?.staff_role?.name ||
                    user?.role_name ||
                    user?.account_role ||
                    user?.role ||
                    user?.staff_role?.code ||
                    user?.role_code ||
                    '';
                  const roleLabel = String(rawRole)
                    .trim()
                    .replace(/[_-]+/g, ' ')
                    .replace(/\b\w/g, (ch) => ch.toUpperCase());
                  return roleLabel ? `${roleLabel} Portal` : 'Staff Portal';
                })()}{' '}
                • Agriculture
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Farmer Registration &amp; Directory
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Look up eligible approved members, register farmers, and manage agricultural profiles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadFarmers()}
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
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Listed Farmers</p>
            <p className="mt-2 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Active Farmers</p>
            <p className="mt-2 text-2xl font-black text-emerald-700">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Inactive Farmers</p>
            <p className="mt-2 text-2xl font-black text-slate-700">{stats.inactive}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search farmer code, village, district, farming type..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setSkip(0);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {portal === 'super_admin' && branches.length > 0 && (
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setSkip(0);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id || b.code} value={b.id}>
                  {b.name || b.code} ({b.code})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer ml-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register Farmer</span>
          </button>
        </section>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => void loadFarmers()} className="underline text-xs font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Farmers Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Farmer Code</th>
                  <th className="py-3.5 px-4">Account Holder Name</th>
                  <th className="py-3.5 px-4">Farming Type</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Experience</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading farmers...
                    </td>
                  </tr>
                ) : farmers.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-500">
                      No farmer records found.
                    </td>
                  </tr>
                ) : (
                  farmers.map((farmer) => {
                    const isActive = String(farmer.status || '').toLowerCase() === 'active';
                    const isToggling = deactivatingId === farmer.id;
                    return (
                      <tr key={farmer.id || farmer.farmer_code} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {farmer.farmer_code || `ID-${farmer.id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {farmer.bank_account_holder_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {formatFarmingTypeLabel(farmer.farming_type)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {[farmer.village, farmer.district, farmer.state].filter(Boolean).join(', ') || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {farmer.agricultural_experience_years !== null &&
                          farmer.agricultural_experience_years !== undefined
                            ? `${farmer.agricultural_experience_years} yrs`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(farmer)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => void handleToggleStatus(farmer)}
                            role="switch"
                            aria-checked={isActive}
                            title={isActive ? 'Deactivate farmer' : 'Activate farmer'}
                            className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            <span
                              className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${
                                isActive ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                                  isActive ? 'translate-x-5' : 'translate-x-0.5'
                                }`}
                              />
                            </span>
                            <span
                              className={`text-xs font-bold ${
                                isActive ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {isToggling ? 'Updating...' : isActive ? 'Active' : 'Inactive'}
                            </span>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleOpenEdit(farmer)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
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
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span>Showing {farmers.length} records (offset {skip})</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={skip === 0 || loading}
                onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={farmers.length < limit || loading}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Farmer Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Register Farmer</h2>
                  <p className="text-xs text-slate-500">Select an eligible approved member and complete their farming profile.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="mt-5 space-y-6">
                <div className="rounded-2xl border border-teal-200/70 bg-teal-50/40 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                      1. Eligible Approved Member Lookup *
                    </span>
                    <div className="flex w-full sm:w-auto sm:min-w-[22rem] md:min-w-[26rem] items-center gap-2">
                      <input
                        type="search"
                        value={eligibleSearch}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setEligibleSearch(nextVal);
                          if (nextVal === '') {
                            setCreateForm((prev) => ({ ...prev, member_application_id: '' }));
                            void loadEligibleMembers('');
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void loadEligibleMembers(eligibleSearch);
                          }
                        }}
                        placeholder="Search by name, member code, or phone number..."
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => void loadEligibleMembers(eligibleSearch)}
                        className="shrink-0 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        Search
                      </button>
                    </div>
                  </div>

                  <select
                    required
                    value={createForm.member_application_id}
                    onChange={(e) => handleSelectEligibleMember(e.target.value)}
                    disabled={eligibleLoading}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500"
                  >
                    <option value="">
                      {eligibleLoading
                        ? 'Loading eligible members...'
                        : eligibleMembers.length === 0
                          ? 'No eligible approved members found'
                          : 'Select an eligible approved member...'}
                    </option>
                    {eligibleMembers.map((m) => {
                      const id = m.id ?? m.member_application_id;
                      const label = [
                        m.full_name || m.member_name || `Member #${id}`,
                        m.member_code || m.application_code,
                      ]
                        .filter(Boolean)
                        .join(' • ');
                      return (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <FarmerFormFields form={createForm} setForm={setCreateForm} isEdit={false} />

                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Registering...' : 'Register Farmer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Farmer Modal */}
        {editFarmer && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Edit Farmer</h2>
                  <p className="text-xs font-mono text-teal-700">{editFarmer.farmer_code || `ID-${editFarmer.id}`}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditFarmer(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="mt-5 space-y-6">
                <FarmerFormFields form={editForm} setForm={setEditForm} isEdit={true} />

                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditFarmer(null)}
                    className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Farmer Details Modal */}
        {detailFarmer && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Farmer Record</p>
                  <h2 className="text-lg font-black text-slate-900">
                    {detailFarmer.farmer_code || `ID-${detailFarmer.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold capitalize ${
                      String(detailFarmer.status || '').toLowerCase() === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {detailFarmer.status || 'inactive'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailFarmer(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading farmer details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  {/* Section 1: Farmer Profile */}
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Farmer Profile
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Farmer Code', detailFarmer.farmer_code, true],
                        ['Farming Type', formatFarmingTypeLabel(detailFarmer.farming_type)],
                        ['Occupation', detailFarmer.occupation],
                        ['Experience (Years)', detailFarmer.agricultural_experience_years !== null && detailFarmer.agricultural_experience_years !== undefined ? `${detailFarmer.agricultural_experience_years} yrs` : null],
                        ['Alternative Phone', detailFarmer.alternative_phone, true],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">{label}</dt>
                          <dd className={`mt-1 text-sm font-semibold text-slate-900 break-words ${mono ? 'font-mono' : ''}`}>
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                      {detailFarmer.remarks && (
                        <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3 sm:col-span-2 lg:col-span-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">Remarks</dt>
                          <dd className="mt-1 text-sm font-medium text-slate-800">{detailFarmer.remarks}</dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  {/* Section 2: Address & Location */}
                  <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800 mb-3">
                      Address &amp; Location
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Village', detailFarmer.village],
                        ['Panchayat', detailFarmer.panchayat],
                        ['Taluk', detailFarmer.taluk],
                        ['District', detailFarmer.district],
                        ['State', detailFarmer.state],
                        ['Pincode', detailFarmer.pincode, true],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-sky-100 bg-sky-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">{label}</dt>
                          <dd className={`mt-1 text-sm font-semibold text-slate-900 break-words ${mono ? 'font-mono' : ''}`}>
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {/* Section 3: Bank Account Details */}
                  <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-3">
                      Bank Account Details
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Account Holder Name', detailFarmer.bank_account_holder_name],
                        ['Bank Name', detailFarmer.bank_name],
                        ['Bank Branch', detailFarmer.bank_branch],
                        ['Account Number', detailFarmer.bank_account_number, true],
                        ['IFSC Code', detailFarmer.bank_ifsc_code, true],
                        ['Account Type', detailFarmer.bank_account_type],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-amber-700/80">{label}</dt>
                          <dd className={`mt-1 text-sm font-semibold text-slate-900 break-words ${mono ? 'font-mono' : ''}`}>
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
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
