import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  MapPin,
  Pencil,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { listFarmers } from '../../services/agricultureFarmerService';
import {
  createLand,
  deactivateLand,
  getLand,
  listLand,
  updateLand,
  verifyLand,
} from '../../services/agricultureLandService';
import { getOffices } from '../../services/superadminApiService';

const OWNERSHIP_OPTIONS = [
  { label: 'Owned', value: 'OWNED' },
  { label: 'Leased', value: 'LEASED' },
  { label: 'Tenant', value: 'TENANT' },
  { label: 'Shared', value: 'SHARED' },
];

const AREA_UNITS = [
  { label: 'Acres', value: 'ACRE' },
  { label: 'Hectares', value: 'HECTARE' },
  { label: 'Cents', value: 'CENT' },
  { label: 'Sq. Ft.', value: 'SQ_FT' },
];

const EMPTY_FORM = {
  farmer_id: '',
  survey_number: '',
  sub_division_number: '',
  village: '',
  taluk: '',
  district: '',
  panchayat: '',
  state: '',
  pincode: '',
  ownership_type: 'OWNED',
  owner_name: '',
  lease_start_date: '',
  lease_end_date: '',
  total_area: '',
  cultivable_area: '',
  area_unit: 'ACRE',
  land_type: '',
  soil_type: '',
  irrigation_type: '',
  water_source: '',
  has_electricity: false,
  land_document_key: '',
  remarks: '',
};

function extractList(response, keys = ['items', 'lands', 'land', 'farmers', 'results', 'data']) {
  if (Array.isArray(response)) return response;
  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
    if (Array.isArray(response?.data?.[key])) return response.data[key];
  }
  return [];
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('superadmin_user') || '{}');
  } catch {
    return {};
  }
}

function cleanString(val) {
  const trimmed = String(val ?? '').trim();
  return trimmed === '' ? null : trimmed;
}

function toNumber(val, fallback = null) {
  if (val === '' || val === null || val === undefined) return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function buildCreatePayload(form) {
  const isLeased = String(form.ownership_type || '').toUpperCase() === 'LEASED';
  return {
    farmer_id: Number(form.farmer_id),
    survey_number: String(form.survey_number || '').trim(),
    sub_division_number: cleanString(form.sub_division_number),
    village: String(form.village || '').trim(),
    taluk: String(form.taluk || '').trim(),
    district: String(form.district || '').trim(),
    panchayat: cleanString(form.panchayat),
    state: cleanString(form.state),
    pincode: cleanString(form.pincode),
    ownership_type: form.ownership_type || 'OWNED',
    owner_name: cleanString(form.owner_name),
    lease_start_date: isLeased ? cleanString(form.lease_start_date) : null,
    lease_end_date: isLeased ? cleanString(form.lease_end_date) : null,
    total_area: toNumber(form.total_area, 0),
    cultivable_area: toNumber(form.cultivable_area, 0),
    area_unit: cleanString(form.area_unit) || 'ACRE',
    land_type: cleanString(form.land_type),
    soil_type: cleanString(form.soil_type),
    irrigation_type: cleanString(form.irrigation_type),
    water_source: cleanString(form.water_source),
    has_electricity: Boolean(form.has_electricity),
    land_document_key: cleanString(form.land_document_key),
    remarks: cleanString(form.remarks),
  };
}

function buildUpdatePayload(form) {
  const isLeased = String(form.ownership_type || '').toUpperCase() === 'LEASED';
  return {
    survey_number: cleanString(form.survey_number),
    sub_division_number: cleanString(form.sub_division_number),
    village: cleanString(form.village),
    taluk: cleanString(form.taluk),
    district: cleanString(form.district),
    panchayat: cleanString(form.panchayat),
    state: cleanString(form.state),
    pincode: cleanString(form.pincode),
    ownership_type: cleanString(form.ownership_type),
    owner_name: cleanString(form.owner_name),
    lease_start_date: isLeased ? cleanString(form.lease_start_date) : null,
    lease_end_date: isLeased ? cleanString(form.lease_end_date) : null,
    total_area: toNumber(form.total_area),
    cultivable_area: toNumber(form.cultivable_area),
    area_unit: cleanString(form.area_unit),
    land_type: cleanString(form.land_type),
    soil_type: cleanString(form.soil_type),
    irrigation_type: cleanString(form.irrigation_type),
    water_source: cleanString(form.water_source),
    has_electricity: Boolean(form.has_electricity),
    remarks: cleanString(form.remarks),
  };
}

function VerificationBadge({ status }) {
  const norm = String(status || 'pending').toLowerCase();
  const tone =
    norm === 'verified' || norm === 'approved'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : norm === 'rejected'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-amber-200 bg-amber-50 text-amber-800';
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${tone}`}>
      {norm}
    </span>
  );
}

function LandFormFields({ form, setForm, farmers, isEdit }) {
  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-5">
      {!isEdit && (
        <div>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Farmer *
            <select
              required
              value={form.farmer_id}
              onChange={(e) => updateField('farmer_id', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="">Select a registered farmer...</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {[f.bank_account_holder_name, f.farmer_code || `ID-${f.id}`]
                    .filter(Boolean)
                    .join(' • ')}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Survey &amp; Ownership Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Survey Number *
            <input
              type="text"
              required
              placeholder="e.g. 142/3A"
              value={form.survey_number}
              onChange={(e) => updateField('survey_number', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Sub-Division Number
            <input
              type="text"
              placeholder="e.g. 3A"
              value={form.sub_division_number}
              onChange={(e) => updateField('sub_division_number', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Ownership Type *
            <select
              required
              value={form.ownership_type}
              onChange={(e) => updateField('ownership_type', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {OWNERSHIP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Owner Name
            <input
              type="text"
              placeholder="e.g. Suresh Kumar"
              value={form.owner_name}
              onChange={(e) => updateField('owner_name', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          {String(form.ownership_type || '').toUpperCase() === 'LEASED' && (
            <>
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Lease Start Date
                <input
                  type="date"
                  value={form.lease_start_date}
                  onChange={(e) => updateField('lease_start_date', e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Lease End Date
                <input
                  type="date"
                  value={form.lease_end_date}
                  onChange={(e) => updateField('lease_end_date', e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
          Location Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Village *
            <input
              type="text"
              required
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
            Taluk *
            <input
              type="text"
              required
              placeholder="e.g. Vadakara"
              value={form.taluk}
              onChange={(e) => updateField('taluk', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            District *
            <input
              type="text"
              required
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
          Area, Soil &amp; Irrigation
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Total Area *
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="e.g. 2.5"
              value={form.total_area}
              onChange={(e) => updateField('total_area', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Cultivable Area *
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="e.g. 2.0"
              value={form.cultivable_area}
              onChange={(e) => updateField('cultivable_area', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Area Unit
            <select
              value={form.area_unit}
              onChange={(e) => updateField('area_unit', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            >
              {AREA_UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Land Type
            <input
              type="text"
              placeholder="e.g. Wetland, Dryland, Garden"
              value={form.land_type}
              onChange={(e) => updateField('land_type', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Soil Type
            <input
              type="text"
              placeholder="e.g. Alluvial, Laterite, Loam"
              value={form.soil_type}
              onChange={(e) => updateField('soil_type', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Irrigation Type
            <input
              type="text"
              placeholder="e.g. Drip, Canal, Rainfed"
              value={form.irrigation_type}
              onChange={(e) => updateField('irrigation_type', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">
            Water Source
            <input
              type="text"
              placeholder="e.g. Borewell, Open Well, River"
              value={form.water_source}
              onChange={(e) => updateField('water_source', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
            />
          </label>
          {!isEdit && (
            <label className="grid gap-1 text-xs font-bold text-slate-700">
              Land Document Key
              <input
                type="text"
                placeholder="e.g. docs/land/patta-142.pdf"
                value={form.land_document_key}
                onChange={(e) => updateField('land_document_key', e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
              />
            </label>
          )}
          <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.has_electricity)}
              onChange={(e) => updateField('has_electricity', e.target.checked)}
              className="h-4 w-4 rounded accent-teal-600"
            />
            <span>Has Electricity Connection</span>
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
            Remarks
            <textarea
              rows={2}
              placeholder="Optional notes about land parcel..."
              value={form.remarks}
              onChange={(e) => updateField('remarks', e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white resize-none"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export default function AgricultureLandPage() {
  const [user] = useState(getStoredUser);
  const [lands, setLands] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  // Filters
  const [farmerFilter, setFarmerFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [skip, setSkip] = useState(0);
  const limit = 20;

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editLand, setEditLand] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [detailLand, setDetailLand] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [verifyModal, setVerifyModal] = useState(null);
  const [verifyStatus, setVerifyStatus] = useState('verified');
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    getOffices({ office_type: 'branch' })
      .then((list) => {
        if (Array.isArray(list)) setBranches(list.filter((o) => o.id || o.code));
      })
      .catch(() => {});

    listFarmers({ limit: 100 })
      .then((res) => setFarmers(extractList(res)))
      .catch(() => {});
  }, []);

  const farmersById = useMemo(() => {
    const map = {};
    farmers.forEach((f) => {
      if (f.id !== undefined) map[f.id] = f;
    });
    return map;
  }, [farmers]);

  const loadLands = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listLand({
        farmer_id: farmerFilter,
        branch_office_id: branchFilter,
        verification_status: verificationFilter,
        skip,
        limit,
      });
      setLands(extractList(response));
    } catch (err) {
      setError(err.message || 'Unable to load land records.');
      setLands([]);
    } finally {
      setLoading(false);
    }
  }, [farmerFilter, branchFilter, verificationFilter, skip]);

  useEffect(() => {
    void loadLands();
  }, [loadLands]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.farmer_id) {
      showToast('Please select a farmer.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createLand(buildCreatePayload(createForm));
      showToast('Land record registered successfully.', 'success');
      setCreateOpen(false);
      await loadLands();
    } catch (err) {
      showToast(err.message || 'Failed to register land record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetails = async (land) => {
    setDetailLand(land);
    setDetailLoading(true);
    try {
      const fresh = await getLand(land.id);
      setDetailLand(fresh?.land || fresh?.data || fresh);
    } catch (err) {
      showToast(err.message || 'Unable to fetch land details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenEdit = async (land) => {
    setEditLand(land);
    const fillFrom = (l) => ({
      farmer_id: l.farmer_id || '',
      survey_number: l.survey_number || '',
      sub_division_number: l.sub_division_number || '',
      village: l.village || '',
      taluk: l.taluk || '',
      district: l.district || '',
      panchayat: l.panchayat || '',
      state: l.state || '',
      pincode: l.pincode || '',
      ownership_type: l.ownership_type || 'OWNED',
      owner_name: l.owner_name || '',
      lease_start_date: l.lease_start_date || '',
      lease_end_date: l.lease_end_date || '',
      total_area: l.total_area !== null && l.total_area !== undefined ? String(l.total_area) : '',
      cultivable_area: l.cultivable_area !== null && l.cultivable_area !== undefined ? String(l.cultivable_area) : '',
      area_unit: l.area_unit || 'ACRE',
      land_type: l.land_type || '',
      soil_type: l.soil_type || '',
      irrigation_type: l.irrigation_type || '',
      water_source: l.water_source || '',
      has_electricity: Boolean(l.has_electricity),
      land_document_key: l.land_document_key || '',
      remarks: l.remarks || '',
    });
    setEditForm(fillFrom(land));
    try {
      const fresh = await getLand(land.id);
      setEditForm(fillFrom(fresh?.land || fresh?.data || fresh));
    } catch {
      // Keep row data on error
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editLand) return;
    setSubmitting(true);
    try {
      await updateLand(editLand.id, buildUpdatePayload(editForm));
      showToast(`Updated land survey ${editLand.survey_number || editLand.id}.`, 'success');
      setEditLand(null);
      await loadLands();
    } catch (err) {
      showToast(err.message || 'Failed to update land record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (land) => {
    if (!land.is_active) return;
    if (!window.confirm(`Deactivate land survey ${land.survey_number || land.id}?`)) return;
    setTogglingId(land.id);
    try {
      await deactivateLand(land.id);
      setLands((prev) => prev.map((item) => (item.id === land.id ? { ...item, is_active: false } : item)));
      showToast(`Land survey ${land.survey_number || land.id} deactivated.`, 'success');
      await loadLands();
    } catch (err) {
      showToast(err.message || 'Failed to deactivate land record.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyModal) return;
    setSubmitting(true);
    try {
      await verifyLand(verifyModal.id, {
        verification_status: verifyStatus,
        verification_remarks: verifyRemarks,
      });
      showToast(`Land ${verifyModal.survey_number || verifyModal.id} marked ${verifyStatus}.`, 'success');
      if (detailLand && detailLand.id === verifyModal.id) {
        setDetailLand((prev) =>
          prev
            ? {
                ...prev,
                verification_status: verifyStatus,
                verification_remarks: verifyRemarks,
              }
            : prev
        );
      }
      setVerifyModal(null);
      setVerifyRemarks('');
      await loadLands();
    } catch (err) {
      showToast(err.message || 'Failed to verify land record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const verified = lands.filter((l) => String(l.verification_status || '').toLowerCase() === 'verified').length;
    const pending = lands.filter((l) => String(l.verification_status || 'pending').toLowerCase() === 'pending').length;
    return { total: lands.length, verified, pending };
  }, [lands]);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="agriculture_land">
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
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Agricultural Land Details
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Register farmer land parcels, inspect survey &amp; soil details, and verify land records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadLands()}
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
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Listed Land Parcels</p>
            <p className="mt-2 text-2xl font-black text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Verified</p>
            <p className="mt-2 text-2xl font-black text-emerald-700">{stats.verified}</p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Pending Verification</p>
            <p className="mt-2 text-2xl font-black text-amber-700">{stats.pending}</p>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 flex flex-wrap items-center gap-3">
          <select
            value={farmerFilter}
            onChange={(e) => {
              setFarmerFilter(e.target.value);
              setSkip(0);
            }}
            className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Farmers</option>
            {farmers.map((f) => (
              <option key={f.id} value={f.id}>
                {[f.bank_account_holder_name, f.farmer_code || `ID-${f.id}`].filter(Boolean).join(' • ')}
              </option>
            ))}
          </select>
          <select
            value={verificationFilter}
            onChange={(e) => {
              setVerificationFilter(e.target.value);
              setSkip(0);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">All Verification Statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
          {branches.length > 0 && (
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
            onClick={() => {
              setCreateForm(EMPTY_FORM);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm cursor-pointer ml-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register Land</span>
          </button>
        </section>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => void loadLands()} className="underline text-xs font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Land Table */}
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[66rem] text-left text-sm border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Survey No.</th>
                  <th className="py-3.5 px-4">Owner Name</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Total Area</th>
                  <th className="py-3.5 px-4">Cultivable Area</th>
                  <th className="py-3.5 px-4">Ownership</th>
                  <th className="py-3.5 px-4 text-center">Details</th>
                  <th className="py-3.5 px-4">Verification</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="10" className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
                      Loading land records...
                    </td>
                  </tr>
                ) : lands.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="py-12 text-center text-slate-500">
                      No land records found.
                    </td>
                  </tr>
                ) : (
                  lands.map((land) => {
                    const isActive = land.is_active !== false;
                    return (
                      <tr key={land.id} className="hover:bg-teal-50/20">
                        <td className="py-3.5 px-4 font-mono font-bold text-teal-800">
                          {land.survey_number || `ID-${land.id}`}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {land.owner_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {[land.village, land.taluk, land.district].filter(Boolean).join(', ') || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          {land.total_area !== null && land.total_area !== undefined
                            ? `${land.total_area} ${land.area_unit || 'ACRE'}`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          {land.cultivable_area !== null && land.cultivable_area !== undefined
                            ? `${land.cultivable_area} ${land.area_unit || 'ACRE'}`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 capitalize text-slate-700">
                          {String(land.ownership_type || '—').toLowerCase()}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(land)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <VerificationBadge status={land.verification_status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={!isActive || togglingId === land.id}
                            onClick={() => void handleDeactivate(land)}
                            role="switch"
                            aria-checked={isActive}
                            title={isActive ? 'Deactivate land record' : 'Inactive'}
                            className="inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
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
                            <span className={`text-xs font-bold ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                              {togglingId === land.id ? 'Updating...' : isActive ? 'Active' : 'Inactive'}
                            </span>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => void handleOpenEdit(land)}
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
            <span>Showing {lands.length} records (offset {skip})</span>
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
                disabled={lands.length < limit || loading}
                onClick={() => setSkip((prev) => prev + limit)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Create Land Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Register Land Record</h2>
                  <p className="text-xs text-slate-500">Add survey, ownership, location, and irrigation details.</p>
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
                <LandFormFields form={createForm} setForm={setCreateForm} farmers={farmers} isEdit={false} />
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
                    {submitting ? 'Registering...' : 'Register Land'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Land Modal */}
        {editLand && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Edit Land Record</h2>
                  <p className="text-xs font-mono text-teal-700">Survey: {editLand.survey_number || editLand.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditLand(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleEditSubmit} className="mt-5 space-y-6">
                <LandFormFields form={editForm} setForm={setEditForm} farmers={farmers} isEdit={true} />
                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditLand(null)}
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

        {/* Verify Land Modal */}
        {verifyModal && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Verify Land Record</h2>
                  <p className="text-xs font-mono text-teal-700">Survey: {verifyModal.survey_number || verifyModal.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setVerifyModal(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleVerifySubmit} className="mt-5 space-y-4">
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Verification Decision *
                  <select
                    value={verifyStatus}
                    onChange={(e) => setVerifyStatus(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                  >
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Verification Remarks
                  <textarea
                    rows={3}
                    placeholder="Enter inspection or verification remarks..."
                    value={verifyRemarks}
                    onChange={(e) => setVerifyRemarks(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 focus:bg-white resize-none"
                  />
                </label>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setVerifyModal(null)}
                    className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Submitting...' : 'Submit Verification'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Land Details Modal */}
        {detailLand && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Land Record</p>
                  <h2 className="text-lg font-black text-slate-900">
                    Survey {detailLand.survey_number || `ID-${detailLand.id}`}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <VerificationBadge status={detailLand.verification_status} />
                  <button
                    type="button"
                    onClick={() => setDetailLand(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-600 mb-2" />
                  Loading land details...
                </div>
              ) : (
                <div className="space-y-5 overflow-y-auto p-6">
                  <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-3">
                      Survey &amp; Ownership Overview
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Survey Number', detailLand.survey_number, true],
                        ['Sub-Division', detailLand.sub_division_number, true],
                        ['Ownership Type', detailLand.ownership_type],
                        ['Owner Name', detailLand.owner_name],
                        ...(String(detailLand.ownership_type || '').toUpperCase() === 'LEASED'
                          ? [
                              ['Lease Start Date', detailLand.lease_start_date, true],
                              ['Lease End Date', detailLand.lease_end_date, true],
                            ]
                          : []),
                        ['Total Area', `${detailLand.total_area ?? '—'} ${detailLand.area_unit || ''}`],
                        ['Cultivable Area', `${detailLand.cultivable_area ?? '—'} ${detailLand.area_unit || ''}`],
                        ['Document Key', detailLand.land_document_key, true],
                      ].map(([label, val, mono]) => (
                        <div key={label} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">{label}</dt>
                          <dd className={`mt-1 text-sm font-semibold text-slate-900 break-words ${mono ? 'font-mono' : ''}`}>
                            {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800 mb-3">
                      Location Details
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Village', detailLand.village],
                        ['Panchayat', detailLand.panchayat],
                        ['Taluk', detailLand.taluk],
                        ['District', detailLand.district],
                        ['State', detailLand.state],
                        ['Pincode', detailLand.pincode, true],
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

                  <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-2xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-3">
                      Soil, Irrigation &amp; Verification
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        ['Land Type', detailLand.land_type],
                        ['Soil Type', detailLand.soil_type],
                        ['Irrigation Type', detailLand.irrigation_type],
                        ['Water Source', detailLand.water_source],
                        ['Electricity', detailLand.has_electricity ? 'Yes' : 'No'],
                        ['Verification Status', detailLand.verification_status || 'Pending'],
                        [
                          'Verification Remarks',
                          detailLand.verification_remarks ||
                            (!detailLand.verification_status ||
                            String(detailLand.verification_status).toLowerCase() === 'pending'
                              ? 'Pending'
                              : '—'),
                        ],
                        ['Remarks', detailLand.remarks],
                      ].map(([label, val]) => (
                        <div key={label} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-amber-700/80">{label}</dt>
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
                    {String(detailLand.verification_status || '').toLowerCase() === 'verified'
                      ? 'This land record has been verified.'
                      : 'Review the land details above and verify when ready.'}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailLand(null)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close
                    </button>
                    {String(detailLand.verification_status || '').toLowerCase() !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyModal(detailLand);
                          setVerifyStatus('verified');
                          setVerifyRemarks(detailLand.verification_remarks || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Verify Land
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
