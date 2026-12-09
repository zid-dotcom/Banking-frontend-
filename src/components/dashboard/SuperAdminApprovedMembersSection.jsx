import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, Loader2, RefreshCw, Search, X } from 'lucide-react';
import {
  getSuperAdminApprovedMemberApplicationDetail,
  getSuperAdminApprovedMemberApplications,
  resolveMemberRegistrationQrUrl,
  updateSuperAdminApprovedMemberReferralCode,
} from '../../services/memberRegistrationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const PAGE_LIMIT = 10;

const DETAIL_LABELS = {
  application_code: 'Application Reference',
  member_code: 'Member ID',
  full_name: 'Member Name',
  member_name: 'Member Name',
  phone: 'Phone Number',
  branch_code: 'Branch Code',
  branch_name: 'Branch Name',
  district_code: 'District Code',
  district_name: 'District',
  state_code: 'State Code',
  state_name: 'State',
  payment_method: 'Payment Method',
  payment_status: 'Payment Status',
  membership_fee: 'Membership Fee',
  total_due: 'Total Due',
  date_of_birth: 'Date of Birth',
  aadhaar_number: 'Aadhaar Number',
  aadhaar_last4: 'Aadhaar Number (Last 4 Digits)',
  aadhaar_front_url: 'Aadhaar Front Document',
  aadhaar_back_url: 'Aadhaar Back Document',
  pan_last4: 'PAN Number (Last 4 Digits)',
  payment_transaction_id: 'Payment Transaction ID',
  payment_screenshot_url: 'Payment Receipt',
  nominee_name: 'Nominee Name',
  nominee_relationship: 'Nominee Relationship',
  nominee_phone: 'Nominee Phone Number',
  referral_code: 'Referral Code',
  referral_person_name: 'Referred By',
  current_referral_code: 'Current Referral Code',
  current_referral_name: 'Current Referral Name',
  original_submitting_staff: 'Original Submitting Staff',
  original_submitting_staff_code: 'Original Submitting Staff Code',
  original_submitting_staff_name: 'Original Submitting Staff Name',
  submitted_by_staff_code: 'Submitting Staff Code',
  submitted_by_staff_name: 'Submitting Staff Name',
  approved_by_name: 'Approved By',
  approved_by_role: 'Approver Role',
  approved_at: 'Approval Date',
  created_at: 'Registration Date',
  registered_by: 'Registration Submitted By',
  total_shares: 'Total Shares',
  total_share_amount: 'Total Share Value',
  total_savings_balance: 'Total Savings Balance',
  share_number: 'Share Number',
  source_type: 'Source Type',
  number_of_shares: 'Number of Shares',
  share_amount: 'Share Amount',
  total_amount: 'Total Amount',
  transaction_id: 'Transaction ID',
  submitted_at: 'Submitted Date',
  scheme_name: 'Scheme Name',
  scheme_code: 'Scheme Code',
  deposit_amount: 'Deposit Amount',
  application_status: 'Application Status',
  account_number: 'Account Number',
  account_balance: 'Account Balance',
  opened_at: 'Opened Date',
};

const SUMMARY_DETAIL_KEYS = new Set([
  'full_name',
  'member_name',
  'member_code',
  'branch_name',
  'branch_code',
  'application_status',
  'approval_status',
  'status',
  'total_shares',
  'total_share_amount',
  'shares',
  'registration_shares',
  'total_savings_balance',
  'savings_accounts',
  'workflow_audit',
]);

function isPresent(value) {
  return value !== null && value !== undefined && value !== '';
}

function humanizeValue(value) {
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatFieldLabel(path) {
  return path
    .split('.')
    .map((part) => {
      if (/^item \d+$/i.test(part)) return part.replace(/\b\w/g, (letter) => letter.toUpperCase());
      return DETAIL_LABELS[part] || humanizeValue(part);
    })
    .join(' / ');
}

function flattenAdditionalDetails(value, path = '', fields = []) {
  if (!isPresent(value)) return fields;
  if (Array.isArray(value)) {
    if (value.length === 0) return fields;
    if (value.every((item) => item === null || ['string', 'number', 'boolean'].includes(typeof item))) {
      fields.push({ key: path, value: value.filter(isPresent).join(', ') });
      return fields;
    }
    value.forEach((item, index) => {
      flattenAdditionalDetails(item, `${path}.Item ${index + 1}`, fields);
    });
    return fields;
  }
  if (typeof value === 'object') {
    Object.entries(value).forEach(([key, nestedValue]) => {
      flattenAdditionalDetails(nestedValue, path ? `${path}.${key}` : key, fields);
    });
    return fields;
  }
  if (path) fields.push({ key: path, value });
  return fields;
}

function getDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history/.test(normalizedKey)) return 'Workflow Audit';
  if (/aadhaar|aadhar|pan|kyc|document|screenshot/.test(normalizedKey)) return 'Identity & Documents';
  if (/nominee/.test(normalizedKey)) return 'Nominee Details';
  if (/payment|membership_fee|total_due|transaction/.test(normalizedKey)) return 'Registration & Payment';
  if (/branch|district|state|registered_by|referral/.test(normalizedKey)) return 'Branch & Referral';
  if (/approved|approval|created|application_code|status/.test(normalizedKey)) return 'Registration & Approval';
  return 'Additional Member Information';
}

function getAdditionalDetailGroups(details) {
  const groups = new Map();
  Object.entries(details || {}).forEach(([key, value]) => {
    if (SUMMARY_DETAIL_KEYS.has(key)) return;
    const fields = flattenAdditionalDetails(value, key);
    fields.forEach((field) => {
      const group = getDetailSection(field.key);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(field);
    });
  });
  if (isPresent(details?.workflow_audit)) {
    if (!groups.has('Workflow Audit')) groups.set('Workflow Audit', []);
    groups.get('Workflow Audit').push({ key: 'workflow_audit', value: details.workflow_audit });
  }
  const groupOrder = [
    'Additional Member Information',
    'Registration & Approval',
    'Branch & Referral',
    'Registration & Payment',
    'Identity & Documents',
    'Nominee Details',
    'Workflow Audit',
  ];
  return groupOrder
    .filter((group) => groups.has(group))
    .map((group) => [group, groups.get(group)]);
}

function formatCurrency(value) {
  if (!isPresent(value)) return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatCount(value) {
  if (!isPresent(value)) return '—';
  const count = Number(value);
  return Number.isFinite(count) ? new Intl.NumberFormat('en-IN').format(count) : String(value);
}

function formatDate(value) {
  if (!isPresent(value)) return '—';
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

function formatDetailValue(value, key, details) {
  if (!isPresent(value)) return '—';
  if (/aadhaar_number/i.test(key)) {
    const lastFour = details?.aadhaar_last4 || String(value).replace(/\D/g, '').slice(-4);
    return lastFour ? `•••• •••• ${lastFour}` : '•••• ••••';
  }
  if (/(amount|balance|fee|due)$/i.test(key)) return formatCurrency(value);
  if (/number_of_shares|total_shares/i.test(key)) return formatCount(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /(?:_at|_on|date_of_birth)$/i.test(key)) return formatDate(value);
  return String(value);
}

function getStatusTone(value) {
  const status = String(value || '').toLowerCase();
  if (/approved|paid|success|active|complete|verified/.test(status)) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (/pending|processing|review/.test(status)) return 'border-amber-200 bg-amber-50 text-amber-700';
  if (/reject|failed|cancel|inactive|unpaid/.test(status)) return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-slate-200 bg-slate-100 text-slate-600';
}

function StatusBadge({ value }) {
  if (!isPresent(value)) return <span className="text-sm text-slate-400">—</span>;
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${getStatusTone(value)}`}>
      {humanizeValue(value)}
    </span>
  );
}

function SummaryCard({ label, value, accent = false }) {
  return (
    <div className={`rounded-2xl border p-4 ${accent ? 'border-teal-200 bg-teal-50/80' : 'border-slate-200 bg-white'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-black ${accent ? 'text-teal-800' : 'text-slate-900'}`}>{value}</p>
    </div>
  );
}

function DetailValue({ value, fieldKey = '', details }) {
  if (!isPresent(value)) return <span className="text-slate-400">—</span>;
  if (/(?:^|\.)(?:payment_status|application_status|approval_status|status)$/i.test(fieldKey)) {
    return <StatusBadge value={value} />;
  }
  if (typeof value === 'string' && (fieldKey.endsWith('_url') || /^https?:\/\//i.test(value))) {
    const href = resolveMemberRegistrationQrUrl(value);
    if (href) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-teal-700 underline">
          View document <ExternalLink className="h-3.5 w-3.5" />
        </a>
      );
    }
  }
  return formatDetailValue(value, fieldKey, details);
}

function RecordField({ label, value, fieldKey = '', details, formatter }) {
  if (!isPresent(value)) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-800">
        {formatter ? formatter(value) : <DetailValue value={value} fieldKey={fieldKey} details={details} />}
      </dd>
    </div>
  );
}

function getMemberCode(member) {
  return String(member?.member_code || '').trim();
}

function getStaffIdentity(staff) {
  if (typeof staff === 'string' || typeof staff === 'number') {
    return { code: '', name: String(staff) };
  }
  if (!staff || typeof staff !== 'object') return { code: '', name: '' };
  return {
    code: staff.staff_code || staff.employee_code || staff.referral_code || staff.code || '',
    name: staff.full_name || staff.staff_name || staff.employee_name || staff.name || staff.username || '',
  };
}

function getCurrentReferral(member) {
  const referral = member.current_referral
    || member.referral_attribution
    || member.referral_staff
    || member.referrer
    || {};
  return {
    code: member.current_referral_code
      || member.referral_staff_code
      || member.referrer_code
      || member.referral_code
      || referral.staff_code
      || referral.employee_code
      || referral.referral_code
      || referral.code
      || '',
    name: member.current_referral_name
      || member.referral_staff_name
      || member.referrer_name
      || member.referral_person_name
      || referral.full_name
      || referral.staff_name
      || referral.name
      || '',
  };
}

function getOriginalSubmittingStaff(member) {
  const staff = member.original_submitting_staff
    || member.original_submitted_by_staff
    || member.original_submitted_by
    || member.submitted_by_staff
    || member.registered_by_staff
    || member.registered_by
    || member.created_by
    || member.submitted_by
    || {};
  const identity = getStaffIdentity(staff);
  return {
    code: member.original_submitting_staff_code
      || member.original_submitted_by_staff_code
      || member.submitted_by_staff_code
      || identity.code,
    name: member.original_submitting_staff_name
      || member.original_submitted_by_staff_name
      || member.submitted_by_staff_name
      || identity.name,
  };
}

export default function SuperAdminApprovedMembersSection({ branchCode = '' }) {
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedMember, setSelectedMember] = useState(null);
  const [memberDetails, setMemberDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [referralEditMember, setReferralEditMember] = useState(null);
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [referralSaving, setReferralSaving] = useState(false);
  const [referralEditError, setReferralEditError] = useState('');
  const [referralNotice, setReferralNotice] = useState('');
  const detailRequestId = useRef(0);

  const additionalDetailGroups = useMemo(
    () => getAdditionalDetailGroups(memberDetails),
    [memberDetails],
  );
  const shareRecords = useMemo(() => {
    if (!memberDetails) return [];
    const records = [];
    if (
      memberDetails.registration_shares
      && typeof memberDetails.registration_shares === 'object'
      && !Array.isArray(memberDetails.registration_shares)
      && Object.values(memberDetails.registration_shares).some(isPresent)
    ) {
      records.push({
        title: 'Initial Registration Shares',
        record: memberDetails.registration_shares,
      });
    }
    if (Array.isArray(memberDetails.shares)) {
      memberDetails.shares.forEach((record, index) => {
        if (record && typeof record === 'object' && !Array.isArray(record)) {
          records.push({ title: `Share Purchase ${index + 1}`, record });
        }
      });
    }
    return records;
  }, [memberDetails]);
  const savingsAccounts = useMemo(
    () => (Array.isArray(memberDetails?.savings_accounts)
      ? memberDetails.savings_accounts.filter((account) => account && typeof account === 'object')
      : []),
    [memberDetails],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalizedSearch = searchInput.trim();
      if (normalizedSearch !== search) {
        setPage(1);
        setSearch(normalizedSearch);
        setLoading(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    let active = true;
    const offset = (page - 1) * PAGE_LIMIT;
    getSuperAdminApprovedMemberApplications({
      branchCode,
      search,
      limit: PAGE_LIMIT,
      offset,
    })
      .then((response) => {
        const payload = response?.data && typeof response.data === 'object'
          ? response.data
          : response;
        if (!Array.isArray(payload?.items)) {
          throw new Error('The approved member response is not a valid paginated result.');
        }
        if (active) {
          setMembers(payload.items);
          setTotal(Number(payload.total) || 0);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load approved members.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [branchCode, page, refreshVersion, search]);

  const handleOpenDetails = useCallback(async (member) => {
    const memberCode = getMemberCode(member);
    if (!memberCode) return;

    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setSelectedMember(member);
    setMemberDetails(null);
    setDetailError('');
    setDetailLoading(true);

    try {
      const response = await getSuperAdminApprovedMemberApplicationDetail(memberCode);
      const payload = response?.data && typeof response.data === 'object'
        ? response.data
        : response;
      const details = payload?.member && typeof payload.member === 'object'
        ? payload.member
        : payload;
      if (!details || typeof details !== 'object' || Array.isArray(details)) {
        throw new Error('The approved member detail response is invalid.');
      }
      if (detailRequestId.current === requestId) setMemberDetails(details);
    } catch (requestError) {
      if (detailRequestId.current === requestId) {
        setDetailError(requestError.message || 'Unable to load member details.');
      }
    } finally {
      if (detailRequestId.current === requestId) setDetailLoading(false);
    }
  }, []);

  const closeDetails = () => {
    detailRequestId.current += 1;
    setSelectedMember(null);
    setMemberDetails(null);
    setDetailError('');
    setDetailLoading(false);
  };

  const refreshMembers = () => {
    setLoading(true);
    setRefreshVersion((version) => version + 1);
  };

  const handleUpdateReferralCode = async (event, referralCode) => {
    event.preventDefault();
    if (!referralEditMember) return;
    const memberCode = getMemberCode(referralEditMember);
    const normalizedReferralCode = referralCode === null ? null : referralCode.trim();
    if (!memberCode) {
      setReferralEditError('This approved member is missing its member code.');
      return;
    }
    if (normalizedReferralCode !== null && !normalizedReferralCode) {
      setReferralEditError('Enter a staff referral code or choose Clear Referrer.');
      return;
    }

    setReferralSaving(true);
    setReferralEditError('');
    setReferralNotice('');
    try {
      await updateSuperAdminApprovedMemberReferralCode(memberCode, normalizedReferralCode);
      setReferralEditMember(null);
      setReferralCodeInput('');
      setReferralNotice(
        normalizedReferralCode
          ? 'The member referral code was updated.'
          : 'The member referral code was cleared.',
      );
      setLoading(true);
      setRefreshVersion((version) => version + 1);
    } catch (requestError) {
      setReferralEditError(requestError.message || 'Unable to update the member referral code.');
    } finally {
      setReferralSaving(false);
    }
  };

  const handleSearchChange = (event) => {
    setSearchInput(event.target.value);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const lastItem = Math.min(page * PAGE_LIMIT, total);
  const approvalStatus = memberDetails?.application_status
    || memberDetails?.approval_status
    || memberDetails?.status
    || selectedMember?.application_status
    || selectedMember?.approval_status
    || selectedMember?.status;

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900">Approved Members</h2>
            <p className="mt-1 text-sm text-slate-500">
              Search approved registrations and inspect the complete member record.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 sm:w-72">
              <span className="sr-only">Search approved members</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={handleSearchChange}
                maxLength={100}
                placeholder="Search name, member ID, phone..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <button
              type="button"
              onClick={refreshMembers}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 transition hover:bg-teal-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {referralNotice && (
          <div role="status" className="border-b border-emerald-100 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
            {referralNotice}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
            Loading approved members...
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center">
            <p className="text-sm font-medium text-rose-700">{error}</p>
            <button
              type="button"
              onClick={refreshMembers}
              className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
            >
              Try again
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {search ? 'No approved members match your search.' : 'There are no approved members to display.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  {[
                    'Member ID',
                    'Full Name',
                    'Phone',
                    'Branch',
                    'Current Referrer',
                    'Original Submitted By',
                    'Approved At',
                  ].map((heading) => (
                    <th key={heading} className="border-b border-r border-slate-200 px-4 py-3 last:border-r-0">
                      {heading}
                    </th>
                  ))}
                  <th className="border-b border-slate-200 px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member, index) => {
                  const memberCode = getMemberCode(member);
                  const currentReferral = getCurrentReferral(member);
                  const originalSubmitter = getOriginalSubmittingStaff(member);
                  return (
                    <tr key={memberCode || member.application_code || index} className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}>
                      <td className="max-w-40 truncate border-b border-r border-slate-200 px-4 py-3 font-mono text-xs font-bold text-teal-800" title={memberCode || ''}>
                        {memberCode || '—'}
                      </td>
                      <td className="max-w-56 truncate border-b border-r border-slate-200 px-4 py-3 font-semibold text-slate-800" title={member.full_name || ''}>
                        {member.full_name || '—'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {member.phone || '—'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <span className="font-semibold">{member.branch_name || '—'}</span>
                        {member.branch_code && <span className="ml-1 text-xs text-slate-500">({member.branch_code})</span>}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div className="font-semibold">{currentReferral.name || currentReferral.code || '—'}</div>
                        {currentReferral.name && currentReferral.code && (
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{currentReferral.code}</div>
                        )}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div className="font-semibold">{originalSubmitter.name || originalSubmitter.code || '—'}</div>
                        {originalSubmitter.name && originalSubmitter.code && (
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{originalSubmitter.code}</div>
                        )}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {member.approved_at ? new Date(member.approved_at).toLocaleString() : '—'}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-3 text-center">
                        <div className="flex min-w-40 flex-col items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReferralEditMember(member);
                              setReferralCodeInput(currentReferral.code);
                              setReferralEditError('');
                              setReferralNotice('');
                            }}
                            disabled={!memberCode}
                            title={!memberCode ? 'Member code is unavailable for this record' : undefined}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Update Referral Code
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(member)}
                            disabled={!memberCode}
                            title={!memberCode ? 'Member code is unavailable for this record' : undefined}
                            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Details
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

        {!loading && !error && total > 0 && (
          <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {firstItem}–{lastItem} of {total} approved members</span>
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

      {referralEditMember && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/60 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="approved-member-referral-title"
            onSubmit={(event) => handleUpdateReferralCode(event, referralCodeInput)}
            className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="approved-member-referral-title" className="text-lg font-black text-slate-900">
                  Update Referral Code
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Member {getMemberCode(referralEditMember)}. The original submitting staff attribution remains unchanged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReferralEditMember(null)}
                disabled={referralSaving}
                aria-label="Close referral editor"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label htmlFor="approved-member-referral-code" className="block text-sm font-bold text-slate-700">
              Staff referral code
              <input
                id="approved-member-referral-code"
                type="text"
                value={referralCodeInput}
                onChange={(event) => setReferralCodeInput(event.target.value)}
                maxLength={100}
                autoComplete="off"
                placeholder="Enter staff code"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            {referralEditError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {referralEditError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReferralEditMember(null)}
                disabled={referralSaving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={(event) => handleUpdateReferralCode(event, null)}
                disabled={referralSaving}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 disabled:opacity-50"
              >
                {referralSaving ? 'Updating...' : 'Clear Referrer'}
              </button>
              <button
                type="submit"
                disabled={referralSaving}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {referralSaving ? 'Updating...' : 'Update Referrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedMember && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
          role="presentation"
          onClick={closeDetails}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="super-admin-approved-member-title"
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Member Registration</p>
                <h2 id="super-admin-approved-member-title" className="mt-1 break-words text-lg font-black text-slate-900">
                  Approved Member Details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Application Reference: {memberDetails?.application_code || selectedMember.application_code || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                aria-label="Close member details"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              {detailLoading ? (
                <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
                  Loading complete member details...
                </div>
              ) : detailError ? (
                <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
                  <p>{detailError}</p>
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(selectedMember)}
                    className="mt-3 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    Try again
                  </button>
                </div>
              ) : memberDetails ? (
                <div className="space-y-6">
                  <section className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/80 to-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Member Information</h3>
                        <p className="mt-1 text-lg font-black text-slate-900">
                          {memberDetails.full_name || selectedMember.full_name || '—'}
                        </p>
                      </div>
                      <div className="flex flex-col items-start gap-1.5 sm:items-end">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Approval Status</span>
                        <StatusBadge value={approvalStatus} />
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <RecordField label="Member ID" value={memberDetails.member_code || selectedMember.member_code} />
                      <RecordField label="Branch Name" value={memberDetails.branch_name || selectedMember.branch_name} />
                      <RecordField label="Branch Code" value={memberDetails.branch_code || selectedMember.branch_code} />
                      <RecordField label="Phone Number" value={memberDetails.phone || selectedMember.phone} />
                    </dl>
                  </section>

                  <section className="space-y-3">
                    <div>
                      <h3 className="text-base font-black text-slate-900">Share Details</h3>
                      <p className="mt-1 text-sm text-slate-500">Member share totals and individual share records.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <SummaryCard label="Total Shares" value={formatCount(memberDetails.total_shares)} />
                      <SummaryCard label="Total Share Value" value={formatCurrency(memberDetails.total_share_amount)} accent />
                    </div>
                    {shareRecords.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                        No share purchase records are available.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {shareRecords.map(({ title, record }, index) => {
                          const approvalValue = record.approval_status || record.status;
                          return (
                            <article key={`${record.share_number || title}-${index}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <h4 className="font-bold text-slate-900">{title}</h4>
                                  {isPresent(record.share_number) && (
                                    <p className="mt-1 text-xs font-mono text-slate-500">
                                      Share Number: {record.share_number}
                                    </p>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {isPresent(record.payment_status) && (
                                    <div className="space-y-1">
                                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Payment Status</p>
                                      <StatusBadge value={record.payment_status} />
                                    </div>
                                  )}
                                  {isPresent(approvalValue) && (
                                    <div className="space-y-1">
                                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                        {isPresent(record.approval_status) ? 'Approval Status' : 'Status'}
                                      </p>
                                      <StatusBadge value={approvalValue} />
                                    </div>
                                  )}
                                </div>
                              </div>
                              <dl className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                                <RecordField label="Source Type" value={record.source_type} />
                                <RecordField label="Number of Shares" value={record.number_of_shares} formatter={formatCount} />
                                <RecordField label="Share Amount" value={record.share_amount} formatter={formatCurrency} />
                                <RecordField label="Total Amount" value={record.total_amount} formatter={formatCurrency} />
                                <RecordField label="Payment Method" value={record.payment_method} />
                                <RecordField label="Transaction ID" value={record.transaction_id || record.payment_transaction_id} />
                                <RecordField label="Submitted Date" value={record.submitted_at} formatter={formatDate} />
                                <RecordField label="Approved Date" value={record.approved_at} formatter={formatDate} />
                              </dl>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-3">
                    <div>
                      <h3 className="text-base font-black text-slate-900">Savings Details</h3>
                      <p className="mt-1 text-sm text-slate-500">Savings balance and linked account information.</p>
                    </div>
                    <SummaryCard
                      label="Total Savings Balance"
                      value={formatCurrency(memberDetails.total_savings_balance)}
                      accent
                    />
                    {savingsAccounts.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                        No savings accounts are available.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                        {savingsAccounts.map((account, index) => (
                          <article key={account.account_number || account.application_code || index} className="rounded-2xl border border-slate-200 bg-white p-4">
                            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-slate-900">
                                  {account.scheme_name || `Savings Account ${index + 1}`}
                                </h4>
                                {isPresent(account.account_number) && (
                                  <p className="mt-1 text-xs font-mono text-slate-500">
                                    Account Number: {account.account_number}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {isPresent(account.application_status) && (
                                  <div className="space-y-1">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Application Status</p>
                                    <StatusBadge value={account.application_status} />
                                  </div>
                                )}
                                {isPresent(account.payment_status) && (
                                  <div className="space-y-1">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Payment Status</p>
                                    <StatusBadge value={account.payment_status} />
                                  </div>
                                )}
                              </div>
                            </div>
                            <dl className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
                              <RecordField label="Scheme Name" value={account.scheme_name} />
                              <RecordField label="Scheme Code" value={account.scheme_code} />
                              <RecordField label="Deposit Amount" value={account.deposit_amount} formatter={formatCurrency} />
                              <RecordField label="Payment Method" value={account.payment_method} />
                              <RecordField label="Transaction ID" value={account.payment_transaction_id} />
                              <RecordField label="Account Balance" value={account.account_balance} formatter={formatCurrency} />
                              <RecordField label="Opened Date" value={account.opened_at} formatter={formatDate} />
                              <RecordField label="Created Date" value={account.created_at} formatter={formatDate} />
                            </dl>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  {additionalDetailGroups.map(([group, fields]) => (
                    <section key={group} className="space-y-3">
                      <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-900">{group}</h3>
                      {group === 'Workflow Audit' ? (
                        <WorkflowAuditTimeline
                          value={memberDetails.workflow_audit}
                          fallbackCreatedAt={memberDetails.created_at}
                        />
                      ) : (
                        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {fields.map(({ key, value }) => (
                            <div key={key} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                {formatFieldLabel(key)}
                              </dt>
                              <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                                <DetailValue value={value} fieldKey={key} details={memberDetails} />
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </section>
                  ))}
                </div>
              ) : null}
            </div>

            <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={closeDetails}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
