import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import ApprovedMembersSection from '../../components/dashboard/ApprovedMembersSection';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import {
  getCashierPendingCashApplications,
  resolveMemberRegistrationQrUrl,
  updateCashierCashReceipt,
} from '../../services/memberRegistrationApiService';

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

function formatColumnLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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
  const [feedback, setFeedback] = useState(null);
  const [reviewTab, setReviewTab] = useState('cash');
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const applicationColumns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    keys.add('created_at');
    const preferredOrder = [
      'application_code',
      'full_name',
      'phone',
      'payment_method',
      'membership_fee',
      'payment_status',
      'payment_transaction_id',
      'created_at',
    ];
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
        <section className="flex flex-col gap-4 rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{portalLabel}</p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">Cash Payment Pending Review</h1>
            <p className="mt-2 text-sm text-slate-600">
              Confirm cash received from the applicant or report a missing payment.
            </p>
          </div>
          {reviewTab === 'cash' && (
            <button
              type="button"
              onClick={() => loadApplications()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )}
        </section>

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

        {reviewTab === 'approved' ? <ApprovedMembersSection /> : (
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
            <div className="overflow-x-auto">
              <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    {applicationColumns.map((column) => (
                      <th
                        key={column}
                        className={`whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 ${
                          column === 'application_code' ? 'min-w-[320px]' : 'min-w-[140px]'
                        }`}
                      >
                        {formatColumnLabel(column)}
                      </th>
                    ))}
                    <th className="sticky right-0 z-20 min-w-[220px] whitespace-nowrap border-b border-slate-200 bg-slate-100 px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application, index) => {
                    const code = getApplicationCode(application) || `application-${index}`;
                    const flatApplication = flattenedApplications[index];
                    return (
                      <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        {applicationColumns.map((column) => {
                          const value = column === 'created_at'
                            ? flatApplication.created_at
                              ?? flatApplication.createdAt
                              ?? flatApplication.created_on
                              ?? flatApplication.submitted_at
                            : flatApplication[column];
                          const cellValue = formatCellValue(value, column);
                          const isUrl = typeof value === 'string'
                            && (column.endsWith('_url') || /^https?:\/\//i.test(value));
                          return (
                            <td
                              key={column}
                              className={`border-b border-r border-slate-200 px-4 py-2 text-slate-700 ${
                                column === 'application_code'
                                  ? 'whitespace-nowrap font-mono font-bold text-teal-800'
                                  : 'max-w-64'
                              }`}
                            >
                              <div
                                className={`truncate ${column === 'application_code' ? 'max-w-[320px]' : 'max-w-64'}`}
                                title={cellValue}
                              >
                                {isUrl ? (
                                  <a
                                    href={resolveMemberRegistrationQrUrl(value)}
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
                        <td
                          className="sticky right-0 z-30 isolate min-w-[220px] border-b border-l border-slate-200 bg-white px-4 py-2"
                          style={{ backgroundColor: '#fff' }}
                        >
                          <div className="flex min-w-48 flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              disabled={busyCode === code}
                              onClick={() => setDecisionModal({ application, status: positiveStatus, note: '' })}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-4 w-4" /> Received
                            </button>
                            <button
                              type="button"
                              disabled={busyCode === code}
                              onClick={() => setDecisionModal({ application, status: negativeStatus, note: '' })}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
                            >
                              <AlertCircle className="h-4 w-4" /> Not received
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}
      </div>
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
