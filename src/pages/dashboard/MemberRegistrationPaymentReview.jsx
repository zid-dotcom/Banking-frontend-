import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Eye, FileText, Loader2, Send, ShieldCheck, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffReviewTabs from '../../components/dashboard/StaffReviewTabs';
import loanDocumentReviewIllustration from '../../assets/Loan Document Review Illustration.png';
import ApprovedMembersSection from '../../components/dashboard/ApprovedMembersSection';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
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

const SUMMARY_FIELDS = [
  {
    id: 'application_code',
    label: 'Application Code',
    keys: ['application_code', 'applicationCode', 'code', 'application.application_code'],
  },
  {
    id: 'full_name',
    label: 'Full Name',
    keys: ['full_name', 'member_name', 'applicant_name', 'name', 'applicant.full_name', 'member.name'],
  },
  {
    id: 'phone',
    label: 'Phone Number',
    keys: ['phone', 'phone_number', 'mobile', 'mobile_number', 'contact_number'],
  },
  {
    id: 'created_at',
    label: 'Submitted At',
    keys: ['created_at', 'created_on', 'submitted_at', 'application_date'],
  },
  {
    id: 'status',
    label: 'Payment Status',
    keys: ['payment_status', 'cash_approval_status', 'application_status', 'status'],
  },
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

function flattenApplicationDetails(application) {
  const flattened = flattenApplication(application);
  const workflowAudit = application?.workflow_audit || application?.workflowAudit;
  if (workflowAudit) {
    Object.keys(flattened)
      .filter((key) => key.startsWith('workflow_audit.') || key.startsWith('workflowAudit.'))
      .forEach((key) => delete flattened[key]);
    flattened.workflow_audit = workflowAudit;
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
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (key.endsWith('_at') && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function hasColumnValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasColumnValue);
  if (typeof value === 'object') return Object.values(value).some(hasColumnValue);
  return true;
}

function getSummaryValue(application, field) {
  for (const key of field.keys) {
    if (hasColumnValue(application[key])) return application[key];
  }
  return undefined;
}

function formatSummaryValue(value, field) {
  const formatted = formatCellValue(value, field.id);
  return field.id === 'status'
    ? formatted.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : formatted;
}

function getApplicationDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|submitted_by|reviewed_by|forwarded|created_by|updated_by|verified_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/branch|district|region|zone|office|center/.test(normalizedKey)) {
    return 'Branch Information';
  }
  if (/approved|rejected|approval|decision/.test(normalizedKey)) {
    return 'Approval Information';
  }
  if (/payment|fee|amount|due|transaction|receipt|cash|credited/.test(normalizedKey)) {
    return 'Payment Information';
  }
  if (/full_name|member_name|phone|mobile|email|address|date_of_birth|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Applicant Information';
  }
  if (/application|registration|submitted|created_at/.test(normalizedKey)) {
    return 'Registration Details';
  }
  return 'Application Details';
}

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
  const [detailsApplication, setDetailsApplication] = useState(null);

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
  const [paymentTab, setPaymentTab] = useState(isDistrictAccountant ? 'online' : 'cash');
  const reviewTabs = isManager
    ? [
        { id: 'cash', label: 'Pending Cash Verification' },
        { id: 'online', label: 'Pending Online Verification' },
        { id: 'approved', label: 'Approved Members' },
      ]
    : isBranchAccountant
      ? [
          { id: 'cash', label: 'Pending Cash Verification' },
          { id: 'online', label: 'Pending Online Verification' },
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
  const flattenedFilteredApplications = useMemo(
    () => filteredApplications.map((application) => flattenApplication(application)),
    [filteredApplications],
  );
  const summaryFields = useMemo(
    () => SUMMARY_FIELDS.filter((field) => flattenedFilteredApplications.some(
      (application) => hasColumnValue(getSummaryValue(application, field)),
    )),
    [flattenedFilteredApplications],
  );
  const detailSections = useMemo(() => {
    if (!detailsApplication) return [];
    const flattened = flattenApplicationDetails(detailsApplication);
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (key === 'workflow_audit') return;
      if (!hasColumnValue(value)) return;
      const section = getApplicationDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    const sectionOrder = [
      'Applicant Information',
      'Registration Details',
      'Application Details',
      'Branch Information',
      'Payment Information',
      'Approval Information',
      'Workflow Audit Information',
    ];
    return sectionOrder
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsApplication]);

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
        const updatedPaymentStatus = updated?.payment_status
          ?? updated?.application?.payment_status
          ?? updated?.data?.payment_status
          ?? action;
        if (isDistrictAccountant) {
          setApplications((current) => current.filter(
            (item) => getApplicationCode(item) !== applicationCode,
          ));
        } else {
          setApplications((current) => current.map((item) => (
            getApplicationCode(item) === applicationCode
              ? {
                  ...item,
                  ...(updated || {}),
                  payment_status: updatedPaymentStatus,
                  ...(trimmedNote ? { payment_note: trimmedNote } : {}),
                }
              : item
          )));
        }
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
        setCashApplications((current) => current.filter((item) => getApplicationCode(item) !== applicationCode));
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
    setDetailsApplication(null);
    setNoteModal({ application, action, note: '' });
    setDetailsApplication(null);
  };

  const confirmPaymentAction = async (event) => {
    event.preventDefault();
    if (!noteModal) return;
    const succeeded = await submitAction(noteModal.application, noteModal.action, noteModal.note);
    if (succeeded) setNoteModal(null);
  };
  const isManagerDecisionModal = noteModal?.action === 'approved' || noteModal?.action === 'rejected';
  const isCashDecisionModal = noteModal?.action === 'cash_approved' || noteModal?.action === 'cash_not_approved';
  const isForwardManagerModal = noteModal?.action === 'forward_to_manager';
  const isForwardDistrictModal = noteModal?.action === 'forward_to_district';
  const isForwardConfirmationModal = isForwardManagerModal || isForwardDistrictModal;
  const isNoteRequired = noteModal?.action === 'not_credited'
    || noteModal?.action === 'cash_not_approved'
    || isManagerDecisionModal;

  const renderApplicationActions = (application) => {
    const code = getApplicationCode(application);
    const status = normalizePaymentStatus(displayStatus(application));
    const districtPaymentIsCredited = status === 'district_credited'
      || normalizePaymentStatus(application.district_payment_status) === 'credited';
    const paymentIsCredited = status === 'credited' || districtPaymentIsCredited;
    const paymentIsNotCredited = status === 'not_credited';
    const paymentAlreadyReviewed = paymentIsCredited || paymentIsNotCredited;
    const canForwardToDistrict = isBranchAccountant && !paymentIsCredited && !paymentIsNotCredited;
    const canForwardToManager = isBranchAccountant && paymentIsCredited;
    const isCashReview = isBranchAccountant && paymentTab === 'cash';
    const cashStatus = normalizePaymentStatus(
      application.cash_approval_status
        || application.cash_approval?.status
        || application.approval_status,
    );
    const useFullWidthActions = isManager || (
      isBranchAccountant && (paymentTab === 'online' || paymentTab === 'cash')
    );

    return (
      <div className={`${
        useFullWidthActions
          ? 'grid w-full grid-cols-2 gap-2'
          : 'flex flex-wrap justify-end gap-2'
      }`}>
        {isCashReview ? (
          cashStatus === 'approved' ? (
            <span className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Cash payment approved
            </span>
          ) : cashStatus === 'not_approved' ? (
            <span className={`inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 ${
              useFullWidthActions ? 'col-span-2 justify-center' : ''
            }`}>
              Cash payment not approved
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={busyCode === code}
                onClick={() => openNoteModal(application, 'cash_approved')}
                className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-bold text-white disabled:opacity-50"
              >
                Approve cash
              </button>
              <button
                type="button"
                disabled={busyCode === code}
                onClick={() => openNoteModal(application, 'cash_not_approved')}
                className="w-full rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-800 disabled:opacity-50"
              >
                Not approved
              </button>
            </>
          )
        ) : canForwardToManager ? (
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => openNoteModal(application, 'forward_to_manager')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${
              isBranchAccountant && useFullWidthActions ? 'col-span-2 w-full' : ''
            }`}
          >
            <Send className="h-3 w-3" /> Forward to Branch Manager
          </button>
        ) : !isManager && (
          <>
            {paymentAlreadyReviewed ? (
              <span className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold ${
                paymentIsCredited ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              } ${useFullWidthActions ? 'col-span-2 justify-center' : ''}`}>
                {paymentIsCredited ? <><CheckCircle2 className="h-4 w-4" /> Marked as credited</> : <><AlertCircle className="h-4 w-4" /> Marked as not credited</>}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busyCode === code}
                  onClick={() => openNoteModal(application, 'credited')}
                  className={`rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                    isBranchAccountant && useFullWidthActions ? 'w-full text-center' : ''
                  }`}
                >
                  Mark credited
                </button>
                <button
                  type="button"
                  disabled={busyCode === code}
                  onClick={() => openNoteModal(application, 'not_credited')}
                  className={`rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50 ${
                    isBranchAccountant && useFullWidthActions ? 'w-full text-center' : ''
                  }`}
                >
                  Not credited
                </button>
              </>
            )}
            {canForwardToDistrict && (
              <button
                type="button"
                disabled={busyCode === code}
                onClick={() => openNoteModal(application, 'forward_to_district')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 disabled:opacity-50 ${
                  useFullWidthActions ? 'col-span-2 w-full' : ''
                }`}
              >
                <Send className="h-3 w-3" /> Forward to District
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
              className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={busyCode === code}
              onClick={() => openNoteModal(application, 'rejected')}
              className="inline-flex w-full items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
            >
              Reject
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <DashboardLayout
      role={portal === 'branch_manager' ? 'branch_manager' : 'staff'}
      user={user}
      activeTab={isManager ? 'member_registration_review' : 'member_registration_review'}
    >
      <div className="space-y-6">
        {portal !== 'branch_manager' && (
          <StaffReviewTabs
            reviewer={isManager ? 'branch_manager' : isDistrictAccountant ? 'district_accountant' : 'accountant'}
          />
        )}
        <StaffPageBanner
          portalLabel={isManager ? 'Branch Manager Portal' : isDistrictAccountant ? 'District Accountant Portal' : 'Branch Accountant Portal'}
          moduleLabel="Registration Payment Review"
          moduleIcon={ShieldCheck}
          title={title}
          description={pageDescription}
          chips={[
            { icon: FileText, label: 'Applications', value: loading ? '...' : applications.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={loanDocumentReviewIllustration}
          imageAlt="Loan Document Review Illustration"
        />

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
          <ApprovedMembersSection
            title={isManager ? 'Approved Members' : undefined}
            compactView
            searchable
          />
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
            <>
              <div className="space-y-3 p-3 xl:hidden">
                {filteredApplications.map((application, index) => (
                  <article
                    key={getApplicationCode(application) || `application-${index}`}
                    className="space-y-4 rounded-2xl border border-slate-200 p-4"
                  >
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {summaryFields.map((field) => {
                        const value = getSummaryValue(flattenedFilteredApplications[index], field);
                        return (
                          <div key={field.id} className="min-w-0">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              {field.label}
                            </dt>
                            <dd className="mt-1 break-words text-sm text-slate-800">
                              {hasColumnValue(value) ? formatSummaryValue(value, field) : ''}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    <button
                      type="button"
                      onClick={() => setDetailsApplication(application)}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                    </button>
                    {renderApplicationActions(application)}
                  </article>
                ))}
              </div>
              <div className="hidden xl:block">
                <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
                  <colgroup>
                    {summaryFields.map((field) => (
                      <col key={field.id} style={{ width: `${80 / Math.max(summaryFields.length, 1)}%` }} />
                    ))}
                    <col style={{ width: '20%' }} />
                  </colgroup>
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
                    {filteredApplications.map((application, index) => (
                      <tr
                        key={getApplicationCode(application) || `application-${index}`}
                        className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}
                      >
                        {summaryFields.map((field) => {
                          const value = getSummaryValue(flattenedFilteredApplications[index], field);
                          const cellValue = hasColumnValue(value) ? formatSummaryValue(value, field) : '';
                          return (
                            <td
                              key={field.id}
                              className={`truncate border-b border-r border-slate-200 px-3 py-3 text-slate-700 ${
                                field.id === 'application_code' ? 'font-mono text-xs font-bold text-teal-800' : ''
                              }`}
                              title={cellValue}
                            >
                              {cellValue}
                            </td>
                          );
                        })}
                        <td className="border-b border-slate-200 px-2 py-3 align-middle">
                          <div className="mx-auto w-full max-w-[260px] space-y-2">
                            <button
                              type="button"
                              onClick={() => setDetailsApplication(application)}
                              className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                            </button>
                            {renderApplicationActions(application)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
        )}
      </div>
      {detailsApplication && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-application-details-title"
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Application details</p>
                <h2
                  id="registration-application-details-title"
                  className="mt-1 break-all text-xl font-black text-slate-900 sm:text-2xl"
                >
                  {getApplicationCode(detailsApplication) || 'Member application'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Complete application record and review history
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsApplication(null)}
                aria-label="Close application details"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="space-y-5 overflow-y-auto p-4 sm:p-7">
              {detailSections.map(([section, fields]) => (
                <section key={section} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-4 border-b border-slate-100 pb-3 text-sm font-black text-slate-900 sm:text-base">
                    {section}
                  </h3>
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {fields.map(({ key, value }) => {
                      const isUrl = typeof value === 'string'
                        && (key.endsWith('_url') || /^https?:\/\//i.test(value));
                      return (
                        <div key={key} className="min-w-0">
                          <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                            {formatColumnLabel(key)}
                          </dt>
                          <dd className="mt-1 break-words text-sm text-slate-800">
                            {isUrl ? (
                              <a
                                href={resolveMemberRegistrationQrUrl(value)}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-teal-700 underline"
                              >
                                View attachment
                              </a>
                            ) : typeof value === 'object' && value !== null ? (
                              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs">
                                {formatDetailValue(value, key)}
                              </pre>
                            ) : formatDetailValue(value, key)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              ))}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 className="mb-4 border-b border-slate-100 pb-3 text-sm font-black text-slate-900 sm:text-base">
                  Workflow Audit Information
                </h3>
                <WorkflowAuditTimeline
                  value={detailsApplication.workflow_audit || detailsApplication.workflowAudit}
                  fallbackCreatedAt={detailsApplication.created_at || detailsApplication.createdAt}
                />
              </section>
              {detailSections.length === 0 && !hasColumnValue(detailsApplication.workflow_audit || detailsApplication.workflowAudit) && (
                <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                  No application details are available for this record.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
      {noteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form noValidate onSubmit={confirmPaymentAction} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {isForwardConfirmationModal
                  ? `Forward application to ${isForwardManagerModal ? 'branch manager' : 'district accountant'}?`
                  : noteModal.action === 'approved'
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
                {isForwardConfirmationModal
                  ? <>Application <span className="font-bold text-slate-900">{getApplicationCode(noteModal.application)}</span> will be sent to the {isForwardManagerModal ? 'branch manager' : 'district accountant'} for review. Do you want to continue?</>
                  : <>{isManagerDecisionModal ? 'Enter a message for' : 'Add a review note for'} {getApplicationCode(noteModal.application)}.
                    {isNoteRequired && (
                      <span className="font-semibold text-rose-700"> Required.</span>
                    )}</>}
              </p>
            </div>
            {!isForwardConfirmationModal && (
              <textarea
                autoFocus
                rows={4}
                value={noteModal.note}
                onChange={(event) => setNoteModal((current) => ({ ...current, note: event.target.value }))}
                required={isNoteRequired}
                placeholder={isManagerDecisionModal ? 'Enter a message' : isCashDecisionModal ? 'Enter cash review note' : 'Enter verification note'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
              />
            )}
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
                  isForwardConfirmationModal
                    ? 'bg-teal-700'
                    : noteModal.action === 'rejected'
                      ? 'bg-rose-600'
                      : 'bg-emerald-600'
                }`}
              >
                {busyCode
                  ? isForwardConfirmationModal ? 'Forwarding...' : 'Saving...'
                  : isForwardConfirmationModal
                    ? `Forward to ${isForwardManagerModal ? 'Branch Manager' : 'District'}`
                    : isManagerDecisionModal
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
