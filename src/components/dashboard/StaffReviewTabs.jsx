import { Link, useLocation } from 'react-router-dom';

function detectStaffReviewer(explicitReviewer) {
  if (explicitReviewer) return explicitReviewer;
  try {
    const user = JSON.parse(localStorage.getItem('staff_user') || '{}');
    const roleStr = [
      user.staff_role?.name,
      user.role_name,
      user.account_role,
      user.role,
      user.role_code,
      user.staff_role?.code,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .replace(/[_-]+/g, ' ');
    if (roleStr.includes('cashier') || roleStr.includes('teller')) return 'cashier';
    if (roleStr.includes('district') && roleStr.includes('accountant')) return 'district_accountant';
    if (roleStr.includes('branch manager')) return 'branch_manager';
    return 'accountant';
  } catch {
    return 'accountant';
  }
}

const TABS_BY_REVIEWER = {
  accountant: [
    { label: 'Registration Applications', path: '/staff/member-registration-review' },
    { label: 'Savings Account Applications', path: '/staff/account-applications/online/savings' },
    { label: 'Share Applications', path: '/staff/share-verification' },
    {
      label: 'FD / MIS Applications',
      path: '/staff/account-applications/accountant/fd-mis',
      matchPaths: ['/staff/account-applications/accountant/fd-mis', '/staff/account-applications/online/fd-mis'],
    },
    { label: 'Investment Applications', path: '/staff/investment-enrollments/accountant' },
  ],
  district_accountant: [
    { label: 'Registration Applications', path: '/staff/member-registration-review' },
    { label: 'Savings Account Applications', path: '/staff/account-applications/district/savings' },
    { label: 'Share Applications', path: '/staff/share-verification' },
    { label: 'FD / MIS Applications', path: '/staff/account-applications/district/fd-mis' },
    { label: 'Investment Applications', path: '/staff/investment-enrollments/district-accountant' },
  ],
  cashier: [
    { label: 'Registration Applications', path: '/staff/cash-payment-review' },
    { label: 'Savings Account Applications', path: '/staff/account-applications/savings' },
    { label: 'Share Applications', path: '/staff/share-cash-receipts' },
    { label: 'FD / MIS Applications', path: '/staff/account-applications/fd-mis' },
    { label: 'Investment Applications', path: '/staff/investment-enrollments/cashier' },
  ],
  branch_manager: [
    { label: 'Registration Applications', path: '/staff/member-registration-review' },
    { label: 'Savings Account Applications', path: '/staff/account-applications/manager/savings' },
    { label: 'Share Applications', path: '/staff/share-approvals' },
    { label: 'FD / MIS Applications', path: '/staff/account-applications/manager/fd-mis' },
    { label: 'Investment Applications', path: '/staff/investment-enrollments/manager' },
  ],
};

export default function StaffReviewTabs({ reviewer }) {
  const location = useLocation();
  const resolvedReviewer = detectStaffReviewer(reviewer);
  const tabs = TABS_BY_REVIEWER[resolvedReviewer] || TABS_BY_REVIEWER.accountant;

  return (
    <nav
      aria-label="Staff review sections"
      className="overflow-x-auto rounded-2xl border border-teal-200/80 bg-white p-1.5 shadow-sm"
    >
      <div role="tablist" className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = Array.isArray(tab.matchPaths)
            ? tab.matchPaths.includes(location.pathname)
            : location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              role="tab"
              aria-selected={active}
              to={tab.path}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
