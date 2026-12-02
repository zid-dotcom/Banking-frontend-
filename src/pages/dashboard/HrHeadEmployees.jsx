import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as itHrApi from '../../services/itHrApiService';
import {
  Users,
  PlusCircle,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Building2,
  Mail,
  Phone,
  Calendar,
  UserCheck,
  Pencil,
  Trash2,
  Power
} from 'lucide-react';

export default function HrHeadEmployees() {
  const { t } = useTranslation();
  const [employees, setEmployees] = useState([]);
  const [offices, setOffices] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Add / Edit Employee Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [formData, setFormData] = useState({
    full_name: '',
    role_code: '',
    office_code: '',
    phone: '',
    email: '',
    joining_date: new Date().toISOString().split('T')[0],
  });

  // Action loading state per employee_code
  const [actionLoadingCode, setActionLoadingCode] = useState(null);

  const storedUser = useMemo(() => {
    try {
      const u = localStorage.getItem('staff_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  }, []);

  const currentUser = {
    name: storedUser?.full_name || storedUser?.name || 'HR Head',
    id: storedUser?.username || storedUser?.id || 'HR-HEAD',
    avatarText: 'HR',
    role: storedUser?.role_name || 'HR Head',
    staff_role: storedUser?.staff_role || { name: 'HR_HEAD' },
    office: storedUser?.office_name || storedUser?.office || 'Central Office',
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [empData, offData, desigData] = await Promise.all([
        itHrApi.getHrEmployees(),
        itHrApi.getHrOffices().catch(() => []),
        itHrApi.getHrDesignations().catch(() => []),
      ]);
      setEmployees(Array.isArray(empData) ? empData : []);
      setOffices(Array.isArray(offData) ? offData : []);
      setDesignations(Array.isArray(desigData) ? desigData : []);
    } catch (err) {
      console.error('Failed to load HR employee registry:', err);
      setError(err.message || t('hrHead.employees.loadError', 'Unable to load employee records'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setModalError(null);
    setFormData({
      full_name: '',
      role_code: designations[0]?.code || '',
      office_code: offices[0]?.code || '',
      phone: '',
      email: '',
      joining_date: new Date().toISOString().split('T')[0],
    });
    setModalOpen(true);
  };

  const openEditModal = (emp) => {
    setEditingEmployee(emp);
    setModalError(null);
    setFormData({
      full_name: emp.full_name || '',
      role_code: emp.role_code || designations[0]?.code || '',
      office_code: emp.office_code || offices[0]?.code || '',
      phone: emp.phone || '',
      email: emp.email || '',
      joining_date: emp.joining_date || '',
    });
    setModalOpen(true);
  };

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return employees.filter((emp) => {
      const matchQuery =
        !q ||
        emp.full_name?.toLowerCase().includes(q) ||
        emp.employee_code?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.phone?.includes(q);
      const matchOffice = officeFilter === 'all' || emp.office_code === officeFilter;
      const matchRole = roleFilter === 'all' || emp.role_code === roleFilter;
      const st = String(emp.status || '').toLowerCase();
      const matchStatus = statusFilter === 'all' || st === statusFilter;
      return matchQuery && matchOffice && matchRole && matchStatus;
    });
  }, [employees, searchQuery, officeFilter, roleFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => String(e.status || '').toLowerCase() === 'active').length;
    return { total, active, inactive: total - active };
  }, [employees]);

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setModalError(null);

    if (formData.full_name.trim().length < 2) {
      setModalError(t('hrHead.employees.nameRequired', 'Full name must be at least 2 characters.'));
      return;
    }
    if (!formData.role_code || !formData.office_code) {
      setModalError(t('hrHead.employees.roleOfficeRequired', 'Please select both a designation and an office.'));
      return;
    }

    setIsSaving(true);
    try {
      if (editingEmployee) {
        const updated = await itHrApi.updateHrEmployee(editingEmployee.employee_code, formData);
        showToast(
          t('hrHead.employees.updatedSuccess', 'Updated employee {{code}} ({{name}})', {
            code: updated?.employee_code || editingEmployee.employee_code,
            name: updated?.full_name || formData.full_name,
          }),
          'success'
        );
      } else {
        const created = await itHrApi.createHrEmployee(formData);
        showToast(
          t('hrHead.employees.createdSuccess', 'Employee record added! Code: {{code}}', {
            code: created?.employee_code || 'Generated',
          }),
          'success'
        );
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setModalError(err.message || t('hrHead.employees.saveFailed', 'Failed to save employee record'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    const currentStatus = String(emp.status || '').toLowerCase();
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    setActionLoadingCode(emp.employee_code);
    try {
      await itHrApi.updateHrEmployeeStatus(emp.employee_code, { status: nextStatus });
      showToast(
        t('hrHead.employees.statusUpdated', 'Employee {{code}} marked {{status}}', {
          code: emp.employee_code,
          status: nextStatus,
        }),
        'success'
      );
      loadData();
    } catch (err) {
      showToast(err.message || t('hrHead.employees.statusError', 'Failed to update employee status'), 'error');
    } finally {
      setActionLoadingCode(null);
    }
  };

  const handleSoftDelete = async (emp) => {
    const confirmed = window.confirm(
      t('hrHead.employees.confirmDelete', 'Soft-delete employee {{name}} ({{code}})? This will deactivate the record and block login.', {
        name: emp.full_name,
        code: emp.employee_code,
      })
    );
    if (!confirmed) return;

    setActionLoadingCode(emp.employee_code);
    try {
      await itHrApi.deleteHrEmployee(emp.employee_code);
      showToast(
        t('hrHead.employees.deletedSuccess', 'Employee {{code}} soft-deleted (inactive)', {
          code: emp.employee_code,
        }),
        'success'
      );
      loadData();
    } catch (err) {
      showToast(err.message || t('hrHead.employees.deleteError', 'Failed to soft-delete employee'), 'error');
    } finally {
      setActionLoadingCode(null);
    }
  };

  return (
    <DashboardLayout role="staff" user={currentUser} activeTab="hr_employees">
      <div className="space-y-6 animate-fadeIn pb-12">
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

        {/* Top Header Banner - Matching Dashboard Theme (No Image) */}
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-7 lg:p-8 border border-teal-200/60 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 lg:gap-8">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold mb-3 border border-teal-200/60 shadow-2xs text-[#0f766e]">
              <Users className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('hrHead.employees.badge', 'HR Personnel Directory & Lifecycle')}</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                {t('hrHead.employees.title', 'Employee Registry')}
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              {t(
                'hrHead.employees.subtitle',
                'Create, edit, activate/deactivate, and manage official employee records and office postings across all active society offices.'
              )}
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <UserCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{stats.active} {t('common.active', 'Active')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('hrHead.employees.ofTotal', 'of {{total}} staff', { total: stats.total })}</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{offices.length} {t('hrHead.employees.offices', 'Offices')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('hrHead.employees.activeLocations', 'Active Locations')}</p>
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
              <span>{t('common.refresh', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-teal-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t('hrHead.employees.addEmployee', 'Add Employee')}</span>
            </button>
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('hrHead.employees.totalStaff', 'Total Employees')}</span>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('hrHead.employees.statutoryRoll', 'Recorded on statutory roll')}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">{t('hrHead.employees.activeStaff', 'Active Staff')}</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-1">{stats.active}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('hrHead.employees.inActiveService', 'In active service')}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">{t('hrHead.employees.inactiveStaff', 'Inactive Staff')}</span>
            <p className="text-xl sm:text-2xl font-black text-amber-700 mt-1">{stats.inactive}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('hrHead.employees.deactivatedRoll', 'Sign-in blocked')}</p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('hrHead.employees.searchPlaceholder', 'Search by name, code, email, or phone...')}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:border-[#00b4a7]"
            >
              <option value="all">{t('hrHead.employees.allOffices', 'All Offices')}</option>
              {offices.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.code} — {o.name}
                </option>
              ))}
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:border-[#00b4a7]"
            >
              <option value="all">{t('hrHead.employees.allDesignations', 'All Designations')}</option>
              {designations.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:border-[#00b4a7]"
            >
              <option value="all">{t('common.allStatuses', 'All Statuses')}</option>
              <option value="active">{t('common.active', 'Active')}</option>
              <option value="inactive">{t('common.inactive', 'Inactive')}</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={loadData} className="font-bold underline cursor-pointer">
              {t('common.retry', 'Retry')}
            </button>
          </div>
        )}

        {/* Employees Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-14 text-center space-y-3">
              <RefreshCw className="w-7 h-7 text-[#00b4a7] animate-spin mx-auto" />
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {t('hrHead.employees.loading', 'Loading employee registry...')}
              </p>
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {t('hrHead.employees.emptyTitle', 'No Employees Found')}
              </h3>
              <p className="text-xs text-slate-500">
                {t('hrHead.employees.emptyDesc', 'Add an employee record or adjust your filters.')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">{t('hrHead.employees.colEmployee', 'Employee')}</th>
                    <th className="py-3.5 px-4">{t('hrHead.employees.colDesignation', 'Designation')}</th>
                    <th className="py-3.5 px-4">{t('hrHead.employees.colOffice', 'Office')}</th>
                    <th className="py-3.5 px-4">{t('hrHead.employees.colContact', 'Contact')}</th>
                    <th className="py-3.5 px-4">{t('hrHead.employees.colJoined', 'Joining Date')}</th>
                    <th className="py-3.5 px-4">{t('common.status', 'Status')}</th>
                    <th className="py-3.5 px-5 text-right">{t('common.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredEmployees.map((emp) => {
                    const isActive = String(emp.status || '').toLowerCase() === 'active';
                    const isBusy = actionLoadingCode === emp.employee_code;
                    return (
                      <tr key={emp.employee_code} className="hover:bg-teal-50/30 transition-colors">
                        <td className="py-4 px-5">
                          <div className="font-bold text-slate-900">{emp.full_name}</div>
                          <span className="inline-block mt-0.5 font-mono text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/70">
                            {emp.employee_code}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-semibold text-slate-800">{emp.role_name || emp.role_code}</div>
                          <div className="font-mono text-[11px] text-slate-400">{emp.role_code}</div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-slate-500" />
                            {emp.office_code || '—'}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 space-y-0.5">
                          {emp.email && (
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{emp.email}</span>
                            </div>
                          )}
                          {emp.phone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{emp.phone}</span>
                            </div>
                          )}
                          {!emp.email && !emp.phone && <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {emp.joining_date || '—'}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                            {isActive ? t('common.active', 'Active') : t('common.inactive', 'Inactive')}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(emp)}
                              title={t('hrHead.employees.edit', 'Edit employee')}
                              className="p-2 rounded-lg bg-slate-100 hover:bg-teal-100 text-slate-700 hover:text-teal-900 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleStatus(emp)}
                              role="switch"
                              aria-checked={isActive}
                              title={isActive ? t('hrHead.employees.deactivate', 'Deactivate') : t('hrHead.employees.activate', 'Activate')}
                              className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                              <span className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isActive ? 'translate-x-5' : 'translate-x-0.5'}`} />
                              </span>
                              <span className={`text-[11px] font-bold ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}>{isActive ? 'Active' : 'Inactive'}</span>
                            </button>
                            {isActive && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSoftDelete(emp)}
                                title={t('hrHead.employees.softDelete', 'Soft-delete employee')}
                                className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add / Edit Employee Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-fadeIn">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
                    {editingEmployee ? <Pencil className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {editingEmployee
                        ? t('hrHead.employees.editModalTitle', 'Edit Employee Record')
                        : t('hrHead.employees.addModalTitle', 'Add Employee Record')}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {editingEmployee
                        ? `${editingEmployee.employee_code} • ${t('hrHead.employees.editNote', 'Updates linked login if present')}`
                        : t('hrHead.employees.addNote', 'Generates office-based employee code automatically')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modalError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('hrHead.employees.fullName', 'Full Name')} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="e.g. Ananya Menon"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('hrHead.employees.designation', 'Designation')} *
                    </label>
                    <select
                      required
                      value={formData.role_code}
                      onChange={(e) => setFormData({ ...formData, role_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    >
                      <option value="">{t('hrHead.employees.selectRole', 'Select designation')}</option>
                      {designations.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('hrHead.employees.office', 'Active Office')} *
                    </label>
                    <select
                      required
                      value={formData.office_code}
                      onChange={(e) => setFormData({ ...formData, office_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    >
                      <option value="">{t('hrHead.employees.selectOffice', 'Select office')}</option>
                      {offices.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.name} ({o.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('hrHead.employees.phone', 'Phone')}
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('hrHead.employees.joiningDate', 'Joining Date')}
                    </label>
                    <input
                      type="date"
                      value={formData.joining_date}
                      onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('hrHead.employees.email', 'Email')}
                  </label>
                  <input
                    type="email"
                    maxLength={150}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="employee@aurumfx.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSaving
                      ? t('common.saving', 'Saving...')
                      : editingEmployee
                      ? t('hrHead.employees.saveChanges', 'Save Changes')
                      : t('hrHead.employees.addEmployee', 'Add Employee')}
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
