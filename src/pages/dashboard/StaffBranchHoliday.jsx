import React, { useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { AccountantBranchHolidayPanel } from '../../components/dashboard/BranchCashDayWorkflowSections';

function getCachedStaffData() {
  try {
    const cached = localStorage.getItem('staff_user');
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

export default function StaffBranchHoliday() {
  const [staffData] = useState(getCachedStaffData);

  return (
    <DashboardLayout role="staff" user={staffData || {}} activeTab="branch_holiday">
      <AccountantBranchHolidayPanel />
    </DashboardLayout>
  );
}
