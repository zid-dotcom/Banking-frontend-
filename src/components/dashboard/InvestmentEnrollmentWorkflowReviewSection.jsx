import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Loader2, RefreshCw, Search, Send, X } from 'lucide-react';
import {
  decideBranchManagerOnlineInvestmentEnrollment,
  decideBranchManagerInvestmentEnrollment,
  getAccountantApprovedInvestmentEnrollments,
  getAccountantPendingInvestmentEnrollments,
  getAccountantPendingOnlineInvestmentEnrollments,
  getBranchManagerApprovedInvestmentEnrollments,
  getBranchManagerPendingInvestmentEnrollments,
  getBranchManagerPendingOnlineInvestmentEnrollments,
  getCashierPendingInvestmentEnrollments,
  getDistrictAccountantPendingOnlineInvestmentEnrollments,
  forwardAccountantInvestmentEnrollmentToDistrict,
  forwardAccountantInvestmentEnrollmentToManager,
  updateAccountantInvestmentOnlinePayment,
  updateAccountantInvestmentCashApproval,
  updateCashierInvestmentCashReceipt,
  updateDistrictAccountantInvestmentOnlinePayment,
} from '../../services/investmentEnrollmentApiService';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const SUMMARY_FIELDS = [
  { id: 'application_code', label: 'Application Code', keys: ['application_code', 'enrollment_code', 'code'] },
  { id: 'member_code', label: 'Member Code', keys: ['member_code', 'user_code', 'member.member_code', 'user.member_code'] },
  { id: 'member_name', label: 'Member Name', keys: ['member_name', 'full_name', 'name', 'member.full_name', 'member.name'] },
  { id: 'scheme_code', label: 'Scheme Code', keys: ['scheme_code', 'scheme.scheme_code', 'scheme.code'] },
  { id: 'scheme_name', label: 'Investment Scheme', keys: ['scheme_name', 'scheme.name', 'product_name'] },
  { id: 'payment_frequency', label: 'Frequency', keys: ['payment_frequency', 'frequency'] },
  { id: 'deposit_amount', label: 'Amount', keys: ['contribution_amount', 'installment_amount', 'deposit_amount', 'amount'] },
  { id: 'payment_transaction_id', label: 'Transaction ID', keys: ['payment_transaction_id', 'transaction_id', 'transaction_reference'] },
  { id: 'payment_status', label: 'Status', keys: ['accountant_payment_status', 'district_payment_status', 'payment_status', 'application_status', 'status'] },
  { id: 'created_at', label: 'Created At', keys: ['created_at', 'submitted_at', 'created_on'] },
];

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getOnlinePaymentStatus(record, reviewer) {
  return normalizeStatus(reviewer === 'district_accountant'
    ? record?.district_payment_status
      || record?.district_accountant_payment_status
      || record?.payment_status
      || record?.status
    : record?.accountant_payment_status
      || record?.online_payment_status
      || record?.payment_status
      || record?.status);
}

function hasOnlinePaymentCreditedAudit(record) {
  const audit = record?.workflow_audit || record?.workflowAudit;
  return Array.isArray(audit) && audit.some((entry) => (
    ['online_accountant', 'district_accountant'].includes(normalizeStatus(entry?.stage))
    && normalizeStatus(entry?.decision) === 'credited'
  ));
}

function shouldForwardOnlineApplicationToManager(record) {
  return hasOnlinePaymentCreditedAudit(record)
    || ['credited', 'district_credited'].includes(getOnlinePaymentStatus(record, 'accountant'));
}

function getStatusBadgeClass(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized.includes('pending') || normalized.includes('reject') || normalized.includes('not_received')) {
    return 'bg-rose-50 text-rose-700 border border-rose-200';
  }
  if (normalized.includes('approved') || normalized.includes('received') || normalized.includes('active')) {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  return 'bg-teal-50 text-teal-800 border border-teal-200';
}

function hasColumnValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasColumnValue);
  if (typeof value === 'object') return Object.values(value).some(hasColumnValue);
  return true;
}

function extractEnrollments(response) {
  if (Array.isArray(response)) return response;
  const list = response?.enrollments
    || response?.pending_enrollments
    || response?.pending_online
    || response?.pending_online_approvals
    || response?.online_enrollments
    || response?.approved_enrollments
    || response?.investment_enrollments
    || response?.applications
    || response?.items
    || response?.results
    || response?.data?.enrollments
    || response?.data?.pending_enrollments
    || response?.data?.pending_online
    || response?.data?.pending_online_approvals
    || response?.data?.online_enrollments
    || response?.data?.approved_enrollments
    || response?.data?.investment_enrollments
    || response?.data?.applications
    || response?.data?.items
    || response?.data?.results
    || response?.data;
  return Array.isArray(list) ? list : [];
}

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function getFieldValue(record, keys) {
  for (const key of keys) {
    const value = getNestedValue(record, key);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function getApplicationCode(record) {
  return String(
    record?.application_code
    || record?.enrollment_code
    || record?.code
    || record?.id
    || '',
  );
}

function formatCellValue(value, id) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (id === 'deposit_amount' && Number.isFinite(Number(value))) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(value));
  }
  if ((id.endsWith('_at') || id.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function formatPaymentAmount(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function getPaymentReceiver(payment) {
  const receiver = payment?.received_by || payment?.receivedBy || payment?.paid_by || payment?.paidBy;
  if (typeof receiver === 'string') return receiver;
  if (!receiver || typeof receiver !== 'object') return '';
  return [
    receiver.name || receiver.full_name,
    receiver.staff_code || receiver.staffCode,
    receiver.role || receiver.role_name,
  ].filter(Boolean).join(' · ');
}

function formatLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function isPaymentProofField(key) {
  return /(^|\.)(payment_proof|payment_proof_url|payment_screenshot_url|receipt_url)$/i.test(key);
}

function flattenRecord(record, prefix = '', out = {}) {
  Object.entries(record || {}).forEach(([key, value]) => {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenRecord(value, nextKey, out);
    } else {
      out[nextKey] = value;
    }
  });
  return out;
}

function getWorkflowAuditValue(record, reviewer) {
  const audit = record?.workflow_audit || record?.workflowAudit;
  const hasAuditEntries = Array.isArray(audit)
    ? audit.length > 0
    : Boolean(audit && (typeof audit !== 'object' || Object.keys(audit).length > 0));
  if (hasAuditEntries || reviewer !== 'cashier') return audit;

  const submittedBy = record?.submitted_by || record?.submittedBy;
  if (!submittedBy) return audit;
  return [{
    stage: 'submission',
    decision: 'submitted',
    reviewed_by: submittedBy,
    reviewed_at: record.created_at || record.created_on || record.submitted_at,
  }];
}

export default function InvestmentEnrollmentWorkflowReviewSection({ reviewer = 'cashier' }) {
  const isAccountant = reviewer === 'accountant';
  const isDistrictAccountant = reviewer === 'district_accountant';
  const isManager = reviewer === 'branch_manager';
  const [activeView, setActiveView] = useState(
    reviewer === 'district_accountant' ? 'online' : 'pending',
  );
  const isAccountantOnlineView = isAccountant && activeView === 'online';
  const isOnlineApprovalTable = isAccountantOnlineView
    || isDistrictAccountant
    || (isManager && activeView === 'online_pending');
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [search, setSearch] = useState('');
  const [busyCode, setBusyCode] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [noteModal, setNoteModal] = useState(null);
  const [confirmationModal, setConfirmationModal] = useState(null);
  const [forwardConfirmation, setForwardConfirmation] = useState(null);
  const [noteText, setNoteText] = useState('');
  const loadRequestId = useRef(0);
  const selectedRecordWorkflowAudit = selectedRecord
    ? getWorkflowAuditValue(selectedRecord, reviewer)
    : null;

  const loadEnrollments = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    setError('');
    try {
      let response;
      if (reviewer === 'cashier') {
        response = await getCashierPendingInvestmentEnrollments();
      } else if (isDistrictAccountant) {
        response = await getDistrictAccountantPendingOnlineInvestmentEnrollments();
      } else if (isAccountant && activeView === 'approved') {
        response = await getAccountantApprovedInvestmentEnrollments();
      } else if (isAccountant && activeView === 'online') {
        response = await getAccountantPendingOnlineInvestmentEnrollments();
      } else if (isAccountant) {
        response = await getAccountantPendingInvestmentEnrollments();
      } else if (isManager && activeView === 'approved') {
        response = await getBranchManagerApprovedInvestmentEnrollments();
      } else if (isManager && activeView === 'online_pending') {
        response = await getBranchManagerPendingOnlineInvestmentEnrollments();
      } else {
        response = await getBranchManagerPendingInvestmentEnrollments();
      }
      if (requestId !== loadRequestId.current) return;
      setEnrollments(extractEnrollments(response));
    } catch (requestError) {
      if (requestId === loadRequestId.current) {
        setError(requestError.message || 'Unable to load investment enrollments.');
      }
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [activeView, isAccountant, isDistrictAccountant, isManager, reviewer]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const filteredEnrollments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return enrollments;
    return enrollments.filter((record) =>
      SUMMARY_FIELDS.some((field) =>
        String(getFieldValue(record, field.keys) ?? '').toLowerCase().includes(query),
      ),
    );
  }, [enrollments, search]);

  const handleAction = async (applicationCode, status, note = '') => {
    setBusyCode(applicationCode);
    setFeedback(null);
    try {
      if (reviewer === 'cashier') {
        await updateCashierInvestmentCashReceipt(applicationCode, status, note);
      } else if (reviewer === 'accountant' && activeView === 'online') {
        await updateAccountantInvestmentOnlinePayment(applicationCode, status, note);
      } else if (reviewer === 'accountant') {
        await updateAccountantInvestmentCashApproval(applicationCode, status, note);
      } else if (isDistrictAccountant) {
        await updateDistrictAccountantInvestmentOnlinePayment(applicationCode, status, note);
      } else if (isManager && activeView === 'online_pending') {
        await decideBranchManagerOnlineInvestmentEnrollment(applicationCode, status, note);
      } else {
        await decideBranchManagerInvestmentEnrollment(applicationCode, status, note);
      }
      setFeedback({
        type: 'success',
        message: `Application ${applicationCode} updated (${status.replace(/_/g, ' ')}).`,
      });
      setNoteModal(null);
      setConfirmationModal(null);
      setNoteText('');
      if (isAccountant && activeView === 'online') {
        setEnrollments((current) => current.map((record) => (
          getApplicationCode(record) === applicationCode
            ? {
                ...record,
                payment_status: status,
                accountant_payment_status: status,
                ...(note.trim() ? { payment_note: note.trim() } : {}),
              }
            : record
        )));
      } else {
        await loadEnrollments();
      }
    } catch (requestError) {
      setFeedback({
        type: 'error',
        message: requestError.message || 'Unable to update investment enrollment.',
      });
    } finally {
      setBusyCode('');
    }
  };

  const visibleSummaryFields = useMemo(() => {
    const summaryFields = isAccountantOnlineView
      ? SUMMARY_FIELDS.filter((field) => field.id !== 'payment_transaction_id')
      : SUMMARY_FIELDS;
    if (enrollments.length === 0) return summaryFields;
    const populated = summaryFields.filter((field) =>
      enrollments.some((record) => hasColumnValue(getFieldValue(record, field.keys))),
    );
    return populated.length > 0 ? populated : summaryFields;
  }, [enrollments, isAccountantOnlineView]);

  const showActionButtons = !((isManager || isAccountant) && activeView === 'approved');

  const openActionNote = (code, status) => {
    setNoteModal({ code, status });
    setConfirmationModal(null);
    setNoteText('');
  };

  const confirmForward = async () => {
    if (!forwardConfirmation) return;
    const { code, destination } = forwardConfirmation;
    setBusyCode(code);
    setFeedback(null);
    try {
      if (destination === 'district') {
        await forwardAccountantInvestmentEnrollmentToDistrict(code);
      } else {
        await forwardAccountantInvestmentEnrollmentToManager(code);
      }
      setEnrollments((current) => current.filter((record) => getApplicationCode(record) !== code));
      setFeedback({
        type: 'success',
        message: `Application ${code} forwarded to ${destination === 'district' ? 'District Accountant' : 'Branch Manager'}.`,
      });
      setForwardConfirmation(null);
    } catch (requestError) {
      setFeedback({
        type: 'error',
        message: requestError.message || `Unable to forward application ${code}.`,
      });
      setForwardConfirmation(null);
    } finally {
      setBusyCode('');
    }
  };

  const openActionConfirmation = (code, status) => {
    if (status === 'approved' || status === 'rejected') {
      openActionNote(code, status);
      return;
    }
    setConfirmationModal({ code, status, note: '' });
  };

  const renderActionButtons = (code, isBusy, record) => {
    if (!showActionButtons) return null;

    if (reviewer === 'cashier') {
      return (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => openActionNote(code, 'received')}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Cash Received
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => openActionNote(code, 'not_received')}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            Not Received
          </button>
        </>
      );
    }

    if (isAccountantOnlineView) {
      const currentStatus = getOnlinePaymentStatus(record, reviewer);
      const shouldForward = shouldForwardOnlineApplicationToManager(record);
      const isRejected = ['not_credited', 'rejected'].includes(currentStatus);
      return shouldForward ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setForwardConfirmation({ code, destination: 'manager' })}
          className="col-span-2 min-w-0 w-full max-w-full whitespace-normal break-words rounded-lg bg-teal-700 px-2 py-1.5 text-center text-xs font-bold leading-tight text-white disabled:opacity-50"
        >
          Forward to Branch Manager
        </button>
      ) : isRejected ? (
        <span className="col-span-2 rounded-lg bg-rose-50 px-3 py-1.5 text-center text-xs font-bold text-rose-800">
          Payment not credited
        </span>
      ) : (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => openActionNote(code, 'credited')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Approve
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => openActionNote(code, 'not_credited')}
            className="w-full rounded-lg bg-rose-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            Reject
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setForwardConfirmation({ code, destination: 'district' })}
            className="col-span-2 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-xs font-bold text-teal-900 disabled:opacity-50"
          >
            <Send className="h-3 w-3" /> Forward to District
          </button>
        </>
      );
    }

    if (isDistrictAccountant) {
      const currentStatus = getOnlinePaymentStatus(record, reviewer);
      const isCredited = ['credited', 'district_credited'].includes(currentStatus);
      const isReviewed = isCredited || ['not_credited', 'rejected'].includes(currentStatus);
      return (
        <>
          {isReviewed ? (
            <span className={`col-span-2 rounded-lg px-2 py-1.5 text-center text-xs font-bold ${
              isCredited ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}>
              {isCredited ? 'Payment credited' : 'Payment not credited'}
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => openActionNote(code, 'credited')}
                className={isOnlineApprovalTable
                  ? 'w-full min-w-0 whitespace-normal break-words rounded-lg bg-emerald-600 px-1 py-1.5 text-center text-xs font-bold leading-tight text-white hover:bg-emerald-700 disabled:opacity-50'
                  : 'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50'}
              >
                Mark Credited
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => openActionNote(code, 'not_credited')}
                className={isOnlineApprovalTable
                  ? 'w-full min-w-0 whitespace-normal break-words rounded-lg bg-rose-600 px-1 py-1.5 text-center text-xs font-bold leading-tight text-white hover:bg-rose-700 disabled:opacity-50'
                  : 'rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50'}
              >
                Not Credited
              </button>
            </>
          )}
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => openActionConfirmation(code, 'approved')}
          className={isOnlineApprovalTable
            ? 'w-full min-w-0 whitespace-normal break-words rounded-lg bg-emerald-600 px-1 py-1.5 text-center text-xs font-bold leading-tight text-white hover:bg-emerald-700 disabled:opacity-50'
            : 'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50'}
        >
          {isBusy ? 'Saving...' : 'Approve'}
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => openActionConfirmation(code, 'rejected')}
          className={isOnlineApprovalTable
            ? 'w-full min-w-0 whitespace-normal break-words rounded-lg bg-rose-600 px-1 py-1.5 text-center text-xs font-bold leading-tight text-white hover:bg-rose-700 disabled:opacity-50'
            : 'rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50'}
        >
          Reject
        </button>
      </>
    );
  };

  return (
    <div className="space-y-4">
      {(isManager || isAccountant) && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2" role="tablist">
          {(isManager
            ? [
                { id: 'pending', label: 'Pending Cash Verification' },
                { id: 'online_pending', label: 'Pending Online Verification' },
                { id: 'approved', label: 'Approved Enrollments' },
              ]
            : [
                { id: 'pending', label: 'Pending Cash Verification' },
                { id: 'online', label: 'Pending Online Verification' },
                { id: 'approved', label: 'Approved Enrollments' },
              ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeView === tab.id}
              onClick={() => {
                if (activeView !== tab.id) {
                  loadRequestId.current += 1;
                  setEnrollments([]);
                  setActiveView(tab.id);
                }
              }}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                activeView === tab.id
                  ? 'bg-[#00b4a7] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {feedback.message}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> {error}</span>
          <button type="button" onClick={loadEnrollments} className="font-bold underline">Retry</button>
        </div>
      )}

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by application code, member, or scheme..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
          />
        </div>
        <button
          type="button"
          onClick={loadEnrollments}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="py-14 text-center text-sm text-slate-500">
            <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-teal-600" /> Loading investment enrollments...
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            No investment enrollments found.
          </div>
        ) : (
          <>
            {/* Mobile / Tablet card list */}
            <div className="divide-y divide-slate-200 xl:hidden">
              {filteredEnrollments.map((record, index) => {
                const code = getApplicationCode(record) || `row-${index}`;
                const isBusy = busyCode === code;
                return (
                  <article key={code} className="space-y-3 p-4 sm:p-5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {visibleSummaryFields.map((field) => {
                        const raw = getFieldValue(record, field.keys);
                        const formatted = formatCellValue(raw, field.id);
                        return (
                          <div key={field.id} className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{field.label}</p>
                            <p className={`mt-0.5 text-sm font-semibold text-slate-800 ${field.id === 'application_code' ? 'font-mono text-xs' : ''} ${field.id === 'payment_frequency' || field.id === 'payment_status' ? 'capitalize' : ''}`}>
                              {formatted.replace(/_/g, ' ')}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(record)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> View Details
                      </button>
                      {renderActionButtons(code, isBusy, record)}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop bordered table matching Savings Account Application */}
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full min-w-full border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    {visibleSummaryFields.map((field) => (
                      <th key={field.id} className="whitespace-nowrap border-b border-r border-slate-200 px-3.5 py-3">
                        {field.label}
                      </th>
                    ))}
                    <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEnrollments.map((record, index) => {
                    const code = getApplicationCode(record) || `row-${index}`;
                    const isBusy = busyCode === code;
                    return (
                      <tr key={code} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        {visibleSummaryFields.map((field) => {
                          const raw = getFieldValue(record, field.keys);
                          const formatted = formatCellValue(raw, field.id);
                          const display = field.id === 'payment_status' || field.id === 'payment_frequency'
                            ? formatted.replace(/_/g, ' ')
                            : formatted;
                          return (
                            <td
                              key={field.id}
                              className={`whitespace-nowrap border-b border-r border-slate-200 px-3.5 py-3 text-slate-700 ${
                                field.id === 'application_code' ? 'font-mono text-xs font-bold text-slate-900' : ''
                              } ${field.id === 'payment_frequency' ? 'capitalize' : ''}`}
                              title={display}
                            >
                              {field.id === 'payment_status' ? (
                                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${getStatusBadgeClass(raw)}`}>
                                  {display}
                                </span>
                              ) : display}
                            </td>
                          );
                        })}
                        <td className="whitespace-nowrap border-b border-slate-200 px-3 py-3 align-middle">
                          <div className="mx-auto w-full max-w-[240px] space-y-2">
                            <button
                              type="button"
                              onClick={() => setSelectedRecord(record)}
                              className="inline-flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-center text-[11px] font-bold leading-tight text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0" /> View Details
                            </button>
                            {showActionButtons && (
                              <div className={isAccountantOnlineView
                                ? 'grid grid-cols-2 gap-2'
                                : 'flex flex-wrap justify-center gap-2'}>
                                {renderActionButtons(code, isBusy, record)}
                              </div>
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
        )}
      </section>

      {selectedRecord && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-enrollment-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Investment Enrollment</p>
                <h3 id="investment-enrollment-details-title" className="break-all text-lg font-black text-slate-900">
                  {getApplicationCode(selectedRecord)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close investment enrollment details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              <dl className="grid gap-3 sm:grid-cols-2">
                {Object.entries(flattenRecord(selectedRecord))
                  .filter(([key, val]) => !key.startsWith('workflow_audit') && val !== null && val !== undefined && val !== '')
                  .map(([key, val]) => {
                    const paymentProofUrl = isPaymentProofField(key) && typeof val === 'string'
                      ? resolveMemberRegistrationQrUrl(val)
                      : '';
                    return (
                      <div key={key} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <dt className="text-[11px] font-bold uppercase text-slate-400">{formatLabel(key)}</dt>
                        <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
                          {key === 'payments' && Array.isArray(val) ? (
                            val.length > 0 ? (
                              <div className="space-y-2">
                                {val.map((payment, index) => (
                                  <div
                                    key={payment?.id || payment?.installment_number || index}
                                    className="rounded-lg border border-slate-200 bg-white p-3"
                                  >
                                    <p className="font-bold text-slate-900">
                                      Installment {payment?.installment_number || index + 1}
                                    </p>
                                    <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                                      <div>
                                        <dt className="font-semibold text-slate-500">Amount</dt>
                                        <dd className="mt-0.5 text-slate-800">{formatPaymentAmount(payment?.amount)}</dd>
                                      </div>
                                      <div>
                                        <dt className="font-semibold text-slate-500">Paid At</dt>
                                        <dd className="mt-0.5 text-slate-800">
                                          {formatCellValue(payment?.paid_at || payment?.paidAt, 'paid_at')}
                                        </dd>
                                      </div>
                                      {getPaymentReceiver(payment) && (
                                        <div className="sm:col-span-2">
                                          <dt className="font-semibold text-slate-500">Received By</dt>
                                          <dd className="mt-0.5 text-slate-800">{getPaymentReceiver(payment)}</dd>
                                        </div>
                                      )}
                                    </dl>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-500">No payments recorded</span>
                            )
                          ) : isPaymentProofField(key) ? (
                            paymentProofUrl ? (
                              <a
                                href={paymentProofUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-teal-700 underline"
                              >
                                View
                              </a>
                            ) : (
                              <span className="text-slate-500">Unavailable</span>
                            )
                          ) : formatCellValue(val, key)}
                        </dd>
                      </div>
                    );
                  })}
              </dl>

              {isAccountantOnlineView && shouldForwardOnlineApplicationToManager(selectedRecord) && (
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={busyCode === getApplicationCode(selectedRecord)}
                    onClick={() => {
                      setSelectedRecord(null);
                      setForwardConfirmation({
                        code: getApplicationCode(selectedRecord),
                        destination: 'manager',
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" /> Forward to Branch Manager
                  </button>
                </div>
              )}
              {isAccountantOnlineView
                && !shouldForwardOnlineApplicationToManager(selectedRecord)
                && !['not_credited', 'rejected'].includes(getOnlinePaymentStatus(selectedRecord, reviewer)) && (
                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      disabled={busyCode === getApplicationCode(selectedRecord)}
                      onClick={() => {
                        setSelectedRecord(null);
                        setForwardConfirmation({
                          code: getApplicationCode(selectedRecord),
                          destination: 'district',
                        });
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-bold text-teal-900 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" /> Forward to District
                    </button>
                  </div>
                )}

              {selectedRecordWorkflowAudit && (
                <div className="mt-5">
                  <WorkflowAuditTimeline
                    value={selectedRecordWorkflowAudit}
                    fallbackCreatedAt={selectedRecord.created_at || selectedRecord.created_on || selectedRecord.submitted_at}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {noteModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900">
              {(isAccountant && activeView === 'online') || isDistrictAccountant
                ? noteModal.status === 'credited'
                  ? 'Mark Online Payment as Credited'
                  : 'Mark Online Payment as Not Credited'
                : noteModal.status === 'received'
                ? 'Record Cash Received'
                : noteModal.status === 'not_received'
                  ? 'Report Cash Not Received'
                  : noteModal.status === 'approved'
                    ? 'Approve Investment Enrollment'
                    : 'Reject Investment Enrollment'}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {(isAccountant && activeView === 'online') || isDistrictAccountant
                ? `Review the online payment for ${noteModal.code}.${(noteModal.status === 'not_credited' || isDistrictAccountant) ? ' A note is required.' : ''}`
                : noteModal.status === 'rejected'
                ? `Add an optional rejection reason for ${noteModal.code}.`
                : noteModal.status === 'approved'
                  ? `Add an optional approval note for ${noteModal.code}.`
                  : `Add an optional note for ${noteModal.code}.`}
            </p>
            <label className="mt-3 block text-sm font-bold text-slate-700" htmlFor="investment-enrollment-action-note">
              Note {(noteModal.status === 'not_credited' || isDistrictAccountant) ? '(Required)' : '(Optional)'}
            </label>
            <textarea
              id="investment-enrollment-action-note"
              rows={3}
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              required={noteModal.status === 'not_credited' || isDistrictAccountant}
              placeholder={noteModal.status === 'rejected'
                ? 'Enter a reason for rejection...'
                : noteModal.status === 'approved'
                  ? 'Enter an approval note...'
                  : 'Enter a note...'}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setNoteModal(null);
                  setNoteText('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyCode === noteModal.code || (
                  (noteModal.status === 'not_credited' || isDistrictAccountant) && !noteText.trim()
                )}
                onClick={() => {
                  setConfirmationModal({ ...noteModal, note: noteText, noteSubmitted: true });
                  setNoteModal(null);
                }}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Submit Note
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmationModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-cash-confirmation-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 id="investment-cash-confirmation-title" className="text-lg font-black text-slate-900">
              {reviewer === 'cashier'
                ? `Confirm cash ${confirmationModal.status === 'received' ? 'received' : 'not received'}?`
                : `Confirm ${confirmationModal.status} enrollment?`}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Enrollment <span className="font-bold text-slate-900">{confirmationModal.code}</span> will be marked as{' '}
              {confirmationModal.status.replace(/_/g, ' ')}. Continue?
            </p>
            {feedback?.type === 'error' && (
              <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {feedback.message}
              </p>
            )}
            {confirmationModal.note.trim() && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                <span className="font-bold">Note: </span>{confirmationModal.note.trim()}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirmationModal.noteSubmitted) {
                    setNoteModal({
                      code: confirmationModal.code,
                      status: confirmationModal.status,
                    });
                    setNoteText(confirmationModal.note);
                  }
                  setConfirmationModal(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busyCode === confirmationModal.code}
                onClick={() => handleAction(
                  confirmationModal.code,
                  confirmationModal.status,
                  confirmationModal.note,
                )}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  ['received', 'approved', 'credited'].includes(confirmationModal.status)
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {busyCode === confirmationModal.code
                  ? 'Saving...'
                  : `Confirm ${confirmationModal.status.replace(/_/g, ' ')}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {forwardConfirmation && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="investment-forward-confirmation-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 id="investment-forward-confirmation-title" className="text-lg font-black text-slate-900">
              Forward enrollment to {forwardConfirmation.destination === 'district' ? 'District Accountant' : 'Branch Manager'}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Enrollment <span className="font-bold text-slate-900">{forwardConfirmation.code}</span> will be sent for review.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busyCode === forwardConfirmation.code}
                onClick={() => setForwardConfirmation(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyCode === forwardConfirmation.code}
                onClick={confirmForward}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {busyCode === forwardConfirmation.code ? 'Forwarding...' : 'Confirm Forward'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
