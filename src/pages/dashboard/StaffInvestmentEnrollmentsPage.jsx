import React, { useState } from 'react';
import { Building2, FileText, TrendingUp } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffReviewTabs from '../../components/dashboard/StaffReviewTabs';
import InvestmentEnrollmentWorkflowReviewSection from '../../components/dashboard/InvestmentEnrollmentWorkflowReviewSection';
import mintInvestmentGrowthIllustration from '../../assets/Mint Investment Growth Illustration.png';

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

export default function StaffInvestmentEnrollmentsPage({ reviewer = 'cashier', portal = 'staff' }) {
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

  const reviewerLabel = reviewer === 'cashier'
    ? 'Cashier'
    : reviewer === 'branch_manager'
      ? 'Branch Manager'
      : reviewer === 'district_accountant'
        ? 'District Accountant'
        : 'Branch Accountant';

  const description = reviewer === 'cashier'
    ? 'Confirm cash received for member investment scheme enrollments.'
    : reviewer === 'branch_manager'
      ? 'Review pending investment enrollments forwarded by branch accountants and browse approved enrollments.'
      : reviewer === 'district_accountant'
        ? 'Review pending online payments for investment scheme enrollments.'
        : 'Verify cash-received investment enrollments and review pending online payments.';

  return (
    <DashboardLayout
      role={portal === 'branch_manager' ? 'branch_manager' : 'staff'}
      user={user}
      activeTab={reviewer === 'district_accountant' ? 'district_investment_approvals' : 'investment_enrollments'}
    >
      <div className="space-y-6">
        {portal !== 'branch_manager' && <StaffReviewTabs reviewer={reviewer} />}
        <StaffPageBanner
          portalLabel={`${reviewerLabel} Portal`}
          moduleLabel="Investment Enrollments"
          moduleIcon={TrendingUp}
          title="Investment Enrollments"
          description={description}
          chips={[
            { icon: FileText, label: 'Workflow', value: reviewer === 'cashier'
              ? 'Cash Receipt'
              : reviewer === 'branch_manager'
                ? 'Final Approval'
                : reviewer === 'district_accountant'
                  ? 'Online Payment Review'
                  : 'Cash and Online Review' },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={mintInvestmentGrowthIllustration}
          imageAlt="Mint Investment Growth Illustration"
        />

        {isAuthorized ? (
          <InvestmentEnrollmentWorkflowReviewSection reviewer={reviewer} />
        ) : (
          <section className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            This page is available only to {reviewerLabel.toLowerCase()}s.
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
