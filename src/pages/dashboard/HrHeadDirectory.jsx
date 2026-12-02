import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as itHrApi from '../../services/itHrApiService';
import {
  Building2,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Search,
  Layers
} from 'lucide-react';

export default function HrHeadDirectory() {
  const { t } = useTranslation();
  const [offices, setOffices] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeSection, setActiveSection] = useState('offices'); // 'offices' | 'designations'
  const [searchQuery, setSearchQuery] = useState('');
  const [officeTypeFilter, setOfficeTypeFilter] = useState('all');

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

  const loadDirectory = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [offData, desigData] = await Promise.all([
        itHrApi.getHrOffices(),
        itHrApi.getHrDesignations(),
      ]);
      setOffices(Array.isArray(offData) ? offData : []);
      setDesignations(Array.isArray(desigData) ? desigData : []);
    } catch (err) {
      console.error('Failed to load HR directory:', err);
      setError(err.message || t('hrHead.directory.loadError', 'Unable to load active offices and designations'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const filteredOffices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return offices.filter(
      (o) =>
        (officeTypeFilter === 'all' || o.office_type === officeTypeFilter) &&
        (!q ||
          o.code?.toLowerCase().includes(q) ||
          o.name?.toLowerCase().includes(q) ||
          o.office_type?.toLowerCase().includes(q))
    );
  }, [offices, searchQuery, officeTypeFilter]);

  const filteredDesignations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return designations;
    return designations.filter(
      (d) => d.code?.toLowerCase().includes(q) || d.name?.toLowerCase().includes(q)
    );
  }, [designations, searchQuery]);

  return (
    <DashboardLayout role="staff" user={currentUser} activeTab="hr_directory">
      <div className="space-y-6 animate-fadeIn pb-12">
        {/* Top Header Banner - Matching Dashboard Theme (No Image) */}
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-7 lg:p-8 border border-teal-200/60 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 lg:gap-8">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold mb-3 border border-teal-200/60 shadow-2xs text-[#0f766e]">
              <Layers className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{t('hrHead.directory.badge', 'HR Reference Directory')}</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                {t('hrHead.directory.title', 'Offices & Designations')}
              </h1>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              {t(
                'hrHead.directory.subtitle',
                'Browse active society offices and approved staff designations available for employee assignment.'
              )}
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{offices.length} {t('hrHead.directory.officesCount', 'Active Offices')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('hrHead.directory.readyForPosting', 'Ready for Posting')}</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">{designations.length} {t('hrHead.directory.designationsCount', 'Designations')}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{t('hrHead.directory.approvedRoles', 'Approved Roles')}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 flex-shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={loadDirectory}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 border border-teal-200/80 font-bold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('common.refresh', 'Refresh')}</span>
            </button>
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* Section Switcher & Search */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 self-start">
            <button
              type="button"
              onClick={() => setActiveSection('offices')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeSection === 'offices'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('hrHead.directory.officesTab', 'Active Offices')} ({offices.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('designations')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeSection === 'designations'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('hrHead.directory.designationsTab', 'Designations')} ({designations.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            {activeSection === 'offices' && (
              <select
                value={officeTypeFilter}
                onChange={(e) => setOfficeTypeFilter(e.target.value)}
                aria-label={t('hrHead.directory.filterOfficeType', 'Filter offices by type')}
                className="w-full sm:w-auto py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 font-semibold focus:outline-none focus:border-[#00b4a7] cursor-pointer"
              >
                <option value="all">{t('hrHead.directory.allOfficeTypes', 'All Office Types')}</option>
                <option value="central">{t('hrHead.directory.centralOffice', 'Central Office')}</option>
                <option value="state">{t('hrHead.directory.stateOffice', 'State Office')}</option>
                <option value="district">{t('hrHead.directory.districtOffice', 'District Office')}</option>
                <option value="branch">{t('hrHead.directory.branchOffice', 'Branch Office')}</option>
              </select>
            )}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('hrHead.directory.searchPlaceholder', 'Search by code or name...')}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#00b4a7] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={loadDirectory} className="font-bold underline cursor-pointer">
              {t('common.retry', 'Retry')}
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-14 text-center space-y-3">
            <RefreshCw className="w-7 h-7 text-[#00b4a7] animate-spin mx-auto" />
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              {t('hrHead.directory.loading', 'Loading directory...')}
            </p>
          </div>
        ) : activeSection === 'offices' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredOffices.map((o) => (
              <div key={o.code} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/70">
                      {o.code}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-1.5">{o.name}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                    {o.status || 'active'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 space-y-1 pt-2 border-t border-slate-100">
                  <div className="flex justify-between">
                    <span>{t('hrHead.directory.officeType', 'Type')}:</span>
                    <span className="font-semibold text-slate-700 capitalize">{o.office_type?.replace(/_/g, ' ')}</span>
                  </div>
                  {o.parent_code && (
                    <div className="flex justify-between">
                      <span>{t('hrHead.directory.parentCode', 'Parent')}:</span>
                      <span className="font-mono font-semibold text-slate-700">{o.parent_code}</span>
                    </div>
                  )}
                  {o.cost_centre && (
                    <div className="flex justify-between">
                      <span>{t('hrHead.directory.costCentre', 'Cost Centre')}:</span>
                      <span className="font-mono font-semibold text-slate-700">{o.cost_centre}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDesignations.map((d) => (
              <div key={d.code} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">{d.name}</h3>
                  <span className="inline-block mt-1 font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/70">
                    {d.code}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
