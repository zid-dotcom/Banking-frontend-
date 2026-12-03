import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as superadminApi from '../../services/superadminApiService';
import {
  Building2,
  PlusCircle,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Filter,
  Layers,
  MapPin,
  Check,
  ChevronDown,
  ShieldCheck,
  Landmark,
  Crown
} from 'lucide-react';
import officeBannerScene from '../../assets/AurumFX Branch and Map Pin.png';

const OFFICE_TYPES = [
  { value: 'central', label: 'Central Office', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'state', label: 'State Office', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'district', label: 'District Office', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'branch', label: 'Branch Office', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
  { value: 'shop', label: 'Agro Shop', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'warehouse', label: 'Warehouse / Storage', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'collection_centre', label: 'Collection Centre', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
];

const OFFICE_FILTER_TYPES = OFFICE_TYPES.slice(0, 4);

const LOCATION_COLUMNS = [
  { key: 'state_code', label: 'State Code', className: 'font-mono text-xs' },
  { key: 'state_name', label: 'State Name', className: '' },
  { key: 'district_code', label: 'District Code', className: 'font-mono text-xs' },
  { key: 'district_name', label: 'District Name', className: '' },
];

const CREATE_OFFICE_TYPES = [
  { value: 'state', label: 'State Office' },
  { value: 'district', label: 'District Office' },
  { value: 'branch', label: 'Branch Office' },
];

export default function SuperAdminOffices() {
  const { t } = useTranslation();
  const [offices, setOffices] = useState([]);
  const [costCentres, setCostCentres] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    office_type: '',
    parent_code: '',
  });

  // Dynamic Parent Office Loading state for Create Office Modal
  const [parentOptions, setParentOptions] = useState([]);
  const [isLoadingParents, setIsLoadingParents] = useState(false);
  const [parentLoadError, setParentLoadError] = useState(null);

  // When creating a branch / child unit, first select State Office to load its District Offices
  const [stateOptionsForBranch, setStateOptionsForBranch] = useState([]);
  const [isLoadingStates, setIsLoadingStates] = useState(false);
  const [selectedStateForBranch, setSelectedStateForBranch] = useState('');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    code: '',
    name: '',
  });

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [officeToDelete, setOfficeToDelete] = useState(null);
  const [costCentreForm, setCostCentreForm] = useState(null);
  const [isCreatingCostCentre, setIsCreatingCostCentre] = useState(false);
  const [pendingCostCentreAssignment, setPendingCostCentreAssignment] = useState(null);
  const [assignmentModal, setAssignmentModal] = useState(null);
  const [selectedCostCentreCode, setSelectedCostCentreCode] = useState('');
  const [isAssigningCostCentre, setIsAssigningCostCentre] = useState(false);

  const storedUser = useMemo(() => {
    try {
      const u = localStorage.getItem('superadmin_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  }, []);

  const currentUser = {
    name: storedUser?.name || storedUser?.full_name || 'Super Admin',
    id: storedUser?.id ? `SA-${storedUser.id}` : 'SA-001',
    avatarText: 'SA',
    role: 'Super Admin',
    office: storedUser?.office || 'Apex Central Administration',
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOffices = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, centres] = await Promise.all([
        superadminApi.getOffices(),
        superadminApi.getCostCentres(),
      ]);
      setOffices(Array.isArray(data) ? data : []);
      setCostCentres(Array.isArray(centres) ? centres : []);
    } catch (err) {
      console.error('Failed to load offices:', err);
      setError(err.message || 'Unable to load offices');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOffices();
  }, []);

  // Filtered offices
  const filteredOffices = useMemo(() => {
    return offices.filter((office) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        office.name?.toLowerCase().includes(q) ||
        office.code?.toLowerCase().includes(q) ||
        office.cost_centre?.toLowerCase().includes(q) ||
        office.parent_code?.toLowerCase().includes(q) ||
        office.state_name?.toLowerCase().includes(q) ||
        office.state_code?.toLowerCase().includes(q) ||
        office.district_name?.toLowerCase().includes(q) ||
        office.district_code?.toLowerCase().includes(q);

      const matchType = typeFilter === 'all' || office.office_type === typeFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && office.status === 'active') ||
        (statusFilter === 'inactive' && office.status === 'inactive');

      return matchQuery && matchType && matchStatus;
    });
  }, [offices, searchQuery, typeFilter, statusFilter]);

  const visibleLocationColumns = useMemo(
    () => LOCATION_COLUMNS.filter(({ key }) =>
      filteredOffices.some((office) => {
        const value = office[key];
        return value !== null && value !== undefined && String(value).trim() !== '';
      }),
    ),
    [filteredOffices],
  );

  // Statistics
  const stats = useMemo(() => {
    const total = offices.length;
    const active = offices.filter((o) => o.status === 'active').length;
    const inactive = offices.filter((o) => o.status === 'inactive').length;
    const branches = offices.filter((o) => o.office_type === 'branch').length;
    return { total, active, inactive, branches };
  }, [offices]);

  // Dynamic Parent Office Loading: Choose parent based on office type being created
  useEffect(() => {
    if (!createModalOpen) {
      setParentOptions([]);
      setStateOptionsForBranch([]);
      setSelectedStateForBranch('');
      setIsLoadingParents(false);
      setIsLoadingStates(false);
      setParentLoadError(null);
      return;
    }

    let isMounted = true;
    const type = createForm.office_type;

    if (!type) {
      setParentOptions([]);
      setStateOptionsForBranch([]);
      setSelectedStateForBranch('');
      setIsLoadingParents(false);
      setIsLoadingStates(false);
      setParentLoadError(null);
      return;
    }

    if (type === 'state') {
      setIsLoadingParents(true);
      setParentLoadError(null);
      superadminApi
        .getOffices({ office_type: 'central' })
        .then((data) => {
          if (!isMounted) return;
          const activeCentral = data.filter((o) => o.status === 'active');
          setParentOptions(activeCentral);
          if (activeCentral.length === 1) {
            setCreateForm((prev) => ({ ...prev, parent_code: activeCentral[0].code }));
          } else {
            setCreateForm((prev) => ({ ...prev, parent_code: '' }));
          }
        })
        .catch((err) => {
          if (!isMounted) return;
          console.error('Failed to load central offices for state parent:', err);
          setParentLoadError(err.message || 'Failed to load central offices');
        })
        .finally(() => {
          if (isMounted) setIsLoadingParents(false);
        });
    } else if (type === 'district') {
      setIsLoadingParents(true);
      setParentLoadError(null);
      superadminApi
        .getOffices({ office_type: 'state' })
        .then((data) => {
          if (!isMounted) return;
          const activeStates = data.filter((o) => o.status === 'active');
          setParentOptions(activeStates);
          setCreateForm((prev) => ({ ...prev, parent_code: '' }));
        })
        .catch((err) => {
          if (!isMounted) return;
          console.error('Failed to load state offices for district parent:', err);
          setParentLoadError(err.message || 'Failed to load state offices');
        })
        .finally(() => {
          if (isMounted) setIsLoadingParents(false);
        });
    } else if (type === 'branch') {
      // First load active State offices so user can select state to get its district offices
      setIsLoadingStates(true);
      setParentLoadError(null);
      setParentOptions([]);
      setCreateForm((prev) => ({ ...prev, parent_code: '' }));

      superadminApi
        .getOffices({ office_type: 'state' })
        .then((data) => {
          if (!isMounted) return;
          const activeStates = data.filter((o) => o.status === 'active');
          setStateOptionsForBranch(activeStates);
        })
        .catch((err) => {
          if (!isMounted) return;
          console.error('Failed to load state offices for branch parent:', err);
          setParentLoadError(err.message || 'Failed to load state offices');
        })
        .finally(() => {
          if (isMounted) setIsLoadingStates(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [createModalOpen, createForm.office_type]);

  // When selectedStateForBranch changes for branch:
  // Load district offices under the selected state
  useEffect(() => {
    if (!createModalOpen) return;
    const type = createForm.office_type;
    if (type !== 'branch') return;

    if (!selectedStateForBranch) {
      setParentOptions([]);
      setCreateForm((prev) => ({ ...prev, parent_code: '' }));
      return;
    }

    let isMounted = true;
    setIsLoadingParents(true);
    setParentLoadError(null);
    setCreateForm((prev) => ({ ...prev, parent_code: '' }));

    superadminApi
      .getOffices({ office_type: 'district', parent_code: selectedStateForBranch })
      .then((data) => {
        if (!isMounted) return;
        const activeDistricts = data.filter((o) => o.status === 'active');
        setParentOptions(activeDistricts);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Failed to load district offices for state:', err);
        setParentLoadError(err.message || 'Failed to load district offices for selected state');
      })
      .finally(() => {
        if (isMounted) setIsLoadingParents(false);
      });

    return () => {
      isMounted = false;
    };
  }, [createModalOpen, createForm.office_type, selectedStateForBranch]);

  // Handle Create Office
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.name.trim() || !createForm.office_type) {
      alert('Please fill out office name and select an office type.');
      return;
    }

    if (!createForm.parent_code.trim()) {
      alert(`Please select a Parent Office for this ${createForm.office_type}.`);
      return;
    }

    setIsCreating(true);
    try {
      const res = await superadminApi.createOffice({
        name: createForm.name.trim(),
        office_type: createForm.office_type,
        parent_code: createForm.parent_code.trim() || null,
      });
      showToast(`Office "${createForm.name}" created successfully! Generated code: ${res?.code || ''}`, 'success');
      setCreateModalOpen(false);
      setCreateForm({
        name: '',
        office_type: '',
        parent_code: '',
      });
      setSelectedStateForBranch('');
      fetchOffices();
    } catch (err) {
      alert(`Error creating office: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  // Handle Edit Office Name
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      alert('Please enter a valid office name.');
      return;
    }

    setIsEditing(true);
    try {
      await superadminApi.updateOfficeName(editForm.code, { name: editForm.name.trim() });
      showToast(`Office "${editForm.code}" name updated successfully!`, 'success');
      setEditModalOpen(false);
      fetchOffices();
    } catch (err) {
      alert(`Error updating office name: ${err.message}`);
    } finally {
      setIsEditing(false);
    }
  };

  // Handle Status Toggle (active/inactive)
  const handleToggleStatus = async (office) => {
    const newStatus = office.status === 'active' ? 'inactive' : 'active';
    const confirmMsg = `Are you sure you want to ${newStatus === 'active' ? 'activate' : 'deactivate'} office "${office.name}" (${office.code})?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await superadminApi.updateOfficeStatus(office.code, { status: newStatus });
      showToast(`Office status updated to ${newStatus}!`, 'success');
      fetchOffices();
    } catch (err) {
      alert(`Error updating status: ${err.message}`);
    }
  };

  // Handle Soft Delete
  const handleDeleteConfirm = async () => {
    if (!officeToDelete) return;
    setIsDeleting(true);
    try {
      await superadminApi.deleteOffice(officeToDelete.code);
      showToast(`Office "${officeToDelete.code}" deleted successfully.`, 'success');
      setDeleteModalOpen(false);
      setOfficeToDelete(null);
      fetchOffices();
    } catch (err) {
      alert(`Error deleting office: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const getOfficeTypeBadge = (type) => {
    const found = OFFICE_TYPES.find((t) => t.value === type);
    return found?.badge || 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const getOfficeTypeLabel = (type) => {
    const found = OFFICE_TYPES.find((t) => t.value === type);
    return found?.label || type;
  };

  const getOfficeCostCentre = (office) => costCentres.find((centre) =>
    (centre.branch_office_code || centre.branch_code || centre.office_code) === office.code
  ) || costCentres.find((centre) => office.cost_centre && (
    centre.code === office.cost_centre || centre.name === office.cost_centre
  ));

  const availableCostCentres = costCentres.filter((centre) =>
    !centre.branch_office_code && !centre.branch_code && !centre.office_code
  );

  const handleCreateCostCentre = async (event) => {
    event.preventDefault();
    const name = costCentreForm?.name.trim();
    if (!name) {
      showToast('Enter a cost centre name.', 'error');
      return;
    }
    setIsCreatingCostCentre(true);
    try {
      const created = await superadminApi.createCostCentre({ name });
      if (!created?.code) {
        setCostCentreForm(null);
        showToast('Cost centre created, but its generated code was not returned. Refresh the directory before assigning it.', 'error');
        await fetchOffices();
        return;
      }
      setPendingCostCentreAssignment({
        branch: costCentreForm.branch,
        centre: created,
      });
      setCostCentreForm(null);
      setToast({ message: `Cost centre "${created.name || name}" created successfully.`, type: 'success' });
      fetchOffices();
    } catch (err) {
      showToast(err.message || 'Unable to create the cost centre.', 'error');
    } finally {
      setIsCreatingCostCentre(false);
    }
  };

  const handleAssignCostCentre = async (centre, branch) => {
    setIsAssigningCostCentre(true);
    try {
      await superadminApi.assignCostCentre(centre.code, { office_code: branch.code });
      setPendingCostCentreAssignment(null);
      setAssignmentModal(null);
      setSelectedCostCentreCode('');
      showToast(`"${centre.name}" assigned to ${branch.name}.`);
      await fetchOffices();
    } catch (err) {
      showToast(err.message || 'Unable to assign the cost centre.', 'error');
    } finally {
      setIsAssigningCostCentre(false);
    }
  };

  const handleAssignmentSubmit = async (event) => {
    event.preventDefault();
    const centre = availableCostCentres.find((item) => item.code === selectedCostCentreCode);
    if (!assignmentModal) return;
    if (!centre) {
      showToast('That cost centre is no longer available. Refresh and try again.', 'error');
      await fetchOffices();
      return;
    }
    await handleAssignCostCentre(centre, assignmentModal);
  };

  return (
    <DashboardLayout role="super_admin" user={currentUser} activeTab="offices">
      <div className="space-y-6 animate-fadeIn pb-12">
        
        {/* Toast Alert */}
        {toast && (
          <div
            className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold transition-all ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white shadow-rose-500/20'
                : 'bg-emerald-600 text-white shadow-emerald-500/20'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Top Header Banner - Matching Super Admin Dashboard Theme */}
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-7 lg:p-8 border border-teal-200/60 shadow-sm relative overflow-hidden flex flex-col xl:flex-row xl:items-center justify-between gap-6 lg:gap-8">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold mb-3 border border-teal-200/60 shadow-2xs text-[#0f766e]">
              <Building2 className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>Office Hierarchy & Structural Units</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                <span>Offices Directory</span>
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              Create, organize, correct, and supervise central offices, regional state bureaus, district hubs, branches, shops, and warehouses across all jurisdictions.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Multi-Tier Nodes</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Central, Branch & Field</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Landmark className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Cost Centres</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Accounting Units</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Status Control</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Active & Inactive</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={fetchOffices}
                disabled={isLoading}
                className="px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 border border-teal-200/80 font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-teal-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Office</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 flex-shrink-0 flex items-center justify-center">
            <img
              src={officeBannerScene}
              alt="Offices Directory"
              className="h-40 sm:h-48 md:h-52 lg:h-56 w-auto object-contain drop-shadow-md select-none pointer-events-none transform hover:scale-102 transition-transform duration-300"
            />
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* 4 Stat Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Units</span>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Configured structural nodes</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active Offices</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-1">{stats.active}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Currently operational</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Inactive Offices</span>
            <p className="text-xl sm:text-2xl font-black text-amber-700 mt-1">{stats.inactive}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Suspended / Deactivated</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">Branch Hubs</span>
            <p className="text-xl sm:text-2xl font-black text-teal-700 mt-1">{stats.branches}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Member-facing units</p>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, name, cost centre..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#008579] focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {/* Type selector */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-[#008579] cursor-pointer"
            >
              <option value="all">All Office Types</option>
              {OFFICE_FILTER_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>

            {/* Status selector */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-[#008579] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={fetchOffices}
              className="underline font-bold text-xs hover:text-rose-900 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Offices Data Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-4 px-5">Code</th>
                  <th className="py-4 px-5">Account Number Code</th>
                  <th className="py-4 px-5">Office Name</th>
                  {visibleLocationColumns.map(({ key, label }) => (
                    <th key={key} className="py-4 px-5">{label}</th>
                  ))}
                  <th className="py-4 px-5">Type</th>
                  <th className="py-4 px-5">Parent Office</th>
                  <th className="py-4 px-5">Cost Centre</th>
                  <th className="py-4 px-5">Assign</th>
                  <th className="py-4 px-5">Status</th>
                  <th className="py-4 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={9 + visibleLocationColumns.length} className="py-12 text-center text-slate-400 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#00b4a7] mb-2" />
                      Loading offices from central database...
                    </td>
                  </tr>
                ) : filteredOffices.length === 0 ? (
                  <tr>
                    <td colSpan={9 + visibleLocationColumns.length} className="py-12 text-center text-slate-400 font-medium">
                      No matching offices found.
                    </td>
                  </tr>
                ) : (
                  filteredOffices.map((office) => {
                    const assignedCentre = getOfficeCostCentre(office);
                    const isBranchOffice = office.office_type === 'branch';
                    return (
                    <tr key={office.id || office.code} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-mono font-bold text-slate-900">
                        {office.code}
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-700">
                        {office.account_number_code || '—'}
                      </td>
                      <td className="py-4 px-5 font-semibold text-slate-900">
                        {office.name}
                      </td>
                      {visibleLocationColumns.map(({ key, className }) => (
                        <td key={key} className={`py-4 px-5 text-slate-600 ${className}`}>
                          {office[key] || '—'}
                        </td>
                      ))}
                      <td className="py-4 px-5">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getOfficeTypeBadge(office.office_type)}`}>
                          {getOfficeTypeLabel(office.office_type)}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-slate-500 font-mono text-xs">
                        {office.parent_code || '—'}
                      </td>
                      <td className="py-4 px-5">
                        {assignedCentre ? (
                          <div>
                            <p className="font-semibold text-slate-800">{assignedCentre.name || office.cost_centre}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">{assignedCentre.code || office.cost_centre}</p>
                          </div>
                        ) : isBranchOffice ? (
                          <button
                            type="button"
                            onClick={() => setCostCentreForm({ branch: office, name: '' })}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
                          >
                            <PlusCircle className="h-3.5 w-3.5" /> Add cost centre
                          </button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-4 px-5">
                        {isBranchOffice ? (
                          <button
                            type="button"
                            disabled={Boolean(assignedCentre) || availableCostCentres.length === 0}
                            title={assignedCentre ? 'This branch already has a cost centre' : availableCostCentres.length === 0 ? 'Create an unassigned cost centre first' : 'Assign an existing cost centre'}
                            onClick={() => {
                              setSelectedCostCentreCode(availableCostCentres[0]?.code || '');
                              setAssignmentModal(office);
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {assignedCentre ? 'Assigned' : 'Assign'}
                          </button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-4 px-5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(office)}
                          role="switch"
                          aria-checked={office.status === 'active'}
                          title={office.status === 'active' ? 'Deactivate office' : 'Activate office'}
                          className="inline-flex items-center gap-2 cursor-pointer"
                        >
                          <span className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${office.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${office.status === 'active' ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </span>
                          <span className={`text-[11px] font-bold ${office.status === 'active' ? 'text-emerald-700' : 'text-slate-500'}`}>{office.status === 'active' ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setEditForm({ code: office.code, name: office.name });
                              setEditModalOpen(true);
                            }}
                            title="Edit Office Name"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOfficeToDelete(office);
                              setDeleteModalOpen(true);
                            }}
                            title="Delete Office"
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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
        </div>

        {/* =====================================================================
            MODAL: CREATE OFFICE (POST /superadmin/offices)
           ===================================================================== */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-8 animate-scaleUp">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">Create New Office</h3>
                    <p className="text-xs text-slate-500">Configure a new operational or administrative node</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Office Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Antony Master Square Branch"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#008579] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Office Type *</label>
                  <select
                    required
                    value={createForm.office_type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setCreateForm((prev) => ({
                        ...prev,
                        office_type: nextType,
                        parent_code: '',
                      }));
                      setSelectedStateForBranch('');
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-[#008579] cursor-pointer"
                  >
                    <option value="">Select Office Type...</option>
                    {CREATE_OFFICE_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>

                {/* Parent Load Error Alert */}
                {parentLoadError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                    <span>{parentLoadError}</span>
                  </div>
                )}

                {/* Dynamic Parent Office Selection based on Office Type */}
                {createForm.office_type === 'state' ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Parent Office (Central Office) *
                      </label>
                      {isLoadingParents && (
                        <span className="text-[11px] text-teal-600 flex items-center gap-1 font-medium">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Loading central offices...
                        </span>
                      )}
                    </div>
                    <select
                      required
                      disabled={isLoadingParents}
                      value={createForm.parent_code}
                      onChange={(e) => setCreateForm({ ...createForm, parent_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:border-[#008579] focus:bg-white cursor-pointer disabled:bg-slate-100"
                    >
                      <option value="">Select Central Office...</option>
                      {parentOptions.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.name} ({o.code})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : createForm.office_type === 'district' ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Parent Office (State Office) *
                      </label>
                      {isLoadingParents && (
                        <span className="text-[11px] text-teal-600 flex items-center gap-1 font-medium">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Loading state offices...
                        </span>
                      )}
                    </div>
                    <select
                      required
                      disabled={isLoadingParents}
                      value={createForm.parent_code}
                      onChange={(e) => setCreateForm({ ...createForm, parent_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:border-[#008579] focus:bg-white cursor-pointer disabled:bg-slate-100"
                    >
                      <option value="">
                        {parentOptions.length === 0 && !isLoadingParents
                          ? 'No active state offices found'
                          : 'Select State Office...'}
                      </option>
                      {parentOptions.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.name} ({o.code})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : createForm.office_type === 'branch' ? (
                  /* Branch: District Office as Parent via State selection */
                  <div className="space-y-3 p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-700">
                          1. Select State Office (to load its Districts) *
                        </label>
                        {isLoadingStates && (
                          <span className="text-[11px] text-teal-600 flex items-center gap-1 font-medium">
                            <RefreshCw className="w-3 h-3 animate-spin" /> Loading states...
                          </span>
                        )}
                      </div>
                      <select
                        value={selectedStateForBranch}
                        onChange={(e) => setSelectedStateForBranch(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:border-[#008579] cursor-pointer"
                      >
                        <option value="">Select State Office...</option>
                        {stateOptionsForBranch.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.name} ({s.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-700">
                          2. Parent Office (District Office) *
                        </label>
                        {isLoadingParents && (
                          <span className="text-[11px] text-teal-600 flex items-center gap-1 font-medium">
                            <RefreshCw className="w-3 h-3 animate-spin" /> Loading districts...
                          </span>
                        )}
                      </div>
                      <select
                        required
                        disabled={!selectedStateForBranch || isLoadingParents}
                        value={createForm.parent_code}
                        onChange={(e) => setCreateForm({ ...createForm, parent_code: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:border-[#008579] cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value="">
                          {!selectedStateForBranch
                            ? 'First select a State Office above'
                            : parentOptions.length === 0 && !isLoadingParents
                            ? 'No active district offices found in this state'
                            : 'Select District Office...'}
                        </option>
                        {parentOptions.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.name} ({d.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : null}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="px-5 py-2 rounded-xl bg-[#008579] hover:bg-[#007066] text-white font-bold text-xs shadow-md shadow-teal-700/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isCreating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isCreating ? 'Creating...' : 'Create Office'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================================================
            MODAL: EDIT OFFICE NAME (PATCH /superadmin/offices/{office_code})
           ===================================================================== */}
        {editModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 animate-scaleUp">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-[#00b4a7]" />
                  <h3 className="text-base font-bold text-slate-900">Correct Office Name</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-400 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Office Code</label>
                  <input
                    type="text"
                    disabled
                    value={editForm.code}
                    className="w-full px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Updated Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#008579] focus:bg-white"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isEditing}
                    className="px-4 py-1.5 rounded-xl bg-[#008579] hover:bg-[#007066] text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isEditing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isEditing ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================================================
            MODAL: DELETE CONFIRMATION (DELETE /superadmin/offices/{office_code})
           ===================================================================== */}
        {deleteModalOpen && officeToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 text-center animate-scaleUp">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Soft-Delete Office?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to delete office <strong className="text-slate-800">{officeToDelete.name}</strong> ({officeToDelete.code})?
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setOfficeToDelete(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>{isDeleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {costCentreForm && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => event.target === event.currentTarget && !isCreatingCostCentre && setCostCentreForm(null)}>
            <form onSubmit={handleCreateCostCentre} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Add Cost Centre</h3>
                  <p className="mt-1 text-sm text-slate-500">For {costCentreForm.branch.name} ({costCentreForm.branch.code})</p>
                </div>
                <button type="button" disabled={isCreatingCostCentre} onClick={() => setCostCentreForm(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
              </div>
              <label className="block text-xs font-bold text-slate-600">
                Cost centre name *
                <input
                  autoFocus
                  required
                  maxLength={100}
                  value={costCentreForm.name}
                  onChange={(event) => setCostCentreForm((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="Enter a cost centre name"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-medium text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" disabled={isCreatingCostCentre} onClick={() => setCostCentreForm(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={isCreatingCostCentre} className="rounded-xl bg-[#00a99d] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {isCreatingCostCentre ? 'Creating...' : 'Create Cost Centre'}
                </button>
              </div>
            </form>
          </div>
        )}

        {pendingCostCentreAssignment && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-6 w-6" /></div>
              <h3 className="text-center text-lg font-black text-slate-900">Cost Centre Created</h3>
              <p className="mt-2 text-center text-sm leading-6 text-slate-600">
                <strong className="text-slate-800">{pendingCostCentreAssignment.centre.name}</strong> was created successfully. Would you like to assign it to <strong className="text-slate-800">{pendingCostCentreAssignment.branch.name}</strong>?
              </p>
              <div className="mt-6 flex justify-center gap-2">
                <button
                  type="button"
                  disabled={isAssigningCostCentre}
                  onClick={() => {
                    setPendingCostCentreAssignment(null);
                    fetchOffices();
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700"
                >
                  Not now
                </button>
                <button
                  type="button"
                  disabled={isAssigningCostCentre}
                  onClick={() => handleAssignCostCentre(pendingCostCentreAssignment.centre, pendingCostCentreAssignment.branch)}
                  className="rounded-xl bg-[#00a99d] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {isAssigningCostCentre ? 'Assigning...' : 'Assign to branch'}
                </button>
              </div>
            </div>
          </div>
        )}

        {assignmentModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => event.target === event.currentTarget && !isAssigningCostCentre && setAssignmentModal(null)}>
            <form onSubmit={handleAssignmentSubmit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-4">
                <h3 className="text-lg font-black text-slate-900">Assign Cost Centre</h3>
                <p className="mt-1 text-sm text-slate-500">Choose an available cost centre for {assignmentModal.name} ({assignmentModal.code}).</p>
              </div>
              <label className="block text-xs font-bold text-slate-600">
                Available cost centres
                <select required value={selectedCostCentreCode} onChange={(event) => setSelectedCostCentreCode(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-medium text-slate-800">
                  {availableCostCentres.map((centre) => <option key={centre.code} value={centre.code}>{centre.name} ({centre.code})</option>)}
                </select>
              </label>
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" disabled={isAssigningCostCentre} onClick={() => setAssignmentModal(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={isAssigningCostCentre || !selectedCostCentreCode} className="rounded-xl bg-[#00a99d] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  {isAssigningCostCentre ? 'Assigning...' : 'Assign'}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </DashboardLayout>
  );
}
