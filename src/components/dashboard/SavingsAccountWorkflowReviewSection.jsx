import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Loader2, RefreshCw, Search, Send, X } from 'lucide-react';
import {
  decideBranchManagerSavingsOnlineApplication,
  decideBranchManagerSavingsApplication,
  getAccountantPendingSavingsCashApplications,
  getAccountantPendingSavingsOnlineApplications,
  getAccountantApprovedSavingsApplications,
  getBranchManagerApprovedSavingsApplications,
  getBranchManagerApprovedSavingsOnlineApplications,
  getBranchManagerPendingSavingsOnlineApplications,
  getBranchManagerPendingSavingsApplications,
  getCashierPendingSavingsApplications,
  getDistrictAccountantPendingSavingsOnlineApplications,
  forwardAccountantSavingsApplicationToDistrict,
  forwardAccountantSavingsApplicationToManager,
  updateAccountantSavingsOnlinePayment,
  updateAccountantSavingsCashApproval,
  updateCashierSavingsCashReceipt,
  updateDistrictAccountantSavingsOnlinePayment,
} from '../../services/staffAccountApplicationApiService';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const CASHIER_SUMMARY_FIELDS = [
  { id: 'application_code', label: 'Application Code', keys: ['application_code'] },
  {
    id: 'member_code',
    label: 'Member Code',
    keys: ['member_code', 'memberCode', 'user_code', 'member.member_code', 'user.member_code'],
  },
  { id: 'member_name', label: 'Member Name', keys: ['member_name', 'full_name', 'name'] },
  { id: 'scheme_name', label: 'Savings Scheme', keys: ['scheme_name', 'scheme.name', 'product_name', 'account_type'] },
  { id: 'created_at', label: 'Created At', keys: ['created_at', 'created_on', 'submitted_at', 'application_date'] },
  { id: 'payment_status', label: 'Payment Status', keys: ['payment_status', 'application_status', 'status'] },
  { id: 'account_credit_status', label: 'Account Credit Status', keys: ['account_credit_status', 'credit_status'] },
];

const VIEW_CONFIG = {
  cashier: [
    { id: 'pending', label: 'Cash Payment Pending Review' },
  ],
  accountant: [
    { id: 'online', label: 'Online Payment Pending Reviews' },
    { id: 'cash', label: 'Cash Payment Pending Reviews' },
    { id: 'approved', label: 'Approved Savings Account Applications' },
  ],
  district_accountant: [
    { id: 'online', label: 'Online Payment Pending Reviews' },
  ],
  branch_manager: [
    { id: 'pending', label: 'Cash Pending Approval' },
    { id: 'online_pending', label: 'Online Payment Pending Approval' },
    { id: 'approved', label: 'Approved Savings Applications' },
  ],
};

function getApplicationsResponse(response) {
  if (Array.isArray(response)) return response;
  return response?.applications
    || response?.pending_applications
    || response?.approved_applications
    || response?.history
    || response?.workflow_history
    || response?.items
    || response?.results
    || response?.data?.applications
    || response?.data?.approved_applications
    || response?.data?.approved_savings_applications
    || response?.data?.history
    || response?.data?.workflow_history
    || response?.data?.items
    || response?.data?.results
    || response?.data;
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

function hasColumnValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasColumnValue);
  if (typeof value === 'object') return Object.values(value).some(hasColumnValue);
  return true;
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

function getFlattenedApplicationRow(application) {
  return {
    ...flattenApplication(application),
    application_code: getApplicationCode(application),
    member_name: application.member_name || application.full_name || application.name,
    scheme_name: application.scheme_name || application.scheme?.name,
    payment_status: application.payment_status || application.application_status || application.status,
    created_at: application.created_at || application.created_on || application.submitted_at,
  };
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

function getSubmittedByAudit(application) {
  const submittedBy = application?.submitted_by || application?.submittedBy;
  if (!hasColumnValue(submittedBy)) return null;
  return [{
    stage: 'submission',
    decision: 'submitted',
    reviewed_by: submittedBy,
    reviewed_at: application.created_at || application.created_on || application.submitted_at,
  }];
}

function getApplicationDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|reviewed_by|forwarded|created_by|updated_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/payment|fee|amount|credited|transaction|receipt|method/.test(normalizedKey)) {
    return 'Payment Information';
  }
  if (/branch|office/.test(normalizedKey)) return 'Branch Information';
  if (/member|applicant|customer|phone|mobile|email|address|date_of_birth|gender|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Applicant Information';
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

function getCashierSummaryValue(application, field) {
  for (const key of field.keys) {
    if (hasColumnValue(application[key])) return application[key];
  }
  return undefined;
}

function formatCashierSummaryValue(value, field) {
  const formatted = formatCellValue(value, field.id);
  if (field.id !== 'payment_status' && field.id !== 'account_credit_status') return formatted;
  return formatted.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getApplicationCode(application) {
  return application.application_code || application.applicationCode || application.code;
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getSavingsApplicationPaymentType(application) {
  const flattened = flattenApplication(application);
  const paymentTypeFields = Object.entries(flattened)
    .filter(([key]) => /(^|\.)(payment_method|payment_type|payment_mode)$/.test(key.toLowerCase()));

  for (const [, value] of paymentTypeFields) {
    const paymentType = normalizeStatus(value);
    if (paymentType.includes('cash')) return 'cash';
    if (/online|upi|neft|rtgs|card|net_banking|bank_transfer|digital/.test(paymentType)) return 'online';
  }

  const hasCashStatus = Object.entries(flattened).some(([key, value]) => (
    /cash_(receipt|approval)|accountant_cash_approval/i.test(key) && hasColumnValue(value)
  ));
  if (hasCashStatus) return 'cash';

  const hasOnlineStatus = Object.entries(flattened).some(([key, value]) => (
    /(accountant|district_accountant|online)_payment_status/i.test(key) && hasColumnValue(value)
  ));
  return hasOnlineStatus ? 'online' : '';
}

export default function SavingsAccountWorkflowReviewSection({ reviewer }) {
  const views = VIEW_CONFIG[reviewer] || [];
  const showCompactView = ['cashier', 'accountant', 'district_accountant', 'branch_manager'].includes(reviewer);
  const [activeView, setActiveView] = useState(views[0]?.id || '');
  const [approvedApplicationTypeFilter, setApprovedApplicationTypeFilter] = useState('all');
  const [approvedSearchQuery, setApprovedSearchQuery] = useState('');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [busyCode, setBusyCode] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [cashierNoteModal, setCashierNoteModal] = useState(null);
  const [cashierConfirmation, setCashierConfirmation] = useState(null);
  const [forwardConfirmation, setForwardConfirmation] = useState(null);
  const [paymentNoteModal, setPaymentNoteModal] = useState(null);
  const [districtPaymentConfirmation, setDistrictPaymentConfirmation] = useState(null);
  const [cashApprovalNoteModal, setCashApprovalNoteModal] = useState(null);
  const [cashApprovalConfirmation, setCashApprovalConfirmation] = useState(null);
  const [managerDecisionNoteModal, setManagerDecisionNoteModal] = useState(null);
  const [managerDecisionConfirmation, setManagerDecisionConfirmation] = useState(null);
  const [detailsApplication, setDetailsApplication] = useState(null);
  const visibleApplications = useMemo(() => {
    const query = approvedSearchQuery.trim().toLowerCase();
    if (!['accountant', 'branch_manager'].includes(reviewer) || activeView !== 'approved' || !query) return applications;
    return applications.filter((application) => Object.values(flattenApplication(application)).some((value) => (
      hasColumnValue(value)
      && String(Array.isArray(value) ? value.join(' ') : value).toLowerCase().includes(query)
    )));
  }, [activeView, applications, approvedSearchQuery, reviewer]);
  const flattenedApplications = useMemo(
    () => applications.map(getFlattenedApplicationRow),
    [applications],
  );
  const flattenedVisibleApplications = useMemo(
    () => visibleApplications.map(getFlattenedApplicationRow),
    [visibleApplications],
  );
  const columns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    return [...keys].filter((column) => flattenedApplications.some(
      (application) => hasColumnValue(application[column]),
    ));
  }, [flattenedApplications]);
  const cashierSummaryFields = useMemo(
    () => CASHIER_SUMMARY_FIELDS.filter((field) => flattenedApplications.some(
      (application) => hasColumnValue(getCashierSummaryValue(application, field)),
    )),
    [flattenedApplications],
  );
  const cashierDetailSections = useMemo(() => {
    if (!detailsApplication) return [];
    const flattened = flattenApplicationDetails(detailsApplication);
    const workflowAudit = detailsApplication.workflow_audit || detailsApplication.workflowAudit;
    const hasWorkflowAudit = Array.isArray(workflowAudit)
      ? workflowAudit.length > 0
      : hasColumnValue(workflowAudit);
    if (reviewer === 'cashier' && !hasWorkflowAudit) {
      const submittedByAudit = getSubmittedByAudit(detailsApplication);
      if (submittedByAudit) flattened.workflow_audit = submittedByAudit;
    }
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (!hasColumnValue(value)) return;
      const section = getApplicationDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    const sectionOrder = [
      'Applicant Information',
      'Application Details',
      'Payment Information',
      'Branch Information',
      'Workflow Audit Information',
    ];
    return sectionOrder
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsApplication, reviewer]);

  useEffect(() => {
    let active = true;
    const fetchApplications = async () => {
      try {
        let response;
        if (reviewer === 'cashier') {
          response = await getCashierPendingSavingsApplications();
        } else if (reviewer === 'accountant') {
          if (activeView === 'approved') {
            response = await getAccountantApprovedSavingsApplications();
          } else {
            response = activeView === 'cash'
              ? await getAccountantPendingSavingsCashApplications()
              : await getAccountantPendingSavingsOnlineApplications();
          }
        } else if (reviewer === 'district_accountant') {
          response = await getDistrictAccountantPendingSavingsOnlineApplications();
        } else if (reviewer === 'branch_manager') {
          if (activeView === 'online_pending') {
            response = await getBranchManagerPendingSavingsOnlineApplications();
          } else if (activeView === 'approved') {
            if (approvedApplicationTypeFilter === 'cash') {
              response = await getBranchManagerApprovedSavingsApplications();
            } else if (approvedApplicationTypeFilter === 'online') {
              response = await getBranchManagerApprovedSavingsOnlineApplications();
            } else {
              const [cashResponse, onlineResponse] = await Promise.all([
                getBranchManagerApprovedSavingsApplications(),
                getBranchManagerApprovedSavingsOnlineApplications(),
              ]);
              const cashApplications = getApplicationsResponse(cashResponse);
              const onlineApplications = getApplicationsResponse(onlineResponse);
              if (!Array.isArray(cashApplications) || !Array.isArray(onlineApplications)) {
                throw new Error('The approved savings applications response is not a valid list.');
              }
              response = [...cashApplications, ...onlineApplications];
            }
          } else {
            response = await getBranchManagerPendingSavingsApplications();
          }
        }

        const applicationsList = getApplicationsResponse(response);
        if (!Array.isArray(applicationsList)) {
          throw new Error('The savings account applications response is not a valid list.');
        }
        const list = reviewer === 'accountant'
          && activeView === 'approved'
          && approvedApplicationTypeFilter !== 'all'
          ? applicationsList.filter(
            (application) => getSavingsApplicationPaymentType(application) === approvedApplicationTypeFilter,
          )
          : applicationsList;
        if (active) {
          setApplications(list);
          setError('');
        }
      } catch (requestError) {
        if (active) {
          setApplications([]);
          setError(requestError.message || 'Unable to load savings account applications.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchApplications();
    return () => {
      active = false;
    };
  }, [activeView, approvedApplicationTypeFilter, refreshVersion, reviewer]);

  const updateApplication = async (application, status, note = '') => {
    const applicationCode = getApplicationCode(application);
    if (!applicationCode) {
      setError('This application is missing its application code.');
      return false;
    }
    const trimmedNote = note.trim();
    if (status === 'not_credited' && !trimmedNote) {
      setError('Add a review note before marking this payment as not credited.');
      return false;
    }
    if (reviewer === 'district_accountant' && !trimmedNote) {
      setError('A review note is required before submitting this payment decision.');
      return false;
    }
    const requiresReviewNote = (
      reviewer === 'accountant' && activeView === 'cash'
    ) || (
      reviewer === 'branch_manager' && ['pending', 'online_pending'].includes(activeView)
    );
    if (requiresReviewNote && !trimmedNote) {
      setError('A review note is required before submitting this savings application decision.');
      return false;
    }
    setBusyCode(applicationCode);
    setError('');
    setFeedback(null);
    try {
      if (reviewer === 'cashier') {
        await updateCashierSavingsCashReceipt(applicationCode, status, trimmedNote);
      } else if (reviewer === 'accountant' && activeView === 'cash') {
        await updateAccountantSavingsCashApproval(applicationCode, status, trimmedNote);
      } else if (reviewer === 'accountant') {
        await updateAccountantSavingsOnlinePayment(applicationCode, status, trimmedNote);
      } else if (reviewer === 'district_accountant') {
        await updateDistrictAccountantSavingsOnlinePayment(applicationCode, status, trimmedNote);
      } else if (activeView === 'online_pending') {
        await decideBranchManagerSavingsOnlineApplication(applicationCode, status, trimmedNote);
      } else {
        await decideBranchManagerSavingsApplication(applicationCode, status, trimmedNote);
      }
      if (reviewer === 'accountant' && activeView === 'cash') {
        setApplications((current) => current.filter(
          (item) => getApplicationCode(item) !== applicationCode,
        ));
      } else if (reviewer === 'accountant' && activeView === 'online') {
        setApplications((current) => current.map((item) => (
          getApplicationCode(item) === applicationCode
            ? {
                ...item,
                payment_status: status,
                accountant_payment_status: status,
                ...(trimmedNote ? { payment_note: trimmedNote } : {}),
              }
            : item
        )));
      } else if (reviewer === 'district_accountant') {
        setApplications((current) => current.filter(
          (item) => getApplicationCode(item) !== applicationCode,
        ));
        setLoading(true);
        setRefreshVersion((version) => version + 1);
      } else {
        setApplications((current) => current.filter(
          (item) => getApplicationCode(item) !== applicationCode,
        ));
      }
      setFeedback({
        type: 'success',
        message: `${applicationCode} was marked ${status.replace(/_/g, ' ')}.`,
      });
      return true;
    } catch (requestError) {
      setError(requestError.message || `Unable to update ${applicationCode}.`);
      return false;
    } finally {
      setBusyCode('');
    }
  };

  const openPaymentNoteModal = (application, status) => {
    setError('');
    setFeedback(null);
    setPaymentNoteModal({ application, status, note: '' });
  };

  const confirmPaymentNote = async (event) => {
    event.preventDefault();
    if (!paymentNoteModal) return;
    if (reviewer === 'district_accountant') {
      const note = paymentNoteModal.note.trim();
      if (!note) {
        setError('A review note is required before continuing.');
        return;
      }
      setDistrictPaymentConfirmation({ ...paymentNoteModal, note });
      setPaymentNoteModal(null);
      setError('');
      return;
    }
    const updated = await updateApplication(
      paymentNoteModal.application,
      paymentNoteModal.status,
      paymentNoteModal.note,
    );
    if (updated) setPaymentNoteModal(null);
  };

  const confirmDistrictPaymentDecision = async () => {
    if (!districtPaymentConfirmation) return;
    const updated = await updateApplication(
      districtPaymentConfirmation.application,
      districtPaymentConfirmation.status,
      districtPaymentConfirmation.note,
    );
    if (updated) setDistrictPaymentConfirmation(null);
  };

  const openCashApprovalNoteModal = (application, status) => {
    setError('');
    setFeedback(null);
    setCashApprovalNoteModal({ application, status, note: '' });
  };

  const continueCashApprovalNote = (event) => {
    event.preventDefault();
    if (!cashApprovalNoteModal) return;
    const note = cashApprovalNoteModal.note.trim();
    if (!note) {
      setError('A review note is required before continuing.');
      return;
    }
    setError('');
    setCashApprovalConfirmation({ ...cashApprovalNoteModal, note });
    setCashApprovalNoteModal(null);
  };

  const confirmCashApprovalDecision = async () => {
    if (!cashApprovalConfirmation) return;
    const updated = await updateApplication(
      cashApprovalConfirmation.application,
      cashApprovalConfirmation.status,
      cashApprovalConfirmation.note,
    );
    if (updated) setCashApprovalConfirmation(null);
  };

  const openManagerDecisionNoteModal = (application, status) => {
    setError('');
    setFeedback(null);
    setManagerDecisionNoteModal({ application, status, note: '' });
  };

  const continueManagerDecisionNote = (event) => {
    event.preventDefault();
    if (!managerDecisionNoteModal) return;
    const note = managerDecisionNoteModal.note.trim();
    if (!note) {
      setError('A review note is required before continuing.');
      return;
    }
    setError('');
    setManagerDecisionConfirmation({ ...managerDecisionNoteModal, note });
    setManagerDecisionNoteModal(null);
  };

  const confirmManagerDecision = async () => {
    if (!managerDecisionConfirmation) return;
    const updated = await updateApplication(
      managerDecisionConfirmation.application,
      managerDecisionConfirmation.status,
      managerDecisionConfirmation.note,
    );
    if (updated) setManagerDecisionConfirmation(null);
  };

  const openCashierNoteModal = (application, status) => {
    setError('');
    setFeedback(null);
    setCashierNoteModal({ application, status, note: '' });
  };

  const confirmCashierDecision = async () => {
    if (!cashierConfirmation) return;
    const updated = await updateApplication(
      cashierConfirmation.application,
      cashierConfirmation.status,
      cashierConfirmation.note,
    );
    if (updated) setCashierConfirmation(null);
  };

  const confirmCashierNote = (event) => {
    event.preventDefault();
    if (!cashierNoteModal) return;
    setCashierConfirmation({
      ...cashierNoteModal,
      note: cashierNoteModal.note.trim(),
    });
    setCashierNoteModal(null);
  };

  const confirmForwardApplication = async () => {
    if (!forwardConfirmation) return;
    const applicationCode = getApplicationCode(forwardConfirmation.application);
    if (!applicationCode) {
      setError('This application is missing its application code.');
      return;
    }

    setBusyCode(applicationCode);
    setError('');
    setFeedback(null);
    try {
      const isManagerForward = forwardConfirmation.action === 'forward_to_manager';
      if (isManagerForward) {
        await forwardAccountantSavingsApplicationToManager(applicationCode);
      } else {
        await forwardAccountantSavingsApplicationToDistrict(applicationCode);
      }
      setApplications((current) => current.filter(
        (item) => getApplicationCode(item) !== applicationCode,
      ));
      setFeedback({
        type: 'success',
        message: isManagerForward
          ? `${applicationCode} was forwarded to the branch manager.`
          : `${applicationCode} was forwarded to the district accountant.`,
      });
      setForwardConfirmation(null);
    } catch (requestError) {
      const destination = forwardConfirmation.action === 'forward_to_manager'
        ? 'the branch manager'
        : 'the district accountant';
      setError(requestError.message || `Unable to forward ${applicationCode} to ${destination}.`);
    } finally {
      setBusyCode('');
    }
  };

  const isPendingView = activeView === 'pending' || activeView === 'cash';
  const showActions = (
    isPendingView
      && (reviewer === 'cashier' || reviewer === 'branch_manager' || activeView === 'cash')
  ) || (
    activeView === 'online'
      && (reviewer === 'accountant' || reviewer === 'district_accountant')
  ) || (
    activeView === 'online_pending' && reviewer === 'branch_manager'
  );

  const renderActions = (application) => {
    const code = getApplicationCode(application);
    if (reviewer === 'cashier') {
      return (
        <>
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => openCashierNoteModal(application, 'received')}
            className="w-full rounded-lg bg-emerald-600 px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-white disabled:opacity-50"
          >
            Received
          </button>
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => openCashierNoteModal(application, 'not_received')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-rose-800 disabled:opacity-50"
          >
            Not received
          </button>
        </>
      );
    }
    if (reviewer === 'accountant' && activeView === 'cash') {
      const cashApprovalStatus = normalizeStatus(
        application.accountant_cash_approval_status
          || application.cash_approval_status
          || application.accountant_cash_approval?.status
          || application.cash_approval?.status,
      );
      if (cashApprovalStatus === 'approved') {
        return (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> Cash payment approved
          </span>
        );
      }
      return (
        <>
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => openCashApprovalNoteModal(application, 'approved')}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Approve
          </button>
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => openCashApprovalNoteModal(application, 'not_approved')}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Not approved
          </button>
        </>
      );
    }
    if (reviewer === 'accountant' || reviewer === 'district_accountant') {
      const accountantPaymentStatus = normalizeStatus(application.accountant_payment_status);
      const paymentStatus = normalizeStatus(
        application.payment_status || application.application_status || application.status,
      );
      const districtPaymentStatus = normalizeStatus(
        application.district_payment_status || application.district_accountant_payment_status,
      );
      const currentStatus = reviewer === 'district_accountant'
        ? districtPaymentStatus || accountantPaymentStatus || paymentStatus || 'pending'
        : accountantPaymentStatus || paymentStatus || 'pending';
      const reviewed = currentStatus === 'credited' || currentStatus === 'not_credited';
      const canForwardToManager = reviewer === 'accountant'
        && activeView === 'online'
        && (
          currentStatus === 'credited'
          || currentStatus === 'district_credited'
          || paymentStatus === 'credited'
          || paymentStatus === 'district_credited'
          || districtPaymentStatus === 'credited'
        );
      if (canForwardToManager) {
        return (
          <button
            type="button"
            disabled={busyCode === code}
            onClick={() => {
              setError('');
              setFeedback(null);
              setForwardConfirmation({ application, action: 'forward_to_manager' });
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Send className="h-3 w-3" /> Forward to Branch Manager
          </button>
        );
      }
      return (
        <>
          {reviewed ? (
            <span className={`rounded-lg px-3 py-2 text-xs font-bold ${
              currentStatus === 'credited' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}>
              {currentStatus === 'credited' ? 'Marked as credited' : 'Marked as not credited'}
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={busyCode === code}
                onClick={() => openPaymentNoteModal(application, 'credited')}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                Mark credited
              </button>
              <button
                type="button"
                disabled={busyCode === code}
                onClick={() => openPaymentNoteModal(application, 'not_credited')}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
              >
                Not credited
              </button>
            </>
          )}
          {reviewer === 'accountant' && activeView === 'online' && !reviewed && (
            <button
              type="button"
              disabled={busyCode === code}
              onClick={() => {
                setError('');
                setFeedback(null);
                setForwardConfirmation({ application, action: 'forward_to_district' });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 disabled:opacity-50"
            >
              <Send className="h-3 w-3" /> Forward to District
            </button>
          )}
        </>
      );
    }
    return (
      <>
        <button
          type="button"
          disabled={busyCode === code}
          onClick={() => openManagerDecisionNoteModal(application, 'approved')}
          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          Approve
        </button>
        <button
          type="button"
          disabled={busyCode === code}
          onClick={() => openManagerDecisionNoteModal(application, 'rejected')}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
        >
          Reject
        </button>
      </>
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2" role="tablist" aria-label="Savings account reviews">
          {views.map((view) => (
            <button
              key={view.id}
              type="button"
              role="tab"
              aria-selected={activeView === view.id}
              onClick={() => {
                setLoading(true);
                setFeedback(null);
                setActiveView(view.id);
                if (view.id !== 'approved') setApprovedSearchQuery('');
              }}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                activeView === view.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              {view.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefreshVersion((version) => version + 1);
          }}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {['accountant', 'branch_manager'].includes(reviewer) && activeView === 'approved' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3">
          <label htmlFor="approved-savings-payment-filter" className="text-sm font-bold text-slate-600">
            Filter by payment type
          </label>
          <select
            id="approved-savings-payment-filter"
            value={approvedApplicationTypeFilter}
            onChange={(event) => {
              setLoading(true);
              setApprovedApplicationTypeFilter(event.target.value);
            }}
            className="min-w-40 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
          >
            <option value="all">All applications</option>
            <option value="cash">Cash</option>
            <option value="online">Online</option>
          </select>
          {['accountant', 'branch_manager'].includes(reviewer) && (
            <label htmlFor="approved-savings-search" className="relative block w-full sm:ml-auto sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="approved-savings-search"
                type="search"
                value={approvedSearchQuery}
                onChange={(event) => setApprovedSearchQuery(event.target.value)}
                placeholder="Search member code, name, phone, application code"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
          )}
        </div>
      )}

      {error && !forwardConfirmation && !paymentNoteModal && !cashierNoteModal && !cashierConfirmation
        && !cashApprovalNoteModal && !cashApprovalConfirmation
        && !managerDecisionNoteModal && !managerDecisionConfirmation && !districtPaymentConfirmation && (
        <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {cashierNoteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            noValidate
            onSubmit={confirmCashierNote}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-black text-slate-900">Add cash receipt note</h2>
              <p className="mt-1 text-sm text-slate-600">
                Add an optional note for {getApplicationCode(cashierNoteModal.application)}.
              </p>
            </div>
            <label className="block text-sm font-bold text-slate-700">
              Note (Optional)
              <textarea
                autoFocus
                rows={4}
                maxLength={1000}
                value={cashierNoteModal.note}
                onChange={(event) => setCashierNoteModal((current) => ({ ...current, note: event.target.value }))}
                placeholder="Enter cash receipt note"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCashierNoteModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white ${
                  cashierNoteModal.status === 'received' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
      {cashierConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-receipt-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="cashier-receipt-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm cash {cashierConfirmation.status === 'received' ? 'received' : 'not received'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Application <span className="font-bold text-slate-900">
                  {getApplicationCode(cashierConfirmation.application)}
                </span> will be marked as {cashierConfirmation.status.replace(/_/g, ' ')}.
                Do you want to continue?
              </p>
              {cashierConfirmation.note && (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <span className="font-semibold">Note: </span>{cashierConfirmation.note}
                </p>
              )}
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setCashierNoteModal(cashierConfirmation);
                  setCashierConfirmation(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={confirmCashierDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  cashierConfirmation.status === 'received' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyCode ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
      {cashApprovalNoteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            noValidate
            onSubmit={continueCashApprovalNote}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Add a cash payment review note
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Enter a note before {cashApprovalNoteModal.status === 'approved' ? 'approving' : 'rejecting'} application{' '}
                <span className="font-bold text-slate-900">
                  {getApplicationCode(cashApprovalNoteModal.application)}
                </span>.
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <label className="block text-sm font-bold text-slate-700">
              Review note (required)
              <textarea
                autoFocus
                required
                rows={4}
                maxLength={1000}
                value={cashApprovalNoteModal.note}
                onChange={(event) => {
                  setError('');
                  setCashApprovalNoteModal((current) => ({ ...current, note: event.target.value }));
                }}
                placeholder="Enter the reason for this decision"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setCashApprovalNoteModal(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCode !== '' || !cashApprovalNoteModal.note.trim()}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  cashApprovalNoteModal.status === 'approved' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
      {cashApprovalConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-approval-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="cash-approval-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm cash payment {cashApprovalConfirmation.status === 'approved' ? 'approval' : 'rejection'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Application <span className="font-bold text-slate-900">
                  {getApplicationCode(cashApprovalConfirmation.application)}
                </span> will be marked {cashApprovalConfirmation.status === 'approved' ? 'approved' : 'not approved'}.
                Confirm to submit this decision.
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span className="font-semibold">Review note: </span>{cashApprovalConfirmation.note}
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setCashApprovalNoteModal(cashApprovalConfirmation);
                  setCashApprovalConfirmation(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Back to note
              </button>
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={confirmCashApprovalDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  cashApprovalConfirmation.status === 'approved' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyCode ? 'Submitting...' : 'Confirm and submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {managerDecisionNoteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            noValidate
            onSubmit={continueManagerDecisionNote}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Add a review note
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Enter a note before {managerDecisionNoteModal.status === 'approved' ? 'approving' : 'rejecting'} application{' '}
                <span className="font-bold text-slate-900">
                  {getApplicationCode(managerDecisionNoteModal.application)}
                </span>.
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <label className="block text-sm font-bold text-slate-700">
              Review note (required)
              <textarea
                autoFocus
                required
                rows={4}
                maxLength={1000}
                value={managerDecisionNoteModal.note}
                onChange={(event) => {
                  setError('');
                  setManagerDecisionNoteModal((current) => ({ ...current, note: event.target.value }));
                }}
                placeholder="Enter the reason for this decision"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setManagerDecisionNoteModal(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCode !== '' || !managerDecisionNoteModal.note.trim()}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  managerDecisionNoteModal.status === 'approved' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
      {managerDecisionConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manager-savings-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="manager-savings-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm savings application {managerDecisionConfirmation.status === 'approved' ? 'approval' : 'rejection'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Application <span className="font-bold text-slate-900">
                  {getApplicationCode(managerDecisionConfirmation.application)}
                </span> will be marked {managerDecisionConfirmation.status}.
                Confirm to submit this decision.
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span className="font-semibold">Review note: </span>{managerDecisionConfirmation.note}
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setManagerDecisionNoteModal(managerDecisionConfirmation);
                  setManagerDecisionConfirmation(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Back to note
              </button>
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={confirmManagerDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  managerDecisionConfirmation.status === 'approved' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyCode ? 'Submitting...' : 'Confirm and submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {paymentNoteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            noValidate
            onSubmit={confirmPaymentNote}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {paymentNoteModal.status === 'credited'
                  ? 'Mark payment as credited'
                  : 'Mark payment as not credited'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Add a review note for {getApplicationCode(paymentNoteModal.application)}.
                {(paymentNoteModal.status === 'not_credited' || reviewer === 'district_accountant') && (
                  <span className="font-semibold text-rose-700"> Required.</span>
                )}
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <textarea
              autoFocus
              rows={4}
              value={paymentNoteModal.note}
              onChange={(event) => {
                setError('');
                setPaymentNoteModal((current) => ({ ...current, note: event.target.value }));
              }}
              required={paymentNoteModal.status === 'not_credited' || reviewer === 'district_accountant'}
              placeholder={reviewer === 'district_accountant' ? 'Enter a required review note' : 'Enter verification note'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => setPaymentNoteModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCode !== '' || (
                  reviewer === 'district_accountant' && !paymentNoteModal.note.trim()
                )}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  paymentNoteModal.status === 'not_credited' ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {busyCode ? 'Saving...' : reviewer === 'district_accountant' ? 'Continue' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
      {districtPaymentConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="district-payment-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="district-payment-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm payment {districtPaymentConfirmation.status === 'credited' ? 'credit' : 'rejection'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Application <span className="font-bold text-slate-900">
                  {getApplicationCode(districtPaymentConfirmation.application)}
                </span> will be marked {districtPaymentConfirmation.status.replace(/_/g, ' ')}.
                Confirm to submit this decision.
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span className="font-semibold">Review note: </span>{districtPaymentConfirmation.note}
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => {
                  setPaymentNoteModal(districtPaymentConfirmation);
                  setDistrictPaymentConfirmation(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Back to note
              </button>
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={confirmDistrictPaymentDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  districtPaymentConfirmation.status === 'credited' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyCode ? 'Submitting...' : 'Confirm and submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {feedback && (
        <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback.message}
        </div>
      )}

      <div className={`rounded-3xl border border-slate-200 bg-white shadow-sm ${
        showCompactView ? 'overflow-hidden' : 'overflow-x-auto'
      }`}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading savings account applications...
          </div>
        ) : visibleApplications.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {['accountant', 'branch_manager'].includes(reviewer)
              && activeView === 'approved'
              && approvedSearchQuery.trim()
              ? 'No approved savings applications match your search.'
              : 'No savings account applications are available in this view.'}
          </div>
        ) : showCompactView ? (
          <>
            <div className="space-y-3 p-3 xl:hidden">
              {visibleApplications.map((application, index) => {
                const code = getApplicationCode(application) || `application-${index}`;
                return (
                  <article key={code} className="space-y-4 rounded-2xl border border-slate-200 p-4">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {cashierSummaryFields.map((field) => (
                        <div key={field.id} className="min-w-0">
                          <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            {field.label}
                          </dt>
                          <dd className="mt-1 break-words text-sm text-slate-800">
                            {hasColumnValue(getCashierSummaryValue(flattenedVisibleApplications[index], field))
                              ? formatCashierSummaryValue(
                                getCashierSummaryValue(flattenedVisibleApplications[index], field),
                                field,
                              )
                              : ''}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <button
                      type="button"
                      onClick={() => setDetailsApplication(application)}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                    </button>
                    {showActions && (
                      <div className="flex flex-wrap justify-center gap-2">{renderActions(application)}</div>
                    )}
                  </article>
                );
              })}
            </div>
            <div className="hidden xl:block">
              <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
                <colgroup>
                  {cashierSummaryFields.map((field) => (
                    <col key={field.id} style={{ width: `${80 / Math.max(cashierSummaryFields.length, 1)}%` }} />
                  ))}
                  <col style={{ width: '20%' }} />
                </colgroup>
                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    {cashierSummaryFields.map((field) => (
                      <th key={field.id} className="border-b border-r border-slate-200 px-3 py-3">
                        {field.label}
                      </th>
                    ))}
                    <th className="border-b border-slate-200 px-3 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleApplications.map((application, index) => {
                    const code = getApplicationCode(application) || `application-${index}`;
                    return (
                      <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        {cashierSummaryFields.map((field) => {
                          const value = getCashierSummaryValue(flattenedVisibleApplications[index], field);
                          const cellValue = hasColumnValue(value) ? formatCashierSummaryValue(value, field) : '';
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
                        <td className="border-b border-slate-200 px-2 py-3 align-middle">
                          <div className="mx-auto w-full max-w-[240px] space-y-2">
                            <button
                              type="button"
                              onClick={() => setDetailsApplication(application)}
                              className="inline-flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                            </button>
                            {showActions && (
                              <div className="flex flex-wrap justify-center gap-2">{renderActions(application)}</div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
            <table className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  {columns.map((column) => (
                    <th key={column} className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">
                      {formatColumnLabel(column)}
                    </th>
                  ))}
                  {showActions && (
                    <th className="whitespace-nowrap border-b border-slate-200 bg-slate-100 px-4 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {visibleApplications.map((application, index) => {
                  const code = getApplicationCode(application) || `application-${index}`;
                  return (
                    <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                      {columns.map((column) => {
                        const value = flattenedVisibleApplications[index][column];
                        const cellValue = formatCellValue(value, column);
                        const url = typeof value === 'string'
                          && (column.endsWith('_url') || /^https?:\/\//i.test(value))
                          ? resolveMemberRegistrationQrUrl(value)
                          : '';
                        return (
                          <td key={column} className="max-w-64 border-b border-r border-slate-200 px-4 py-2 text-slate-700">
                            <div className="max-w-64 truncate" title={cellValue}>
                              {url ? (
                                <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 underline">
                                  {column === 'payment_screenshot_url' ? 'View receipt' : cellValue}
                                </a>
                              ) : cellValue}
                            </div>
                          </td>
                        );
                      })}
                      {showActions && (
                        <td className="border-b border-slate-200 px-4 py-2 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            {renderActions(application)}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
        )}
      </div>
      {showCompactView && detailsApplication && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cashier-savings-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Savings application details</p>
                <h2 id="cashier-savings-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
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
              {cashierDetailSections.length > 0 ? (
                <div className="space-y-5">
                  {cashierDetailSections.map(([section, fields]) => (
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
                                  fallbackCreatedAt={detailsApplication.created_at
                                    || detailsApplication.created_on
                                    || detailsApplication.submitted_at}
                                />
                              </div>
                            );
                          }
                          const displayValue = formatDetailValue(value, key);
                          const normalizedKey = key.toLowerCase().replace(/[_-]/g, '');
                          const isPaymentProofUrl = [
                            'paymentproofurl',
                            'paymentscreenshoturl',
                            'paymentproofscreenshoturl',
                            'openingdepositproofurl',
                            'proofurl',
                          ].includes(normalizedKey);
                          const isUrl = typeof value === 'string'
                            && (key.endsWith('_url') || /^https?:\/\//i.test(value));
                          const url = isUrl ? resolveMemberRegistrationQrUrl(value) : '';
                          return (
                            <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                {formatColumnLabel(key)}
                              </dt>
                              <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                                {isPaymentProofUrl
                                  ? url ? (
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="font-semibold text-teal-700 underline"
                                    >
                                      View
                                    </a>
                                  ) : 'Unavailable'
                                  : url ? (
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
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
              ) : (
                <p className="text-sm text-slate-500">No populated details are available for this application.</p>
              )}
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
      {forwardConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="savings-forward-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="savings-forward-confirmation-title" className="text-lg font-black text-slate-900">
                Forward application to {forwardConfirmation.action === 'forward_to_manager' ? 'branch manager' : 'district accountant'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Application <span className="font-bold text-slate-900">{getApplicationCode(forwardConfirmation.application)}</span> will be sent for review. Do you want to continue?
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={() => setForwardConfirmation(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyCode !== ''}
                onClick={confirmForwardApplication}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {busyCode
                  ? 'Forwarding...'
                  : `Forward to ${forwardConfirmation.action === 'forward_to_manager' ? 'Branch Manager' : 'District'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
