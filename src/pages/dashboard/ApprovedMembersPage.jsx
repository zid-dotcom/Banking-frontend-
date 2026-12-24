import React, { useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import ApprovedMembersSection from '../../components/dashboard/ApprovedMembersSection';
import SuperAdminApprovedMembersSection from '../../components/dashboard/SuperAdminApprovedMembersSection';
import { getOffices } from '../../services/superadminApiService';

export default function ApprovedMembersPage({ role = 'staff' }) {
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(role === 'super_admin');
  const [branchError, setBranchError] = useState('');
  const [selectedBranchCode, setSelectedBranchCode] = useState('');
  const [user] = useState(() => {
    try {
      const storedUser = role === 'super_admin'
        ? localStorage.getItem('superadmin_user')
        : role === 'branch_manager'
          ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
          : localStorage.getItem('staff_user');
      return JSON.parse(storedUser || '{}');
    } catch {
      return {};
    }
  });

  React.useEffect(() => {
    if (role !== 'super_admin') return undefined;
    let active = true;
    const loadBranches = async () => {
      try {
        const offices = await getOffices({ office_type: 'branch' });
        if (active) {
          const sortedBranches = offices
            .filter((office) => office.code)
            .sort((first, second) => String(first.name || '').localeCompare(String(second.name || '')));
          setBranches(sortedBranches);
          const defaultBranch =
            sortedBranches.find((office) =>
              String(office.name || office.office_name || '').toLowerCase().includes('vadakara')
              || String(office.code || '').toLowerCase().includes('vad'),
            ) || sortedBranches[0];
          if (defaultBranch) {
            setSelectedBranchCode((prev) => prev || defaultBranch.code);
          }
        }
      } catch (requestError) {
        if (active) setBranchError(requestError.message || 'Unable to load branch offices.');
      } finally {
        if (active) setBranchLoading(false);
      }
    };
    loadBranches();
    return () => {
      active = false;
    };
  }, [role]);

  return (
    <DashboardLayout role={role} user={user} activeTab="approved_members">
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Member registrations</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">
            {role === 'super_admin' ? 'Approved Members' : 'Branch Manager Approved Members'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {role === 'super_admin'
              ? 'Search and review approved member registrations across branches.'
              : "View approved member registrations within your role's authorized scope."}
          </p>
        </section>
        {role === 'super_admin' && (
          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="approved-members-branch" className="text-sm font-bold text-slate-700">
              Filter by branch office
            </label>
            <div className="w-full sm:max-w-sm">
              {branchLoading ? (
                <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
                  Loading branch offices...
                </div>
              ) : branchError ? (
                <span role="alert" className="block text-xs font-medium text-rose-700 sm:text-right">{branchError}</span>
              ) : (
                <select
                  id="approved-members-branch"
                  value={selectedBranchCode}
                  onChange={(event) => setSelectedBranchCode(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                >
                  {branches.map((branch) => (
                    <option key={branch.code} value={branch.code}>
                      {branch.name || branch.code} ({branch.code})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </section>
        )}
        {role === 'super_admin' ? (
          (!branchLoading || selectedBranchCode) && (
            <SuperAdminApprovedMembersSection key={selectedBranchCode} branchCode={selectedBranchCode} />
          )
        ) : (
          <ApprovedMembersSection />
        )}
      </div>
    </DashboardLayout>
  );
}
