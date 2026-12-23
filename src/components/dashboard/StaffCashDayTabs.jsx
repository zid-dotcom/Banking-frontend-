import { Link, useLocation } from 'react-router-dom';

const ACCOUNTANT_TABS = [
  { label: 'Daily Cash Operations', path: '/staff/cash-day' },
  { label: 'Daily Cash Reports', path: '/staff/cash-day-reports' },
  { label: 'Cash Day Summary', path: '/staff/cash-day-summary' },
  { label: 'Online Transaction Reports', path: '/staff/online-transaction-reports' },
  { label: 'Head Office Fund Transfer', path: '/staff/bank-outflows' },
];

const CASHIER_TABS = ACCOUNTANT_TABS.slice(0, 2);

export default function StaffCashDayTabs({ includeAccountantTabs = true }) {
  const location = useLocation();
  const tabs = includeAccountantTabs ? ACCOUNTANT_TABS : CASHIER_TABS;

  return (
    <nav
      aria-label="Cash management sections"
      className="overflow-x-auto rounded-2xl border border-teal-200/80 bg-white p-1.5 shadow-sm"
    >
      <div role="tablist" className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              role="tab"
              aria-selected={active}
              to={tab.path}
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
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
