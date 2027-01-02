import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { lookupCashierSavingsAccount } from '../../services/branchCashDayApiService';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';
import {
  decideBranchManagerFdApplication,
  decideBranchManagerFdChequeApplication,
  decideBranchManagerFdOnlineApplication,
  decideBranchManagerFdSavingsTransferApplication,
  forwardAccountantFdApplicationToDistrict,
  forwardAccountantFdApplicationToManager,
  forwardAccountantFdChequeToDistrict,
  forwardAccountantFdChequeToManager,
  getBranchAccountantApprovedFdAccounts,
  getBranchManagerApprovedFdAccounts,
  getBranchManagerPendingFdChequeApplications,
  getAccountantPendingFdChequeApplications,
  getDistrictAccountantPendingFdChequeApplications,
  getAccountantPendingFdCashApplications,
  getAccountantPendingFdOnlineApplications,
  getBranchManagerPendingFdOnlineApplications,
  getDistrictAccountantPendingFdOnlineApplications,
  getPendingStaffAccountApplications,
  updateAccountantFdCashApproval,
  updateAccountantFdChequeClearance,
  updateAccountantFdOnlinePayment,
  updateCashierFdCashReceipt,
  updateDistrictAccountantFdChequeClearance,
  updateDistrictAccountantFdOnlinePayment,
} from '../../services/staffAccountApplicationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const VIEW_CONFIG = {
  cashier: [
    { id: 'cash', label: 'Pending Cash Verification' },
    { id: 'cheque', label: 'Pending Cheque Verification' },
    { id: 'savings_transfer', label: 'Pending Savings Transfer Verification' },
  ],
  accountant: [
    { id: 'cash', label: 'Pending Cash Verification' },
    { id: 'savings_transfer', label: 'Pending Savings Transfer Verification' },
    { id: 'cheque', label: 'Pending Cheque Verification' },
    { id: 'online', label: 'Pending Online Verification' },
    { id: 'approved', label: 'Approved FD/MIS Applications' },
  ],
  district_accountant: [
    { id: 'online', label: 'Online Payment Pending Reviews' },
    { id: 'cheque', label: 'Pending Cheque Verification' },
  ],
  branch_manager: [
    { id: 'cash', label: 'Pending Cash Verification' },
    { id: 'savings_transfer', label: 'Pending Savings Transfer Verification' },
    { id: 'cheque', label: 'Pending Cheque Verification' },
    { id: 'online_pending', label: 'Pending Online Verification' },
    { id: 'approved', label: 'Approved FD/MIS Applications' },
  ],
};

function getApplicationsResponse(response) {
  if (Array.isArray(response)) return response;
  return (
    response?.applications ||
    response?.approved_applications ||
    response?.approved_fd_accounts ||
    response?.approved_accounts ||
    response?.accounts ||
    response?.fd_accounts ||
    response?.pending_applications ||
    response?.items ||
    response?.results ||
    response?.data?.applications ||
    response?.data?.approved_applications ||
    response?.data?.approved_fd_accounts ||
    response?.data?.approved_accounts ||
    response?.data?.accounts ||
    response?.data?.fd_accounts ||
    response?.data?.pending_applications ||
    response?.data?.items ||
    response?.data?.results ||
    response?.data
  );
}

function normalizeStatus(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function formatStatus(value) {
  if (!value) return 'Pending Verification';
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : '—';
}

function formatDate(value) {
  if (!value) return '—';
  const raw = String(value);
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const date = new Date(hasTz || isDateOnly ? raw : `${raw}Z`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function getApplicationCode(application) {
  return application?.application_code || application?.applicationCode || application?.code || '';
}

function getApplicantName(application) {
  return (
    application?.full_name ||
    application?.member_name ||
    application?.applicant_name ||
    application?.name ||
    application?.member?.full_name ||
    application?.member?.name ||
    '—'
  );
}

function getSubmittedAt(application) {
  return (
    application?.submitted_at ||
    application?.created_at ||
    application?.application_date ||
    application?.created_on ||
    null
  );
}

function getLatestWorkflowPaymentStatus(application) {
  const audit = application?.workflow_audit || application?.workflowAudit;
  const entries = Array.isArray(audit)
    ? audit
    : audit && typeof audit === 'object'
      ? [audit, ...Object.values(audit).filter((entry) => entry && typeof entry === 'object')]
      : [];
  const paymentDecisions = entries
    .map((entry, index) => {
      if (!entry || typeof entry !== 'object') return null;
      const decision = [
        entry.payment_status,
        entry.status,
        entry.decision,
        entry.action,
      ]
        .map(normalizeStatus)
        .find((status) => [
          'credited',
          'accountant_credited',
          'district_credited',
          'not_credited',
        ].includes(status));
      if (!decision) return null;
      const timestamp = entry.reviewed_at
        || entry.reviewedAt
        || entry.created_at
        || entry.createdAt
        || entry.updated_at
        || entry.updatedAt;
      const timestampValue = timestamp ? new Date(timestamp).getTime() : Number.NaN;
      return { decision, index, timestamp: timestampValue };
    })
    .filter(Boolean);

  if (paymentDecisions.length === 0) return '';
  const timestampedDecisions = paymentDecisions.filter((entry) => Number.isFinite(entry.timestamp));
  if (timestampedDecisions.length > 0) {
    return timestampedDecisions.reduce((latest, entry) => (
      entry.timestamp > latest.timestamp ? entry : latest
    )).decision;
  }
  return paymentDecisions[paymentDecisions.length - 1].decision;
}

function resolvePaymentStatus(application) {
  const directReviewStatus =
    application?.accountant_payment_status ||
    application?.online_payment_status ||
    application?.district_payment_status ||
    application?.district_accountant_payment_status;
  if (directReviewStatus) return directReviewStatus;
  const auditPaymentStatus = getLatestWorkflowPaymentStatus(application);
  return auditPaymentStatus
    || application?.payment_status
    || application?.application_status
    || application?.status
    || 'pending_verification';
}

function canForwardCreditedToManager(application) {
  return ['district_credited', 'accountant_credited', 'credited']
    .includes(normalizeStatus(resolvePaymentStatus(application)));
}

function flattenDetails(obj, parentKey = '', result = {}) {
  Object.entries(obj || {}).forEach(([key, value]) => {
    if (key === 'workflow_audit' || key === 'workflowAudit') return;
    const nextKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenDetails(value, nextKey, result);
    } else {
      result[nextKey] = value;
    }
  });
  return result;
}

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '');
}

function getDecisionFromAudit(application, roleKeyword) {
  const audit = application?.workflow_audit || application?.workflowAudit;
  if (!audit) return '';
  if (Array.isArray(audit)) {
    const match = audit.find((entry) => {
      if (!entry || typeof entry !== 'object') return false;
      const label = [entry.stage, entry.step, entry.role, entry.actor_role]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return label.includes(roleKeyword);
    });
    return match ? (match.status || match.decision || match.action || '') : '';
  }
  if (typeof audit === 'object') {
    for (const [key, val] of Object.entries(audit)) {
      if (key.toLowerCase().includes(roleKeyword)) {
        if (val && typeof val === 'object') return val.status || val.decision || val.action || '';
        if (val) return String(val);
      }
    }
  }
  return '';
}

function getCashierDecision(application) {
  return (
    application?.cashier_decision ||
    application?.cashier_status ||
    application?.cashier_cash_status ||
    application?.cash_receipt_status ||
    application?.cashier?.decision ||
    application?.cashier?.status ||
    getDecisionFromAudit(application, 'cashier') ||
    ''
  );
}

function getAccountantDecision(application) {
  return (
    application?.branch_accountant_decision ||
    application?.accountant_decision ||
    application?.accountant_cash_approval_status ||
    application?.accountant_status ||
    application?.cash_approval_status ||
    application?.accountant_cash_approval?.status ||
    application?.cash_approval?.status ||
    getDecisionFromAudit(application, 'accountant') ||
    application?.accountant_payment_status ||
    application?.online_payment_status ||
    ''
  );
}

function getDepositAmount(application) {
  const raw =
    application?.deposit_amount ??
    application?.depositAmount ??
    application?.principal_amount ??
    application?.fd_amount ??
    application?.amount;
  if (raw === null || raw === undefined || raw === '') return '—';
  const num = Number(raw);
  if (!Number.isFinite(num)) return String(raw);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

function DecisionBadge({ value }) {
  if (!value) {
    return <span className="text-xs font-medium text-slate-400">—</span>;
  }
  const norm = normalizeStatus(value);
  const isPositive = /received|approved|accepted|credited/.test(norm) && !norm.includes('not_');
  const isNegative = /not_received|not_approved|rejected|not_credited|returned/.test(norm);
  const tone = isPositive
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : isNegative
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : 'border-amber-200 bg-amber-50 text-amber-800';
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${tone}`}>
      {formatStatus(value)}
    </span>
  );
}

function formatColumnLabel(key) {
  return String(key || '')
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCellValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (key.endsWith('_at') || key.endsWith('_on')) return formatDate(value);
  if (/amount|fee|balance|deposit|principal/i.test(key)) return formatCurrency(value);
  if (/status|method|account_type|frequency|decision/i.test(key)) return formatStatus(value);
  return String(value);
}

function getDetailCardTheme(key, value) {
  const k = String(key || '').toLowerCase();
  if (/account_number|application_code|member_code|scheme_code|transaction_id|utr|reference/.test(k)) {
    return {
      card: 'border-teal-200 bg-teal-50/50',
      label: 'text-teal-700',
      value: 'font-mono font-bold text-teal-900',
    };
  }
  if (/amount|fee|balance|deposit|principal/.test(k)) {
    return {
      card: 'border-emerald-200 bg-emerald-50/50',
      label: 'text-emerald-700',
      value: 'font-black tabular-nums text-emerald-800',
    };
  }
  if (/status|decision/.test(k)) {
    const norm = normalizeStatus(value);
    if (/not_credited|not_approved|not_received|rejected|returned/.test(norm)) {
      return {
        card: 'border-rose-200 bg-rose-50/50',
        label: 'text-rose-700',
        value: 'font-bold text-rose-800',
      };
    }
    if (/approved|credited|received|accepted/.test(norm)) {
      return {
        card: 'border-emerald-200 bg-emerald-50/50',
        label: 'text-emerald-700',
        value: 'font-bold text-emerald-800',
      };
    }
    return {
      card: 'border-amber-200 bg-amber-50/50',
      label: 'text-amber-700',
      value: 'font-bold text-amber-900',
    };
  }
  if (/account_type|payment_method|scheme_name/.test(k)) {
    return {
      card: 'border-sky-200 bg-sky-50/40',
      label: 'text-sky-700',
      value: 'font-bold text-sky-900',
    };
  }
  return {
    card: 'border-slate-200/80 bg-slate-50/50',
    label: 'text-slate-500',
    value: 'font-semibold text-slate-800',
  };
}

export default function StaffAccountApplicationsReviewSection({ reviewer, accountType }) {
  const views = VIEW_CONFIG[reviewer] || VIEW_CONFIG.cashier;
  const [activeView, setActiveView] = useState(views[0].id);
  const activeViewRef = useRef(views[0].id);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const initialView = (VIEW_CONFIG[reviewer] || VIEW_CONFIG.cashier)[0].id;
    activeViewRef.current = initialView;
    setActiveView(initialView);
  }, [reviewer]);

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyCode, setBusyCode] = useState('');
  const [feedback, setFeedback] = useState('');

  const [detailsApplication, setDetailsApplication] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imagePreviewError, setImagePreviewError] = useState(false);
  const [creditConfirm, setCreditConfirm] = useState(null);
  const [noteModal, setNoteModal] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [noteError, setNoteError] = useState('');
  const [forwardConfirm, setForwardConfirm] = useState(null);
  const [lookupModal, setLookupModal] = useState({
    open: false,
    accountNumber: '',
    loading: false,
    error: '',
    account: null,
  });

  const handleLookupAccount = async (e) => {
    e.preventDefault();
    const accountNumber = lookupModal.accountNumber.trim();
    if (!accountNumber) {
      setLookupModal((prev) => ({ ...prev, error: 'Enter a savings account number to search.' }));
      return;
    }
    setLookupModal((prev) => ({ ...prev, loading: true, error: '', account: null }));
    try {
      const res = await lookupCashierSavingsAccount(accountNumber);
      let unwrapped = res;
      while (unwrapped && !Array.isArray(unwrapped) && typeof unwrapped === 'object' && unwrapped.data !== undefined) {
        unwrapped = unwrapped.data;
      }
      const account = unwrapped?.savings_account || unwrapped?.account || unwrapped;
      if (!account || typeof account !== 'object') {
        throw new Error('The savings account lookup returned no account details.');
      }
      setLookupModal((prev) => ({
        ...prev,
        loading: false,
        error: '',
        account,
        accountNumber: account.savings_account_number || accountNumber,
      }));
    } catch (err) {
      setLookupModal((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Unable to look up savings account.',
        account: null,
      }));
    }
  };

  const loadApplications = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const selectedView = activeViewRef.current;
    setLoading(true);
    setError('');
    try {
      let response;
      if (accountType === 'fd') {
        if (reviewer === 'cashier') {
          response = await getPendingStaffAccountApplications('cashier', 'fd');
        } else if (reviewer === 'accountant') {
          if (selectedView === 'approved') {
            response = await getBranchAccountantApprovedFdAccounts();
          } else if (selectedView === 'cheque') {
            response = await getAccountantPendingFdChequeApplications();
          } else {
            response =
              selectedView === 'online'
                ? await getAccountantPendingFdOnlineApplications()
                : await getAccountantPendingFdCashApplications();
          }
        } else if (reviewer === 'district_accountant') {
          response = selectedView === 'cheque'
            ? await getDistrictAccountantPendingFdChequeApplications()
            : await getDistrictAccountantPendingFdOnlineApplications();
        } else if (reviewer === 'branch_manager') {
          if (selectedView === 'approved') {
            response = await getBranchManagerApprovedFdAccounts();
          } else if (selectedView === 'cheque') {
            response = await getBranchManagerPendingFdChequeApplications();
          } else {
            response =
              selectedView === 'online_pending'
                ? await getBranchManagerPendingFdOnlineApplications()
                : await getPendingStaffAccountApplications('branch_manager', 'fd');
          }
        }
      } else {
        response = await getPendingStaffAccountApplications(reviewer, accountType);
      }

      const list = getApplicationsResponse(response);
      if (!Array.isArray(list)) {
        throw new Error(
          selectedView === 'approved'
            ? 'The approved FD/MIS accounts response is not a valid list.'
            : 'The pending account applications response is not a valid list.',
        );
      }
      if (requestId !== requestIdRef.current) return;
      setApplications(list);
    } catch (requestError) {
      if (requestId !== requestIdRef.current) return;
      setApplications([]);
      setError(
        requestError.message
          || (selectedView === 'approved'
            ? 'Unable to load approved FD/MIS accounts.'
            : 'Unable to load pending account applications.'),
      );
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [accountType, reviewer]);

  useEffect(() => {
    void loadApplications();
    return () => {
      requestIdRef.current += 1;
    };
  }, [activeView, loadApplications]);

  const handleRefresh = () => {
    setFeedback('');
    void loadApplications();
  };

  const handleMarkCredited = async (application, note = '') => {
    const code = getApplicationCode(application);
    if (!code) return;
    setBusyCode(code);
    setError('');
    setFeedback('');
    try {
      if (reviewer === 'district_accountant') {
        await updateDistrictAccountantFdOnlinePayment(code, 'credited', note);
      } else {
        await updateAccountantFdOnlinePayment(code, 'credited', note);
      }
      setCreditConfirm(null);
      setFeedback(`Marked ${code} as credited.`);
      await loadApplications();
    } catch (requestError) {
      setError(requestError.message || `Unable to mark ${code} as credited.`);
    } finally {
      setBusyCode('');
    }
  };

  const handleConfirmNoteAction = async (e) => {
    e.preventDefault();
    if (!noteModal) return;
    const { application, kind, status } = noteModal;
    const code = getApplicationCode(application);
    if (!code) return;

    const trimmed = noteInput.trim();
    if ((status === 'not_credited' || status === 'rejected' || status === 'not_approved' || status === 'not_received') && !trimmed) {
      setNoteError('Please enter a note explaining the reason.');
      return;
    }

    if (kind === 'online_payment' && status === 'credited') {
      setNoteModal(null);
      setNoteInput('');
      setNoteError('');
      setCreditConfirm({ application, note: trimmed });
      return;
    }

    setBusyCode(code);
    setNoteError('');
    setError('');
    setFeedback('');
    try {
      if (kind === 'online_payment') {
        if (reviewer === 'district_accountant') {
          await updateDistrictAccountantFdOnlinePayment(code, status, trimmed);
        } else {
          await updateAccountantFdOnlinePayment(code, status, trimmed);
        }
        setFeedback(`Updated online payment status for ${code}.`);
      } else if (kind === 'online_decision') {
        await decideBranchManagerFdOnlineApplication(code, status, trimmed);
        setFeedback(`Submitted manager decision (${formatStatus(status)}) for ${code}.`);
      } else if (kind === 'cash_receipt') {
        await updateCashierFdCashReceipt(code, status, trimmed);
        setFeedback(`Updated ${activeViewRef.current === 'cheque' ? 'cheque' : 'cash'} receipt for ${code}.`);
      } else if (kind === 'cash_approval') {
        await updateAccountantFdCashApproval(code, status, trimmed);
        setFeedback(`Updated cash approval for ${code}.`);
      } else if (kind === 'cheque_clearance') {
        if (reviewer === 'district_accountant') {
          await updateDistrictAccountantFdChequeClearance(code, status, trimmed);
        } else {
          await updateAccountantFdChequeClearance(code, status, trimmed);
        }
        setFeedback(`Updated cheque clearance for ${code}.`);
      } else if (kind === 'cash_decision') {
        await decideBranchManagerFdApplication(code, status, trimmed);
        setFeedback(`Updated application decision for ${code}.`);
      } else if (kind === 'cheque_decision') {
        await decideBranchManagerFdChequeApplication(code, status, trimmed);
        setFeedback(`Updated cheque application decision for ${code}.`);
      } else if (kind === 'savings_transfer_decision') {
        await decideBranchManagerFdSavingsTransferApplication(code, status, trimmed);
        setFeedback(`Updated savings transfer decision for ${code}.`);
      }
      setNoteModal(null);
      setNoteInput('');
      await loadApplications();
    } catch (requestError) {
      setNoteError(requestError.message || `Unable to update ${code}.`);
    } finally {
      setBusyCode('');
    }
  };

  const handleConfirmForward = async () => {
    if (!forwardConfirm) return;
    const { application, action } = forwardConfirm;
    const code = getApplicationCode(application);
    if (!code) return;
    setBusyCode(code);
    setError('');
    setFeedback('');
    try {
      if (action === 'forward_to_manager') {
        await forwardAccountantFdApplicationToManager(code);
        setFeedback(`Forwarded ${code} to the Branch Manager.`);
      } else if (action === 'forward_cheque_to_manager') {
        await forwardAccountantFdChequeToManager(code);
        setFeedback(`Forwarded ${code} to the Branch Manager.`);
      } else if (action === 'forward_cheque_to_district') {
        await forwardAccountantFdChequeToDistrict(code);
        setFeedback(`Forwarded ${code} to the District Accountant.`);
      } else {
        await forwardAccountantFdApplicationToDistrict(code);
        setFeedback(`Forwarded ${code} to the District Accountant.`);
      }
      setForwardConfirm(null);
      await loadApplications();
    } catch (requestError) {
      setError(requestError.message || `Unable to forward ${code}.`);
    } finally {
      setBusyCode('');
    }
  };

  const visibleApplications = useMemo(() => {
    if (accountType !== 'fd' || !['cash', 'cheque', 'savings_transfer'].includes(activeView)) {
      return applications;
    }
    return applications.filter((application) => {
      const methodNorm = normalizeStatus(
        application?.payment_method ||
          application?.paymentMethod ||
          application?.payment?.method ||
          (normalizeStatus(resolvePaymentStatus(application)) === 'pending_transfer' ? 'savings_transfer' : 'cash'),
      );
      if (activeView === 'savings_transfer') {
        return methodNorm === 'savings_transfer';
      }
      if (activeView === 'cheque') {
        return methodNorm === 'cheque';
      }
      return methodNorm !== 'savings_transfer' && methodNorm !== 'cheque';
    });
  }, [accountType, activeView, applications]);

  const showDepositAmountColumn =
    accountType === 'fd' &&
    ['cashier', 'accountant', 'district_accountant', 'branch_manager'].includes(reviewer) &&
    ['cash', 'savings_transfer', 'cheque', 'online', 'online_pending', 'approved'].includes(activeView);
  const showSavingsAccountColumn =
    accountType === 'fd' && activeView === 'savings_transfer';
  const showCashierDecisionColumn =
    accountType === 'fd' &&
    ((reviewer === 'accountant' && (activeView === 'cash' || activeView === 'savings_transfer')) ||
      (reviewer === 'branch_manager' && (activeView === 'cash' || activeView === 'savings_transfer')));
  const showAccountantDecisionColumn =
    accountType === 'fd' &&
    reviewer === 'branch_manager' &&
    (activeView === 'cash' || activeView === 'savings_transfer' || activeView === 'online_pending');

  const detailEntries = useMemo(() => {
    if (!detailsApplication) return [];
    const flat = flattenDetails(detailsApplication);
    const paymentMethod = normalizeStatus(
      detailsApplication.payment_method
        || detailsApplication.paymentMethod
        || detailsApplication.payment?.method,
    );
    return Object.entries(flat).filter(([key, value]) => {
      if (!hasValue(value)) return false;
      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
      const isPaymentProofAttachmentField = /^(?:payment)?(?:screenshot|proof)attached$/.test(normalizedKey);
      return !(paymentMethod === 'cash' && isPaymentProofAttachmentField);
    });
  }, [detailsApplication]);

  return (
    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {views.map((view) => (
            <button
              key={view.id}
              type="button"
              onClick={() => {
                if (activeViewRef.current !== view.id) {
                  requestIdRef.current += 1;
                  activeViewRef.current = view.id;
                  setApplications([]);
                  setLoading(true);
                }
                setActiveView(view.id);
                setFeedback('');
                setError('');
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeView === view.id
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {view.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {accountType === 'fd' && reviewer === 'cashier' && (
            <button
              type="button"
              onClick={() =>
                setLookupModal({ open: true, accountNumber: '', loading: false, error: '', account: null })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              <Search className="h-3.5 w-3.5" />
              Account Lookup
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          {activeView === 'approved' ? 'Loading approved FD/MIS accounts...' : 'Loading pending applications...'}
        </div>
      ) : visibleApplications.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
          {activeView === 'approved'
            ? 'No approved FD/MIS accounts found.'
            : 'No pending FD/MIS applications found for this view.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[56rem] border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Application Code</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Full Name</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Submitted At</th>
                {showDepositAmountColumn && (
                  <th className="border-b border-r border-slate-200 px-3.5 py-3">Deposit Amount</th>
                )}
                {showSavingsAccountColumn && (
                  <th className="border-b border-r border-slate-200 px-3.5 py-3">Savings Account Number</th>
                )}
                {showCashierDecisionColumn && (
                  <th className="border-b border-r border-slate-200 px-3.5 py-3">Cashier Decision</th>
                )}
                {showAccountantDecisionColumn && (
                  <th className="border-b border-r border-slate-200 px-3.5 py-3">Branch Accountant Decision</th>
                )}
                {['cashier', 'accountant', 'district_accountant', 'branch_manager'].includes(reviewer) && activeView === 'cheque' && (
                  <th className="border-b border-r border-slate-200 px-3.5 py-3">Payment Method</th>
                )}
                <th className="border-b border-r border-slate-200 px-3.5 py-3">
                  {['cashier', 'accountant', 'district_accountant', 'branch_manager'].includes(reviewer) && activeView === 'cheque'
                    ? 'Cheque Status'
                    : 'Payment Status'}
                </th>
                <th className="min-w-[17rem] border-b border-slate-200 px-3.5 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleApplications.map((application, idx) => {
                const code = getApplicationCode(application);
                const paymentStatus = resolvePaymentStatus(application);
                const statusNorm = normalizeStatus(paymentStatus);
                const isSuccessStatus = [
                  'approved',
                  'credited',
                  'accountant_credited',
                  'district_credited',
                ].includes(statusNorm);
                const isPendingStatus = statusNorm.includes('pending') || statusNorm.includes('awaiting');
                const isBusy = busyCode === code;

                const isCashierCheque = reviewer === 'cashier' && activeView === 'cheque';
                const isBranchAccountantOnline = reviewer === 'accountant' && activeView === 'online';
                const isBranchAccountantCheque = reviewer === 'accountant' && activeView === 'cheque';
                const isDistrictCheque = reviewer === 'district_accountant' && activeView === 'cheque';
                const isDistrictOnline = reviewer === 'district_accountant' && activeView === 'online';
                const isManagerOnline = reviewer === 'branch_manager' && activeView === 'online_pending';
                const isBranchManagerCheque = reviewer === 'branch_manager' && activeView === 'cheque';
                const isCredited = canForwardCreditedToManager(application);

                return (
                  <tr key={code || idx} className="hover:bg-teal-50/25">
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-mono text-xs font-bold text-teal-800">
                      {code || '—'}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-800">
                      {getApplicantName(application)}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 text-slate-600">
                      {formatDate(getSubmittedAt(application))}
                    </td>
                    {showDepositAmountColumn && (
                      <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-900">
                        {getDepositAmount(application)}
                      </td>
                    )}
                    {showSavingsAccountColumn && (
                      <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-mono text-xs font-semibold text-slate-800">
                        {application?.savings_account_number ||
                          application?.savingsAccountNumber ||
                          application?.payment?.savings_account_number ||
                          '—'}
                      </td>
                    )}
                    {showCashierDecisionColumn && (
                      <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3">
                        <DecisionBadge value={getCashierDecision(application)} />
                      </td>
                    )}
                    {showAccountantDecisionColumn && (
                      <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3">
                        <DecisionBadge value={getAccountantDecision(application)} />
                      </td>
                    )}
                    {(isCashierCheque || isBranchAccountantCheque || isDistrictCheque || isBranchManagerCheque) && (
                      <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-700">
                        {formatStatus(application?.payment_method || 'cheque')}
                      </td>
                    )}
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-700">
                      {isCashierCheque || isBranchAccountantCheque || isDistrictCheque || isBranchManagerCheque ? (
                        <DecisionBadge value={paymentStatus} />
                      ) : (
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${
                          isSuccessStatus
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : isPendingStatus
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}>
                          {formatStatus(paymentStatus)}
                        </span>
                      )}
                    </td>
                    <td className="min-w-[17rem] px-3.5 py-3">
                      <div className="flex w-full flex-col items-stretch gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailsApplication(application)}
                          className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Details
                        </button>

                        {isBranchAccountantOnline && (
                          isCredited ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setForwardConfirm({ application, action: 'forward_to_manager' })}
                              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Forward to Branch Manager
                            </button>
                          ) : (
                            <>
                              <div className="flex w-full gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setNoteInput('');
                                    setNoteError('');
                                    setNoteModal({
                                      application,
                                      kind: 'online_payment',
                                      status: 'credited',
                                      title: 'Mark Payment Credited',
                                    });
                                  }}
                                  className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Mark Credited
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setNoteInput('');
                                    setNoteError('');
                                    setNoteModal({ application, kind: 'online_payment', status: 'not_credited', title: 'Mark Payment Not Credited' });
                                  }}
                                  className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  Not Credited
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setForwardConfirm({ application, action: 'forward_to_district' })}
                                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                Forward to District
                              </button>
                            </>
                          )
                        )}

                        {isBranchAccountantCheque && (
                          isCredited ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setForwardConfirm({ application, action: 'forward_cheque_to_manager' })}
                              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Forward to Branch Manager
                            </button>
                          ) : (
                            <>
                              <div className="flex w-full gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setNoteInput('');
                                    setNoteError('');
                                    setNoteModal({
                                      application,
                                      kind: 'cheque_clearance',
                                      status: 'credited',
                                      title: 'Mark Cheque Credited',
                                    });
                                  }}
                                  className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Mark Credited
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setNoteInput('');
                                    setNoteError('');
                                    setNoteModal({
                                      application,
                                      kind: 'cheque_clearance',
                                      status: 'not_credited',
                                      title: 'Mark Cheque Not Credited',
                                    });
                                  }}
                                  className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  Not Credited
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setForwardConfirm({ application, action: 'forward_cheque_to_district' })}
                                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                Forward to District
                              </button>
                            </>
                          )
                        )}

                        {isDistrictCheque && (
                          isCredited ? (
                            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-center text-xs font-bold text-emerald-800">
                              Marked as credited
                            </span>
                          ) : (
                            <div className="flex w-full gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setNoteInput('');
                                  setNoteError('');
                                  setNoteModal({
                                    application,
                                    kind: 'cheque_clearance',
                                    status: 'credited',
                                    title: 'Mark Cheque Credited',
                                  });
                                }}
                                className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Mark Credited
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setNoteInput('');
                                  setNoteError('');
                                  setNoteModal({
                                    application,
                                    kind: 'cheque_clearance',
                                    status: 'not_credited',
                                    title: 'Mark Cheque Not Credited',
                                  });
                                }}
                                className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                              >
                                Not Credited
                              </button>
                            </div>
                          )
                        )}

                        {isDistrictOnline && (
                          statusNorm === 'credited' || statusNorm === 'district_credited' ? (
                            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-center text-xs font-bold text-emerald-800">
                              Marked as credited
                            </span>
                          ) : (
                            <div className="flex w-full gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setNoteInput('');
                                  setNoteError('');
                                  setNoteModal({
                                    application,
                                    kind: 'online_payment',
                                    status: 'credited',
                                    title: 'Mark Payment Credited',
                                  });
                                }}
                                className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Mark credited
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setNoteInput('');
                                  setNoteError('');
                                  setNoteModal({ application, kind: 'online_payment', status: 'not_credited', title: 'Mark Payment Not Credited' });
                                }}
                                className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                              >
                                Not credited
                              </button>
                            </div>
                          )
                        )}

                        {reviewer === 'cashier' && (
                          <div className="flex w-full gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({
                                  application,
                                  kind: 'cash_receipt',
                                  status: 'received',
                                  title: isCashierCheque ? 'Confirm Cheque Received' : 'Confirm Cash Receipt',
                                });
                              }}
                              className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {isCashierCheque ? 'Received' : 'Approved'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({
                                  application,
                                  kind: 'cash_receipt',
                                  status: 'not_received',
                                  title: isCashierCheque ? 'Mark Cheque Not Received' : 'Mark Cash Not Received',
                                });
                              }}
                              className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {isCashierCheque ? 'Not Received' : 'Not Approved'}
                            </button>
                          </div>
                        )}

                        {reviewer === 'accountant' && (activeView === 'cash' || activeView === 'savings_transfer') && (
                          <div className="flex w-full gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({ application, kind: 'cash_approval', status: 'approved', title: 'Approve Cash Payment' });
                              }}
                              className="flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({ application, kind: 'cash_approval', status: 'not_approved', title: 'Reject Cash Payment' });
                              }}
                              className="flex-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                            >
                              Not Approved
                            </button>
                          </div>
                        )}

                        {reviewer === 'branch_manager' && activeView !== 'approved' && (
                          <div className="flex w-full gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({
                                  application,
                                  kind: isManagerOnline
                                    ? 'online_decision'
                                    : activeView === 'cheque'
                                      ? 'cheque_decision'
                                      : activeView === 'savings_transfer'
                                        ? 'savings_transfer_decision'
                                        : 'cash_decision',
                                  status: 'approved',
                                  title: 'Approve Application',
                                });
                              }}
                              className="flex-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setNoteError('');
                                setNoteModal({
                                  application,
                                  kind: isManagerOnline
                                    ? 'online_decision'
                                    : activeView === 'cheque'
                                      ? 'cheque_decision'
                                      : activeView === 'savings_transfer'
                                        ? 'savings_transfer_decision'
                                        : 'cash_decision',
                                  status: 'rejected',
                                  title: 'Reject Application',
                                });
                              }}
                              className="flex-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                            >
                              Reject
                            </button>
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
      )}

      {/* Details Modal */}
      {detailsApplication && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailsApplication(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="my-auto max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">FD/MIS Application Details</p>
                <h3 className="mt-1 text-lg font-black text-slate-900">
                  {getApplicationCode(detailsApplication) || getApplicantName(detailsApplication)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailsApplication(null)}
                aria-label="Close application details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <dl className="grid gap-3 sm:grid-cols-2">
              {detailEntries.map(([key, value]) => {
                const rawUrl = typeof value === 'string'
                  && (key.endsWith('_url') || /^https?:\/\//i.test(value))
                  ? value
                  : '';
                const url = rawUrl ? resolveMemberRegistrationQrUrl(rawUrl) : '';
                const theme = getDetailCardTheme(key, value);
                return (
                  <div key={key} className={`min-w-0 rounded-xl border p-3 ${theme.card}`}>
                    <dt className={`text-[10px] font-bold uppercase tracking-wide ${theme.label}`}>{formatColumnLabel(key)}</dt>
                    <dd className={`mt-1 break-words text-sm ${theme.value}`}>
                      {rawUrl ? (
                        url ? (
                          <button
                            type="button"
                            onClick={() => {
                              setImagePreviewError(false);
                              setImagePreview({ url, label: formatColumnLabel(key) });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        ) : 'Unavailable'
                      ) : formatCellValue(value, key)}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {(detailsApplication.workflow_audit || detailsApplication.workflowAudit) && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h4 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-600">Workflow Audit</h4>
                <WorkflowAuditTimeline
                  value={detailsApplication.workflow_audit || detailsApplication.workflowAudit}
                  fallbackCreatedAt={detailsApplication.created_at || detailsApplication.createdAt}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {imagePreview && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setImagePreview(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={imagePreview.label}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">{imagePreview.label}</h3>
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
                <p role="alert" className="text-sm font-semibold text-rose-700">
                  Unable to preview this image. The link may have expired or the file may be unavailable.
                </p>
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

      {creditConfirm && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busyCode) setCreditConfirm(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mark-credited-confirm-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 id="mark-credited-confirm-title" className="text-lg font-black text-slate-900">
              Confirm Payment Credited
            </h3>
            <p className="text-sm text-slate-600">
              Confirm that payment for{' '}
              <strong className="font-mono text-slate-900">{getApplicationCode(creditConfirm.application)}</strong>{' '}
              has been credited.
            </p>
            {creditConfirm.note && (
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                <span className="font-semibold">Note: </span>{creditConfirm.note}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => setCreditConfirm(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => void handleMarkCredited(creditConfirm.application, creditConfirm.note)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busyCode && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Credited
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Note / Decision Modal */}
      {noteModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busyCode) setNoteModal(null);
          }}
        >
          <form
            onSubmit={(e) => void handleConfirmNoteAction(e)}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-slate-900">{noteModal.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Application: <span className="font-mono font-bold text-slate-700">{getApplicationCode(noteModal.application)}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => setNoteModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Note
              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Enter review note..."
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
              />
            </label>

            {noteError && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-semibold text-rose-800">
                {noteError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => setNoteModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(busyCode)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busyCode && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Forward Confirmation Modal */}
      {forwardConfirm && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busyCode) setForwardConfirm(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="forward-application-confirm-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 id="forward-application-confirm-title" className="text-lg font-black text-slate-900">
              {forwardConfirm.action === 'forward_to_manager' || forwardConfirm.action === 'forward_cheque_to_manager'
                ? 'Forward to Branch Manager'
                : 'Forward to District Accountant'}
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to forward application{' '}
              <strong className="font-mono text-slate-900">{getApplicationCode(forwardConfirm.application)}</strong>{' '}
              to the{' '}
              {forwardConfirm.action === 'forward_to_manager' || forwardConfirm.action === 'forward_cheque_to_manager'
                ? 'Branch Manager'
                : 'District Accountant'}?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => setForwardConfirm(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyCode)}
                onClick={() => void handleConfirmForward()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busyCode && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Forward
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Cashier Savings Account Lookup Modal */}
      {lookupModal.open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !lookupModal.loading) {
              setLookupModal((prev) => ({ ...prev, open: false }));
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-lookup-modal-title"
            className="my-auto max-h-[90vh] w-full max-w-5xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Cashier Lookup</p>
                <h3 id="account-lookup-modal-title" className="mt-0.5 text-lg font-black text-slate-900">
                  Savings Account Lookup
                </h3>
              </div>
              <button
                type="button"
                disabled={lookupModal.loading}
                onClick={() => setLookupModal((prev) => ({ ...prev, open: false }))}
                aria-label="Close account lookup"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <form onSubmit={(e) => void handleLookupAccount(e)} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="grid flex-1 gap-1 text-xs font-bold text-slate-600">
                Savings Account Number
                <input
                  type="text"
                  value={lookupModal.accountNumber}
                  onChange={(e) => setLookupModal((prev) => ({ ...prev, accountNumber: e.target.value }))}
                  placeholder="Enter savings account number (e.g. 0100200100000103)"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <button
                type="submit"
                disabled={lookupModal.loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {lookupModal.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Search
              </button>
            </form>

            {lookupModal.error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                {lookupModal.error}
              </p>
            )}

            {lookupModal.account && (
              <div className="space-y-4 rounded-2xl border border-teal-100 bg-teal-50/40 p-5">
                <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                  <div className="flex min-w-0 flex-wrap items-center gap-6">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Member Name</p>
                      <p className="mt-1 text-lg font-black text-slate-900">
                        {lookupModal.account.member_name || '—'}
                      </p>
                    </div>
                    <div className="mx-auto min-w-[14rem] rounded-2xl border border-emerald-200 bg-white px-6 py-4 shadow-2xs">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                        Available Balance
                      </p>
                      <p className="mt-1.5 text-2xl font-black tabular-nums text-emerald-700">
                        {formatCurrency(lookupModal.account.current_balance)}
                      </p>
                    </div>
                  </div>
                  <div className="grid justify-items-center gap-1.5">
                    <span className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Member Photo
                    </span>
                    {lookupModal.account.member_photo_url ? (
                      <img
                        src={resolveMemberRegistrationQrUrl(lookupModal.account.member_photo_url)}
                        alt={`${lookupModal.account.member_name || 'Member'} photo`}
                        className="h-36 w-36 rounded-xl border border-slate-200 bg-white object-cover shadow-2xs"
                      />
                    ) : (
                      <div className="grid h-36 w-36 place-items-center rounded-xl border border-dashed border-slate-200 bg-white px-2 text-center text-[10px] text-slate-500">
                        Not available
                      </div>
                    )}
                    {lookupModal.account.member_photo_url && (
                      <button
                        type="button"
                        onClick={() => {
                          setImagePreviewError(false);
                          setImagePreview({
                            url: resolveMemberRegistrationQrUrl(lookupModal.account.member_photo_url),
                            label: 'Member Photo',
                          });
                        }}
                        className="text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                      >
                        Full view
                      </button>
                    )}
                  </div>
                  <div className="grid justify-items-center gap-1.5">
                    <span className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Member Signature
                    </span>
                    {lookupModal.account.member_signature_url ? (
                      <img
                        src={resolveMemberRegistrationQrUrl(lookupModal.account.member_signature_url)}
                        alt={`${lookupModal.account.member_name || 'Member'} signature`}
                        className="h-36 w-64 rounded-xl border border-slate-200 bg-white object-contain p-2 shadow-2xs"
                      />
                    ) : (
                      <div className="grid h-36 w-64 place-items-center rounded-xl border border-dashed border-slate-200 bg-white px-2 text-center text-[10px] text-slate-500">
                        Not available
                      </div>
                    )}
                    {lookupModal.account.member_signature_url && (
                      <button
                        type="button"
                        onClick={() => {
                          setImagePreviewError(false);
                          setImagePreview({
                            url: resolveMemberRegistrationQrUrl(lookupModal.account.member_signature_url),
                            label: 'Member Signature',
                          });
                        }}
                        className="text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                      >
                        Full view
                      </button>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: 'Account Number', value: lookupModal.account.savings_account_number || lookupModal.accountNumber, mono: true },
                    { label: 'Scheme Name', value: lookupModal.account.scheme_name || '—', spanTwo: true },
                    { label: 'Opened At', value: formatDate(lookupModal.account.opened_at) },
                    { label: 'Member Code', value: lookupModal.account.member_code || '—', mono: true },
                    { label: 'Phone', value: lookupModal.account.member_phone || '—' },
                    { label: 'Minimum Balance', value: formatCurrency(lookupModal.account.minimum_maintained_balance) },
                    { label: 'Branch Code', value: lookupModal.account.branch_code || '—', mono: true },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className={`rounded-xl border border-slate-200/80 bg-white p-3 ${
                        item.spanTwo ? 'sm:col-span-2 lg:col-span-2' : ''
                      }`}
                    >
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</dt>
                      <dd
                        className={`mt-1 break-words text-sm ${
                          item.mono
                            ? 'font-mono font-bold text-slate-800'
                            : 'font-semibold text-slate-800'
                        }`}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
