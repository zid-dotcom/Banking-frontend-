import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  UserCheck,
  UserPlus,
  Users,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Building2
} from 'lucide-react';
import * as itHrApi from '../../services/itHrApiService';

export default function ItAdminOverview() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [pendingEmployees, setPendingEmployees] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pendingData, usersData] = await Promise.all([
        itHrApi.getItAdminPendingLogins(),
        itHrApi.getItAdminUsers(),
      ]);
      setPendingEmployees(Array.isArray(pendingData) ? pendingData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (err) {
      console.error('Failed to load IT Admin overview:', err);
      setError(err.message || t('itAdmin.overview.loadError', 'Unable to load IT Admin overview'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const activeUsersCount = users.filter((u) => String(u.status || '').toLowerCase() === 'active').length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={loadOverview} className="font-bold underline cursor-pointer">
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
              {t('itAdmin.overview.pendingLogins', 'Pending Logins')}
            </span>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
              {loading ? '—' : pendingEmployees.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('itAdmin.overview.awaitingCredentials', 'Active employees without login')}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <KeyRound className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">
              {t('itAdmin.overview.totalUsers', 'Total User Logins')}
            </span>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
              {loading ? '—' : users.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('itAdmin.overview.provisionedAccounts', 'Provisioned portal accounts')}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              {t('itAdmin.overview.activeLogins', 'Active Logins')}
            </span>
            <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">
              {loading ? '—' : activeUsersCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('itAdmin.overview.enabledAccess', 'Authorized for sign-in')}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Quick Module Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => navigate('/staff/it-admin/pending-logins')}
          className="text-left bg-white hover:border-[#00b4a7] rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all group cursor-pointer flex items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-50 text-[#0f766e] text-xs font-bold">
              <UserPlus className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('itAdmin.overview.step1', 'Employee Onboarding')}</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {t('itAdmin.overview.managePending', 'Provision Pending Employee Logins')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                'itAdmin.overview.managePendingDesc',
                'Create system credentials directly from HR-approved employee records.'
              )}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00b4a7] group-hover:bg-[#00b4a7] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/staff/it-admin/users')}
          className="text-left bg-white hover:border-[#00b4a7] rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all group cursor-pointer flex items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-50 text-[#0f766e] text-xs font-bold">
              <UserCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('itAdmin.overview.step2', 'Access Directory')}</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {t('itAdmin.overview.manageUsers', 'View & Create User Logins')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                'itAdmin.overview.manageUsersDesc',
                'Inspect all active logins across offices and create operational user accounts.'
              )}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00b4a7] group-hover:bg-[#00b4a7] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Recent Pending Employees Preview */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {t('itAdmin.overview.recentPendingTitle', 'Employees Awaiting System Login')}
            </h3>
            <p className="text-xs text-slate-500">
              {t('itAdmin.overview.recentPendingDesc', 'Quick preview of active employees without login credentials')}
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {pendingEmployees.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
            {loading
              ? t('common.loading', 'Loading...')
              : t('itAdmin.overview.noPending', 'All active employees currently have login credentials.')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingEmployees.slice(0, 5).map((emp) => (
              <div key={emp.employee_code} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-teal-50/20">
                <div>
                  <div className="font-bold text-sm text-slate-900">{emp.full_name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span className="font-mono font-semibold text-teal-700">{emp.employee_code}</span>
                    <span>•</span>
                    <span>{emp.role_name || emp.role_code}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                    <Building2 className="w-3 h-3" />
                    {emp.office_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/staff/it-admin/pending-logins')}
                    className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#0f766e] font-bold text-xs cursor-pointer"
                  >
                    {t('itAdmin.overview.provision', 'Provision')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
