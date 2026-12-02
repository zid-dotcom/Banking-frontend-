import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as itHrApi from '../../services/itHrApiService';
import {
  UserCheck,
  PlusCircle,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Building2,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  User
} from 'lucide-react';

export default function ItAdminUsers() {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [pendingEmployees, setPendingEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Create User Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    full_name: '',
    role_code: '',
    office_code: '',
  });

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

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [usersData, pendingData] = await Promise.all([
        itHrApi.getItAdminUsers(),
        itHrApi.getItAdminPendingLogins().catch(() => []),
      ]);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setPendingEmployees(Array.isArray(pendingData) ? pendingData : []);
    } catch (err) {
      console.error('Failed to load IT Admin users:', err);
      setError(err.message || t('itAdmin.users.loadError', 'Unable to load user logins'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Derive known non-admin role_codes and office_codes for helpful autocomplete suggestions
  const roleSuggestions = useMemo(() => {
    const map = new Map();
    [...users, ...pendingEmployees].forEach((item) => {
      if (item.role_code && item.role_code !== 'SUPER_ADMIN' && item.role_code !== 'IT_ADMIN') {
        map.set(item.role_code, item.role_name || item.role_code);
      }
    });
    return Array.from(map.entries());
  }, [users, pendingEmployees]);

  const officeSuggestions = useMemo(() => {
    const set = new Set();
    [...users, ...pendingEmployees].forEach((item) => {
      if (item.office_code) set.add(item.office_code);
    });
    return Array.from(set).sort();
  }, [users, pendingEmployees]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return users.filter((u) => {
      const matchQuery =
        !q ||
        u.username?.toLowerCase().includes(q) ||
        u.full_name?.toLowerCase().includes(q) ||
        u.role_name?.toLowerCase().includes(q) ||
        u.role_code?.toLowerCase().includes(q) ||
        u.office_code?.toLowerCase().includes(q);
      const st = String(u.status || '').toLowerCase();
      const matchStatus = statusFilter === 'all' || st === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [users, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => String(u.status || '').toLowerCase() === 'active').length;
    return { total, active, inactive: total - active };
  }, [users]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setModalError(null);

    if (formData.username.trim().length < 3) {
      setModalError(t('itAdmin.users.usernameMin', 'Username must be at least 3 characters.'));
      return;
    }
    if (formData.password.length < 8) {
      setModalError(t('itAdmin.users.passwordMin', 'Password must be at least 8 characters.'));
      return;
    }
    if (formData.full_name.trim().length < 2) {
      setModalError(t('itAdmin.users.fullNameRequired', 'Full name is required.'));
      return;
    }
    if (!formData.role_code.trim() || !formData.office_code.trim()) {
      setModalError(t('itAdmin.users.roleOfficeRequired', 'Role code and Office code are required.'));
      return;
    }

    setIsCreating(true);
    try {
      const created = await itHrApi.createItAdminUser(formData);
      showToast(
        t('itAdmin.users.createdSuccess', 'User login @{{username}} created successfully!', {
          username: created?.username || formData.username.trim(),
        }),
        'success'
      );
      setCreateModalOpen(false);
      setFormData({ username: '', password: '', full_name: '', role_code: '', office_code: '' });
      loadData();
    } catch (err) {
      setModalError(err.message || t('itAdmin.users.createFailed', 'Failed to create user login'));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <DashboardLayout role="staff" user={currentUser} activeTab="it_users">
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
              <UserCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('itAdmin.users.badge', 'User Authentication & Access Control')}</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                {t('itAdmin.users.title', 'User Logins Directory')}
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              {t(
                'itAdmin.users.subtitle',
                'View all provisioned user accounts across society offices and create direct login credentials for operational roles (excluding Super Admin & IT Admin).'
              )}
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{stats.total} {t('itAdmin.users.accounts', 'Accounts')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('itAdmin.users.totalProvisioned', 'Total Logins')}</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{stats.active} {t('common.active', 'Active')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('itAdmin.users.authorized', 'Authorized')}</p>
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
              onClick={() => {
                setModalError(null);
                setCreateModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-teal-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t('itAdmin.users.createUser', 'Create User')}</span>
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
              placeholder={t('itAdmin.users.searchPlaceholder', 'Search by username, name, role, or office...')}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#00b4a7] focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:border-[#00b4a7]"
            >
              <option value="all">{t('common.allStatuses', 'All Statuses')}</option>
              <option value="active">{t('common.active', 'Active')}</option>
              <option value="inactive">{t('common.inactive', 'Inactive')}</option>
            </select>

            <p className="text-xs text-slate-500 hidden sm:block">
              {t('common.showingCount', 'Showing')} <strong className="text-slate-800">{filteredUsers.length}</strong>
            </p>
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

        {/* Users Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-14 text-center space-y-3">
              <RefreshCw className="w-7 h-7 text-[#00b4a7] animate-spin mx-auto" />
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {t('itAdmin.users.loading', 'Loading user logins...')}
              </p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <User className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {t('itAdmin.users.emptyTitle', 'No User Logins Found')}
              </h3>
              <p className="text-xs text-slate-500">
                {t('itAdmin.users.emptyDesc', 'Try adjusting your search or create a new user login.')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">{t('itAdmin.users.colUser', 'User & Username')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.users.colRole', 'Role')}</th>
                    <th className="py-3.5 px-4">{t('itAdmin.users.colOffice', 'Office')}</th>
                    <th className="py-3.5 px-5 text-right">{t('common.status', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredUsers.map((u) => {
                    const isActive = String(u.status || '').toLowerCase() === 'active';
                    return (
                      <tr key={u.id || u.username} className="hover:bg-teal-50/30 transition-colors">
                        <td className="py-4 px-5">
                          <div className="font-bold text-slate-900">{u.full_name}</div>
                          <div className="font-mono text-xs text-teal-700 font-semibold">@{u.username}</div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-semibold text-slate-800">{u.role_name || u.role_code}</div>
                          <div className="font-mono text-[11px] text-slate-400">{u.role_code}</div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-slate-500" />
                            {u.office_code || '—'}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right">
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Direct User Modal */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-fadeIn">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
                    <PlusCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {t('itAdmin.users.modalTitle', 'Create User Login')}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {t('itAdmin.users.modalSubtitle', 'Any operational role except SUPER_ADMIN & IT_ADMIN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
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

              <form onSubmit={handleCreateSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('itAdmin.users.fullName', 'Full Name')} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('itAdmin.users.username', 'Username')} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="e.g. rajesh.k"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('itAdmin.users.password', 'Password (min 8 chars)')} *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={100}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('itAdmin.users.roleCode', 'Role Code')} *
                    </label>
                    <input
                      type="text"
                      required
                      list="itadmin-role-suggestions"
                      value={formData.role_code}
                      onChange={(e) => setFormData({ ...formData, role_code: e.target.value.toUpperCase() })}
                      placeholder="e.g. CASHIER"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    />
                    <datalist id="itadmin-role-suggestions">
                      {roleSuggestions.map(([code, name]) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('itAdmin.users.officeCode', 'Office Code')} *
                    </label>
                    <input
                      type="text"
                      required
                      list="itadmin-office-suggestions"
                      value={formData.office_code}
                      onChange={(e) => setFormData({ ...formData, office_code: e.target.value.toUpperCase() })}
                      placeholder="e.g. CENTRAL"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
                    />
                    <datalist id="itadmin-office-suggestions">
                      {officeSuggestions.map((code) => (
                        <option key={code} value={code} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00b4a7] to-[#14b8a6] hover:from-[#009b8f] hover:to-[#0f9f90] text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isCreating ? t('common.saving', 'Creating...') : t('itAdmin.users.createUser', 'Create User')}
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
