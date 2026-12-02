import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Building2,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import * as itHrApi from '../../services/itHrApiService';

export default function HrHeadOverview() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [offices, setOffices] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = async () => {
    setLoading(true);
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
      console.error('Failed to load HR Head overview:', err);
      setError(err.message || t('hrHead.overview.loadError', 'Unable to load HR overview'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const activeCount = employees.filter((e) => String(e.status || '').toLowerCase() === 'active').length;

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {t('hrHead.overview.totalEmployees', 'Total Employees')}
            </span>
            <p className="text-2xl font-black text-slate-900 mt-1">{loading ? '—' : employees.length}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              {t('hrHead.overview.activeEmployees', 'Active Staff')}
            </span>
            <p className="text-2xl font-black text-emerald-700 mt-1">{loading ? '—' : activeCount}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">
              {t('hrHead.overview.activeOffices', 'Active Offices')}
            </span>
            <p className="text-2xl font-black text-slate-900 mt-1">{loading ? '—' : offices.length}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-[#00b4a7] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">
              {t('hrHead.overview.designations', 'Designations')}
            </span>
            <p className="text-2xl font-black text-slate-900 mt-1">{loading ? '—' : designations.length}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Quick Module Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => navigate('/staff/hr/employees')}
          className="text-left bg-white hover:border-[#00b4a7] rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all group cursor-pointer flex items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-50 text-[#0f766e] text-xs font-bold">
              <Users className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('hrHead.overview.employeeLifecycle', 'Employee Lifecycle')}</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {t('hrHead.overview.manageEmployees', 'Manage Employee Registry')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                'hrHead.overview.manageEmployeesDesc',
                'Add new staff records, edit details, toggle active status, or soft-delete employees.'
              )}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00b4a7] group-hover:bg-[#00b4a7] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/staff/hr/directory')}
          className="text-left bg-white hover:border-[#00b4a7] rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all group cursor-pointer flex items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-50 text-[#0f766e] text-xs font-bold">
              <Building2 className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('hrHead.overview.referenceData', 'Reference Directory')}</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {t('hrHead.overview.viewDirectory', 'Active Offices & Designations')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                'hrHead.overview.viewDirectoryDesc',
                'View active society offices and approved role designations for staff assignments.'
              )}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00b4a7] group-hover:bg-[#00b4a7] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Recent Employees Preview */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {t('hrHead.overview.recentEmployeesTitle', 'Recent Employee Records')}
            </h3>
            <p className="text-xs text-slate-500">
              {t('hrHead.overview.recentEmployeesDesc', 'Latest staff onboarded across active offices')}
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

        {employees.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
            {loading ? t('common.loading', 'Loading...') : t('hrHead.overview.noEmployees', 'No employee records found.')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {employees.slice(0, 5).map((emp) => (
              <div key={emp.employee_code} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-teal-50/20">
                <div>
                  <div className="font-bold text-sm text-slate-900">{emp.full_name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span className="font-mono font-semibold text-teal-700">{emp.employee_code}</span>
                    <span>•</span>
                    <span>{emp.role_name || emp.role_code}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                    {emp.office_code}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize ${
                      String(emp.status || '').toLowerCase() === 'active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {emp.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
