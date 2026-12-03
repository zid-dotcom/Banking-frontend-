import React, { useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffAccountApplicationsReviewSection from '../../components/dashboard/StaffAccountApplicationsReviewSection';

const ACCOUNT_TYPE_LABELS = {
  savings: 'Savings Account Application',
  fd: 'FD/MIS Applications',
};

function readStaffUser() {
  try {
    return JSON.parse(localStorage.getItem('staff_user') || '{}');
  } catch {
    return {};
  }
}

export default function StaffAccountApplicationsPage({ reviewer, accountType }) {
  const [user] = useState(readStaffUser);
  const roleName = [
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    user.role_code,
    user.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  const isCashier = roleName.includes('cashier') || roleName.includes('teller');
  const isBranchAccountant = roleName.includes('accountant') && !roleName.includes('district');
  const isAuthorized = reviewer === 'cashier' ? isCashier : isBranchAccountant;
  const accountLabel = ACCOUNT_TYPE_LABELS[accountType] || 'Account Applications';
  const paymentType = reviewer === 'cashier' ? 'cash' : 'online';
  const activeTab = accountType === 'fd' ? 'fd_account_applications' : 'savings_account_applications';

  return (
    <DashboardLayout role="staff" user={user} activeTab={activeTab}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
            {reviewer === 'cashier' ? 'Cashier portal' : 'Branch accountant portal'}
          </p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{accountLabel}</h1>
          <p className="mt-2 text-sm text-slate-600">
            View pending {paymentType} {accountType === 'fd' ? 'FD/MIS' : 'savings'} account applications for your branch.
          </p>
        </section>

        {isAuthorized ? (
          <StaffAccountApplicationsReviewSection reviewer={reviewer} accountType={accountType} />
        ) : (
          <section className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            This page is available only to {reviewer === 'cashier' ? 'cashiers' : 'branch accountants'}.
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
