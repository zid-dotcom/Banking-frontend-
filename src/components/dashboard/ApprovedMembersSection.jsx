import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, RefreshCw, Search, X } from 'lucide-react';
import {
  getBranchManagerApprovedMemberApplications,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const CASHIER_APPROVED_COLUMNS = [
  ['application_code', 'Application Code'],
  ['member_code', 'Member Code'],
  ['full_name', 'Full Name'],
  ['phone', 'Phone Number'],
  ['branch_code', 'Branch Code'],
  ['approved_at', 'Approved At'],
  ['approved_by_name', 'Approved By Name'],
  ['approved_by_role', 'Approved By Role'],
];

function getApprovedApplications(response) {
  if (Array.isArray(response)) return response;
  return response?.approved_members
    || response?.approved_applications
    || response?.applications
    || response?.items
    || response?.results
    || response?.data?.approved_members
    || response?.data?.approved_applications
    || response?.data?.applications
    || response?.data
    || [];
}

function flattenApplication(application, parentKey = '', result = {}) {
  Object.entries(application || {}).forEach(([key, value]) => {
    const columnKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenApplication(value, columnKey, result);
    } else {
      result[columnKey] = value;
    }
  });
  return result;
}

function flattenApplicationDetails(application) {
  const flattened = flattenApplication(application);
  if (Object.prototype.hasOwnProperty.call(application || {}, 'workflow_audit')) {
    Object.keys(flattened)
      .filter((key) => key.startsWith('workflow_audit.'))
      .forEach((key) => delete flattened[key]);
    flattened.workflow_audit = application.workflow_audit;
  }
  return flattened;
}

function formatColumnLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDocumentLabel(key) {
  return formatColumnLabel(key.replace(/[._-]?(?:url|document)$/i, ''));
}

function formatCellValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if ((key.endsWith('_at') || key.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function getCashierApprovedValue(application, column) {
  if (column === 'application_code') {
    return application.application_code || application.applicationCode || application.code;
  }
  if (column === 'member_code') {
    return application.member_code
      || application.memberCode
      || application.user_code
      || application['member.member_code']
      || application['user.member_code'];
  }
  if (column === 'full_name') {
    return application.full_name || application.member_name || application.name;
  }
  if (column === 'phone') {
    return application.phone || application.phone_number || application.mobile || application.contact_number;
  }
  if (column === 'branch_code') {
    return application.branch_code
      || application['branch.branch_code']
      || application.office_code
      || application['registered_by.branch_code'];
  }
  if (column === 'approved_at') {
    return application.approved_at
      || application.approval_at
      || application.final_decision_at
      || application['workflow_audit.final_decision_at'];
  }
  if (column === 'approved_by_name') {
    return application.approved_by_name
      || application.approved_by_full_name
      || application['approved_by.full_name']
      || application['approved_by.name']
      || application['workflow_audit.final_decision_by.full_name']
      || application['workflow_audit.final_decision_by.name']
      || application['workflow_audit.approved_by.name'];
  }
  if (column === 'approved_by_role') {
    return application.approved_by_role
      || application['approved_by.role']
      || application['workflow_audit.final_decision_by.role']
      || application['workflow_audit.approved_by.role'];
  }
  return undefined;
}

function getApplicationDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|submitted_by|reviewed_by|forwarded|created_by|updated_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/full_name|member_name|phone|mobile|email|address|date_of_birth|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Applicant Information';
  }
  if (/branch|office/.test(normalizedKey)) return 'Branch Information';
  if (/approval|approved|approver|decision/.test(normalizedKey)) return 'Approval Information';
  return 'Registration Details';
}

function hasDetailValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasDetailValue);
  if (typeof value === 'object') return Object.values(value).some(hasDetailValue);
  return true;
}

function formatDetailValue(value, key) {
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value, null, 2)
      : value.join(', ');
  }
  if (value && typeof value === 'object') return JSON.stringify(value, null, 2);
  return formatCellValue(value, key);
}

function withTimeout(promise, timeoutMs) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = window.setTimeout(
      () => reject(new Error('The document link refresh timed out. Try again.')),
      timeoutMs,
    );
  });
  return Promise.race([promise, timeoutPromise]).finally(() => window.clearTimeout(timeoutId));
}

export default function ApprovedMembersSection({
  title = 'Branch Manager Approved Members',
  branchCode = '',
  cashierView = false,
  compactView = false,
  searchable = false,
}) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailsApplication, setDetailsApplication] = useState(null);
  const [documentLoadingKey, setDocumentLoadingKey] = useState('');
  const [documentError, setDocumentError] = useState(null);
  const [documentPreview, setDocumentPreview] = useState(null);
  const [documentPreviewError, setDocumentPreviewError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const showCompactView = cashierView || compactView;
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const filteredApplications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!searchable || !query) return applications;
    return applications.filter((application, index) => (
      Object.values(flattenedApplications[index]).some((value) => (
        value !== null
        && value !== undefined
        && String(Array.isArray(value) ? value.join(' ') : value).toLowerCase().includes(query)
      ))
    ));
  }, [applications, flattenedApplications, searchable, searchQuery]);
  const columns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    const preferredOrder = ['application_code', 'full_name', 'created_at', 'phone', 'email', 'branch_code'];
    return [...keys].sort((first, second) => {
      const firstIndex = preferredOrder.indexOf(first);
      const secondIndex = preferredOrder.indexOf(second);
      if (firstIndex !== -1 || secondIndex !== -1) {
        return (firstIndex === -1 ? Number.MAX_SAFE_INTEGER : firstIndex)
          - (secondIndex === -1 ? Number.MAX_SAFE_INTEGER : secondIndex);
      }
      return first.localeCompare(second);
    });
  }, [flattenedApplications]);
  const compactColumns = useMemo(
    () => CASHIER_APPROVED_COLUMNS.filter(([column]) => flattenedApplications.some(
      (application) => hasDetailValue(getCashierApprovedValue(application, column)),
    )),
    [flattenedApplications],
  );
  const cashierDetailSections = useMemo(() => {
    if (!detailsApplication) return [];
    const flattened = flattenApplicationDetails(detailsApplication);
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (!hasDetailValue(value)) return;
      const section = getApplicationDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    const sectionOrder = [
      'Applicant Information',
      'Registration Details',
      'Branch Information',
      'Approval Information',
      'Workflow Audit Information',
    ];
    return sectionOrder
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsApplication]);

  const fetchApprovedApplications = useCallback(async () => {
    const response = await getBranchManagerApprovedMemberApplications({ branchCode });
    const list = getApprovedApplications(response);
    if (!Array.isArray(list)) throw new Error('The approved member response is not a valid array.');
    return list;
  }, [branchCode]);

  const openDocumentPreview = (key, label, url) => {
    setDocumentError(null);
    setDocumentPreview({
      key,
      url,
      label,
      isPdf: new URL(url).pathname.toLowerCase().endsWith('.pdf'),
    });
    setDocumentPreviewError(false);
  };

  const refreshDocumentPreview = async () => {
    if (!documentPreview) return;
    const { key } = documentPreview;
    setDocumentLoadingKey(key);
    setDocumentError(null);
    try {
      const applications = await withTimeout(fetchApprovedApplications(), 12000);
      const applicationCode = getCashierApprovedValue(detailsApplication, 'application_code');
      const applicationId = detailsApplication.id || detailsApplication.application_id;
      const refreshedApplication = applications.find((application) => (
        (applicationCode
          && String(getCashierApprovedValue(application, 'application_code')) === String(applicationCode))
        || (applicationId
          && String(application.id || application.application_id) === String(applicationId))
      ));
      if (!refreshedApplication) {
        throw new Error('Unable to refresh this application. Reload the approved members list and try again.');
      }

      const refreshedValue = flattenApplicationDetails(refreshedApplication)[key];
      const url = resolveMemberRegistrationQrUrl(refreshedValue);
      if (!url) throw new Error('A current document link is not available.');

      setDetailsApplication(refreshedApplication);
      setDocumentPreview((current) => current && ({
        ...current,
        url,
        isPdf: new URL(url).pathname.toLowerCase().endsWith('.pdf'),
      }));
      setDocumentPreviewError(false);
    } catch (requestError) {
      setDocumentError({
        key,
        message: requestError.message || 'Unable to load this document.',
      });
      setDocumentPreviewError(true);
    } finally {
      setDocumentLoadingKey('');
    }
  };

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      setApplications(await fetchApprovedApplications());
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load branch manager approved members.');
    } finally {
      setLoading(false);
    }
  }, [fetchApprovedApplications]);

  useEffect(() => {
    let active = true;
    const loadInitialApplications = async () => {
      try {
        const list = await fetchApprovedApplications();
        if (active) {
          setApplications(list);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load branch manager approved members.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitialApplications();
    return () => {
      active = false;
    };
  }, [fetchApprovedApplications]);

  return (
    <>
    <section
      role="tabpanel"
      className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {cashierView
              ? 'Review member applications approved by the branch manager.'
              : 'Approved member registrations available to your role and office scope.'}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {searchable && (
            <label htmlFor="approved-member-search" className="relative block w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="approved-member-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search member code, name, phone, application code"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
          )}
          <button
            type="button"
            onClick={loadApplications}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>
      {loading ? (
        <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading approved members...
        </div>
      ) : error ? (
        <div role="alert" className="p-8 text-center text-sm font-medium text-rose-700">{error}</div>
      ) : filteredApplications.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">
          {searchable && searchQuery.trim()
            ? 'No approved members match your search.'
            : 'There are no branch manager approved members to display.'}
        </div>
      ) : showCompactView ? (
        <div>
          <div className="space-y-3 p-3 xl:hidden">
            {filteredApplications.map((application, index) => {
              const row = flattenApplication(application);
              const key = application.application_code
                || application.applicationCode
                || application.id
                || `approved-member-${index}`;
              return (
                <article key={key} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                    {compactColumns.map(([column, label]) => {
                      const value = getCashierApprovedValue(row, column);
                      if (!hasDetailValue(value)) return null;
                      return (
                        <div key={column} className="min-w-0">
                          <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
                          <dd className={`mt-1 break-words text-sm text-slate-800 ${
                            column === 'application_code' ? 'font-mono font-bold text-teal-800' : ''
                          }`}>
                            {formatCellValue(value, column)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                  <button
                    type="button"
                    onClick={() => setDetailsApplication(application)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-4 w-4" /> View Details
                  </button>
                </article>
              );
            })}
          </div>
          <div className="hidden xl:block">
            <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
              <colgroup>
                {compactColumns.map(([column], index) => (
                  <col
                    key={column}
                    style={{
                      width: `${index === 0 && column === 'application_code'
                        ? 18
                        : (88 - (compactColumns[0]?.[0] === 'application_code' ? 18 : 0))
                          / Math.max(compactColumns.length - (compactColumns[0]?.[0] === 'application_code' ? 1 : 0), 1)}%`,
                    }}
                  />
                ))}
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  {compactColumns.map(([column, label]) => (
                    <th key={column} className="border-b border-r border-slate-200 px-3 py-3">
                      {label}
                    </th>
                  ))}
                  <th className="border-b border-slate-200 px-2 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((application, index) => {
                  const row = flattenApplication(application);
                  const key = application.application_code
                    || application.applicationCode
                    || application.id
                    || `approved-member-${index}`;
                  return (
                    <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                      {compactColumns.map(([column]) => {
                        const value = getCashierApprovedValue(row, column);
                        const cellValue = hasDetailValue(value) ? formatCellValue(value, column) : '';
                        return (
                          <td
                            key={column}
                            className={`border-b border-r border-slate-200 px-3 py-3 align-middle text-slate-700 ${
                              column === 'application_code'
                                ? 'truncate font-mono text-xs font-bold text-teal-800'
                                : 'truncate'
                            }`}
                            title={cellValue}
                          >
                            {cellValue}
                          </td>
                        );
                      })}
                      <td className="border-b border-slate-200 px-2 py-3 text-center align-middle">
                        <button
                          type="button"
                          onClick={() => setDetailsApplication(application)}
                          className="mx-auto inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
              <tr>
                {columns.map((column) => (
                  <th key={column} className="min-w-[140px] whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">
                    {formatColumnLabel(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredApplications.map((application, index) => {
                const row = flattenApplication(application);
                const key = application.application_code
                  || application.applicationCode
                  || application.id
                  || `approved-member-${index}`;
                return (
                  <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                    {columns.map((column) => {
                      const value = row[column];
                      const cellValue = formatCellValue(value, column);
                      const isUrl = typeof value === 'string'
                        && (column.endsWith('_url') || /^https?:\/\//i.test(value));
                      const href = isUrl ? resolveMemberRegistrationQrUrl(value) : '';
                      return (
                        <td key={column} className="max-w-64 border-b border-r border-slate-200 px-4 py-2 text-slate-700">
                          <div className="max-w-64 truncate" title={cellValue}>
                            {href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-teal-700 underline"
                              >
                                {cellValue}
                              </a>
                            ) : cellValue}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
    {showCompactView && detailsApplication && (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="approved-member-details-title"
          className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        >
          <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Approved member details</p>
              <h2 id="approved-member-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
                {detailsApplication.application_code
                  || detailsApplication.applicationCode
                  || detailsApplication.code
                  || 'Application'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setDetailsApplication(null)}
              aria-label="Close application details"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
          <div className="overflow-y-auto px-5 py-5 sm:px-6">
            <div className="space-y-5">
              {cashierDetailSections.map(([section, fields]) => (
                <section key={section}>
                  <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-teal-900">{section}</h3>
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {fields.map(({ key, value }) => {
                      if (key.toLowerCase().endsWith('workflow_audit')) {
                        return (
                          <div key={key} className="min-w-0 sm:col-span-2">
                            <WorkflowAuditTimeline
                              value={value}
                              fallbackCreatedAt={detailsApplication.created_at || detailsApplication.created_on}
                            />
                          </div>
                        );
                      }
                      const displayValue = formatDetailValue(value, key);
                      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
                      const isRegistrationDocumentUrl = /^(nominee)?(aadhaar|aadhar)(front|back)(url|document)$/.test(normalizedKey)
                        || /^member(photo|signature)(url|image|document)?$/.test(normalizedKey);
                      const isPaymentUrl = /payment.*(url|proof|screenshot|receipt)/.test(normalizedKey);
                      const isUrl = typeof value === 'string'
                        && (key.endsWith('_url') || /^https?:\/\//i.test(value));
                      const href = isUrl ? resolveMemberRegistrationQrUrl(value) : '';
                      const isDocumentLink = isRegistrationDocumentUrl || isPaymentUrl;
                      return (
                        <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {isDocumentLink ? formatDocumentLabel(key) : formatColumnLabel(key)}
                          </dt>
                          <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                            {isDocumentLink
                              ? href ? (
                                <button
                                  type="button"
                                  onClick={() => openDocumentPreview(key, formatDocumentLabel(key), href)}
                                  disabled={documentLoadingKey === key}
                                  className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                                >
                                  {documentLoadingKey === key ? 'Loading…' : 'View'}
                                </button>
                              ) : 'Unavailable'
                              : href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="break-all font-semibold text-teal-700 underline"
                              >
                                {displayValue}
                              </a>
                              ) : displayValue}
                          </dd>
                          {documentError?.key === key && (
                            <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                              {documentError.message}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </dl>
                </section>
              ))}
            </div>
          </div>
          <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => setDetailsApplication(null)}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
            >
              Close
            </button>
          </footer>
        </section>
      </div>
    )}
    {documentPreview && (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-4">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="approved-member-document-preview-title"
          className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <h2 id="approved-member-document-preview-title" className="text-sm font-bold text-slate-900">
              {documentPreview.label}
            </h2>
            <button
              type="button"
              onClick={() => setDocumentPreview(null)}
              aria-label="Close preview"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
            {documentPreviewError ? (
              <div className="space-y-3 text-center">
                <p role="alert" className="text-sm text-rose-700">
                  {documentError?.key === documentPreview.key
                    ? documentError.message
                    : 'Unable to preview this document. It may have expired or use an unsupported format.'}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshDocumentPreview()}
                  disabled={documentLoadingKey === documentPreview.key}
                  className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {documentLoadingKey === documentPreview.key ? 'Refreshing…' : 'Refresh link'}
                </button>
              </div>
            ) : documentPreview.isPdf ? (
              <iframe
                title={documentPreview.label}
                src={documentPreview.url}
                className="h-[78vh] w-full bg-white"
              />
            ) : (
              <img
                src={documentPreview.url}
                alt={documentPreview.label}
                onError={() => setDocumentPreviewError(true)}
                className="max-h-[78vh] max-w-full object-contain"
              />
            )}
          </div>
        </section>
      </div>
    )}
    </>
  );
}
