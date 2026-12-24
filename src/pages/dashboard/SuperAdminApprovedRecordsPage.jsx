import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import { getOffices } from '../../services/superadminApiService';
import {
  getSuperAdminApprovedFdAccounts,
  getSuperAdminApprovedSavingsApplications,
  getSuperAdminApprovedShares,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';

const PAGE_LIMIT = 10;

const PAGE_CONFIG = {
  savings: {
    activeTab: 'approved_savings_applications',
    title: 'Approved Savings Applications',
    description: 'Browse approved savings applications, account numbers, and balances.',
    emptyMessage: 'No approved savings applications were found.',
    loadError: 'Unable to load approved savings applications.',
    columns: [
      ['member_code', 'Member ID'],
      ['member_name', 'Member Name'],
      ['scheme_name', 'Scheme'],
      ['account_number', 'Account Number'],
      ['account_balance', 'Account Balance'],
      ['branch_name', 'Branch'],
      ['application_status', 'Status'],
    ],
    getRecords: getSuperAdminApprovedSavingsApplications,
  },
  fd: {
    activeTab: 'approved_fd_accounts',
    title: 'Approved FD/MIS Accounts',
    description: 'Browse approved FD/MIS accounts across branches.',
    emptyMessage: 'No approved FD/MIS accounts were found.',
    loadError: 'Unable to load approved FD/MIS accounts.',
    columns: [
      ['application_code', 'Application Code'],
      ['member_code', 'Member ID'],
      ['member_name', 'Member Name'],
      ['scheme_name', 'Scheme'],
      ['account_number', 'Account Number'],
      ['deposit_amount', 'Deposit Amount'],
      ['payment_method', 'Payment Method'],
      ['branch_name', 'Branch'],
      ['application_status', 'Status'],
    ],
    getRecords: getSuperAdminApprovedFdAccounts,
  },
  shares: {
    activeTab: 'approved_shares',
    title: 'Approved Shares',
    description: 'Browse approved share records across branches.',
    emptyMessage: 'No approved share records were found.',
    loadError: 'Unable to load approved share records.',
    columns: [
      ['member_code', 'Member ID'],
      ['member_name', 'Member Name'],
      ['share_number', 'Share Number'],
      ['number_of_shares', 'Shares'],
      ['total_amount', 'Total Amount'],
      ['payment_method', 'Payment Method'],
      ['branch_name', 'Branch'],
    ],
    getRecords: getSuperAdminApprovedShares,
  },
};

const FRIENDLY_LABELS = {
  application_code: 'Application Reference',
  member_code: 'Member ID',
  member_name: 'Member Name',
  branch_code: 'Branch Code',
  branch_name: 'Branch Name',
  scheme_code: 'Scheme Code',
  scheme_name: 'Scheme Name',
  deposit_amount: 'Deposit Amount',
  payment_method: 'Payment Method',
  payment_transaction_id: 'Payment Transaction ID',
  application_status: 'Application Status',
  fd_account_number: 'FD/MIS Account Number',
  account_number: 'Account Number',
  account_balance: 'Account Balance',
  opened_at: 'Opened Date',
  created_at: 'Created Date',
  share_number: 'Share Number',
  source_type: 'Source Type',
  number_of_shares: 'Number of Shares',
  share_amount: 'Share Amount',
  total_amount: 'Total Amount',
  transaction_id: 'Transaction ID',
  approved_at: 'Approved Date',
  submitted_at: 'Submitted Date',
};

function getSuperAdminUser() {
  const defaultUser = { name: 'Super Admin', role: 'Super Admin', avatarText: 'SA' };
  try {
    return { ...defaultUser, ...(JSON.parse(localStorage.getItem('superadmin_user') || 'null') || {}) };
  } catch {
    return defaultUser;
  }
}

function flattenRecord(record, path = '', fields = []) {
  if (Array.isArray(record)) {
    if (record.every((value) => value === null || ['string', 'number', 'boolean'].includes(typeof value))) {
      fields.push({ key: path, value: record.filter((value) => value !== null && value !== undefined).join(', ') });
    } else {
      record.forEach((value, index) => flattenRecord(value, `${path}.Item ${index + 1}`, fields));
    }
    return fields;
  }
  if (record && typeof record === 'object') {
    Object.entries(record).forEach(([key, value]) => {
      flattenRecord(value, path ? `${path}.${key}` : key, fields);
    });
    return fields;
  }
  if (path && record !== null && record !== undefined && record !== '') fields.push({ key: path, value: record });
  return fields;
}

function formatFieldLabel(path) {
  return path
    .split('.')
    .map((part) => FRIENDLY_LABELS[part] || part.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()))
    .join(' / ');
}

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value ?? '—');
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
}

function formatValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (/(amount|balance)$/.test(key)) return formatCurrency(value);
  if (/(?:_at|_on)$/.test(key)) return formatDate(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function matchesSearch(record, query) {
  if (!query) return true;
  return flattenRecord(record).some(({ value }) => (
    String(value).toLowerCase().includes(query.toLowerCase())
  ));
}

function getTimelineAuditValue(audit) {
  if (!audit || typeof audit !== 'object' || Array.isArray(audit)) return audit;
  if (audit.stage || audit.decision || audit.reviewed_by || audit.reviewedBy) return audit;
  const itemEntries = Object.values(audit).filter(
    (entry) => entry && typeof entry === 'object' && !Array.isArray(entry),
  );
  return itemEntries.length > 0 ? itemEntries : audit;
}

function getRecordColumnValue(record, key, recordType) {
  if (record?.[key] !== null && record?.[key] !== undefined) return record[key];
  if (recordType !== 'fd') return undefined;
  const aliases = {
    application_code: ['fd_application_code'],
    member_name: ['full_name', 'name', 'member.full_name'],
    account_number: ['fd_account_number', 'account_no', 'fd_number'],
    deposit_amount: ['amount', 'principal_amount'],
    branch_name: ['branch.name'],
    application_status: ['account_status', 'status'],
  };
  return aliases[key]
    ?.map((path) => path.split('.').reduce((value, part) => value?.[part], record))
    .find((value) => value !== null && value !== undefined);
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getStatusClass(value) {
  const status = String(value || '').toLowerCase();
  if (/approved|active|paid|success|complete/.test(status)) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (/pending|processing|review/.test(status)) return 'border-amber-200 bg-amber-50 text-amber-700';
  if (/rejected|failed|cancelled|inactive|unpaid/.test(status)) return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-slate-200 bg-slate-100 text-slate-600';
}

function StatusBadge({ value }) {
  if (value === null || value === undefined || value === '') return '—';
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${getStatusClass(value)}`}>
      {String(value).replace(/[_-]+/g, ' ')}
    </span>
  );
}

function DetailValue({ value, fieldKey }) {
  if (/(?:^|\.)(?:application_status|payment_status|status)$/i.test(fieldKey)) {
    return <StatusBadge value={value} />;
  }
  if (typeof value === 'string' && (fieldKey.endsWith('_url') || /^https?:\/\//i.test(value))) {
    const url = resolveMemberRegistrationQrUrl(value);
    if (url) {
      return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-teal-700 underline">
          View document <ExternalLink className="h-3.5 w-3.5" />
        </a>
      );
    }
  }
  return formatValue(value, fieldKey);
}

function ApprovedRecordDetails({ record, onClose, title, columns, recordType }) {
  const fields = useMemo(() => {
    const paymentMethod = normalizeStatus(
      record?.payment_method
        || record?.paymentMethod
        || record?.payment?.method,
    );
    const rawFields = flattenRecord(record).filter(({ key }) => (
      !key.startsWith('workflow_audit.')
      && key !== 'workflow_audit'
      && !key.startsWith('workflowAudit.')
      && key !== 'workflowAudit'
      && !(paymentMethod === 'cash'
        && /^(?:payment)?(?:screenshot|proof)attached$/i.test(
          key.replace(/[^a-z]/gi, ''),
        ))
    ));
    const tableFields = columns
      .map(([key]) => ({ key, value: getRecordColumnValue(record, key, recordType) }))
      .filter(({ value }) => value !== null && value !== undefined && value !== '');
    return [...tableFields, ...rawFields.filter(({ key }) => (
      !columns.some(([columnKey]) => columnKey === key)
    ))];
  }, [columns, record, recordType]);
  const workflowAudit = record?.workflow_audit || record?.workflowAudit;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="approved-record-details-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Approved Record</p>
            <h2 id="approved-record-details-title" className="mt-1 break-words text-lg font-black text-slate-900">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close record details"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <dl className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 sm:p-6">
            {fields.map(({ key, value }) => (
              <div key={key} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{formatFieldLabel(key)}</dt>
                <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                  <DetailValue value={value} fieldKey={key} />
                </dd>
              </div>
            ))}
          </dl>
          {workflowAudit && (
            <div className="border-t border-slate-200 p-5 sm:p-6">
              <WorkflowAuditTimeline
                value={getTimelineAuditValue(workflowAudit)}
                fallbackCreatedAt={record?.created_at || record?.createdAt || record?.submitted_at}
              />
            </div>
          )}
        </div>
        <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
          <button type="button" onClick={onClose} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800">
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}

export default function SuperAdminApprovedRecordsPage({ recordType = 'savings' }) {
  const { t } = useTranslation();
  const config = PAGE_CONFIG[recordType] || PAGE_CONFIG.savings;
  const [user] = useState(getSuperAdminUser);
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(true);
  const [branchError, setBranchError] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    getOffices({ office_type: 'branch' })
      .then((offices) => {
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
            setBranchCode((prev) => prev || defaultBranch.code);
          }
        }
      })
      .catch((requestError) => {
        if (active) setBranchError(requestError.message || 'Unable to load branch offices.');
      })
      .finally(() => {
        if (active) setBranchLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalizedSearch = searchInput.trim();
      if (normalizedSearch !== search) {
        setSearch(normalizedSearch);
        setPage(1);
        setLoading(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setRecords([]);
    setTotal(0);
    setError('');
    const offset = (page - 1) * PAGE_LIMIT;
    config.getRecords({ branchCode, search, limit: PAGE_LIMIT, offset })
      .then((response) => {
        const payload = response?.data && typeof response.data === 'object' ? response.data : response;
        const items = Array.isArray(payload)
          ? payload
          : payload?.items
            || payload?.approved_accounts
            || payload?.approved_fd_accounts
            || payload?.fd_accounts
            || payload?.accounts;
        if (!Array.isArray(items)) {
          throw new Error('The approved records response is not a valid paginated result.');
        }
        if (requestId === requestIdRef.current) {
          if (Array.isArray(payload)) {
            const filteredItems = items.filter((record) => matchesSearch(record, search));
            const start = (page - 1) * PAGE_LIMIT;
            setRecords(filteredItems.slice(start, start + PAGE_LIMIT));
            setTotal(filteredItems.length);
          } else {
            setRecords(items);
            setTotal(Number(payload.total) || items.length);
          }
          setError('');
        }
      })
      .catch((requestError) => {
        if (requestId === requestIdRef.current) {
          setRecords([]);
          setTotal(0);
          setError(requestError.message || config.loadError);
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
    return () => {
      requestIdRef.current += 1;
    };
  }, [branchCode, config, page, refreshVersion, search]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshVersion((version) => version + 1);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const lastItem = Math.min(page * PAGE_LIMIT, total);

  return (
    <DashboardLayout role="super_admin" user={user} activeTab={config.activeTab}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Approved Records</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{config.title}</h1>
          <p className="mt-2 text-sm text-slate-600">{config.description}</p>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
          <label htmlFor="approved-record-branch" className="text-sm font-bold text-slate-700">Filter by branch office</label>
          <div className="w-full sm:max-w-sm">
            {branchLoading ? (
              <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
                Loading branch offices...
              </div>
            ) : branchError ? (
              <span role="alert" className="block text-xs font-medium text-rose-700 sm:text-right">{branchError}</span>
            ) : (
              <select
                id="approved-record-branch"
                value={branchCode}
                onChange={(event) => {
                  setBranchCode(event.target.value);
                  setPage(1);
                  setLoading(true);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
              >
                <option value="">All Branch Offices</option>
                {branches.map((branch) => (
                  <option key={branch.code} value={branch.code}>{branch.name || branch.code} ({branch.code})</option>
                ))}
              </select>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900">{config.title}</h2>
              <p className="mt-1 text-sm text-slate-500">Search records by member, account, scheme, or share details.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative min-w-0 sm:w-72">
                <span className="sr-only">Search approved records</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  maxLength={100}
                  placeholder="Search records..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </label>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 transition hover:bg-teal-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                {t('common.refresh', 'Refresh')}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-56 items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
              Loading approved records...
            </div>
          ) : error ? (
            <div role="alert" className="p-8 text-center">
              <p className="text-sm font-medium text-rose-700">{error}</p>
              <button type="button" onClick={handleRefresh} className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800">
                Try again
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {search ? 'No records match your search.' : config.emptyMessage}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    {config.columns.map(([, label]) => (
                      <th key={label} className="border-b border-r border-slate-200 px-4 py-3 last:border-r-0">{label}</th>
                    ))}
                    <th className="border-b border-slate-200 px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record, index) => (
                    <tr key={record.application_code || record.share_number || `${record.member_code || 'record'}-${index}`} className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}>
                      {config.columns.map(([key]) => {
                        const value = getRecordColumnValue(record, key, recordType);
                        return (
                          <td key={key} className="max-w-56 truncate border-b border-r border-slate-200 px-4 py-3 text-slate-700" title={formatValue(value, key)}>
                            {key.endsWith('status') ? <StatusBadge value={value} /> : formatValue(value, key)}
                          </td>
                        );
                      })}
                      <td className="border-b border-slate-200 px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(record)}
                          className="mx-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !error && total > 0 && (
            <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <span>Showing {firstItem}–{lastItem} of {total} records</span>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => Math.max(1, current - 1));
                  }}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <span className="whitespace-nowrap font-semibold">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => Math.min(totalPages, current + 1));
                  }}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </footer>
          )}
        </section>
      </div>

      {selectedRecord && (
        <ApprovedRecordDetails
          record={selectedRecord}
          columns={config.columns}
          recordType={recordType}
          title={selectedRecord.member_name || selectedRecord.member_code || selectedRecord.share_number || selectedRecord.application_code || config.title}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </DashboardLayout>
  );
}
