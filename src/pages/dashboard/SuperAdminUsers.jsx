import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as superadminApi from '../../services/superadminApiService';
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
  User,
  Check,
  ShieldAlert
} from 'lucide-react';

export default function SuperAdminUsers() {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [offices, setOffices] = useState([]);
  const [roles, setRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [officeFilter, setOfficeFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [toast, setToast] = useState(null);

  // Create User Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    full_name: '',
    role_code: '',
    office_code: '',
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
      const [usrData, offData, roleData] = await Promise.all([
        superadminApi.getUsers().catch(() => []),
        superadminApi.getOffices().catch(() => []),
        superadminApi.getRoles().catch(() => []),
      ]);

      setUsers(Array.isArray(usrData) ? usrData : []);
      setOffices(Array.isArray(offData) ? offData : []);

      // Filter out SUPER_ADMIN role for user provisioning as per API requirement
      const nonSuperAdminRoles = Array.isArray(roleData)
        ? roleData.filter((r) => r.code?.toUpperCase() !== 'SUPER_ADMIN')
        : [];
      setRoles(nonSuperAdminRoles);

      if (offData.length > 0 && !formData.office_code) {
        setFormData((prev) => ({ ...prev, office_code: offData[0].code }));
      }
      if (nonSuperAdminRoles.length > 0 && !formData.role_code) {
        setFormData((prev) => ({ ...prev, role_code: nonSuperAdminRoles[0].code }));
      }
    } catch (err) {
      console.error('Failed to load user logins:', err);
      setError(err.message || 'Unable to load user accounts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        u.username?.toLowerCase().includes(q) ||
        u.full_name?.toLowerCase().includes(q) ||
        u.role_code?.toLowerCase().includes(q) ||
        u.office_code?.toLowerCase().includes(q);

      const matchOffice = officeFilter === 'all' || u.office_code === officeFilter;
      const matchRole = roleFilter === 'all' || u.role_code === roleFilter;
      const matchActive =
        activeFilter === 'all' ||
        (activeFilter === 'active' && Boolean(u.is_active)) ||
        (activeFilter === 'inactive' && !u.is_active);

      return matchQuery && matchOffice && matchRole && matchActive;
    });
  }, [users, searchQuery, officeFilter, roleFilter, activeFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => Boolean(u.is_active)).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [users]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username.trim() || formData.username.trim().length < 3) {
      alert('Username must be at least 3 characters.');
      return;
    }
    if (!formData.password || formData.password.length < 8) {
      alert('Password must be at least 8 characters long.');
      return;
    }
    if (!formData.full_name.trim() || formData.full_name.trim().length < 2) {
      alert('Full name must be at least 2 characters.');
      return;
    }
    if (!formData.role_code || !formData.office_code) {
      alert('Please select both a role and an office.');
      return;
    }

    setIsCreating(true);
    try {
      const res = await superadminApi.createUser({
        username: formData.username.trim(),
        password: formData.password,
        full_name: formData.full_name.trim(),
        role_code: formData.role_code,
        office_code: formData.office_code,
      });

      showToast(`User login "${res.username || formData.username}" created successfully!`, 'success');
      setCreateModalOpen(false);
      setFormData({
        username: '',
        password: '',
        full_name: '',
        role_code: roles[0]?.code || '',
        office_code: offices[0]?.code || '',
      });
      loadData();
    } catch (err) {
      alert(`Error creating user login: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <DashboardLayout role="super_admin" user={currentUser} activeTab="users">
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
              <UserCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>User Authentication & System Access</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                <span>User Logins Management</span>
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              Provision and supervise system user accounts for operational branch managers, staff cashiers, accountants, and field agents across society nodes.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Access Control</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Role-Based RBAC</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Lock className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Security Portal</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Encrypted Hash</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">JWT Active</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Token Session</p>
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
              <span>Create User</span>
            </button>
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total User Accounts</span>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Provisioned logins</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active Logins</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-1">{stats.active}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Authorized for portal access</p>
          </div>
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Inactive Accounts</span>
            <p className="text-xl sm:text-2xl font-black text-amber-700 mt-1">{stats.inactive}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Suspended or disabled</p>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search username, name, role, office..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
            {/* Office filter */}
            <select
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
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
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Roles</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
              ))}
            </select>

            {/* Active filter */}
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              className="py-2 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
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
            <button onClick={loadData} className="underline font-bold text-xs hover:text-rose-900 cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {/* Users Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-4 px-5">ID</th>
                  <th className="py-4 px-5">Username</th>
                  <th className="py-4 px-5">Full Legal Name</th>
                  <th className="py-4 px-5">Role Code</th>
                  <th className="py-4 px-5">Assigned Office</th>
                  <th className="py-4 px-5">Account Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                {isLoading ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-500 mb-2" />
                      Loading user accounts from central authentication database...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400 font-medium">
                      No matching user accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id || u.username} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-mono text-slate-500 text-xs">
                        #{u.id}
                      </td>
                      <td className="py-4 px-5 font-mono font-bold text-slate-900">
                        {u.username}
                      </td>
                      <td className="py-4 px-5 font-bold text-slate-900">
                        {u.full_name}
                      </td>
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{u.role_code}</span>
                        </span>
                      </td>
                      <td className="py-4 px-5 font-mono text-slate-600 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          <Building2 className="w-3 h-3 text-slate-500" />
                          <span>{u.office_code}</span>
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          Boolean(u.is_active)
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${Boolean(u.is_active) ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          <span>{Boolean(u.is_active) ? 'Active' : 'Inactive'}</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* =====================================================================
            MODAL: CREATE USER LOGIN (POST /superadmin/users)
           ===================================================================== */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
            <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 sm:p-8 animate-scaleUp">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">Create User Login</h3>
                    <p className="text-xs text-slate-500">Provision portal credentials for an operational role</p>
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
                <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>
                    Note: As per statutory banking security policy, Super Admin accounts cannot be provisioned via this form. Only operational designations are allowed.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Username (Login ID) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. john.teller or staff_01"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">3 to 50 characters, letters, numbers, dots, or underscores.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Legal Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. John Doe"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Initial Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Minimum 8 characters"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full px-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">Must be at least 8 characters long.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Role Designation *</label>
                    <select
                      required
                      value={formData.role_code}
                      onChange={(e) => setFormData({ ...formData, role_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Role...</option>
                      {roles.map((r) => (
                        <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Office *</label>
                    <select
                      required
                      value={formData.office_code}
                      onChange={(e) => setFormData({ ...formData, office_code: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="" disabled>Select Office...</option>
                      {offices.map((o) => (
                        <option key={o.code} value={o.code}>{o.name} ({o.code})</option>
                      ))}
                    </select>
                  </div>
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
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isCreating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isCreating ? 'Provisioning...' : 'Provision Login'}</span>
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
