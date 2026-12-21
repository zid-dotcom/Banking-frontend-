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
  Eye,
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

const CREATE_OFFICE_TYPES = [
  { value: 'state', label: 'State Office' },
  { value: 'district', label: 'District Office' },
  { value: 'branch', label: 'Branch Office' },
];

function OfficeDetailField({ label, value }) {
  if (!hasOfficeDetailValue(value)) return null;
  const displayValue = typeof value === 'boolean' ? value ? 'Yes' : 'No' : value;

  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{displayValue}</dd>
    </div>
  );
}

function hasOfficeDetailValue(value) {
  return value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '');
}

function formatBankBalance(value) {
  if (!hasOfficeDetailValue(value)) return 'Unavailable';
  const rawBalance = String(value).trim();
  if (rawBalance.toLowerCase() === 'not initialized') return 'Not Initialized';
  const numericBalance = Number(rawBalance.replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(numericBalance)) return rawBalance;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericBalance);
}

function formatBankDateTime(value, includeTime = false) {
  if (!hasOfficeDetailValue(value)) return '—';
  const raw = String(value).trim();
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const date = new Date(hasTz || isDateOnly ? raw : `${raw}Z`);
  if (Number.isNaN(date.getTime())) return raw;
  return date
    .toLocaleString(
      'en-IN',
      includeTime
        ? {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }
        : {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          },
    )
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function humanizeBankType(value) {
  if (!hasOfficeDetailValue(value)) return '—';
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function toISTDateKey(value) {
  if (!hasOfficeDetailValue(value)) return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const d = new Date(hasTz ? raw : `${raw}Z`);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function formatCostCentreLockStatus(office, costCentre) {
  const value = costCentre?.is_locked
    ?? costCentre?.locked
    ?? costCentre?.locked_status
    ?? costCentre?.lock_status
    ?? costCentre?.is_cost_centre_locked
    ?? costCentre?.cost_centre_locked
    ?? costCentre?.cost_centre_locked_status
    ?? office?.is_cost_centre_locked
    ?? office?.cost_centre_locked
    ?? office?.cost_centre_locked_status;

  if (!hasOfficeDetailValue(value)) return undefined;
  if (typeof value === 'boolean') return value ? 'Locked' : 'Unlocked';
  const normalized = String(value).trim().toLowerCase();
  if (['locked', 'true', '1', 'yes'].includes(normalized)) return 'Locked';
  if (['unlocked', 'false', '0', 'no'].includes(normalized)) return 'Unlocked';
  return value;
}

export default function SuperAdminOffices() {
  const { t } = useTranslation();
  const [offices, setOffices] = useState([]);
  const [costCentres, setCostCentres] = useState([]);
  const [branchBankBalances, setBranchBankBalances] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState(null);
  const [officeDetails, setOfficeDetails] = useState(null);
  const [bankFilterFromDate, setBankFilterFromDate] = useState('');
  const [bankFilterToDate, setBankFilterToDate] = useState('');
  const [bankAppliedRange, setBankAppliedRange] = useState(null);
  const [bankDateFilterError, setBankDateFilterError] = useState('');
  const [createdBranchForCredit, setCreatedBranchForCredit] = useState(null);
  const [bankCreditTarget, setBankCreditTarget] = useState(null);
  const [bankCreditAmount, setBankCreditAmount] = useState('');
  const [bankCreditNote, setBankCreditNote] = useState('');
  const [isSubmittingBankCredit, setIsSubmittingBankCredit] = useState(false);
  const [bankCreditError, setBankCreditError] = useState('');
  const [bankCreditRefreshError, setBankCreditRefreshError] = useState('');
  const [bankCreditSuccess, setBankCreditSuccess] = useState('');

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

  const loadBranchBankBalance = async (branchCode, params = {}) => {
    const normalizedBranchCode = String(branchCode ?? '').trim();
    if (!normalizedBranchCode) return false;

    setBranchBankBalances((previous) => ({
      ...previous,
      [normalizedBranchCode]: { status: 'loading' },
    }));
    try {
      const data = await superadminApi.getBranchBankBalance(normalizedBranchCode, params);
      setBranchBankBalances((previous) => ({
        ...previous,
        [normalizedBranchCode]: { status: 'loaded', data },
      }));
      return true;
    } catch (balanceError) {
      setBranchBankBalances((previous) => ({
        ...previous,
        [normalizedBranchCode]: {
          status: 'error',
          message: balanceError.message || 'Unable to load bank balance.',
        },
      }));
      return false;
    }
  };

  const fetchOffices = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, centres] = await Promise.all([
        superadminApi.getOffices(),
        superadminApi.getCostCentres(),
      ]);
      const officeList = Array.isArray(data) ? data : [];
      const branches = officeList.filter((office) => office.office_type === 'branch' && office.code);
      const loadingBalances = {};
      branches.forEach((branch) => {
        loadingBalances[branch.code] = { status: 'loading' };
      });
      setOffices(officeList);
      setCostCentres(Array.isArray(centres) ? centres : []);
      setBranchBankBalances(loadingBalances);
      branches.forEach((branch) => {
        void loadBranchBankBalance(branch.code);
      });
    } catch (err) {
      console.error('Failed to load offices:', err);
      setError(err.message || 'Unable to load offices');
    } finally {
      setIsLoading(false);
    }
  };

  const openBankCreditModal = (branch) => {
    setCreatedBranchForCredit(null);
    setBankCreditTarget(branch);
    setBankCreditAmount('');
    setBankCreditNote('');
    setBankCreditError('');
    setBankCreditRefreshError('');
    setBankCreditSuccess('');
  };

  const handleBankCreditSubmit = async (event) => {
    event.preventDefault();
    if (!bankCreditTarget?.code || isSubmittingBankCredit) return;

    const rawAmount = bankCreditAmount.trim();
    const amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount < 0) {
      setBankCreditError('Enter a valid credit amount of zero or more.');
      return;
    }

    setIsSubmittingBankCredit(true);
    setBankCreditError('');
    setBankCreditRefreshError('');
    setBankCreditSuccess('');
    try {
      const trimmedNote = bankCreditNote.trim();
      await superadminApi.createBranchBankCredit(bankCreditTarget.code, {
        amount,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
      setBankCreditAmount('');
      setBankCreditNote('');

      const refreshed = await loadBranchBankBalance(bankCreditTarget.code);
      if (!refreshed) {
        setBankCreditRefreshError('Credit was added, but the latest balance could not be refreshed.');
      }
      setBankCreditSuccess('Bank credit added successfully.');
    } catch (creditError) {
      setBankCreditError(creditError.message || 'Unable to add bank credit.');
    } finally {
      setIsSubmittingBankCredit(false);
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
    const createdOfficeName = createForm.name.trim();
    const createdOfficeType = createForm.office_type;
    try {
      const res = await superadminApi.createOffice({
        name: createdOfficeName,
        office_type: createdOfficeType,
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
      if (createdOfficeType === 'branch' && res?.code) {
        setCreatedBranchForCredit({
          ...res,
          code: res.code,
          name: res.name || createdOfficeName,
          office_type: 'branch',
        });
      } else if (createdOfficeType === 'branch') {
        showToast('Branch created, but the API did not return its branch code for initial bank credit.', 'error');
      }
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

  const officeDetailsCostCentre = officeDetails ? getOfficeCostCentre(officeDetails) : null;
  const officeCostCentreFallback = typeof officeDetails?.cost_centre === 'string'
    ? officeDetails.cost_centre
    : undefined;
  const officeDetailsCostCentreCode = officeDetailsCostCentre?.code
    || officeDetails?.cost_centre_code
    || officeCostCentreFallback;
  const officeDetailsCostCentreName = officeDetailsCostCentre?.name
    || officeDetails?.cost_centre_name
    || (officeCostCentreFallback && officeCostCentreFallback !== officeDetailsCostCentreCode
      ? officeCostCentreFallback
      : undefined);
  const officeDetailsCostCentreStatus = officeDetailsCostCentre?.status
    ?? (typeof officeDetailsCostCentre?.is_active === 'boolean'
      ? officeDetailsCostCentre.is_active ? 'Active' : 'Inactive'
      : undefined);
  const officeDetailsCostCentreFields = [
    {
      label: 'Assigned Office Code',
      value: officeDetailsCostCentre?.branch_office_code
        || officeDetailsCostCentre?.branch_code
        || officeDetailsCostCentre?.office_code,
    },
    { label: 'Cost Centre Status', value: officeDetailsCostCentreStatus },
    { label: 'Description', value: officeDetailsCostCentre?.description },
  ].filter(({ value }) => hasOfficeDetailValue(value));
  const officeDetailsStatus = officeDetails?.status === 'active'
    ? 'Active'
    : officeDetails?.status === 'inactive' ? 'Inactive' : officeDetails?.status;
  const officeDetailsParent = officeDetails?.parent_office_name
    || officeDetails?.parent_name
    || officeDetails?.parent_code;
  const officeDetailsLockStatus = officeDetails
    ? formatCostCentreLockStatus(officeDetails, officeDetailsCostCentre)
    : undefined;
  const hasBasicOfficeDetails = [
    officeDetails?.code,
    officeDetails?.account_number_code,
    officeDetails?.name,
    getOfficeTypeLabel(officeDetails?.office_type),
    officeDetailsStatus,
  ].some(hasOfficeDetailValue);
  const hasHierarchyDetails = [
    officeDetailsParent,
    officeDetails?.state_code,
    officeDetails?.state_name,
    officeDetails?.district_code,
    officeDetails?.district_name,
  ].some(hasOfficeDetailValue);
  const hasCostCentreDetails = [
    officeDetailsCostCentreCode,
    officeDetailsCostCentreName,
    officeDetailsLockStatus,
    ...officeDetailsCostCentreFields.map(({ value }) => value),
  ].some(hasOfficeDetailValue);
  const showOfficeCostCentreSection = hasCostCentreDetails || officeDetails?.office_type === 'branch';
  const showBankBalanceSection = officeDetails?.office_type === 'branch';
  const officeDetailsBankBalance = officeDetails ? branchBankBalances[officeDetails.code] : null;
  const officeDetailsSectionCount = [hasBasicOfficeDetails, hasHierarchyDetails, showOfficeCostCentreSection, showBankBalanceSection]
    .filter(Boolean)
    .length;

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

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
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
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] px-4 py-2 text-xs font-bold text-slate-950 shadow-sm shadow-teal-500/20 transition-all hover:from-[#009b8f] hover:to-[#0f9f90] active:scale-95"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Create Office</span>
            </button>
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
                  <th className="whitespace-nowrap py-3 px-3">Office Code</th>
                  <th className="whitespace-nowrap py-3 px-3">Office Name</th>
                  <th className="whitespace-nowrap py-3 px-3">Office Type</th>
                  <th className="whitespace-nowrap py-3 px-3">Parent Office</th>
                  <th className="whitespace-nowrap py-3 px-3">Status</th>
                  <th className="whitespace-nowrap py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#00b4a7] mb-2" />
                      Loading offices from central database...
                    </td>
                  </tr>
                ) : filteredOffices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      No matching offices found.
                    </td>
                  </tr>
                ) : (
                  filteredOffices.map((office) => {
                    return (
                    <tr key={office.id || office.code} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-mono text-xs font-bold text-slate-900">
                        {office.code}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {office.name}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getOfficeTypeBadge(office.office_type)}`}>
                          {getOfficeTypeLabel(office.office_type)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 font-mono text-xs">
                        {office.parent_code || '—'}
                      </td>
                      <td className="py-3 px-3">
                        {office.office_type === 'central' ? (
                          <span className={`text-[11px] font-bold ${office.status === 'active' ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {office.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        ) : (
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
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setBankFilterFromDate('');
                              setBankFilterToDate('');
                              setBankAppliedRange(null);
                              setBankDateFilterError('');
                              setOfficeDetails(office);
                            }}
                            title="View Office Details"
                            aria-label={`View details for ${office.name || office.code}`}
                            className="p-1.5 rounded-lg text-teal-700 hover:text-teal-900 hover:bg-teal-50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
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

        {officeDetails && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
            onClick={() => setOfficeDetails(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="office-details-title"
              className={`max-h-[90vh] w-full ${officeDetailsSectionCount > 1 ? 'max-w-6xl' : 'max-w-md'} overflow-y-auto rounded-2xl border border-slate-100 bg-white p-4 shadow-2xl sm:p-6`}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 id="office-details-title" className="text-lg font-bold text-slate-900">Office Details</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{officeDetails.name || officeDetails.code || 'Selected office'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOfficeDetails(null)}
                  aria-label="Close office details"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className={`grid gap-3 ${officeDetailsSectionCount > 1 ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                {hasBasicOfficeDetails && (
                  <section className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Building2 className="h-4 w-4 text-teal-700" />
                    Basic Office Information
                  </h3>
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <OfficeDetailField label="Office Code" value={officeDetails.code} />
                    <OfficeDetailField label="Account Number Code" value={officeDetails.account_number_code} />
                    <OfficeDetailField label="Office Name" value={officeDetails.name} />
                    <OfficeDetailField label="Office Type" value={getOfficeTypeLabel(officeDetails.office_type)} />
                    <OfficeDetailField label="Status" value={officeDetailsStatus} />
                  </dl>
                  </section>
                )}

                {hasHierarchyDetails && (
                  <section className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <MapPin className="h-4 w-4 text-teal-700" />
                    Hierarchy &amp; Location
                  </h3>
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <OfficeDetailField label="Parent Office" value={officeDetailsParent} />
                    <OfficeDetailField label="State Code" value={officeDetails.state_code} />
                    <OfficeDetailField label="State Name" value={officeDetails.state_name} />
                    <OfficeDetailField label="District Code" value={officeDetails.district_code} />
                    <OfficeDetailField label="District Name" value={officeDetails.district_name} />
                  </dl>
                  </section>
                )}

                {showOfficeCostCentreSection && (
                  <section className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Landmark className="h-4 w-4 text-teal-700" />
                    Cost Centre Information
                  </h3>
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <OfficeDetailField label="Cost Centre Code" value={officeDetailsCostCentreCode} />
                    <OfficeDetailField label="Cost Centre Name" value={officeDetailsCostCentreName} />
                    <OfficeDetailField
                      label="Cost Centre Locked Status"
                      value={officeDetailsLockStatus}
                    />
                    {officeDetailsCostCentreFields.map(({ label, value }) => (
                      <OfficeDetailField key={label} label={label} value={value} />
                    ))}
                  </dl>
                  {officeDetails.office_type === 'branch' && (
                    officeDetailsCostCentre ? (
                      <span className="mt-3 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        Assigned
                      </span>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const branch = officeDetails;
                            setOfficeDetails(null);
                            setCostCentreForm({ branch, name: '' });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" /> Add cost centre
                        </button>
                        <button
                          type="button"
                          disabled={availableCostCentres.length === 0}
                          title={availableCostCentres.length === 0 ? 'Create an unassigned cost centre first' : 'Assign an existing cost centre'}
                          onClick={() => {
                            const branch = officeDetails;
                            setSelectedCostCentreCode(availableCostCentres[0]?.code || '');
                            setOfficeDetails(null);
                            setAssignmentModal(branch);
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Assign existing
                        </button>
                      </div>
                    )
                  )}
                  </section>
                )}

                {showBankBalanceSection && (
                  <section className="flex flex-col justify-between rounded-xl border border-slate-200 p-3.5">
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                          <Landmark className="h-4 w-4 text-teal-700" />
                          Bank Balance
                        </h3>
                        <button
                          type="button"
                          onClick={() => openBankCreditModal(officeDetails)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add Bank Credit
                        </button>
                      </div>
                      {officeDetailsBankBalance?.status === 'loading' ? (
                        <p className="flex items-center gap-2 text-sm text-slate-500">
                          <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
                          Loading branch bank balance...
                        </p>
                      ) : officeDetailsBankBalance?.status === 'error' ? (
                        <div>
                          <p role="alert" className="text-sm text-rose-700">
                            Unable to load balance: {officeDetailsBankBalance.message}
                          </p>
                          <button
                            type="button"
                            onClick={() => void loadBranchBankBalance(officeDetails.code)}
                            className="mt-2 text-xs font-bold text-teal-700 underline underline-offset-2"
                          >
                            Retry balance
                          </button>
                        </div>
                      ) : officeDetailsBankBalance?.status === 'loaded' ? (() => {
                        const bankPayload = officeDetailsBankBalance.data || {};
                        const txList = Array.isArray(bankPayload.transactions) ? bankPayload.transactions : [];
                        const todayIST = toISTDateKey(new Date().toISOString());
                        const effectiveRange = bankAppliedRange || { from_date: todayIST, to_date: todayIST };
                        const filteredTxList = txList.filter((tx) => {
                          const d = toISTDateKey(tx?.business_date || tx?.occurred_at);
                          return d && d >= effectiveRange.from_date && d <= effectiveRange.to_date;
                        });
                        const totalCredits = filteredTxList.filter((tx) =>
                          /credit|inflow|received|^in$/i.test(String(tx?.direction || '')),
                        ).length;
                        const totalDebits = filteredTxList.filter((tx) =>
                          /debit|outflow|withdrawal|^out$/i.test(String(tx?.direction || '')),
                        ).length;
                        return (
                        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <div className="min-w-0 rounded-xl border border-teal-200/80 bg-teal-50/40 p-3 sm:col-span-3">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-teal-800">Current Balance</dt>
                            <dd className="mt-1 whitespace-nowrap text-lg font-black tabular-nums text-teal-900">
                              {formatBankBalance(bankPayload.current_balance)}
                            </dd>
                          </div>
                          <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Total Credits</dt>
                            <dd className="mt-1 text-sm font-black tabular-nums text-emerald-700">
                              {String(totalCredits)}
                            </dd>
                          </div>
                          <div className="min-w-0 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-rose-700">Total Debits</dt>
                            <dd className="mt-1 text-sm font-black tabular-nums text-rose-700">
                              {String(totalDebits)}
                            </dd>
                          </div>
                          <div className="min-w-0 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-sky-800">Total Transactions</dt>
                            <dd className="mt-1 text-sm font-black tabular-nums text-sky-900">
                              {String(filteredTxList.length)}
                            </dd>
                          </div>
                        </dl>
                        );
                      })() : (
                        <p className="text-sm text-slate-500">Balance has not been loaded.</p>
                      )}
                    </div>
                  </section>
                )}

                {showBankBalanceSection && officeDetailsBankBalance?.status === 'loaded' && (() => {
                  const rawCredits = Array.isArray(officeDetailsBankBalance.data?.credits) ? officeDetailsBankBalance.data.credits : [];
                  const rawTransactions = Array.isArray(officeDetailsBankBalance.data?.transactions) ? officeDetailsBankBalance.data.transactions : [];
                  const todayIST = toISTDateKey(new Date().toISOString());
                  const effectiveRange = bankAppliedRange || { from_date: todayIST, to_date: todayIST };
                  const filteredCredits = rawCredits.filter((credit) => {
                    const d = toISTDateKey(credit.credited_at);
                    return d && d >= effectiveRange.from_date && d <= effectiveRange.to_date;
                  });
                  const filteredTransactions = rawTransactions.filter((tx) => {
                    const d = toISTDateKey(tx.business_date || tx.occurred_at);
                    return d && d >= effectiveRange.from_date && d <= effectiveRange.to_date;
                  });

                  return (
                  <>
                    <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 md:col-span-2">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!bankFilterFromDate && !bankFilterToDate) {
                            setBankDateFilterError('');
                            setBankAppliedRange(null);
                            void loadBranchBankBalance(officeDetails.code);
                            return;
                          }
                          const from = bankFilterFromDate || bankFilterToDate;
                          const to = bankFilterToDate || bankFilterFromDate;
                          if (from > to) {
                            setBankDateFilterError('From Date must be on or before To Date.');
                            return;
                          }
                          const range = { from_date: from, to_date: to };
                          setBankDateFilterError('');
                          setBankAppliedRange(range);
                          void loadBranchBankBalance(officeDetails.code, range);
                        }}
                        className="flex flex-col gap-3 sm:flex-row sm:items-end"
                      >
                        <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
                          From Date
                          <input
                            type="date"
                            value={bankFilterFromDate}
                            onChange={(e) => setBankFilterFromDate(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-800 outline-none focus:border-teal-500"
                          />
                        </label>
                        <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
                          To Date
                          <input
                            type="date"
                            value={bankFilterToDate}
                            onChange={(e) => setBankFilterToDate(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-800 outline-none focus:border-teal-500"
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            <Search className="h-3.5 w-3.5" />
                            Apply Filter
                          </button>
                          {(bankFilterFromDate || bankFilterToDate || bankAppliedRange) && (
                            <button
                              type="button"
                              onClick={() => {
                                setBankFilterFromDate('');
                                setBankFilterToDate('');
                                setBankAppliedRange(null);
                                setBankDateFilterError('');
                                void loadBranchBankBalance(officeDetails.code);
                              }}
                              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </form>
                      {bankDateFilterError && (
                        <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{bankDateFilterError}</p>
                      )}
                    </section>

                    <section className="rounded-xl border border-slate-200 p-3 md:col-span-2">
                      <h3 className="mb-3 flex items-center justify-between gap-2 text-sm font-bold text-slate-800">
                        <span className="flex items-center gap-2">
                          <Landmark className="h-4 w-4 text-emerald-700" />
                          Bank Credits History
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {filteredCredits.length} {filteredCredits.length === 1 ? 'record' : 'records'}
                        </span>
                      </h3>
                      {filteredCredits.length > 0 ? (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full min-w-[38rem] text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              <tr>
                                <th className="border-b border-slate-200 px-3 py-2.5">Credited Date &amp; Time</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 text-right">Amount</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 text-right">Balance After</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Credited By</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Note</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredCredits.map((credit, idx) => (
                                <tr key={credit.id ?? `credit-${idx}`} className="hover:bg-teal-50/30">
                                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                    {formatBankDateTime(credit.credited_at, true)}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                                    +{formatBankBalance(credit.amount)}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">
                                    {formatBankBalance(credit.balance_after)}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                                    {credit.credited_by_name || '—'}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600">
                                    {credit.note || '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                          No bank credits recorded for this branch.
                        </p>
                      )}
                    </section>

                    <section className="rounded-xl border border-slate-200 p-3 md:col-span-2">
                      <h3 className="mb-3 flex items-center justify-between gap-2 text-sm font-bold text-slate-800">
                        <span className="flex items-center gap-2">
                          <Landmark className="h-4 w-4 text-teal-700" />
                          Bank Transaction History
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {filteredTransactions.length} {filteredTransactions.length === 1 ? 'transaction' : 'transactions'}
                        </span>
                      </h3>
                      {filteredTransactions.length > 0 ? (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full min-w-[48rem] text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              <tr>
                                <th className="border-b border-slate-200 px-3 py-2.5">Business Date</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Transaction Type</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Direction</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 text-right">Amount</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 text-right">Balance After</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Performed By</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Date &amp; Time</th>
                                <th className="border-b border-slate-200 px-3 py-2.5">Note</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredTransactions.map((tx, idx) => {
                                const dir = String(tx.direction || '').toLowerCase();
                                const isCredit = /credit|inflow|received|^in$/.test(dir);
                                const isDebit = /debit|outflow|withdrawal|^out$/.test(dir);
                                return (
                                  <tr key={tx.id ?? `tx-${idx}`} className="hover:bg-teal-50/30">
                                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                      {formatBankDateTime(tx.business_date)}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-800">
                                      {humanizeBankType(tx.transaction_type)}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5">
                                      <span
                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                          isCredit
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : isDebit
                                              ? 'bg-rose-50 text-rose-700'
                                              : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {isCredit ? 'Credit' : isDebit ? 'Debit' : humanizeBankType(tx.direction)}
                                      </span>
                                    </td>
                                    <td
                                      className={`whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums ${
                                        isCredit ? 'text-emerald-700' : isDebit ? 'text-rose-700' : 'text-slate-800'
                                      }`}
                                    >
                                      {isCredit ? '+' : isDebit ? '-' : ''}
                                      {formatBankBalance(tx.amount)}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">
                                      {formatBankBalance(tx.balance_after)}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                                      {tx.actor_name || '—'}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                      {formatBankDateTime(tx.occurred_at, true)}
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600">
                                      {tx.note || '—'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                          No bank transactions recorded for this branch.
                        </p>
                      )}
                    </section>
                  </>
                  );
                })()}
              </div>
            </section>
          </div>
        )}

        {createdBranchForCredit && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="initial-bank-credit-title"
              className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-5 shadow-2xl"
            >
              <h2 id="initial-bank-credit-title" className="text-lg font-bold text-slate-900">
                Branch Created Successfully
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Add an initial bank credit for {createdBranchForCredit.name} ({createdBranchForCredit.code}) now?
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatedBranchForCredit(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Skip for Now
                </button>
                <button
                  type="button"
                  onClick={() => openBankCreditModal(createdBranchForCredit)}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  <PlusCircle className="h-4 w-4" />
                  Add Initial Bank Credit
                </button>
              </div>
            </section>
          </div>
        )}

        {bankCreditTarget && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSubmittingBankCredit) setBankCreditTarget(null);
            }}
          >
            <form
              onSubmit={handleBankCreditSubmit}
              className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 id="branch-bank-credit-title" className="text-lg font-bold text-slate-900">Add Bank Credit</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {bankCreditTarget.name} <span className="font-mono text-xs">({bankCreditTarget.code})</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBankCreditTarget(null)}
                  disabled={isSubmittingBankCredit}
                  aria-label="Close bank credit form"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {bankCreditError && (
                <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  {bankCreditError}
                </p>
              )}
              {bankCreditRefreshError && (
                <p role="alert" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  {bankCreditRefreshError}
                </p>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Credit Amount
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={bankCreditAmount}
                  onChange={(event) => setBankCreditAmount(event.target.value)}
                  disabled={isSubmittingBankCredit}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50"
                  placeholder="0.00"
                />
              </label>
              <label className="mt-3 grid gap-1.5 text-xs font-bold text-slate-700">
                Note (optional)
                <textarea
                  value={bankCreditNote}
                  onChange={(event) => setBankCreditNote(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  disabled={isSubmittingBankCredit}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500 disabled:opacity-50"
                  placeholder="Add a note for this credit"
                />
              </label>
              <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setBankCreditTarget(null)}
                  disabled={isSubmittingBankCredit}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBankCredit}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmittingBankCredit && <RefreshCw className="h-4 w-4 animate-spin" />}
                  {isSubmittingBankCredit ? 'Submitting...' : 'Add Bank Credit'}
                </button>
              </div>
            </form>
          </div>
        )}

        {bankCreditSuccess && !isSubmittingBankCredit && bankCreditTarget && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="bank-credit-success-title"
              className="w-full max-w-sm rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <h2 id="bank-credit-success-title" className="mt-4 text-lg font-bold text-slate-900">
                Bank Credit Added Successfully
              </h2>
              <p role="status" className="mt-2 text-sm text-slate-600">
                The bank credit for {bankCreditTarget.name} ({bankCreditTarget.code}) was saved.
              </p>
              {bankCreditRefreshError && (
                <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-800">
                  {bankCreditRefreshError}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  const branch = bankCreditTarget;
                  setBankCreditSuccess('');
                  setBankCreditTarget(null);
                  setOfficeDetails(branch);
                }}
                className="mt-5 w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
              >
                OK
              </button>
            </section>
          </div>
        )}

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
