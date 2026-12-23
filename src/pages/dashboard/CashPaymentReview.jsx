import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, Building2, Eye, FileText, Loader2, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffReviewTabs from '../../components/dashboard/StaffReviewTabs';
import loanDocumentReviewIllustration from '../../assets/Loan Document Review Illustration.png';
import ApprovedMembersSection from '../../components/dashboard/ApprovedMembersSection';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import {
  getCashierPendingCashApplications,
  resolveMemberRegistrationQrUrl,
  updateCashierCashReceipt,
} from '../../services/memberRegistrationApiService';

const CASH_REVIEW_COLUMNS = [
  ['application_code', 'Application Code'],
  ['full_name', 'Full Name'],
  ['phone', 'Phone Number'],
  ['membership_fee', 'Membership Fee'],
  ['total_due', 'Total Due'],
  ['payment_status', 'Payment Status'],
  ['registered_by', 'Registered By'],
];

function getApplicationCode(application) {
  return application.application_code || application.applicationCode || application.code;
}

function getApplicationsResponse(response) {
  if (Array.isArray(response)) return response;
  return response?.applications
    || response?.pending_applications
    || response?.items
    || response?.results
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

function isImageDocumentField(key, value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
  if (!/(photo|signature|aadhaar|aadhar|screenshot|image)/i.test(key)) return false;
  try {
    return !new URL(value).pathname.toLowerCase().endsWith('.pdf');
  } catch {
    return false;
  }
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

function formatCashPaymentStatus(value) {
  const status = formatCellValue(value, 'payment_status');
  if (status === '—') return status;
  return status
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getColumnValue(application, column) {
  if (column === 'created_at') {
    return application.created_at
      ?? application.createdAt
      ?? application.created_on
      ?? application.submitted_at;
  }
  if (column === 'application_code') return getApplicationCode(application);
  if (column === 'full_name') return application.full_name || application.member_name || application.name;
  return application[column];
}

function getCashReviewColumnValue(application, column) {
  if (column === 'application_code') return getApplicationCode(application);
  if (column === 'full_name') return getColumnValue(application, 'full_name');
  if (column === 'phone') {
    return application.phone
      ?? application.phone_number
      ?? application.mobile
      ?? application.contact_number;
  }
  if (column === 'membership_fee') {
    return application.membership_fee
      ?? application.registration_fee
      ?? application.fee_amount
      ?? application.fee;
  }
  if (column === 'total_due') {
    return application.total_due
      ?? application.amount_due
      ?? application.due_amount
      ?? application.total_amount
      ?? application.membership_fee;
  }
  if (column === 'payment_status') {
    return application.cash_receipt_status
      ?? application['cash_receipt.status']
      ?? application.payment_status
      ?? application.status;
  }
  if (column === 'registered_by') {
    return application['registered_by.full_name']
      ?? application['registered_by.name']
      ?? application['registered_by.staff_name']
      ?? application.registered_by
      ?? application.referral_person_name
      ?? application['created_by.name']
      ?? application.created_by;
  }
  return undefined;
}

function getCashReviewDisplayValue(application, column) {
  const value = getCashReviewColumnValue(application, column);
  return column === 'payment_status'
    ? formatCashPaymentStatus(value)
    : formatCellValue(value, column);
}

function getApplicationDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|submitted_by|reviewed_by|approved_by|rejected_by|forwarded|created_by|updated_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/payment|fee|amount|due|transaction|receipt|cash|credited/.test(normalizedKey)) {
    return 'Payment Information';
  }
  if (/full_name|member_name|phone|mobile|email|address|date_of_birth|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Applicant Information';
  }
  return 'Application Details';
}

function hasApplicationDetailValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasApplicationDetailValue);
  if (typeof value === 'object') return Object.values(value).some(hasApplicationDetailValue);
  return true;
}

const APPLICATION_DETAIL_SECTION_ORDER = [
  'Applicant Information',
  'Application Details',
  'Payment Information',
  'Workflow Audit Information',
];

function formatDetailValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value, null, 2)
      : value.join(', ');
  }
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return formatCellValue(value, key);
}

export default function CashPaymentReview() {
  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('staff_user') || '{}');
    } catch {
      return {};
    }
  });
  const roleCode = String(user.role_code || user.staff_role?.code || '').toLowerCase();
  const roleName = [
    user.staff_role?.name,
    user.role_name,
    user.account_role,
    user.role,
    roleCode,
  ].filter(Boolean).join(' ').toLowerCase();
  const isCashier = roleName.includes('cashier') || roleName.includes('teller');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(isCashier);
  const [busyCode, setBusyCode] = useState('');
  const [decisionModal, setDecisionModal] = useState(null);
  const [detailsApplication, setDetailsApplication] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imagePreviewError, setImagePreviewError] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [reviewTab, setReviewTab] = useState('cash');
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const applicationDetailSections = useMemo(() => {
    if (!detailsApplication) return [];
    const flattened = flattenApplicationDetails(detailsApplication);
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (!hasApplicationDetailValue(value)) return;
      const section = getApplicationDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    return APPLICATION_DETAIL_SECTION_ORDER
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsApplication]);

  const loadApplications = useCallback(async (showLoading = true) => {
    if (!isCashier) {
      setFeedback({
        type: 'error',
        title: 'Cash review unavailable',
        message: 'This queue is available only to cashiers.',
      });
      setLoading(false);
      return;
    }
    if (showLoading) {
      setLoading(true);
      setFeedback(null);
    }
    try {
      const response = await getCashierPendingCashApplications();
      const list = getApplicationsResponse(response);
      if (!Array.isArray(list)) throw new Error('The cash application response is not a valid array.');
      setApplications(list);
    } catch (requestError) {
      setFeedback({
        type: 'error',
        title: 'Unable to load cash applications',
        message: requestError.message || 'Unable to load cash payment applications.',
      });
    } finally {
      setLoading(false);
    }
  }, [isCashier]);

  useEffect(() => {
    if (!isCashier) return undefined;
    let active = true;
    const fetchApplications = async () => {
      try {
        const response = await getCashierPendingCashApplications();
        const list = getApplicationsResponse(response);
        if (!Array.isArray(list)) throw new Error('The cash application response is not a valid array.');
        if (active) setApplications(list);
      } catch (requestError) {
        if (active) {
          setFeedback({
            type: 'error',
            title: 'Unable to load cash applications',
            message: requestError.message || 'Unable to load cash payment applications.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchApplications();
    return () => {
      active = false;
    };
  }, [isCashier]);

  const confirmDecision = async (event) => {
    event.preventDefault();
    if (!decisionModal) return;
    const applicationCode = getApplicationCode(decisionModal.application);
    const note = decisionModal.note.trim();
    const requiresNote = decisionModal.status === 'not_received';
    if (!applicationCode) {
      setFeedback({ type: 'error', title: 'Missing application code', message: 'This application is missing its application_code.' });
      return;
    }
    if (requiresNote && !note) {
      setFeedback({ type: 'error', title: 'Note required', message: 'Enter a note before rejecting this cash payment.' });
      return;
    }

    setBusyCode(applicationCode);
    setFeedback(null);
    try {
      const result = await updateCashierCashReceipt(applicationCode, { status: decisionModal.status, note });
      setApplications((current) => current.filter((application) => getApplicationCode(application) !== applicationCode));
      setDecisionModal(null);
      setFeedback({
        type: 'success',
        title: 'Cash receipt reviewed',
        message: result?.message || `${applicationCode} was marked ${decisionModal.status.replace('_', ' ')}.`,
      });
      window.dispatchEvent(new Event('cash-payment-pending-updated'));
    } catch (requestError) {
      setFeedback({
        type: 'error',
        title: 'Unable to update cash payment',
        message: requestError.message || `Unable to process ${applicationCode}.`,
      });
    } finally {
      setBusyCode('');
    }
  };

  const positiveStatus = 'received';
  const negativeStatus = 'not_received';
  const portalLabel = 'Cashier portal';

  return (
    <DashboardLayout role="staff" user={user} activeTab="cash_payment_review">
      <div className="space-y-6">
        <StaffReviewTabs reviewer="cashier" />
        <StaffPageBanner
          portalLabel="Cashier Portal"
          moduleLabel="Registration Cash Review"
          moduleIcon={Banknote}
          title="Cash Payment Pending Review"
          description="Confirm cash received from the applicant or report a missing payment."
          chips={[
            { icon: FileText, label: 'Pending Cash', value: loading ? '...' : applications.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={loanDocumentReviewIllustration}
          imageAlt="Loan Document Review Illustration"
        />

        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2" role="tablist" aria-label="Cashier member registration">
          {[
            { id: 'cash', label: 'Cash Payment Pending Review', count: applications.length },
            { id: 'approved', label: 'Branch Manager Approved Members' },
          ].map((tab) => {
            const isSelected = reviewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setReviewTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                  isSelected ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={`rounded-full px-2 py-0.5 text-xs ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {reviewTab === 'approved' ? <ApprovedMembersSection cashierView /> : (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {!isCashier ? (
            <div className="p-12 text-center text-sm text-slate-500">
              This queue is available only to cashiers.
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading cash applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">There are no cash applications waiting for review.</div>
          ) : (
            <div className="w-full">
              <div className="divide-y divide-slate-100 p-3 2xl:hidden">
                {applications.map((application, index) => {
                  const code = getApplicationCode(application) || `application-${index}`;
                  const flatApplication = flattenedApplications[index];
                  return (
                    <article key={code} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Application Code</p>
                        <p className="mt-1 whitespace-nowrap font-mono text-xs font-bold text-teal-800">
                          {getApplicationCode(application) || '—'}
                        </p>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                        {CASH_REVIEW_COLUMNS.filter(([column]) => column !== 'application_code').map(([column, label]) => {
                          const displayValue = getCashReviewDisplayValue(flatApplication, column);
                          return (
                            <div key={column} className="min-w-0">
                              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
                              <dd className={`mt-1 break-words text-sm text-slate-800 ${
                                column === 'payment_status' ? 'font-semibold' : ''
                              }`}>
                                {column === 'payment_status' ? (
                                  <span className="inline-flex max-w-full rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold leading-tight text-slate-700">
                                    {displayValue}
                                  </span>
                                ) : displayValue}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailsApplication(application)}
                          className="col-span-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-4 w-4" /> View Details
                        </button>
                        <button
                          type="button"
                          disabled={busyCode === code}
                          onClick={() => setDecisionModal({ application, status: positiveStatus, note: '' })}
                          className="w-full rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                        >
                          Received
                        </button>
                        <button
                          type="button"
                          disabled={busyCode === code}
                          onClick={() => setDecisionModal({ application, status: negativeStatus, note: '' })}
                          className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-bold text-rose-800 disabled:opacity-50"
                        >
                          Not received
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="hidden 2xl:block">
                <table className="w-full table-fixed border-separate border-spacing-0 text-left text-xs sm:text-sm">
                  <colgroup>
                    <col style={{ width: '24%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '15%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '17%' }} />
                  </colgroup>
                  <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      {CASH_REVIEW_COLUMNS.map(([column, label]) => (
                      <th
                        key={column}
                        className={`border-b border-r border-slate-200 px-2 py-3 align-middle ${
                          column === 'application_code' ? 'text-center' : ''
                        }`}
                      >
                          {label}
                        </th>
                      ))}
                      <th className="border-b border-slate-200 bg-slate-100 px-2 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((application, index) => {
                      const code = getApplicationCode(application) || `application-${index}`;
                      const flatApplication = flattenedApplications[index];
                      return (
                        <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                          {CASH_REVIEW_COLUMNS.map(([column]) => {
                            const cellValue = getCashReviewDisplayValue(flatApplication, column);
                            return (
                              <td
                                key={column}
                                className={`border-b border-r border-slate-200 px-2 py-3 align-middle text-slate-700 ${
                                  column === 'application_code'
                                    ? 'whitespace-nowrap text-center font-mono text-xs font-bold text-teal-800'
                                    : column === 'payment_status'
                                      ? 'whitespace-nowrap'
                                      : 'break-words'
                                }`}
                              >
                                {column === 'payment_status' ? (
                                  <span className="inline-flex max-w-full items-center rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold leading-tight text-slate-700">
                                    {cellValue}
                                  </span>
                                ) : cellValue}
                              </td>
                            );
                          })}
                          <td className="border-b border-slate-200 px-2 py-3 text-center align-middle">
                            <div className="mx-auto grid max-w-[240px] grid-cols-1 gap-1 lg:grid-cols-2">
                              <button
                                type="button"
                                onClick={() => setDetailsApplication(application)}
                                className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50 lg:col-span-2"
                              >
                                <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                              </button>
                              <button
                                type="button"
                                disabled={busyCode === code}
                                onClick={() => setDecisionModal({ application, status: positiveStatus, note: '' })}
                                className="w-full rounded-lg bg-emerald-600 px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-white disabled:opacity-50"
                              >
                                Received
                              </button>
                              <button
                                type="button"
                                disabled={busyCode === code}
                                onClick={() => setDecisionModal({ application, status: negativeStatus, note: '' })}
                                className="w-full rounded-lg border border-rose-200 bg-rose-50 px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-rose-800 disabled:opacity-50"
                              >
                                Not received
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
        )}
      </div>
      {detailsApplication && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-application-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Cash application details</p>
                <h2 id="cash-application-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
                  {getApplicationCode(detailsApplication) || 'Application'}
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
                {applicationDetailSections.map(([section, fields]) => (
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
                        const isUrl = typeof value === 'string' && /^https?:\/\//i.test(value);
                        const imageUrl = isImageDocumentField(key, value)
                          ? resolveMemberRegistrationQrUrl(value)
                          : '';
                        const fieldLabel = formatColumnLabel(key).replace(/\s*(?:\/\s*)?Url$/i, '');
                        return (
                          <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              {fieldLabel}
                            </dt>
                            <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                              {imageUrl ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setImagePreview({ url: imageUrl, label: fieldLabel });
                                    setImagePreviewError(false);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-50"
                                >
                                  <Eye className="h-4 w-4" /> View
                                </button>
                              ) : isUrl ? (
                                <a
                                  href={resolveMemberRegistrationQrUrl(value)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="break-all font-semibold text-teal-700 underline"
                                >
                                  {displayValue}
                                </a>
                              ) : displayValue}
                            </dd>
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
      {imagePreview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-application-image-title"
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <h2 id="cash-application-image-title" className="text-sm font-bold text-slate-900">
                {imagePreview.label}
              </h2>
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                aria-label="Close image preview"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
              {imagePreviewError ? (
                <div className="text-center text-sm text-slate-600">
                  <p>Unable to display this image preview.</p>
                  <a
                    href={imagePreview.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block font-semibold text-teal-800 underline"
                  >
                    Open image in a new tab
                  </a>
                </div>
              ) : (
                <img
                  src={imagePreview.url}
                  alt={imagePreview.label}
                  onError={() => setImagePreviewError(true)}
                  className="max-h-[78vh] max-w-full object-contain"
                />
              )}
            </div>
          </section>
        </div>
      )}
      {decisionModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form noValidate onSubmit={confirmDecision} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {decisionModal.status === 'received'
                  ? 'Confirm cash received'
                  : 'Mark cash as not received'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {getApplicationCode(decisionModal.application)}
                {decisionModal.status === 'not_received' && (
                  <span className="font-semibold text-rose-700"> A note is required.</span>
                )}
              </p>
            </div>
            <textarea
              autoFocus
              rows={4}
              value={decisionModal.note}
              onChange={(event) => setDecisionModal((current) => ({ ...current, note: event.target.value }))}
              required={decisionModal.status === 'not_received'}
              placeholder="Add a note (required for negative decisions)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => setDecisionModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCode !== ''}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  decisionModal.status === 'not_received'
                    ? 'bg-rose-600'
                    : 'bg-emerald-600'
                }`}
              >
                {busyCode ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
      {feedback && (
        <FeedbackModal
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}
    </DashboardLayout>
  );
}
