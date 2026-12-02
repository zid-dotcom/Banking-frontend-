import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as itHrApi from '../../services/itHrApiService';
import {
  UserPlus,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Building2,
  ShieldCheck,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Calendar,
  Users
} from 'lucide-react';

export default function ItAdminPendingLogins() {
  const { t } = useTranslation();
  const [pendingEmployees, setPendingEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Create Login From Employee Modal
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  const storedUser = useMemo(() => {
    try {
      const u = localStorage.getItem('staff_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  }, []);

  const currentUser = {
    name: storedUser?.full_name || storedUser?.name || 'IT Admin',
    id: storedUser?.username || storedUser?.id || 'IT-ADMIN',
    avatarText: 'IT',
    role: storedUser?.role_name || 'IT Admin',
    staff_role: storedUser?.staff_role || { name: 'IT_ADMIN' },
    office: storedUser?.office_name || storedUser?.office || 'Central Office',
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadPendingEmployees = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await itHrApi.getItAdminPendingLogins();
      setPendingEmployees(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load pending-login employees:', err);
      setError(err.message || t('itAdmin.pendingLogins.loadError', 'Unable to load employees pending login'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPendingEmployees();
  }, []);

  const uniqueOffices = useMemo(() => {
    const codes = new Set();
    pendingEmployees.forEach((emp) => {
      if (emp.office_code) codes.add(emp.office_code);
    });
    return Array.from(codes).sort();
  }, [pendingEmployees]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return pendingEmployees.filter((emp) => {
      const matchQuery =
        !q ||
        emp.full_name?.toLowerCase().includes(q) ||
        emp.employee_code?.toLowerCase().includes(q) ||
        emp.role_name?.toLowerCase().includes(q) ||
        emp.role_code?.toLowerCase().includes(q) ||
        emp.office_code?.toLowerCase().includes(q);
      const matchOffice = officeFilter === 'all' || emp.office_code === officeFilter;
      return matchQuery && matchOffice;
    });
  }, [pendingEmployees, searchQuery, officeFilter]);

  const openProvisionModal = (emp) => {
    setSelectedEmployee(emp);
    const suggested = (emp.employee_code || emp.full_name || '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    setUsername(suggested.length >= 3 ? suggested.slice(0, 50) : '');
    setPassword('');
    setShowPassword(false);
    setModalError(null);
  };

  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setModalError(t('itAdmin.pendingLogins.usernameMin', 'Username must be at least 3 characters.'));
      return;
    }
    if (password.length < 8) {
      setModalError(t('itAdmin.pendingLogins.passwordMin', 'Password must be at least 8 characters.'));
      return;
    }

    setIsSubmitting(true);
    setModalError(null);
    try {
      const created = await itHrApi.createItAdminUserFromEmployee({
        employee_code: selectedEmployee.employee_code,
        username: cleanUser,
        password,
      });
      showToast(
        t('itAdmin.pendingLogins.createdSuccess', 'Login created for {{name}} (@{{username}})', {
          name: created?.full_name || selectedEmployee.full_name,
          username: created?.username || cleanUser,
        }),
        'success'
      );
      setSelectedEmployee(null);
      loadPendingEmployees();
    } catch (err) {
      setModalError(err.message || t('itAdmin.pendingLogins.createFailed', 'Failed to create login from employee'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout role="staff" user={currentUser} activeTab="it_pending_logins">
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
              <KeyRound className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('itAdmin.pendingLogins.badge', 'IT Admin Credential Provisioning')}</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                {t('itAdmin.pendingLogins.title', 'Pending Employee Logins')}
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              {t(
                'itAdmin.pendingLogins.subtitle',
                'Active employee records onboarded by HR that do not yet have system login credentials. Name, role, and office are inherited automatically.'
              )}
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Users className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{pendingEmployees.length}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('itAdmin.pendingLogins.awaitingAccess', 'Awaiting Login')}</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{t('itAdmin.pendingLogins.roleInherited', 'Role Inherited')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('itAdmin.pendingLogins.fromHrRecord', 'From HR Record')}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 flex-shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={loadPendingEmployees}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 border border-teal-200/80 font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('common.refresh', 'Refresh')}</span>
            </button>
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('itAdmin.pendingLogins.searchPlaceholder', 'Search by employee code, name, or role...')}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#00b4a7] focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:border-[#00b4a7]"
            >
              <option value="all">{t('itAdmin.pendingLogins.allOffices', 'All Offices')}</option>
              {uniqueOffices.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>

            <p className="text-xs text-slate-500 hidden sm:block">
              {t('common.showingCount', 'Showing')} <strong className="text-slate-800">{filteredEmployees.length}</strong>
            </p>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={loadPendingEmployees} className="font-bold underline cursor-pointer">
              {t('common.retry', 'Retry')}
            </button>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-14 text-center space-y-3">
              <RefreshCw className="w-7 h-7 text-[#00b4a7] animate-spin mx-auto" />
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {t('itAdmin.pendingLogins.loading', 'Loading active employees awaiting login...')}
              </p>
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {t('itAdmin.pendingLogins.emptyTitle', 'No Pending Employee Logins')}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {t(
                  'itAdmin.pendingLogins.emptyDesc',
                  'All active employees already have system login accounts, or no records match your current filter.'
                )}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">{t('itAdmin.pendingLogins.colEmployee', 'Employee')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.pendingLogins.colDesignation', 'Designation')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.pendingLogins.colOffice', 'Office')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.pendingLogins.colContact', 'Contact')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.pendingLogins.colJoined', 'Joining Date')}</th>
                    <th className="py-3.5 px-5 text-right">{t('common.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredEmployees.map((emp) => (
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
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => openProvisionModal(emp)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{t('itAdmin.pendingLogins.createLogin', 'Create Login')}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Login From Employee Modal */}
        {selectedEmployee && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-fadeIn">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {t('itAdmin.pendingLogins.modalTitle', 'Create Login from Employee')}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {selectedEmployee.employee_code} • {selectedEmployee.full_name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmployee(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('itAdmin.pendingLogins.colDesignation', 'Designation')}:</span>
                  <span className="font-bold text-slate-800">
                    {selectedEmployee.role_name} ({selectedEmployee.role_code})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('itAdmin.pendingLogins.colOffice', 'Office')}:</span>
                  <span className="font-mono font-bold text-slate-800">{selectedEmployee.office_code}</span>
                </div>
              </div>

              {modalError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <form onSubmit={handleProvisionSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('itAdmin.pendingLogins.usernameLabel', 'Username')} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. john.cashier"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('itAdmin.pendingLogins.passwordLabel', 'Password (min 8 characters)')} *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={100}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEmployee(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? t('common.saving', 'Creating...') : t('itAdmin.pendingLogins.createLogin', 'Create Login')}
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
