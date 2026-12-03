import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Send } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import ApprovedMembersSection from '../../components/dashboard/ApprovedMembersSection';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import {
  decideBranchManagerMemberRegistrationApplication,
  forwardBranchAccountantApplicationToDistrict,
  forwardBranchAccountantApplicationToManager,
  getBranchAccountantPendingCashApplications,
  getBranchAccountantPendingPayments,
  getBranchManagerPendingMemberApprovals,
  getDistrictAccountantPendingPayments,
  resolveMemberRegistrationQrUrl,
  updateBranchAccountantCashApproval,
  updateBranchAccountantPayment,
  updateDistrictAccountantPayment,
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

function displayStatus(application) {
  return application.payment_status || application.status || application.application_status || 'Pending';
}

function isCashPayment(application) {
  const paymentMethod = application.payment_method
    || application.paymentMethod
    || application.payment?.method
    || '';
  return normalizePaymentStatus(paymentMethod).includes('cash');
}

function normalizePaymentStatus(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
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
  if (key.endsWith('_at') && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

export default function MemberRegistrationPaymentReview({ portal = 'staff' }) {
  const [user] = useState(() => {
    try {
      const storedUser = portal === 'branch_manager'
        ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
        : localStorage.getItem('staff_user');
      return JSON.parse(storedUser || '{}');
    } catch {
      return {};
    }
  });
  const [applications, setApplications] = useState([]);
  const [cashApplications, setCashApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [noteModal, setNoteModal] = useState(null);
  const [paymentTab, setPaymentTab] = useState('online');
  const flattenedApplications = useMemo(
    () => [...applications, ...cashApplications].map((application) => flattenApplication(application)),
    [applications, cashApplications],
  );
  const applicationColumns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    keys.add('created_at');
    keys.add('referral_code');
    keys.add('referral_person_name');
    const preferredOrder = [
      'application_code',
      'full_name',
      'created_at',
      'phone',
      'email',
      'payment_method',
      'payment_status',
      'payment_transaction_id',
      'membership_fee',
      'payment_screenshot_url',
      'referral_code',
      'referral_person_name',
      'registered_by.referral_code',
      'registered_by.staff_code',
      'registered_by.name',
      'registered_by.role',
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

  const roleName = [
    user?.staff_role?.name,
    user?.role_name,
    user?.account_role,
    user?.role,
    user?.role_code,
    user?.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase();
  const normalizedRoleName = roleName.replace(/[_-]+/g, ' ');
  const isDistrictAccountant = portal === 'staff' && roleName.includes('district');
  const isBranchAccountant = portal === 'staff' && !isDistrictAccountant && roleName.includes('accountant');
  const isManager = portal === 'branch_manager'
    || (portal === 'staff' && normalizedRoleName.includes('branch manager'));
  const reviewTabs = isManager
    ? [
        { id: 'online', label: 'Online Payment Pending Reviews' },
        { id: 'cash', label: 'Cash Payment Pending Reviews' },
        { id: 'approved', label: 'Approved Members' },
      ]
    : isBranchAccountant
      ? [
          { id: 'online', label: 'Online Payment Pending Reviews' },
          { id: 'cash', label: 'Cash Payment Pending Reviews' },
          { id: 'approved', label: 'Branch Manager Approved Members' },
        ]
      : isDistrictAccountant
        ? [
            { id: 'online', label: 'Online Payment Pending Reviews' },
            { id: 'approved', label: 'Branch Manager Approved Members' },
          ]
        : [];
  const hasPaymentTabs = reviewTabs.length > 0;
  const title = isManager
    ? 'Registration Payment Review'
    : isDistrictAccountant
      ? 'District payment verification'
      : 'Branch payment verification';
  const pageDescription = isManager
    ? 'Review payment-verified member applications and record an approval decision.'
    : 'Review pending membership payments and record the verification outcome.';
  const filteredApplications = isManager
    ? applications.filter((application) => isCashPayment(application) === (paymentTab === 'cash'))
    : isBranchAccountant && paymentTab === 'cash'
      ? cashApplications
      : applications;
  const visibleColumns = applicationColumns.filter((column) => {
    const normalizedColumn = column.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (paymentTab === 'cash' && (isBranchAccountant || isManager)) {
      if (normalizedColumn === 'paymenttransactionid') return false;
      if (isBranchAccountant) {
        return normalizedColumn !== 'paymentmethod'
          && !normalizedColumn.includes('paymentscreenshoturl');
      }
    }
    if (hasPaymentTabs && paymentTab === 'online') {
      const isAadhaarLastFour = (normalizedColumn.includes('aadhaar') || normalizedColumn.includes('aadhar'))
        && normalizedColumn.includes('last4');
      const isAddress = normalizedColumn === 'address' || normalizedColumn.endsWith('address');
      return !isAadhaarLastFour && !isAddress;
    }
    return true;
  });

  const loadApplications = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setFeedback(null);
    }
    try {
      const response = isManager
        ? await getBranchManagerPendingMemberApprovals()
        : isDistrictAccountant
          ? await getDistrictAccountantPendingPayments()
          : await getBranchAccountantPendingPayments();
      const list = getApplicationsResponse(response);
      if (!Array.isArray(list)) throw new Error('The application list response is not a valid array.');
      setApplications(list);
      if (isBranchAccountant) {
        try {
          const cashResponse = await getBranchAccountantPendingCashApplications();
          const cashList = getApplicationsResponse(cashResponse);
          if (!Array.isArray(cashList)) throw new Error('The cash application response is not a valid array.');
          setCashApplications(cashList);
        } catch (cashError) {
          setFeedback({
            type: 'error',
            title: 'Unable to load cash applications',
            message: cashError.message || 'Unable to load cash payment applications.',
          });
        }
      } else {
        setCashApplications([]);
      }
    } catch (requestError) {
      setFeedback({
        type: 'error',
        title: 'Unable to load applications',
        message: requestError.message || 'Unable to load member registration applications.',
      });
    } finally {
      setLoading(false);
    }
  }, [isBranchAccountant, isDistrictAccountant, isManager]);

  useEffect(() => {
    loadApplications(false);
  }, [loadApplications]);

  const submitAction = async (application, action, note = '') => {
    const applicationCode = getApplicationCode(application);
    if (!applicationCode) {
      setFeedback({ type: 'error', title: 'Missing application code', message: 'This application is missing its application_code.' });
      return false;
    }

    const trimmedNote = note.trim();
    const currentPaymentStatus = normalizePaymentStatus(
      application.payment_status || application.status || application.application_status,
    );
    if (
      (action === 'credited' || action === 'not_credited')
      && (currentPaymentStatus === 'credited' || currentPaymentStatus === 'not_credited')
    ) {
      const alreadyMarked = currentPaymentStatus === 'credited' ? 'credited' : 'not credited';
      setFeedback({
        type: 'info',
        title: 'Payment already reviewed',
        message: `${applicationCode} is already marked ${alreadyMarked}. No further action is needed.`,
      });
      return false;
    }
    if (action === 'not_credited' && !trimmedNote) {
      setFeedback({
        type: 'error',
        title: 'Review note required',
        message: `Add a verification note before marking ${applicationCode} as not credited.`,
      });
      return false;
    }
    if (action === 'cash_not_approved' && !trimmedNote) {
      setFeedback({
        type: 'error',
        title: 'Review note required',
        message: `Add a review note before marking ${applicationCode} as not approved.`,
      });
      return false;
    }
    if ((action === 'approved' || action === 'rejected') && !trimmedNote) {
      setFeedback({
        type: 'error',
        title: 'Message required',
        message: `Enter a message before ${action === 'approved' ? 'approving' : 'rejecting'} ${applicationCode}.`,
      });
      return false;
    }

    setBusyCode(applicationCode);
    setFeedback(null);
    try {
      let updated;
      if (action === 'cash_approved' || action === 'cash_not_approved') {
        const status = action === 'cash_approved' ? 'approved' : 'not_approved';
        updated = await updateBranchAccountantCashApproval(applicationCode, { status, note: trimmedNote });
        setCashApplications((current) => current.filter((item) => getApplicationCode(item) !== applicationCode));
        setFeedback({
          type: 'success',
          title: status === 'approved' ? 'Cash payment approved' : 'Cash payment not approved',
          message: updated?.message || `${applicationCode} was marked ${status.replace('_', ' ')}.`,
        });
        window.dispatchEvent(new Event('cash-payment-pending-updated'));
        window.dispatchEvent(new Event('member-registration-pending-updated'));
      } else if (action === 'credited' || action === 'not_credited') {
        const updatePayment = isDistrictAccountant
          ? updateDistrictAccountantPayment
          : updateBranchAccountantPayment;
        updated = await updatePayment(applicationCode, { status: action, note: trimmedNote });
        setApplications((current) => current.map((item) => (
          getApplicationCode(item) === applicationCode
            ? {
                ...item,
                ...(updated || {}),
                payment_status: action,
                ...(trimmedNote ? { payment_note: trimmedNote } : {}),
              }
            : item
        )));
        setFeedback({
          type: 'success',
          title: action === 'credited' ? 'Payment marked as credited' : 'Payment marked as not credited',
          message: `${applicationCode} was successfully marked ${action.replace('_', ' ')}.`,
        });
        window.dispatchEvent(new Event('member-registration-pending-updated'));
      } else if (action === 'forward_to_district') {
        await forwardBranchAccountantApplicationToDistrict(applicationCode);
        setApplications((current) => current.filter((item) => getApplicationCode(item) !== applicationCode));
        setFeedback({ type: 'success', title: 'Forwarded to district', message: `${applicationCode} was forwarded to the district accountant.` });
        window.dispatchEvent(new Event('member-registration-pending-updated'));
      } else if (action === 'forward_to_manager') {
        await forwardBranchAccountantApplicationToManager(applicationCode);
        setApplications((current) => current.filter((item) => getApplicationCode(item) !== applicationCode));
        setFeedback({ type: 'success', title: 'Forwarded to manager', message: `${applicationCode} was forwarded to the branch manager.` });
        window.dispatchEvent(new Event('member-registration-pending-updated'));
      } else {
        updated = await decideBranchManagerMemberRegistrationApplication(applicationCode, {
          status: action,
          note: trimmedNote,
        });
        setApplications((current) => current.filter((item) => getApplicationCode(item) !== applicationCode));
        setFeedback({
          type: 'success',
          title: `Application ${action}`,
          message: updated?.message || `${applicationCode}: ${action}.`,
        });
        window.dispatchEvent(new Event('member-registration-pending-updated'));
      }
      return true;
    } catch (requestError) {
      setFeedback({
        type: 'error',
        title: 'Unable to update application',
        message: requestError.message || `Unable to process ${applicationCode}.`,
      });
      return false;
    } finally {
      setBusyCode('');
    }
  };

  const openNoteModal = (application, action) => {
    setFeedback(null);
    setNoteModal({ application, action, note: '' });
  };

  const confirmPaymentAction = async (event) => {
    event.preventDefault();
    if (!noteModal) return;
    const succeeded = await submitAction(noteModal.application, noteModal.action, noteModal.note);
    if (succeeded) setNoteModal(null);
  };
  const isManagerDecisionModal = noteModal?.action === 'approved' || noteModal?.action === 'rejected';
  const isCashDecisionModal = noteModal?.action === 'cash_approved' || noteModal?.action === 'cash_not_approved';
  const isNoteRequired = noteModal?.action === 'not_credited'
    || noteModal?.action === 'cash_not_approved'
    || isManagerDecisionModal;

  return (
    <DashboardLayout
      role={isManager ? 'branch_manager' : 'staff'}
      user={user}
      activeTab={isManager ? 'member_registration_review' : 'member_registration_review'}
    >
      <div className="space-y-6">
        <section className="flex flex-col gap-4 rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
              {isManager ? 'Branch manager portal' : isDistrictAccountant ? 'District accountant portal' : 'Branch accountant portal'}
            </p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">{title}</h1>
            <p className="mt-2 text-sm text-slate-600">{pageDescription}</p>
          </div>
          <button
            type="button"
            onClick={loadApplications}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </section>

        {hasPaymentTabs && (
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2" role="tablist" aria-label="Payment review type">
            {reviewTabs.map((tab) => {
              const tabApplications = isManager
                ? applications.filter((application) => isCashPayment(application) === (tab.id === 'cash'))
                : tab.id === 'cash'
                  ? cashApplications
                  : applications;
              const count = tab.id === 'approved' ? null : tabApplications.length;
              const isSelected = paymentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setPaymentTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                    isSelected ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  {tab.label}
                  {count !== null && (
                    <span className={`rounded-full px-2 py-0.5 text-xs ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {paymentTab === 'approved' ? (
          <ApprovedMembersSection title={isManager ? 'Approved Members' : undefined} />
        ) : (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading applications...
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {hasPaymentTabs
                ? `There are no ${paymentTab} payment applications waiting for review.`
                : 'There are no applications waiting for review.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    {visibleColumns.map((column) => (
                      <th
                        key={column}
                        className={`whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 ${
                          column === 'application_code' ? 'min-w-[340px]' : 'min-w-[140px]'
                        }`}
                      >
                        {formatColumnLabel(column)}
                      </th>
                    ))}
                    <th className="sticky right-0 z-20 min-w-[220px] whitespace-nowrap border-b border-slate-200 bg-slate-100 px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.map((application, index) => {
                    const code = getApplicationCode(application) || `application-${index}`;
                    const flatApplication = flattenApplication(application);
                    const status = normalizePaymentStatus(displayStatus(application));
                    const districtPaymentIsCredited = normalizePaymentStatus(application.district_payment_status) === 'credited';
                    const paymentIsCredited = status === 'credited' || districtPaymentIsCredited;
                    const paymentIsNotCredited = status === 'not_credited';
                    const paymentAlreadyReviewed = paymentIsCredited || paymentIsNotCredited;
                    const canForwardToDistrict = isBranchAccountant
                      && !paymentIsCredited
                      && !paymentIsNotCredited;
                    const canForwardToManager = isBranchAccountant && districtPaymentIsCredited;
                    const isCashReview = isBranchAccountant && paymentTab === 'cash';
                    const cashStatus = normalizePaymentStatus(
                      application.cash_approval_status
                        || application.cash_approval?.status
                        || application.approval_status,
                    );
                    const cashAlreadyReviewed = cashStatus === 'approved' || cashStatus === 'not_approved';
                    return (
                      <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        {visibleColumns.map((column) => {
                          const rawValue = column === 'created_at'
                            ? flatApplication.created_at
                              ?? flatApplication.createdAt
                              ?? flatApplication.created_on
                              ?? flatApplication.submitted_at
                            : flatApplication[column];
                          const value = column === 'referral_code'
                            ? rawValue || flatApplication['registered_by.referral_code']
                            : column === 'referral_person_name'
                              ? rawValue
                                || flatApplication['registered_by.full_name']
                                || flatApplication['registered_by.name']
                              : rawValue;
                          const isUrl = typeof value === 'string'
                            && (column.endsWith('_url') || /^https?:\/\//i.test(value));
                          const cellValue = formatCellValue(value, column);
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
                                className={`truncate ${column === 'application_code' ? 'max-w-[340px]' : 'max-w-64'}`}
                                title={cellValue}
                              >
                                {isUrl ? (
                                  <a
                                    href={resolveMemberRegistrationQrUrl(value)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-teal-700 underline"
                                  >
                                    {column === 'payment_screenshot_url' ? 'View payment receipt' : cellValue}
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
                            {isCashReview ? (
                              cashAlreadyReviewed ? (
                                <span className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold ${
                                  cashStatus === 'approved' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                                }`}>
                                  {cashStatus === 'approved' ? 'Cash payment approved' : 'Cash payment not approved'}
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyCode === code}
                                    onClick={() => openNoteModal(application, 'cash_approved')}
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                  >
                                    Approve cash
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyCode === code}
                                    onClick={() => openNoteModal(application, 'cash_not_approved')}
                                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
                                  >
                                    Not approved
                                  </button>
                                </>
                              )
                            ) : !isManager && (
                              <>
                                {paymentAlreadyReviewed ? (
                                  <span className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold ${
                                    paymentIsCredited ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                                  }`}>
                                    {paymentIsCredited ? (
                                      <><CheckCircle2 className="h-4 w-4" /> Marked as credited</>
                                    ) : (
                                      <><AlertCircle className="h-4 w-4" /> Marked as not credited</>
                                    )}
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyCode === code}
                                      onClick={() => openNoteModal(application, 'credited')}
                                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                    >
                                      Mark credited
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyCode === code}
                                      onClick={() => openNoteModal(application, 'not_credited')}
                                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
                                    >
                                      Not credited
                                    </button>
                                  </>
                                )}
                                {canForwardToDistrict && (
                                  <button
                                    type="button"
                                    disabled={busyCode === code}
                                    onClick={() => submitAction(application, 'forward_to_district')}
                                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 disabled:opacity-50"
                                  >
                                    <Send className="h-3 w-3" /> Forward to District
                                  </button>
                                )}
                                {canForwardToManager && (
                                  <button
                                    type="button"
                                    disabled={busyCode === code}
                                    onClick={() => submitAction(application, 'forward_to_manager')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                  >
                                    <Send className="h-3 w-3" /> To manager
                                  </button>
                                )}
                              </>
                            )}
                            {isManager && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyCode === code}
                                  onClick={() => openNoteModal(application, 'approved')}
                                  className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyCode === code}
                                  onClick={() => openNoteModal(application, 'rejected')}
                                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </>
                            )}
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
      {noteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form noValidate onSubmit={confirmPaymentAction} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {noteModal.action === 'approved'
                  ? 'Approve member application'
                  : noteModal.action === 'rejected'
                    ? 'Reject member application'
                    : noteModal.action === 'cash_approved'
                      ? 'Approve cash payment'
                      : noteModal.action === 'cash_not_approved'
                        ? 'Mark cash payment as not approved'
                    : noteModal.action === 'credited'
                      ? 'Mark payment as credited'
                      : 'Mark payment as not credited'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {isManagerDecisionModal ? 'Enter a message for' : 'Add a review note for'} {getApplicationCode(noteModal.application)}.
                {isNoteRequired && (
                  <span className="font-semibold text-rose-700"> Required.</span>
                )}
              </p>
            </div>
            <textarea
              autoFocus
              rows={4}
              value={noteModal.note}
              onChange={(event) => setNoteModal((current) => ({ ...current, note: event.target.value }))}
              required={isNoteRequired}
              placeholder={isManagerDecisionModal ? 'Enter a message' : isCashDecisionModal ? 'Enter cash review note' : 'Enter verification note'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => setNoteModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCode !== ''}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  noteModal.action === 'rejected' ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {busyCode ? 'Saving...' : isManagerDecisionModal
                  ? (noteModal.action === 'approved' ? 'Approve' : 'Reject')
                  : 'Confirm'}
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
