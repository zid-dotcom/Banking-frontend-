import React, { useState } from 'react';
import { Building2, FileText, Landmark, PiggyBank } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffReviewTabs from '../../components/dashboard/StaffReviewTabs';
import cooperativeBankSavingsGrowth from '../../assets/Cooperative Bank Savings Growth.webp';
import mintFdMisGrowth from '../../assets/Mint FD & MIS Investment Growth.webp';
import StaffAccountApplicationsReviewSection from '../../components/dashboard/StaffAccountApplicationsReviewSection';
import SavingsAccountWorkflowReviewSection from '../../components/dashboard/SavingsAccountWorkflowReviewSection';

const ACCOUNT_TYPE_LABELS = {
  savings: 'Savings Account Application',
  fd: 'FD/MIS Applications',
};

function readStaffUser(portal) {
  try {
    const storedUser = portal === 'branch_manager'
      ? localStorage.getItem('branch_user')
        || localStorage.getItem('branch_manager_user')
        || localStorage.getItem('staff_user')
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
  const paymentType = reviewer === 'cashier'
    ? 'cash and cheque'
    : reviewer === 'accountant'
      ? 'online, cash and cheque'
      : reviewer === 'district_accountant'
        ? 'online and cheque'
      : 'pending';
  const activeTab = accountType === 'fd' ? 'fd_account_applications' : 'savings_account_applications';

  return (
    <DashboardLayout role={portal === 'branch_manager' ? 'branch_manager' : 'staff'} user={user} activeTab={activeTab}>
      <div className="space-y-6">
        {portal !== 'branch_manager' && <StaffReviewTabs reviewer={reviewer} />}
        <StaffPageBanner
          portalLabel={`${reviewerLabel} Portal`}
          moduleLabel={accountType === 'fd' ? 'Term Deposit Desk' : 'Savings Desk'}
          moduleIcon={accountType === 'fd' ? Landmark : PiggyBank}
          title={accountLabel}
          description={
            reviewer === 'branch_manager'
              ? accountType === 'fd'
                ? 'Review pending cash, online, and cleared cheque FD/MIS applications forwarded by the branch accountant and approve or reject them.'
                : 'Review pending cash and online savings applications and view approved applications.'
              : reviewer === 'district_accountant'
                ? accountType === 'fd'
                  ? 'Review online payments and FD/MIS cheque clearances forwarded by branch accountants.'
                  : 'Review online savings account payments forwarded by branch accountants.'
                : `Review pending ${paymentType} ${accountType === 'fd' ? 'FD/MIS' : 'savings'} account applications for your branch.`
          }
          chips={[
            { icon: FileText, label: 'Payment Scope', value: paymentType },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={accountType === 'savings' ? cooperativeBankSavingsGrowth : accountType === 'fd' ? mintFdMisGrowth : null}
          imageAlt={accountType === 'savings' ? 'Cooperative Bank Savings Growth' : accountType === 'fd' ? 'Mint FD & MIS Investment Growth' : ''}
        />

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
