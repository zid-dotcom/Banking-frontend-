import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as superadminApi from '../../services/superadminApiService';
import {
  Building2,
  Users,
  ShieldCheck,
  CheckCircle2,
  ArrowUpRight,
  Landmark,
  Crown,
  UserCheck,
  RefreshCw,
  AlertCircle,
  Layers,
  MapPin,
  Store,
  Warehouse,
  Boxes
} from 'lucide-react';
import bankTechScene from '../../assets/AurumFX Cooperative Bank Technology Scene.png';

export default function SuperAdminDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [recentOffices, setRecentOffices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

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
    id: storedUser?.id ? `SA-${storedUser.id}` : 'SUPER-ADMIN',
    avatarText: 'SA',
    role: 'Super Admin',
    roleTitle: 'Super Admin',
    office: storedUser?.office || 'Apex Central Administration',
  };

  const fetchDashboardOverview = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dash, offList] = await Promise.all([
        superadminApi.getCentralDashboard().catch((err) => {
          console.warn('Central dashboard API warning:', err);
          return null;
        }),
        superadminApi.getOffices().catch(() => []),
      ]);

      setDashboardData(dash);
      setRecentOffices(Array.isArray(offList) ? offList : []);
    } catch (err) {
      console.error('Failed to load central dashboard data:', err);
      setError(err.message || 'Unable to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardOverview();
  }, []);

  const totalOffices = (dashboardData?.active_offices ?? 0) + (dashboardData?.inactive_offices ?? 0);

  return (
    <DashboardLayout role="super_admin" user={currentUser} activeTab="overview">
      <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">
        
        {/* Top Apex Super Admin Banner */}
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-7 lg:p-8 border border-teal-200/60 shadow-sm relative overflow-hidden flex flex-col xl:flex-row xl:items-center justify-between gap-6 lg:gap-8">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold mb-3 border border-teal-200/60 shadow-2xs text-[#0f766e]">
              <Crown className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>Role: Super Admin • Apex Central Authority</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                <span>Welcome back, {currentUser.name}!</span>
                <span className="inline-block text-2xl sm:text-3xl">👋</span>
              </h1>
            </div>
  
            <p className="text-slate-600 text-xs sm:text-sm mt-2 font-medium leading-relaxed max-w-xl">
              Central Administration Control Hub for Aurumfx Multi State Agro Co-operative Society Limited.
              Supervise multi-state offices, employee registries, designation roles, and user access.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center gap-3 sm:gap-6 bg-white/80 backdrop-blur-xs border border-teal-100/90 rounded-2xl p-2.5 px-4 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Central Oversight</p>
                  <p className="text-[10px] text-slate-500 leading-tight">All Offices & Units</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <Landmark className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Apex Administration</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{currentUser.office}</p>
                </div>
              </div>

              <div className="hidden sm:block w-px h-6 bg-slate-200" />

              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00b4a7] flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-tight">Live Connected</p>
                  <p className="text-[10px] text-slate-500 leading-tight">FastAPI Production Server</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex-shrink-0 flex items-center justify-center">
            <img
              src={bankTechScene}
              alt="AurumFX Apex Central Authority"
              className="h-44 sm:h-52 md:h-56 lg:h-60 w-auto object-contain drop-shadow-md select-none pointer-events-none transform hover:scale-102 transition-transform duration-300"
            />
          </div>

          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-br from-teal-300/30 to-emerald-200/20 blur-3xl pointer-events-none" />
        </div>

        {/* Error message */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={fetchDashboardOverview} className="underline font-bold text-xs hover:text-rose-900 cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {/* 4 Core Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Offices</span>
              <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              {isLoading ? '...' : (dashboardData?.active_offices ?? 0)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Out of {totalOffices} total registered offices ({dashboardData?.inactive_offices ?? 0} inactive)
            </p>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Employees</span>
              <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              {isLoading ? '...' : (dashboardData?.total_employees ?? 0)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {dashboardData?.active_employees ?? 0} active • {dashboardData?.inactive_employees ?? 0} inactive
            </p>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">User Logins</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              {isLoading ? '...' : (dashboardData?.total_users ?? 0)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {dashboardData?.active_users ?? 0} active logins provisioned
            </p>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Geographic Reach</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
              {isLoading ? '...' : `${dashboardData?.states ?? 0} States`}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Covering {dashboardData?.districts ?? 0} operating districts
            </p>
          </div>
        </div>

        {/* Central Management Quick Navigation Hub */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Super Admin Modules
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Direct access to manage structural units, personnel, and portal access credentials
              </p>
            </div>
            <button
              onClick={fetchDashboardOverview}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Stats</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Offices Hub Card */}
            <div
              onClick={() => navigate('/super-admin/offices')}
              className="p-5 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/50 to-white hover:border-teal-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Building2 className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm flex items-center justify-between">
                <span>Offices Directory</span>
                <ArrowUpRight className="w-4 h-4 text-teal-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Manage branch offices, shops, warehouses, state and district offices.
              </p>
              <div className="mt-3 text-xs font-bold text-teal-700">
                {isLoading ? '...' : `${dashboardData?.active_offices ?? 0} Active Units`} &rarr;
              </div>
            </div>

            {/* Roles Hub Card */}
            <div
              onClick={() => navigate('/super-admin/roles')}
              className="p-5 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/50 to-white hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm flex items-center justify-between">
                <span>Roles & Designations</span>
                <ArrowUpRight className="w-4 h-4 text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Configure job roles, designation codes, and positional hierarchy.
              </p>
              <div className="mt-3 text-xs font-bold text-indigo-700">
                Manage Roles &rarr;
              </div>
            </div>

            {/* Employees Hub Card */}
            <div
              onClick={() => navigate('/super-admin/employees')}
              className="p-5 rounded-2xl border border-cyan-100 bg-gradient-to-br from-cyan-50/50 to-white hover:border-cyan-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-cyan-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm flex items-center justify-between">
                <span>Employee Registry</span>
                <ArrowUpRight className="w-4 h-4 text-cyan-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Register staff members, assign office postings, and track contact info.
              </p>
              <div className="mt-3 text-xs font-bold text-cyan-700">
                {isLoading ? '...' : `${dashboardData?.total_employees ?? 0} Employees`} &rarr;
              </div>
            </div>

            {/* Users Hub Card */}
            <div
              onClick={() => navigate('/super-admin/users')}
              className="p-5 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/50 to-white hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <UserCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm flex items-center justify-between">
                <span>User Logins</span>
                <ArrowUpRight className="w-4 h-4 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Provision portal logins and access credentials for operational staff.
              </p>
              <div className="mt-3 text-xs font-bold text-blue-700">
                {isLoading ? '...' : `${dashboardData?.total_users ?? 0} Logins`} &rarr;
              </div>
            </div>
          </div>
        </div>

        {/* Operating Units Breakdown Grid */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            Society Structural Units Breakdown
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Live counts by structural classification from central database
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Building2 className="w-4 h-4 text-indigo-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.central_offices ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Central</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <MapPin className="w-4 h-4 text-purple-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.states ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">States</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Layers className="w-4 h-4 text-amber-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.districts ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Districts</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Landmark className="w-4 h-4 text-teal-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.branches ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Branches</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Store className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.shops ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Shops</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Warehouse className="w-4 h-4 text-orange-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.warehouses ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Warehouses</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
              <Boxes className="w-4 h-4 text-blue-600 mx-auto mb-1" />
              <p className="text-lg font-black text-slate-900">{dashboardData?.collection_centres ?? 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Collections</p>
            </div>
          </div>
        </div>

        {/* Operating Offices Snapshot Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Offices Directory Snapshot</h3>
              <p className="text-xs text-slate-500 mt-0.5">Most recently provisioned operational and administrative units</p>
            </div>
            <button
              onClick={() => navigate('/super-admin/offices')}
              className="text-xs font-bold text-[#00b4a7] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All Offices</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3.5 px-5">Code</th>
                  <th className="py-3.5 px-5">Office Name</th>
                  <th className="py-3.5 px-5">Type</th>
                  <th className="py-3.5 px-5">Parent Office</th>
                  <th className="py-3.5 px-5">Cost Centre</th>
                  <th className="py-3.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 text-xs sm:text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">Loading units...</td>
                  </tr>
                ) : recentOffices.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">No offices registered yet.</td>
                  </tr>
                ) : (
                  recentOffices.slice(0, 6).map((office) => (
                    <tr key={office.id || office.code} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-bold font-mono text-slate-900">{office.code}</td>
                      <td className="py-3.5 px-5 font-semibold text-slate-900">{office.name}</td>
                      <td className="py-3.5 px-5 capitalize font-medium text-slate-600">{office.office_type?.replace('_', ' ')}</td>
                      <td className="py-3.5 px-5 font-mono text-slate-500">{office.parent_code || '—'}</td>
                      <td className="py-3.5 px-5 font-mono text-slate-500">{office.cost_centre || '—'}</td>
                      <td className="py-3.5 px-5">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          office.status === 'active' ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600 bg-slate-100'
                        }`}>
                          <CheckCircle2 className="w-3 h-3" />
                          <span className="capitalize">{office.status || 'Active'}</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
