import { useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import BranchCashDayHolidayCalendar from '../../components/dashboard/BranchCashDayHolidayCalendar';

function readPortalUser(audience) {
  const keys = audience === 'branch_manager'
    ? ['branch_user', 'branch_manager_user']
    : ['staff_user'];
  for (const key of keys) {
    try {
      const cached = localStorage.getItem(key);
      if (cached) return JSON.parse(cached);
    } catch {
      continue;
    }
  }
  return {};
}

export default function BranchCashDayHolidays({ audience = 'cashier', portalRole }) {
  const isBranchManagerPortal = audience === 'branch_manager' && portalRole !== 'staff';
  const [user] = useState(() => readPortalUser(isBranchManagerPortal ? 'branch_manager' : 'cashier'));
  const role = portalRole || (audience === 'branch_manager' ? 'branch_manager' : 'staff');

  return (
    <DashboardLayout role={role} user={user} activeTab="branch_holiday">
      <BranchCashDayHolidayCalendar audience={audience} />
    </DashboardLayout>
  );
}
