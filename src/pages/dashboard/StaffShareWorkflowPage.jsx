import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Coins, Eye, FileText, Loader2, Search, Send, X } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import StaffReviewTabs from '../../components/dashboard/StaffReviewTabs';
import bankingVerificationIllustration from '../../assets/Banking Verification and Secure Transactions.png';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import {
  decideBranchManagerCashShare,
  decideBranchManagerShare,
  forwardCashShareToBranchManager,
  forwardShareToBranchManager,
  forwardShareToDistrict,
  getBranchAccountantApprovedShares,
  getBranchAccountantPendingShares,
  getBranchAccountantPendingCashShares,
  getBranchManagerApprovedShares,
  getBranchManagerPendingShareApprovals,
  getBranchManagerPendingCashShareApprovals,
  getCashierPendingCashShares,
  getDistrictAccountantApprovedShares,
  getDistrictAccountantPendingShares,
  recordCashierShareReceipt,
  updateBranchAccountantCashCredit,
  updateBranchAccountantSharePayment,
  updateDistrictAccountantSharePayment,
} from '../../services/shareVerificationService';
import { getDistrictAccountantBranches } from '../../services/staffAccountApplicationApiService';

function getSharesList(response) {
  if (Array.isArray(response)) return response;
  const list = response?.shares
    || response?.approved_shares
    || response?.pending_shares
    || response?.items
    || response?.results
    || response?.data?.shares
    || response?.data?.approved_shares
    || response?.data?.pending_shares
    || response?.data?.items
    || response?.data;
  if (!Array.isArray(list)) {
    throw new Error('The share applications response is not a valid list.');
  }
  return list;
}

function getBranchesList(response) {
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

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getWorkflowDecision(value, stage) {
  let decision = '';
  const visit = (entry) => {
    if (!entry || typeof entry !== 'object') return;
    if (Array.isArray(entry)) {
      entry.forEach(visit);
      return;
    }
    if (normalizeStatus(entry.stage) === stage && entry.decision) {
      decision = normalizeStatus(entry.decision);
    }
    Object.values(entry).forEach(visit);
  };
  visit(value);
  return decision;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDetailLabel(key) {
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDetailValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value) || typeof value === 'object') return JSON.stringify(value, null, 2);
  if (key.endsWith('_at')) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function getPaymentProofUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function getUpdatedShare(response) {
  if (response?.share && typeof response.share === 'object') return response.share;
  if (response?.data?.share && typeof response.data.share === 'object') return response.data.share;
  if (response?.data && typeof response.data === 'object' && !Array.isArray(response.data)) return response.data;
  return response && typeof response === 'object' && !Array.isArray(response) ? response : {};
}

function getShareId(share) {
  return share.id ?? share.share_id;
}

function getShareMemberCode(share) {
  return share.member_code
    || share.memberCode
    || share.user_code
    || share.member?.member_code
    || share.member?.user_code
    || share.user?.member_code
    || share.user?.user_code
    || '—';
}

function addWorkflowType(shares, workflowType) {
  return shares.map((share) => ({ ...share, _workflowType: workflowType }));
}

function getRoleUser(portal) {
  try {
    const storedUser = portal === 'branch_manager'
      ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
      : localStorage.getItem('staff_user');
    return JSON.parse(storedUser || '{}');
  } catch {
    return {};
  }
}

function ShareStatus({ status }) {
  const label = String(status || 'Pending').replace(/[_-]+/g, ' ');
  const isPositive = ['received', 'credited', 'district_credited', 'approved'].includes(normalizeStatus(status));
  const isNegative = ['not_received', 'not_credited', 'rejected'].includes(normalizeStatus(status));
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
      isPositive
        ? 'bg-emerald-50 text-emerald-800'
        : isNegative
          ? 'bg-rose-50 text-rose-800'
          : 'bg-amber-50 text-amber-800'
    }`}>
      {label}
    </span>
  );
}

export default function StaffShareWorkflowPage({
  portal = 'staff',
  reviewer: reviewerProp,
}) {
  const [user] = useState(() => getRoleUser(portal));
  const roleName = [
    user?.staff_role?.name,
    user?.role_name,
    user?.account_role,
    user?.role,
    user?.role_code,
    user?.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase();
  const reviewer = reviewerProp || (
    roleName.includes('cashier')
      ? 'cashier'
      : roleName.includes('district')
        ? 'district_accountant'
        : 'branch_accountant'
  );
  const isCashier = reviewer === 'cashier';
  const isManager = reviewer === 'branch_manager';
  const isDistrictAccountant = reviewer === 'district_accountant';
  const isBranchAccountant = !isCashier && !isManager && !isDistrictAccountant;
  const title = isCashier ? 'Share Cash Verification' : isManager ? 'Share Approvals' : 'Share Verification';
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyShareId, setBusyShareId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activePaymentTab, setActivePaymentTab] = useState(isDistrictAccountant ? 'online' : 'cash');
  const [activeDistrictTab, setActiveDistrictTab] = useState('pending');
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(isDistrictAccountant);
  const [branchesError, setBranchesError] = useState('');
  const [selectedBranchCode, setSelectedBranchCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [cashierNoteModal, setCashierNoteModal] = useState(null);
  const [cashierConfirmation, setCashierConfirmation] = useState(null);
  const [paymentNoteModal, setPaymentNoteModal] = useState(null);
  const [districtPaymentConfirmation, setDistrictPaymentConfirmation] = useState(null);
  const [forwardConfirmation, setForwardConfirmation] = useState(null);
  const [managerApprovalConfirmation, setManagerApprovalConfirmation] = useState(null);
  const [detailsShare, setDetailsShare] = useState(null);

  const fetchShares = useCallback(async () => {
    if ((isBranchAccountant || isManager) && activePaymentTab === 'approved') {
      const response = isManager
        ? await getBranchManagerApprovedShares()
        : await getBranchAccountantApprovedShares();
      return addWorkflowType(getSharesList(response), 'approved');
    }
    if (isDistrictAccountant && activeDistrictTab === 'approved') {
      return addWorkflowType(
        getSharesList(await getDistrictAccountantApprovedShares({ branchCode: selectedBranchCode })),
        'approved',
      );
    }
    if (isCashier) {
      return addWorkflowType(getSharesList(await getCashierPendingCashShares()), 'cash');
    }
    if (isManager) {
      const [onlineResponse, cashResponse] = await Promise.all([
        getBranchManagerPendingShareApprovals(),
        getBranchManagerPendingCashShareApprovals(),
      ]);
      return [
        ...addWorkflowType(getSharesList(onlineResponse), 'online'),
        ...addWorkflowType(getSharesList(cashResponse), 'cash'),
      ];
    }
    if (isDistrictAccountant) {
      return addWorkflowType(getSharesList(await getDistrictAccountantPendingShares()), 'online');
    }
    const [onlineResponse, cashResponse] = await Promise.all([
      getBranchAccountantPendingShares(),
      getBranchAccountantPendingCashShares(),
    ]);
    return [
      ...addWorkflowType(getSharesList(onlineResponse), 'online'),
      ...addWorkflowType(getSharesList(cashResponse), 'cash'),
    ];
  }, [
    activeDistrictTab,
    activePaymentTab,
    isBranchAccountant,
    isCashier,
    isDistrictAccountant,
    isManager,
    selectedBranchCode,
  ]);

  const loadShares = useCallback(async () => {
    setLoading(true);
    setError('');
    setFeedback('');
    try {
      setShares(await fetchShares());
    } catch (requestError) {
      setError(requestError.message || 'Unable to load share applications.');
    } finally {
      setLoading(false);
    }
  }, [fetchShares]);

  useEffect(() => {
    let active = true;
    fetchShares()
      .then((result) => {
        if (active) setShares(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load share applications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchShares]);

  useEffect(() => {
    if (!isDistrictAccountant) return undefined;
    let active = true;
    getDistrictAccountantBranches()
      .then((response) => {
        const branchList = getBranchesList(response);
        if (active) setBranches(branchList);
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
  }, [isDistrictAccountant]);

  const isCashShare = (share) => (
    share?._workflowType === 'cash' || normalizeStatus(share?.payment_method) === 'cash'
  );
  const showPaymentTabs = !isCashier && !isDistrictAccountant;
  const isApprovedTab = (isBranchAccountant || isManager) && activePaymentTab === 'approved';
  const isDistrictApprovedTab = isDistrictAccountant && activeDistrictTab === 'approved';
  const isApprovedView = isApprovedTab || isDistrictApprovedTab;
  const visibleShares = showPaymentTabs
    ? isApprovedTab
      ? shares
      : shares.filter((share) => (isCashShare(share) ? 'cash' : 'online') === activePaymentTab)
    : shares;
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const filteredShares = isApprovedView && normalizedSearchQuery
    ? visibleShares.filter((share) => JSON.stringify(share).toLowerCase().includes(normalizedSearchQuery))
    : visibleShares;
  const onlineShareCount = isApprovedTab ? undefined : shares.filter((share) => !isCashShare(share)).length;
  const cashShareCount = isApprovedTab ? undefined : shares.filter(isCashShare).length;
  const paymentTabs = [
    { id: 'cash', label: 'Pending Cash Verification', count: cashShareCount },
    { id: 'online', label: 'Pending Online Verification', count: onlineShareCount },
    ...(isBranchAccountant || isManager
      ? [{ id: 'approved', label: 'Share Application Approved' }]
      : []),
  ];
  const districtTabs = [
    { id: 'pending', label: 'Pending Share Applications' },
    { id: 'approved', label: 'Share Application Approved' },
  ];

  const runAction = async (share, action, note = '') => {
    const shareId = getShareId(share);
    if (shareId === null || shareId === undefined || shareId === '') {
      setError('This share application is missing its ID.');
      return false;
    }
    setBusyShareId(shareId);
    setError('');
    setFeedback('');
    let succeeded = false;
    try {
      if (isCashier) {
        await recordCashierShareReceipt(shareId, action, note);
        setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        setFeedback(`Cash receipt for share ${share.share_number || shareId} marked ${action.replace('_', ' ')}.`);
      } else if (action === 'credited' || action === 'not_credited') {
        if (isCashShare(share)) {
          const response = await updateBranchAccountantCashCredit(shareId, action, note);
          setShares((current) => current.map((item) => (
            getShareId(item) === shareId
              ? { ...item, ...getUpdatedShare(response), _workflowType: item._workflowType, _cashAccountantStatus: action }
              : item
          )));
        } else if (isDistrictAccountant) {
          await updateDistrictAccountantSharePayment(shareId, action, note);
          setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        } else {
          const response = await updateBranchAccountantSharePayment(shareId, action, note);
          setShares((current) => current.map((item) => (
            getShareId(item) === shareId
              ? {
                  ...item,
                  ...getUpdatedShare(response),
                  _workflowType: item._workflowType,
                  accountant_payment_status: action,
                  payment_status: action,
                }
              : item
          )));
        }
        setFeedback(`Share ${share.share_number || shareId} marked ${action.replace('_', ' ')}.`);
      } else if (action === 'forward_to_district') {
        await forwardShareToDistrict(shareId);
        setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        setFeedback(`Share ${share.share_number || shareId} forwarded to the District Accountant.`);
      } else if (action === 'forward_to_manager' || action === 'forward_cash_to_manager') {
        if (isCashShare(share)) {
          await forwardCashShareToBranchManager(shareId);
        } else {
          await forwardShareToBranchManager(shareId);
        }
        setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        setFeedback(`Share ${share.share_number || shareId} forwarded to the Branch Manager.`);
      } else if (isCashShare(share)) {
        await decideBranchManagerCashShare(shareId, action, note);
        setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        setFeedback(`Share ${share.share_number || shareId} ${action}.`);
      } else {
        await decideBranchManagerShare(shareId, action, note);
        setShares((current) => current.filter((item) => getShareId(item) !== shareId));
        setFeedback(`Share ${share.share_number || shareId} ${action}.`);
      }
      succeeded = true;
      if (isDistrictAccountant && ['credited', 'not_credited'].includes(action)) {
        await loadShares();
        setFeedback(`Share ${share.share_number || shareId} marked ${action.replace('_', ' ')}.`);
      }
    } catch (requestError) {
      setError(requestError.message || `Unable to update share ${share.share_number || shareId}.`);
    } finally {
      setBusyShareId(null);
    }
    return succeeded;
  };

  const getCurrentPaymentStatus = (share) => {
    if (isCashier) {
      return normalizeStatus(share._cashierReceiptStatus || share.cash_receipt_status || share.status);
    }
    if (isCashShare(share)) {
      return normalizeStatus(
        share._cashAccountantStatus
          || getWorkflowDecision(share, 'accountant')
          || share.cash_credit_status
          || share.status,
      );
    }
    return normalizeStatus(
      isDistrictAccountant
        ? share.district_payment_status || share.district_accountant_payment_status || share.payment_status || share.status
        : share.accountant_payment_status || share.payment_status || share.status,
    );
  };
  const getDistrictPaymentStatus = (share) => normalizeStatus(
    getWorkflowDecision(share, 'district_accountant')
      || share.district_payment_status
      || share.district_accountant_payment_status,
  );

  const requestAction = (share, action) => {
    if (isCashier) {
      setError('');
      setFeedback('');
      setCashierNoteModal({ share, status: action, note: '' });
      return;
    }
    if (action === 'forward_to_district' || action === 'forward_to_manager') {
      setError('');
      setFeedback('');
      setForwardConfirmation({ share, action });
      return;
    }
    if (action === 'credited' || action === 'not_credited') {
      setError('');
      setFeedback('');
      setPaymentNoteModal({ share, status: action, note: '' });
      return;
    }
    if (isManager && (action === 'approved' || action === 'rejected')) {
      setError('');
      setFeedback('');
      setPaymentNoteModal({ share, status: action, note: '' });
      return;
    }
    void runAction(share, action);
  };

  const confirmPaymentNote = async (event) => {
    event.preventDefault();
    if (!paymentNoteModal) return;
    if (isManager && !paymentNoteModal.note.trim()) {
      setError('A review note is required before approving or rejecting a share.');
      return;
    }
    if (isManager) {
      setManagerApprovalConfirmation({
        ...paymentNoteModal,
        note: paymentNoteModal.note.trim(),
      });
      setPaymentNoteModal(null);
      setError('');
      return;
    }
    if (isDistrictAccountant) {
      const note = paymentNoteModal.note.trim();
      if (!note) {
        setError('A review note is required before submitting this payment decision.');
        return;
      }
      setDistrictPaymentConfirmation({ ...paymentNoteModal, note });
      setPaymentNoteModal(null);
      setError('');
      return;
    }
    const saved = await runAction(
      paymentNoteModal.share,
      paymentNoteModal.status,
      paymentNoteModal.note,
    );
    if (saved) setPaymentNoteModal(null);
  };

  const confirmDistrictPaymentDecision = async () => {
    if (!districtPaymentConfirmation) return;
    const saved = await runAction(
      districtPaymentConfirmation.share,
      districtPaymentConfirmation.status,
      districtPaymentConfirmation.note,
    );
    if (saved) setDistrictPaymentConfirmation(null);
  };

  const confirmForwardAction = async () => {
    if (!forwardConfirmation) return;
    const saved = await runAction(forwardConfirmation.share, forwardConfirmation.action);
    if (saved) setForwardConfirmation(null);
  };

  const confirmManagerApproval = async () => {
    if (!managerApprovalConfirmation) return;
    const saved = await runAction(
      managerApprovalConfirmation.share,
      managerApprovalConfirmation.status,
      managerApprovalConfirmation.note,
    );
    if (saved) setManagerApprovalConfirmation(null);
  };

  const confirmCashierReceipt = async () => {
    if (!cashierConfirmation) return;
    const saved = await runAction(
      cashierConfirmation.share,
      cashierConfirmation.status,
      cashierConfirmation.note,
    );
    if (saved) setCashierConfirmation(null);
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

  const renderActions = (share) => {
    const shareId = getShareId(share);
    const isBusy = busyShareId === shareId;
    if (isApprovedTab || isDistrictApprovedTab) return null;
    if (isCashier) {
      return (
        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'received')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Mark received
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'not_received')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Not received
          </button>
        </div>
      );
    }
    if (isManager) {
      return (
        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'approved')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {isBusy ? 'Saving...' : 'Approve'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'rejected')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      );
    }

    const paymentStatus = getCurrentPaymentStatus(share);
    if (isCashShare(share)) {
      if (paymentStatus === 'credited') {
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'forward_cash_to_manager')}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Send className="h-3 w-3" /> Forward to Branch Manager
          </button>
        );
      }
      if (paymentStatus === 'not_credited') return <ShareStatus status={paymentStatus} />;
      return (
        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'credited')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Mark credited
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'not_credited')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Not credited
          </button>
        </div>
      );
    }
    if (isDistrictAccountant) {
      if (paymentStatus === 'credited' || paymentStatus === 'not_credited') {
        return <ShareStatus status={paymentStatus} />;
      }
      return (
      <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'credited')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Mark credited
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'not_credited')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Not credited
          </button>
        </div>
      );
    }

    if (
      getWorkflowDecision(share, 'online_accountant') === 'credited'
      || getDistrictPaymentStatus(share) === 'credited'
      || paymentStatus === 'district_credited'
      || paymentStatus === 'credited'
    ) {
      return (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => requestAction(share, 'forward_to_manager')}
          className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          <Send className="h-3 w-3" /> Forward to Branch Manager
        </button>
      );
    }
    if (paymentStatus === 'not_credited') return <ShareStatus status={paymentStatus} />;
    return (
      <>
        <div className="grid w-full grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'credited')}
            className="w-full rounded-lg bg-emerald-600 px-2 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Mark credited
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => requestAction(share, 'not_credited')}
            className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-bold text-rose-800 disabled:opacity-50"
          >
            Not credited
          </button>
        </div>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => requestAction(share, 'forward_to_district')}
          className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 disabled:opacity-50"
        >
          <Send className="h-3 w-3" /> Forward to District
        </button>
      </>
    );
  };

  return (
    <DashboardLayout
      role={portal}
      user={user}
      activeTab={isCashier ? 'share_cash_receipts' : isManager ? 'share_approvals' : 'share_verification'}
    >
      <div className="space-y-6">
        {portal !== 'branch_manager' && (
          <StaffReviewTabs
            reviewer={
              isCashier
                ? 'cashier'
                : isManager
                  ? 'branch_manager'
                  : isDistrictAccountant
                    ? 'district_accountant'
                    : 'accountant'
            }
          />
        )}
        <StaffPageBanner
          portalLabel={
            isCashier
              ? 'Cashier Portal'
              : isManager
                ? 'Branch Manager Portal'
                : isDistrictAccountant
                  ? 'District Accountant Portal'
                  : 'Branch Accountant Portal'
          }
          moduleLabel="Share Verification"
          moduleIcon={Coins}
          title={title}
          description={
            isCashier
              ? 'Confirm cash received for share purchases submitted by members.'
              : isManager
                ? 'Approve or reject share applications forwarded for review.'
                : isDistrictAccountant
                  ? 'Review online share payments and browse approved applications across your district.'
                  : 'Verify cash and online share payments and forward them through the approval workflow.'
          }
          chips={[
            { icon: FileText, label: 'Applications', value: loading ? '...' : shares.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          imageSrc={bankingVerificationIllustration}
          imageAlt="Banking Verification and Secure Transactions"
        />

        {(showPaymentTabs || isDistrictAccountant) && (
          <div
            className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2"
            role="tablist"
            aria-label={isDistrictAccountant ? 'Share application status' : 'Share payment type'}
          >
            {(isDistrictAccountant ? districtTabs : paymentTabs).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isDistrictAccountant
                  ? activeDistrictTab === tab.id
                  : activePaymentTab === tab.id}
                onClick={() => {
                  setLoading(true);
                  if (isDistrictAccountant) {
                    setActiveDistrictTab(tab.id);
                    if (tab.id !== 'approved') setSearchQuery('');
                  } else {
                    setActivePaymentTab(tab.id);
                    if (tab.id !== 'approved') setSearchQuery('');
                  }
                }}
                className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                  (isDistrictAccountant
                    ? activeDistrictTab === tab.id
                    : activePaymentTab === tab.id)
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                }`}
              >
                {tab.count === undefined ? tab.label : `${tab.label} (${tab.count})`}
              </button>
            ))}
          </div>
        )}

        {isDistrictApprovedTab && (
          <label className="grid w-full gap-1 text-sm font-semibold text-slate-700 sm:max-w-sm">
            Branch
            <select
              value={selectedBranchCode}
              disabled={branchesLoading}
              onChange={(event) => {
                setSelectedBranchCode(event.target.value);
                setLoading(true);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-normal disabled:opacity-50"
            >
              <option value="">
                {branchesLoading ? 'Loading branches...' : 'All branches'}
              </option>
              {branches.map((branch, index) => {
                const code = branch.branch_code
                  || branch.code
                  || branch.branch?.branch_code
                  || branch.office_code;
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

        {isDistrictApprovedTab && branchesError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {branchesError}
          </p>
        )}

        {isApprovedView && (
          <label htmlFor="share-verification-search" className="relative block w-full rounded-2xl border border-slate-200 bg-white p-3 sm:max-w-md">
            <Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="share-verification-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search member code, name, phone, application code"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
            />
          </label>
        )}

        {error && !cashierConfirmation && !cashierNoteModal && !paymentNoteModal && !forwardConfirmation && !managerApprovalConfirmation && !districtPaymentConfirmation && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading share applications...
            </div>
          ) : filteredShares.length === 0 ? (
            <p className="p-12 text-center text-sm text-slate-500">
              {isApprovedView && normalizedSearchQuery
                ? 'No approved share applications match your search.'
                : isApprovedView
                  ? 'No approved share applications are available.'
                  : 'No share applications are awaiting your review.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Share number</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Member name</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Member code</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Shares</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Share amount</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Total amount</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Payment method</th>
                    <th className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">Status</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShares.map((share, index) => {
                    const status = isApprovedView
                      ? 'approved'
                      : isManager
                        ? share.status
                        : getCurrentPaymentStatus(share);
                    return (
                      <tr key={getShareId(share) ?? index} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 font-mono text-xs font-semibold text-teal-800">{share.share_number || '—'}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{share.member_name || '—'}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{getShareMemberCode(share)}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{share.number_of_shares ?? '—'}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{formatCurrency(share.share_amount)}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{formatCurrency(share.total_amount)}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 text-slate-700">{share.payment_method || '—'}</td>
                        <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3"><ShareStatus status={status} /></td>
                        <td className="border-b border-slate-200 px-3 py-3">
                          <div className="flex min-w-36 flex-col gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailsShare(share)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> View Details
                            </button>
                            {renderActions(share)}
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
      </div>
      {paymentNoteModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <form
            noValidate
            onSubmit={confirmPaymentNote}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {isManager
                  ? `${paymentNoteModal.status === 'approved' ? 'Approve' : 'Reject'} share application`
                  : `Mark payment as ${paymentNoteModal.status.replace('_', ' ')}`}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {isManager
                  ? `Add a required review note before ${paymentNoteModal.status === 'approved' ? 'approving' : 'rejecting'} share ${paymentNoteModal.share.share_number || getShareId(paymentNoteModal.share)}.`
                  : isDistrictAccountant
                    ? `Add a required review note before marking share ${paymentNoteModal.share.share_number || getShareId(paymentNoteModal.share)} as ${paymentNoteModal.status.replace('_', ' ')}.`
                    : `Add an optional review note for ${paymentNoteModal.share.share_number || getShareId(paymentNoteModal.share)}.`}
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            <label className="block text-sm font-bold text-slate-700">
              {isManager || isDistrictAccountant ? 'Review note (Required)' : 'Review note (Optional)'}
              <textarea
                autoFocus
                rows={4}
                maxLength={1000}
                required={isManager || isDistrictAccountant}
                value={paymentNoteModal.note}
                onChange={(event) => {
                  setError('');
                  setPaymentNoteModal((current) => ({ ...current, note: event.target.value }));
                }}
                placeholder={isManager || isDistrictAccountant ? 'Enter the reason for this decision' : 'Enter verification note'}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busyShareId !== null}
                onClick={() => {
                  setPaymentNoteModal(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyShareId !== null || (
                  isDistrictAccountant && !paymentNoteModal.note.trim()
                )}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  ['not_credited', 'rejected'].includes(paymentNoteModal.status) ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {busyShareId !== null ? 'Saving...' : isManager || isDistrictAccountant ? 'Continue' : 'Submit'}
              </button>
            </div>
          </form>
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
              <h2 className="text-lg font-black text-slate-900">
                Add cash receipt note
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Add an optional note for {cashierNoteModal.share.share_number || getShareId(cashierNoteModal.share)}.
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
            aria-labelledby="share-cash-receipt-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="share-cash-receipt-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm cash {cashierConfirmation.status === 'received' ? 'received' : 'not received'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Share <span className="font-bold text-slate-900">
                  {cashierConfirmation.share.share_number || getShareId(cashierConfirmation.share)}
                </span> will be marked as {cashierConfirmation.status.replace('_', ' ')}. Continue?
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
                disabled={busyShareId !== null}
                onClick={() => {
                  setCashierConfirmation(null);
                  setCashierNoteModal(cashierConfirmation);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyShareId !== null}
                onClick={confirmCashierReceipt}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  cashierConfirmation.status === 'received' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyShareId !== null ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
      {forwardConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-forward-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="share-forward-confirmation-title" className="text-lg font-black text-slate-900">
                Forward share to {forwardConfirmation.action === 'forward_to_district' ? 'District Accountant' : 'Branch Manager'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Share <span className="font-bold text-slate-900">
                  {forwardConfirmation.share.share_number || getShareId(forwardConfirmation.share)}
                </span> will be sent for review. Do you want to continue?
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
                disabled={busyShareId !== null}
                onClick={() => {
                  setForwardConfirmation(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyShareId !== null}
                onClick={confirmForwardAction}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {busyShareId !== null
                  ? 'Forwarding...'
                  : `Forward to ${forwardConfirmation.action === 'forward_to_district' ? 'District' : 'Branch Manager'}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {districtPaymentConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="district-share-payment-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="district-share-payment-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm share payment {districtPaymentConfirmation.status === 'credited' ? 'credit' : 'rejection'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Share <span className="font-bold text-slate-900">
                  {districtPaymentConfirmation.share.share_number || getShareId(districtPaymentConfirmation.share)}
                </span> will be marked {districtPaymentConfirmation.status.replace('_', ' ')}.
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
                disabled={busyShareId !== null}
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
                disabled={busyShareId !== null}
                onClick={confirmDistrictPaymentDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  districtPaymentConfirmation.status === 'credited' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyShareId !== null ? 'Submitting...' : 'Confirm and submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {managerApprovalConfirmation && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-approval-confirmation-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="share-approval-confirmation-title" className="text-lg font-black text-slate-900">
                Confirm share application {managerApprovalConfirmation.status === 'approved' ? 'approval' : 'rejection'}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Share <span className="font-bold text-slate-900">
                  {managerApprovalConfirmation.share.share_number || getShareId(managerApprovalConfirmation.share)}
                </span> will be {managerApprovalConfirmation.status}. Confirm to submit this decision.
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span className="font-semibold">Review note: </span>{managerApprovalConfirmation.note}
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
                disabled={busyShareId !== null}
                onClick={() => {
                  setPaymentNoteModal(managerApprovalConfirmation);
                  setManagerApprovalConfirmation(null);
                  setError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Back to note
              </button>
              <button
                type="button"
                disabled={busyShareId !== null}
                onClick={confirmManagerApproval}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  managerApprovalConfirmation.status === 'approved' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {busyShareId !== null ? 'Submitting...' : 'Confirm and submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {detailsShare && createPortal(
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Share application details</p>
                <h2 id="share-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
                  {detailsShare.share_number || `Share #${getShareId(detailsShare)}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailsShare(null)}
                aria-label="Close share details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              <section>
                <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-teal-900">
                  Share Information
                </h3>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Object.entries(detailsShare)
                    .filter(([key]) => {
                      if (key.startsWith('_') || key === 'workflow_audit' || key === 'workflowAudit') return false;
                      if (normalizeStatus(detailsShare.payment_method) !== 'cash') return true;
                      const normalizedKey = key.toLowerCase().replace(/[_-]/g, '');
                      return !['transactionid', 'paymenttransactionid', 'txnid'].includes(normalizedKey);
                    })
                    .map(([key, value]) => {
                      const normalizedKey = key.toLowerCase().replace(/[_-]/g, '');
                      const isPaymentProofUrl = [
                        'paymentproofurl',
                        'paymentscreenshoturl',
                        'paymentproofscreenshoturl',
                      ].includes(normalizedKey);
                      const paymentProofUrl = isPaymentProofUrl ? getPaymentProofUrl(value) : null;
                      return (
                        <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {formatDetailLabel(key)}
                          </dt>
                          <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                            {isPaymentProofUrl
                              ? paymentProofUrl
                                ? <a href={paymentProofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline hover:text-teal-900">View</a>
                                : 'Unavailable'
                              : formatDetailValue(value, key)}
                          </dd>
                        </div>
                      );
                    })}
                </dl>
              </section>
              <section className="mt-6">
                <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-teal-900">
                  Workflow Audit Information
                </h3>
                <WorkflowAuditTimeline
                  value={detailsShare.workflow_audit || detailsShare.workflowAudit}
                  fallbackCreatedAt={detailsShare.created_at || detailsShare.createdAt || detailsShare.submitted_at}
                />
              </section>
            </div>
          </section>
        </div>,
        document.body,
      )}
      {feedback && (
        <FeedbackModal
          type="success"
          title="Action completed"
          message={feedback}
          onClose={() => setFeedback('')}
        />
      )}
    </DashboardLayout>
  );
}
