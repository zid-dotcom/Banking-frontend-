import React, { useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffAccountApplicationsReviewSection from '../../components/dashboard/StaffAccountApplicationsReviewSection';
import SavingsAccountWorkflowReviewSection from '../../components/dashboard/SavingsAccountWorkflowReviewSection';

const ACCOUNT_TYPE_LABELS = {
  savings: 'Savings Account Application',
  fd: 'FD/MIS Applications',
};

function readStaffUser(portal) {
  try {
    const storedUser = portal === 'branch_manager'
      ? localStorage.getItem('branch_user') || localStorage.getItem('staff_user')
      : localStorage.getItem('staff_user');
    return JSON.parse(storedUser || '{}');
  } catch {
    return {};
  }
}

export default function StaffAccountApplicationsPage({ reviewer, accountType, portal = 'staff' }) {
  const [user] = useState(() => readStaffUser(portal));
  const roleName = [
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    user.role_code,
    user.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  const isCashier = roleName.includes('cashier') || roleName.includes('teller');
  const isDistrictAccountant = roleName.includes('district') && roleName.includes('accountant');
  const isBranchAccountant = roleName.includes('accountant') && !isDistrictAccountant;
  const isBranchManager = roleName.includes('branch manager') || roleName.includes('branch_manager');
  const isAuthorized = reviewer === 'cashier'
    ? isCashier
    : reviewer === 'branch_manager'
      ? isBranchManager
      : reviewer === 'district_accountant'
        ? isDistrictAccountant
        : isBranchAccountant;
  const accountLabel = ACCOUNT_TYPE_LABELS[accountType] || 'Account Applications';
  const reviewerLabel = reviewer === 'cashier'
    ? 'Cashier'
    : reviewer === 'branch_manager'
      ? 'Branch manager'
      : reviewer === 'district_accountant'
        ? 'District accountant'
        : 'Branch accountant';
  const paymentType = reviewer === 'cashier' ? 'cash' : reviewer === 'accountant' ? 'online and cash' : 'pending';
  const activeTab = accountType === 'fd' ? 'fd_account_applications' : 'savings_account_applications';

  return (
    <DashboardLayout role={portal === 'branch_manager' ? 'branch_manager' : 'staff'} user={user} activeTab={activeTab}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
            {reviewerLabel} portal
          </p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{accountLabel}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {reviewer === 'branch_manager'
              ? 'Review pending cash and online savings applications and view approved applications.'
              : reviewer === 'district_accountant'
                ? 'Review online savings account payments forwarded by branch accountants.'
              : `Review pending ${paymentType} ${accountType === 'fd' ? 'FD/MIS' : 'savings'} account applications for your branch.`}
          </p>
        </section>

        {isAuthorized ? (
          accountType === 'savings'
            ? <SavingsAccountWorkflowReviewSection reviewer={reviewer} />
            : <StaffAccountApplicationsReviewSection reviewer={reviewer} accountType={accountType} />
        ) : (
          <section className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            This page is available only to {reviewerLabel.toLowerCase()}s.
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
