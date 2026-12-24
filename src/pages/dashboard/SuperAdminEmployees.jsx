import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as superadminApi from '../../services/superadminApiService';
import { updateHrEmployeeStatus } from '../../services/itHrApiService';
import {
  Users,
  PlusCircle,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Building2,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
  UserCheck,
  UserX,
  Lock,
  Eye,
  EyeOff,
  CreditCard,
  MapPin,
  Pencil,
} from 'lucide-react';

const OFFICE_FILTER_TYPES = [
  { value: 'central', label: 'Central Office' },
  { value: 'state', label: 'State Office' },
  { value: 'district', label: 'District Office' },
  { value: 'branch', label: 'Branch Office' },
];

export default function SuperAdminEmployees() {
  const { t } = useTranslation();
  const [employees, setEmployees] = useState([]);
  const [offices, setOffices] = useState([]);
  const [roles, setRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [officeTypeFilter, setOfficeTypeFilter] = useState('all');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Add Employee Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    role_code: '',
    office_code: '',
    phone: '',
    email: '',
    address: '',
    aadhaar_number: '',
    joining_date: new Date().toISOString().split('T')[0],
    password: '',
  });

  // Edit Employee Modal & Status Toggle
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusLoadingCode, setStatusLoadingCode] = useState(null);
  const [editFormData, setEditFormData] = useState({
    full_name: '',
    role_code: '',
    office_code: '',
    phone: '',
    email: '',
    address: '',
    aadhaar_number: '',
    joining_date: '',
  });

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

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [empData, offData, roleData] = await Promise.all([
        superadminApi.getEmployees().catch(() => []),
        superadminApi.getOffices().catch(() => []),
        superadminApi.getRoles().catch(() => []),
      ]);
      setEmployees(Array.isArray(empData) ? empData : []);
      setOffices(Array.isArray(offData) ? offData : []);
      setRoles(Array.isArray(roleData) ? roleData : []);

      // Set default form values if available
      if (offData.length > 0 && !formData.office_code) {
        setFormData((prev) => ({
          ...prev,
          office_code: offData[0].code,
        }));
      }
      if (roleData.length > 0 && !formData.role_code) {
        setFormData((prev) => ({
          ...prev,
          role_code: roleData[0].code,
        }));
      }
    } catch (err) {
      console.error('Failed to load employee directory:', err);
      setError(err.message || 'Unable to load employee records');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const officesByCode = useMemo(
    () => new Map(offices.map((office) => [office.code, office])),
    [offices],
  );

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        emp.full_name?.toLowerCase().includes(q) ||
        emp.employee_code?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.phone?.includes(q) ||
        emp.aadhaar_last4?.toString().includes(q) ||
        emp.address?.toLowerCase().includes(q);

      const employeeOffice = officesByCode.get(emp.office_code);
      const matchOfficeType =
        officeTypeFilter === 'all' ||
        employeeOffice?.office_type?.toLowerCase() === officeTypeFilter;
      const matchOffice = officeFilter === 'all' || emp.office_code === officeFilter;
      const matchRole = roleFilter === 'all' || emp.role_code === roleFilter;
      const matchStatus = statusFilter === 'all' || emp.status === statusFilter;

      return matchQuery && matchOfficeType && matchOffice && matchRole && matchStatus;
    });
  }, [employees, officesByCode, searchQuery, officeTypeFilter, officeFilter, roleFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status === 'active' || e.status === 'ACTIVE').length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [employees]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.full_name.trim() || !formData.role_code || !formData.office_code) {
      alert('Please fill out full name, select a role, and select an office.');
      return;
    }
    if (!formData.password.trim()) {
      alert('Please enter an initial password for login.');
      return;
    }

    setIsCreating(true);
    try {
      const res = await superadminApi.createEmployee({
        full_name: formData.full_name.trim(),
        role_code: formData.role_code,
        office_code: formData.office_code,
        phone: formData.phone.trim() || null,
        email: formData.email.trim() || null,
        address: formData.address.trim() || null,
        aadhaar_number: formData.aadhaar_number.trim() || null,
        joining_date: formData.joining_date || null,
        password: formData.password.trim(),
      });

      showToast(`Employee & login created! Code: ${res.employee_code || 'Generated'}`, 'success');
      setCreateModalOpen(false);
      setFormData({
        full_name: '',
        role_code: roles[0]?.code || '',
        office_code: offices[0]?.code || '',
        phone: '',
        email: '',
        address: '',
        aadhaar_number: '',
        joining_date: new Date().toISOString().split('T')[0],
        password: '',
      });
      loadData();
    } catch (err) {
      alert(`Error creating employee: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (emp) => {
    setEditingEmployee(emp);
    setEditFormData({
      full_name: emp.full_name || '',
      role_code: emp.role_code || '',
      office_code: emp.office_code || '',
      phone: emp.phone || '',
      email: emp.email || '',
      address: emp.address || '',
      aadhaar_number: emp.aadhaar_number || '',
      joining_date: emp.joining_date || '',
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingEmployee) return;
    if (!editFormData.full_name.trim() || !editFormData.role_code || !editFormData.office_code) {
      showToast('Full name, role, and office are required.', 'error');
      return;
    }

    setIsUpdating(true);
    try {
      await superadminApi.updateEmployee(editingEmployee.employee_code, {
        full_name: editFormData.full_name.trim(),
        role_code: editFormData.role_code,
        office_code: editFormData.office_code,
        phone: editFormData.phone.trim() || null,
        email: editFormData.email.trim() || null,
        address: editFormData.address.trim() || null,
        aadhaar_number: editFormData.aadhaar_number.trim() || null,
        joining_date: editFormData.joining_date || null,
      });
      showToast(`Updated employee ${editingEmployee.employee_code}.`, 'success');
      setEditModalOpen(false);
      setEditingEmployee(null);
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to update employee.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    const isActive = String(emp.status || 'active').toLowerCase() === 'active';
    const nextStatus = isActive ? 'inactive' : 'active';
    setStatusLoadingCode(emp.employee_code);
    try {
      await updateHrEmployeeStatus(emp.employee_code, { status: nextStatus });
      setEmployees((prev) =>
        prev.map((item) =>
          item.employee_code === emp.employee_code
            ? { ...item, status: nextStatus }
            : item
        )
      );
      showToast(`Employee ${emp.employee_code} marked ${nextStatus}.`, 'success');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to update employee status.', 'error');
    } finally {
      setStatusLoadingCode(null);
    }
  };

  return (
    <DashboardLayout role="super_admin" user={currentUser} activeTab="employees">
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
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-7 lg:p-8 border border-teal-200/60 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 lg:gap-8">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold mb-3 border border-teal-200/60 shadow-2xs text-[#0f766e]">
              <Users className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>Personnel Directory & Employment Records</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                <span>Employee Registry</span>
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              Maintain accurate employment records, official designation codes, contact details, and office postings across all cooperative society branches.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <UserCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Staff Service</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Active Profiles</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Branch Postings</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Society Network</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Payroll Synced</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Verified Records</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 flex-shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={loadData}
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
              <span>Add Employee</span>
            </button>
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Employees</span>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Recorded on statutory roll</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active Staff</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-1">{stats.active}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">In active service</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Inactive Staff</span>
            <p className="text-xl sm:text-2xl font-black text-amber-700 mt-1">{stats.inactive}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Relieved / Resigned / On Leave</p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, name, phone, email..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
            {/* Office type filter */}
            <select
              value={officeTypeFilter}
              onChange={(e) => setOfficeTypeFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
            >
              <option value="all">All Office Types</option>
              {OFFICE_FILTER_TYPES.map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>

            {/* Office filter */}
            <select
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
            >
              <option value="all">All Offices</option>
              {offices.map((o) => (
                <option key={o.code} value={o.code}>{o.name} ({o.code})</option>
              ))}
            </select>

            {/* Role filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
            >
              <option value="all">All Roles</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
              ))}
            </select>

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
   
        {/* Error notice */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={loadData} className="underline font-bold text-xs hover:text-rose-900 cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {/* Employees Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-4 px-5">Emp Code</th>
                  <th className="py-4 px-5">Full Name</th>
                  <th className="py-4 px-5">Designation</th>
                  <th className="py-4 px-5">Assigned Office code</th>
                  <th className="py-4 px-5">Contact Info</th>
                  <th className="py-4 px-5">Aadhaar Last 4 Digits</th>
                  <th className="py-4 px-5">Address</th>
                  <th className="py-4 px-5">Joining Date</th>
                  <th className="py-4 px-5">Status</th>
                  <th className="py-4 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan="10" className="py-12 text-center text-slate-400 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-teal-500 mb-2" />
                      Loading employees from central database...
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="py-12 text-center text-slate-400 font-medium">
                      No matching employee records found.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id || emp.employee_code} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-mono font-bold text-slate-900">
                        {emp.employee_code}
                      </td>
                      <td className="py-4 px-5 font-bold text-slate-900">
                        {emp.full_name}
                      </td>
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{emp.role_name || emp.role_code}</span>
                        </span>
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-600 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          <Building2 className="w-3 h-3 text-slate-500" />
                          <span>{emp.office_code || '—'}</span>
                        </span>
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-600 space-y-0.5">
                        {emp.phone && (
                          <div className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{emp.phone}</span>
                          </div>
                        )}
                        {emp.email && (
                          <div className="flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{emp.email}</span>
                          </div>
                        )}
                        {!emp.phone && !emp.email && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-600 font-mono">
                        {emp.aadhaar_last4 !== null &&
                        emp.aadhaar_last4 !== undefined &&
                        emp.aadhaar_last4 !== '' ? (
                          <span className="inline-flex items-center gap-1">
                            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                            <span>{emp.aadhaar_last4}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-600 max-w-[200px] truncate" title={emp.address || ''}>
                        {emp.address ? (
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="truncate">{emp.address}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-slate-600 text-xs font-mono">
                        {emp.joining_date || '—'}
                      </td>
                      <td className="py-4 px-5">
                        {(() => {
                          const isActive = String(emp.status || 'active').toLowerCase() === 'active';
                          const isToggling = statusLoadingCode === emp.employee_code;
                          return (
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleToggleStatus(emp)}
                              role="switch"
                              aria-checked={isActive}
                              title={isActive ? 'Deactivate employee' : 'Activate employee'}
                              className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <span className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isActive ? 'translate-x-5' : 'translate-x-0.5'}`} />
                              </span>
                              <span className={`text-[11px] font-bold ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                                {isToggling ? 'Updating...' : isActive ? 'Active' : 'Inactive'}
                              </span>
                            </button>
                          );
                        })()}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* =====================================================================
            MODAL: ADD EMPLOYEE (POST /superadmin/employees)
           ===================================================================== */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-8 animate-scaleUp">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">Add Employee Record</h3>
                    <p className="text-xs text-slate-500">Employee code will be generated based on office posting</p>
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Legal Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Anandha Krishnan"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Office Posting *</label>
                    <select
                      required
                      value={formData.office_code}
                      onChange={(e) => setFormData({ ...formData, office_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Office...</option>
                      {offices.map((o) => (
                        <option key={o.code} value={o.code}>{o.name} ({o.code})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Role Designation *</label>
                    <select
                      required
                      value={formData.role_code}
                      onChange={(e) => setFormData({ ...formData, role_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Role...</option>
                      {roles.map((r) => (
                        <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="e.g. +91 9876543210"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="e.g. staff@aurumfx.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Aadhaar Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 633821614383"
                      maxLength={14}
                      value={formData.aadhaar_number}
                      onChange={(e) => setFormData({ ...formData, aadhaar_number: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Joining Date</label>
                    <input
                      type="date"
                      value={formData.joining_date}
                      onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Residential / Postal Address</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Building No. 4, MG Road, Ernakulam, Kerala 682016"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Initial Login Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Set initial password for employee login"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    The generated employee code will automatically serve as their login username.
                  </p>
                </div>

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
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-600/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isCreating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isCreating ? 'Adding...' : 'Add Employee'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================================================
            MODAL: EDIT EMPLOYEE (PATCH /superadmin/employees/{employee_code})
           ===================================================================== */}
        {editModalOpen && editingEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-8 animate-scaleUp">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <Pencil className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">Edit Employee Record</h3>
                    <p className="text-xs font-mono text-slate-500">{editingEmployee.employee_code}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditingEmployee(null);
                  }}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Legal Name *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.full_name}
                    onChange={(e) => setEditFormData({ ...editFormData, full_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Office Posting *</label>
                    <select
                      required
                      value={editFormData.office_code}
                      onChange={(e) => setEditFormData({ ...editFormData, office_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Office...</option>
                      {offices.map((o) => (
                        <option key={o.code} value={o.code}>{o.name} ({o.code})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Role Designation *</label>
                    <select
                      required
                      value={editFormData.role_code}
                      onChange={(e) => setEditFormData({ ...editFormData, role_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Role...</option>
                      {roles.map((r) => (
                        <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={editFormData.phone}
                      onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={editFormData.email}
                      onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Aadhaar Number</label>
                    <input
                      type="text"
                      maxLength={14}
                      placeholder="Leave blank to keep existing"
                      value={editFormData.aadhaar_number}
                      onChange={(e) => setEditFormData({ ...editFormData, aadhaar_number: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Joining Date</label>
                    <input
                      type="date"
                      value={editFormData.joining_date}
                      onChange={(e) => setEditFormData({ ...editFormData, joining_date: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Residential / Postal Address</label>
                  <textarea
                    rows={2}
                    value={editFormData.address}
                    onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:bg-white resize-none"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditModalOpen(false);
                      setEditingEmployee(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-600/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isUpdating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isUpdating ? 'Saving...' : 'Save Changes'}</span>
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
