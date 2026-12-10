import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Banknote,
  Building2,
  Clock3,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import {
  getDistrictAccountantBranches,
  getSavingsAccountWorkflowHistory,
} from '../../services/staffAccountApplicationApiService';

const HISTORY_SUMMARY_FIELDS = [
  {
    id: 'application_type',
    label: 'Application Type',
    keys: ['application_type', 'applicationType'],
  },
  {
    id: 'application_code',
    label: 'Application Code',
    keys: ['application_code', 'applicationCode', 'code'],
  },
  {
    id: 'member_name',
    label: 'Member Name',
    keys: [
      'member_name',
      'full_name',
      'applicant_name',
      'customer_name',
      'member.name',
      'applicant.name',
    ],
  },
  {
    id: 'activity_at',
    label: 'Activity At',
    keys: ['activity_at', 'event_at', 'occurred_at', 'created_at', 'updated_at', 'timestamp'],
  },
  {
    id: 'status',
    label: 'Status',
    keys: [
      'decision',
      'status',
      'activity_status',
      'workflow_status',
      'application_status',
      'payment_status',
      'workflow_audit.decision',
    ],
  },
];

function getTodayDisplayDate() {
  const today = new Date();
  return today.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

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

function getReviewer(user) {
  const roleName = [
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    user.role_code,
    user.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');

  if (roleName.includes('branch manager')) return 'branch_manager';
  if (roleName.includes('district') && roleName.includes('accountant')) return 'district_accountant';
  if (roleName.includes('cashier') || roleName.includes('teller')) return 'cashier';
  if (roleName.includes('accountant') && !roleName.includes('district')) return 'accountant';
  return '';
}

function getHistoryResponse(response) {
  if (Array.isArray(response)) return response;
  return response?.workflow_history
    || response?.history
    || response?.items
    || response?.results
    || response?.data?.workflow_history
    || response?.data?.history
    || response?.data;
}

function getBranchesResponse(response) {
  if (Array.isArray(response)) return response;
  const branches = response?.branches
    || response?.items
    || response?.results
    || response?.data?.branches
    || response?.data?.items
    || response?.data;
  if (!Array.isArray(branches)) {
    throw new Error('The district branches response is not a valid list.');
  }
  return branches;
}

function flattenHistoryEntry(entry, parentKey = '', result = {}) {
  Object.entries(entry || {}).forEach(([key, value]) => {
    const columnKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenHistoryEntry(value, columnKey, result);
    } else {
      result[columnKey] = value;
    }
  });
  return result;
}

function flattenHistoryDetails(entry) {
  const flattened = flattenHistoryEntry(entry);
  if (Object.prototype.hasOwnProperty.call(entry || {}, 'workflow_audit')) {
    Object.keys(flattened)
      .filter((key) => key.startsWith('workflow_audit.'))
      .forEach((key) => delete flattened[key]);
    flattened.workflow_audit = entry.workflow_audit;
  }
  return flattened;
}

function formatColumnLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCellValue(value, key) {
  if (!hasColumnValue(value)) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value)
      : value.join(', ');
  }
  if ((key.endsWith('_at') || key.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function hasColumnValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasColumnValue);
  if (typeof value === 'object') return Object.values(value).some(hasColumnValue);
  return true;
}

function getHistorySummaryValue(entry, field) {
  for (const key of field.keys) {
    if (hasColumnValue(entry[key])) return entry[key];
  }
  return undefined;
}

function getHistoryDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|reviewed_by|forwarded|created_by|updated_by|decision_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/payment|fee|amount|credited|transaction|receipt|method/.test(normalizedKey)) {
    return 'Payment Information';
  }
  if (/branch|office/.test(normalizedKey)) return 'Branch Information';
  if (/member|applicant|customer|phone|mobile|email|address|date_of_birth|gender|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Member Information';
  }
  return 'Application Details';
}

function formatHistoryDetailValue(value, key) {
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value, null, 2)
      : value.join(', ');
  }
  if (value && typeof value === 'object') return JSON.stringify(value, null, 2);
  return formatCellValue(value, key);
}

function getUniqueApplications(applications) {
  const seen = new Set();
  return applications.filter((application) => {
    const identifier = application.application_code
      ?? application.application_id
      ?? application.id;
    if (identifier === null || identifier === undefined || String(identifier).trim() === '') return true;

    const key = `${String(application.application_type || '').trim().toLowerCase()}:${String(identifier).trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function hasCashierReceivedAudit(application) {
  const audit = application.workflow_audit;
  const entries = Array.isArray(audit)
    ? audit
    : audit && typeof audit === 'object'
      ? [audit]
      : [];
  return entries.some((entry) => (
    entry?.stage === 'cashier' && entry?.decision === 'received'
  ));
}

export default function StaffWorkflowHistoryPage({ portal = 'staff' }) {
  const [user] = useState(() => readStaffUser(portal));
  const reviewer = getReviewer(user);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(reviewer === 'district_accountant');
  const [branchesError, setBranchesError] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [applicationTypeFilter, setApplicationTypeFilter] = useState('all');
  const [appliedRange, setAppliedRange] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(reviewer !== 'district_accountant');
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [detailsEntry, setDetailsEntry] = useState(null);
  const requestId = useRef(0);

  useEffect(() => {
    if (reviewer !== 'district_accountant') return undefined;
    let active = true;
    getDistrictAccountantBranches()
      .then((response) => {
        const list = getBranchesResponse(response);
        if (active) setBranches(list);
      })
      .catch((requestError) => {
        if (active) {
          setBranches([]);
          setBranchesError(requestError.message || 'Unable to load district branches.');
        }
      })
      .finally(() => {
        if (active) setBranchesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reviewer]);

  const showApplicationTypeFilter = ['cashier', 'accountant', 'district_accountant', 'branch_manager'].includes(reviewer);
  const filteredHistory = useMemo(
    () => showApplicationTypeFilter && applicationTypeFilter !== 'all'
      ? history.filter((entry) => String(entry.application_type || '').trim().toLowerCase() === applicationTypeFilter)
      : history,
    [applicationTypeFilter, history, showApplicationTypeFilter],
  );
  const flattenedHistory = useMemo(
    () => filteredHistory.map((entry) => flattenHistoryEntry(entry)),
    [filteredHistory],
  );
  const summaryFields = useMemo(
    () => HISTORY_SUMMARY_FIELDS.filter((field) => flattenedHistory.some(
      (entry) => hasColumnValue(getHistorySummaryValue(entry, field)),
    )),
    [flattenedHistory],
  );
  const detailSections = useMemo(() => {
    if (!detailsEntry) return [];
    const flattened = flattenHistoryDetails(detailsEntry);
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (!hasColumnValue(value)) return;
      const section = getHistoryDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    const sectionOrder = [
      'Member Information',
      'Application Details',
      'Payment Information',
      'Branch Information',
      'Workflow Audit Information',
    ];
    return sectionOrder
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsEntry]);
  const historySummary = useMemo(() => {
    const summary = {
      totalApplications: filteredHistory.length,
      cashPending: 0,
      onlineVerification: 0,
      approvedApplications: 0,
      amountCredited: 0,
    };

    filteredHistory.forEach((application) => {
      if (application.payment_status === 'cash_pending_cashier') summary.cashPending += 1;
      if (application.payment_status === 'pending_verification') summary.onlineVerification += 1;
      if (application.application_status === 'approved') summary.approvedApplications += 1;
      if (application.account_credit_status === 'credited') {
        const amount = Number(application.credited_amount);
        if (Number.isFinite(amount)) summary.amountCredited += amount;
      }
    });

    return summary;
  }, [filteredHistory]);
  const cashierSummary = useMemo(() => {
    const applications = getUniqueApplications(filteredHistory);
    const cashApplications = applications.filter((application) => application.payment_method === 'cash');
    const receivedApplications = applications.filter(hasCashierReceivedAudit);
    const totalCashReceived = receivedApplications.reduce((total, application) => {
      const amount = Number(application.amount);
      return Number.isFinite(amount) ? total + amount : total;
    }, 0);

    return {
      totalCashApplications: cashApplications.length,
      cashPending: cashApplications.filter(
        (application) => application.payment_status === 'cash_pending_cashier',
      ).length,
      cashReceived: receivedApplications.length,
      approvedApplications: cashApplications.filter(
        (application) => application.application_status === 'approved',
      ).length,
      totalCashReceived,
    };
  }, [filteredHistory]);

  useEffect(() => {
    if (!reviewer) return undefined;
    requestId.current += 1;
    const currentRequestId = requestId.current;
    if (reviewer === 'district_accountant' && !branchCode) {
      return () => {
        if (requestId.current === currentRequestId) requestId.current += 1;
      };
    }
    const fetchHistory = async () => {
      try {
        const response = await getSavingsAccountWorkflowHistory(reviewer, {
          ...(appliedRange || {}),
          ...(reviewer === 'district_accountant' ? { branchCode } : {}),
        });
        const list = getHistoryResponse(response);
        if (!Array.isArray(list)) {
          throw new Error('The workflow history response is not a valid list.');
        }
        if (requestId.current === currentRequestId) {
          setHistory(list);
          setError('');
        }
      } catch (requestError) {
        if (requestId.current === currentRequestId) {
          setHistory([]);
          setError(requestError.message || 'Unable to load workflow history.');
        }
      } finally {
        if (requestId.current === currentRequestId) setLoading(false);
      }
    };

    fetchHistory();
    return () => {
      if (requestId.current === currentRequestId) requestId.current += 1;
    };
  }, [appliedRange, branchCode, refreshVersion, reviewer]);

  const applyDateFilter = (event) => {
    event.preventDefault();
    if (fromDate && toDate && fromDate > toDate) {
      setError('From date must be on or before the to date.');
      return;
    }
    setError('');
    setLoading(true);
    setAppliedRange({ fromDate, toDate });
  };

  const clearDateFilter = () => {
    setFromDate('');
    setToDate('');
    setApplicationTypeFilter('all');
    setError('');
    setLoading(reviewer !== 'district_accountant' || Boolean(branchCode));
    setAppliedRange(null);
  };

  if (!reviewer) {
    return (
      <DashboardLayout role={portal === 'branch_manager' ? 'branch_manager' : 'staff'} user={user} activeTab="workflow_history">
        <section className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Workflow history is available only to cashiers, branch accountants, district accountants, and branch managers.
        </section>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role={portal === 'branch_manager' ? 'branch_manager' : 'staff'} user={user} activeTab="workflow_history">
      <div className="space-y-6">
        <StaffPageBanner
          portalLabel={
            portal === 'branch_manager'
              ? 'Branch Manager Portal'
              : reviewer === 'district_accountant'
                ? 'District Accountant Portal'
                : 'Staff Portal'
          }
          moduleLabel="Audit &amp; Activity Log"
          moduleIcon={Clock3}
          title="Workflow History"
          description="Review member registration, savings account, and branch workflow activity."
          chips={[
            { icon: Clock3, label: 'Date', value: getTodayDisplayDate() },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
        />

        {portal === 'branch_manager' && (
          <section aria-label="Workflow history summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: 'Total Applications',
                subtitle: 'All applications.',
                value: historySummary.totalApplications,
                icon: FileText,
                iconClass: 'bg-teal-50 text-teal-700',
              },
              {
                title: 'Pending Payments',
                subtitle: 'Awaiting payment processing.',
                value: historySummary.cashPending + historySummary.onlineVerification,
                icon: Clock3,
                iconClass: 'bg-amber-50 text-amber-700',
              },
              {
                title: 'Cash Pending',
                subtitle: 'Awaiting cashier receipt.',
                value: historySummary.cashPending,
                icon: Banknote,
                iconClass: 'bg-orange-50 text-orange-700',
              },
              {
                title: 'Online Verification',
                subtitle: 'Awaiting online payment verification.',
                value: historySummary.onlineVerification,
                icon: ShieldCheck,
                iconClass: 'bg-blue-50 text-blue-700',
              },
              {
                title: 'Approved Applications',
                subtitle: 'Successfully approved.',
                value: historySummary.approvedApplications,
                icon: BadgeCheck,
                iconClass: 'bg-emerald-50 text-emerald-700',
              },
              {
                title: 'Amount Credited',
                subtitle: 'Successfully credited.',
                value: new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 2,
                }).format(historySummary.amountCredited),
                icon: Wallet,
                iconClass: 'bg-green-50 text-green-700',
              },
            ].map(({ title, subtitle, value, icon: Icon, iconClass }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-700">{title}</h2>
                    {loading ? (
                      <div
                        aria-label={`Loading ${title.toLowerCase()}`}
                        className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-slate-100"
                      />
                    ) : (
                      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
                  </div>
                  <span className={`rounded-xl p-2.5 ${iconClass}`}>
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                </div>
              </article>
            ))}
          </section>
        )}

        {reviewer === 'cashier' && (
          <section aria-label="Cashier history summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {[
              {
                title: 'Total Cash Applications',
                subtitle: 'All cash applications.',
                value: cashierSummary.totalCashApplications,
                icon: FileText,
                iconClass: 'bg-teal-50 text-teal-700',
                columnClass: 'lg:col-span-2',
              },
              {
                title: 'Cash Pending',
                subtitle: 'Awaiting cashier receipt.',
                value: cashierSummary.cashPending,
                icon: Clock3,
                iconClass: 'bg-amber-50 text-amber-700',
                columnClass: 'lg:col-span-2',
              },
              {
                title: 'Cash Received',
                subtitle: 'Cash successfully received.',
                value: cashierSummary.cashReceived,
                icon: Banknote,
                iconClass: 'bg-blue-50 text-blue-700',
                columnClass: 'lg:col-span-2',
              },
              {
                title: 'Approved Applications',
                subtitle: 'Successfully approved.',
                value: cashierSummary.approvedApplications,
                icon: BadgeCheck,
                iconClass: 'bg-emerald-50 text-emerald-700',
                columnClass: 'lg:col-span-3',
              },
              {
                title: 'Total Cash Received',
                subtitle: 'Total amount received by cashier.',
                value: new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 2,
                }).format(cashierSummary.totalCashReceived),
                icon: Wallet,
                iconClass: 'bg-green-50 text-green-700',
                columnClass: 'sm:col-span-2 lg:col-span-3',
              },
            ].map(({ title, subtitle, value, icon: Icon, iconClass, columnClass }) => (
              <article key={title} className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${columnClass}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-700">{title}</h2>
                    {loading ? (
                      <div
                        aria-label={`Loading ${title.toLowerCase()}`}
                        className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-slate-100"
                      />
                    ) : (
                      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
                  </div>
                  <span className={`rounded-xl p-2.5 ${iconClass}`}>
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                </div>
              </article>
            ))}
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <form onSubmit={applyDateFilter} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              From date
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 font-normal"
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              To date
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 font-normal"
              />
            </label>
            {reviewer === 'district_accountant' && (
              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                Branch
                <select
                  value={branchCode}
                  disabled={branchesLoading}
                  onChange={(event) => {
                    const selectedBranchCode = event.target.value;
                    setBranchCode(selectedBranchCode);
                    setLoading(Boolean(selectedBranchCode));
                    if (!selectedBranchCode) {
                      setHistory([]);
                      setError('');
                    }
                  }}
                  className="min-w-52 rounded-xl border border-slate-200 bg-white px-3 py-2 font-normal disabled:opacity-50"
                >
                  <option value="">
                    {branchesLoading ? 'Loading branches...' : 'Select a branch'}
                  </option>
                  {branches.map((branch, index) => {
                    const code = branch.branch_code
                      || branch.code
                      || branch.branch?.branch_code;
                    if (!code) return null;
                    const name = branch.branch_name
                      || branch.name
                      || branch.office_name
                      || branch.branch?.branch_name
                      || code;
                    return (
                      <option key={code || index} value={code}>
                        {name} ({code})
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {showApplicationTypeFilter && (
              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                Application type
                <select
                  value={applicationTypeFilter}
                  onChange={(event) => setApplicationTypeFilter(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-normal"
                >
                  <option value="all">All applications</option>
                  <option value="member_registration">Member Registration</option>
                  <option value="savings">Savings Schemes</option>
                  <option value="investment">Investment Scheme</option>
                  <option value="shares">Shares</option>
                </select>
              </label>
            )}
            <button
              type="submit"
              disabled={loading || (reviewer === 'district_accountant' && !branchCode)}
              className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Apply dates
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={clearDateFilter}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50"
            >
              Clear filters
            </button>
            <button
              type="button"
              onClick={() => {
                if (reviewer === 'district_accountant' && !branchCode) return;
                setLoading(true);
                setRefreshVersion((version) => version + 1);
              }}
              disabled={loading || (reviewer === 'district_accountant' && !branchCode)}
              className="ml-auto inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </form>
          {!appliedRange && (
            <p className="mt-2 text-xs text-slate-500">
              All history is shown until you apply a date filter.
            </p>
          )}
          {branchesError && reviewer === 'district_accountant' && (
            <p role="alert" className="mt-2 text-sm text-rose-700">{branchesError}</p>
          )}
        </section>

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading workflow history...
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {reviewer === 'district_accountant' && !branchCode
                ? 'Select a branch to view workflow history.'
                : 'No workflow history is available for the selected filters.'}
            </div>
          ) : (
            <>
              <div className="space-y-3 p-3 xl:hidden">
                {filteredHistory.map((entry, index) => (
                  <article
                    key={entry.id || entry.event_id || index}
                    className="space-y-4 rounded-2xl border border-slate-200 p-4"
                  >
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {summaryFields.map((field) => (
                        <div key={field.id} className="min-w-0">
                          <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            {field.label}
                          </dt>
                          <dd className="mt-1 break-words text-sm text-slate-800">
                            {formatCellValue(getHistorySummaryValue(flattenedHistory[index], field), field.id)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <button
                      type="button"
                      onClick={() => setDetailsEntry(entry)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-4 w-4" /> View Details
                    </button>
                  </article>
                ))}
              </div>
              <div className="hidden xl:block">
                <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      {summaryFields.map((field) => (
                        <th key={field.id} className="border-b border-r border-slate-200 px-3 py-3">
                          {field.label}
                        </th>
                      ))}
                      <th className="border-b border-slate-200 px-3 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((entry, index) => (
                      <tr
                        key={entry.id || entry.event_id || index}
                        className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}
                      >
                        {summaryFields.map((field) => {
                          const cellValue = formatCellValue(
                            getHistorySummaryValue(flattenedHistory[index], field),
                            field.id,
                          );
                          return (
                            <td
                              key={field.id}
                              className="truncate border-b border-r border-slate-200 px-3 py-3 text-slate-700"
                              title={cellValue}
                            >
                              {cellValue}
                            </td>
                          );
                        })}
                        <td className="border-b border-slate-200 px-2 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setDetailsEntry(entry)}
                            className="mx-auto inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
      {detailsEntry && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="workflow-history-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Workflow history details</p>
                <h2 id="workflow-history-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
                  {detailsEntry.application_code
                    || detailsEntry.applicationCode
                    || detailsEntry.code
                    || detailsEntry.event_id
                    || 'History entry'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailsEntry(null)}
                aria-label="Close workflow history details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              {detailSections.length > 0 ? (
                <div className="space-y-5">
                  {detailSections.map(([section, fields]) => (
                    <section key={section}>
                      <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-teal-900">
                        {section}
                      </h3>
                      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {fields.map(({ key, value }) => {
                          if (key.toLowerCase().endsWith('workflow_audit')) {
                            return (
                              <div key={key} className="min-w-0 sm:col-span-2">
                                <WorkflowAuditTimeline
                                  value={value}
                                  fallbackCreatedAt={detailsEntry.created_at || detailsEntry.created_on}
                                />
                              </div>
                            );
                          }
                          return (
                            <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                {formatColumnLabel(key)}
                              </dt>
                              <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                                {formatHistoryDetailValue(value, key)}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </section>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No populated details are available for this history entry.</p>
              )}
            </div>
            <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setDetailsEntry(null)}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
