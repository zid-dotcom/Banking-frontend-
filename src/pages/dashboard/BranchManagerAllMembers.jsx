import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  Eye,
  IndianRupee,
  Landmark,
  Loader2,
  RefreshCw,
  Search,
  TrendingUp,
  UserRound,
  Wallet,
  WalletCards,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  getBranchAccountantApprovedMembers,
  getBranchAccountantApprovedMemberInvestments,
  getBranchAccountantApprovedMemberFixedDeposits,
  getBranchAccountantApprovedMemberProfile,
  getBranchAccountantApprovedMemberSavingsAccounts,
  getBranchAccountantApprovedMemberShares,
  getBranchManagerApprovedMembers,
  getBranchManagerApprovedMemberInvestments,
  getBranchManagerApprovedMemberFixedDeposits,
  getBranchManagerApprovedMemberProfile,
  getBranchManagerApprovedMemberSavingsAccounts,
  getBranchManagerApprovedMemberShares,
  getDistrictAccountantApprovedMembers,
  getDistrictAccountantApprovedMemberInvestments,
  getDistrictAccountantApprovedMemberFixedDeposits,
  getDistrictAccountantApprovedMemberProfile,
  getDistrictAccountantApprovedMemberSavingsAccounts,
  getDistrictAccountantApprovedMemberShares,
} from '../../services/branchManagerApprovedMemberService';
import {
  getSuperAdminApprovedMemberInvestments,
  getSuperAdminApprovedMemberFixedDeposits,
  getSuperAdminApprovedMemberProfile,
  getSuperAdminApprovedMemberSavingsAccounts,
  getSuperAdminApprovedMemberShares,
} from '../../services/memberRegistrationApiService';
import { getDistrictAccountantBranches } from '../../services/staffAccountApplicationApiService';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';

const PAGE_SIZE = 10;
const DETAIL_TABS = [
  {
    id: 'profile',
    label: 'Profile',
    icon: UserRound,
    load: getBranchManagerApprovedMemberProfile,
    branchAccountantLoad: getBranchAccountantApprovedMemberProfile,
    districtLoad: getDistrictAccountantApprovedMemberProfile,
    superAdminLoad: getSuperAdminApprovedMemberProfile,
  },
  {
    id: 'savings',
    label: 'Savings Accounts',
    icon: Wallet,
    load: getBranchManagerApprovedMemberSavingsAccounts,
    branchAccountantLoad: getBranchAccountantApprovedMemberSavingsAccounts,
    districtLoad: getDistrictAccountantApprovedMemberSavingsAccounts,
    superAdminLoad: getSuperAdminApprovedMemberSavingsAccounts,
    collectionKeys: ['savings_accounts', 'member_savings_accounts', 'accounts', 'records', 'items', 'results'],
  },
  {
    id: 'shares',
    label: 'Shares',
    icon: Coins,
    load: getBranchManagerApprovedMemberShares,
    branchAccountantLoad: getBranchAccountantApprovedMemberShares,
    districtLoad: getDistrictAccountantApprovedMemberShares,
    superAdminLoad: getSuperAdminApprovedMemberShares,
    collectionKeys: ['shares', 'share_holdings', 'share_records', 'share_purchases', 'records', 'items', 'results'],
  },
  {
    id: 'investments',
    label: 'Investments',
    icon: TrendingUp,
    load: getBranchManagerApprovedMemberInvestments,
    branchAccountantLoad: getBranchAccountantApprovedMemberInvestments,
    districtLoad: getDistrictAccountantApprovedMemberInvestments,
    superAdminLoad: getSuperAdminApprovedMemberInvestments,
    collectionKeys: ['investments', 'investment_enrollments', 'enrollments', 'applications', 'records', 'items', 'results'],
  },
  {
    id: 'fixed_deposits',
    label: 'Fixed Deposit',
    icon: Landmark,
    load: getBranchManagerApprovedMemberFixedDeposits,
    branchAccountantLoad: getBranchAccountantApprovedMemberFixedDeposits,
    districtLoad: getDistrictAccountantApprovedMemberFixedDeposits,
    superAdminLoad: getSuperAdminApprovedMemberFixedDeposits,
    collectionKeys: ['fixed_deposit_accounts', 'fixed_deposits', 'fd_accounts', 'fd_mis_accounts', 'accounts', 'records', 'items', 'results'],
  },
];
const PRIVATE_FIELD = /password|passwd|secret|access_?token|refresh_?token|activation_?code|otp|authorization|api_?key|private_?key/i;

function getSources(response) {
  const sources = [];
  let current = response;
  while (current && typeof current === 'object' && !sources.includes(current)) {
    sources.push(current);
    if (Array.isArray(current) || !Object.prototype.hasOwnProperty.call(current, 'data')) break;
    current = current.data;
  }
  return sources;
}

function getMemberPage(response, offset, pageSize) {
  const sources = getSources(response);
  let members;
  for (const source of sources) {
    if (Array.isArray(source)) {
      members = source;
      break;
    }
    members = source.approved_members
      || source.members
      || source.items
      || source.results
      || source.records;
    if (Array.isArray(members)) break;
  }
  if (!Array.isArray(members)) {
    throw new Error('The approved members response did not contain a valid list.');
  }

  const totalValue = sources
    .map((source) => (
      source.total_count
      ?? source.total_members
      ?? source.total
      ?? source.count
      ?? source.pagination?.total_count
      ?? source.pagination?.total
      ?? source.pagination?.count
    ))
    .find((value) => value !== undefined && value !== null && Number.isFinite(Number(value)));
  const total = totalValue === undefined ? null : Number(totalValue);
  const hasNext = total === null
    ? Boolean(sources.some((source) => source.next || source.next_page || source.pagination?.has_next))
      || members.length === pageSize
    : offset + members.length < total;
  return {
    members: members.filter((member) => member && typeof member === 'object' && !Array.isArray(member)),
    total,
    hasNext,
  };
}

function getBranchesList(response) {
  const sources = getSources(response);
  for (const source of sources) {
    if (Array.isArray(source)) return source;
    const branches = source.branches || source.items || source.results;
    if (Array.isArray(branches)) return branches;
  }
  throw new Error('The district branches response did not contain a valid list.');
}

function getBranchCode(branch) {
  return branch?.branch_code
    || branch?.code
    || branch?.branch?.branch_code
    || branch?.office_code;
}

function getBranchName(branch) {
  return branch?.branch_name
    || branch?.name
    || branch?.office_name
    || branch?.branch?.branch_name
    || getBranchCode(branch);
}

function getMemberId(member) {
  return member?.member_id ?? member?.member?.member_id ?? member?.id ?? member?.member?.id;
}

function displayValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function firstValue(...values) {
  return values.find((value) => value !== null && value !== undefined && String(value).trim() !== '');
}

function hasValue(value) {
  return value !== null
    && value !== undefined
    && String(value).trim() !== ''
    && String(value).trim() !== '—';
}

function formatCurrency(value) {
  if (!hasValue(value)) return '—';
  const amount = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(amount)) return displayValue(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value, includeTime = false) {
  if (!hasValue(value)) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return displayValue(value);
  return date.toLocaleString('en-IN', includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

function maskIdentifier(value) {
  if (!hasValue(value)) return '—';
  const compact = String(value).replace(/\s/g, '');
  if (compact.length <= 4) return '•'.repeat(Math.max(4, compact.length));
  return `${'•'.repeat(Math.min(8, compact.length - 4))}${compact.slice(-4)}`;
}

function formatLabel(value) {
  return value
    .replace(/\./g, ' / ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getNestedFields(value, parentKey = '', fields = [], ignoredKeys = new Set()) {
  if (value === null || value === undefined || PRIVATE_FIELD.test(parentKey)) return fields;
  if (Array.isArray(value)) {
    if (value.length && !value.some((item) => item && typeof item === 'object')) {
      fields.push({ key: parentKey, value: value.join(', ') });
    }
    return fields;
  }
  if (typeof value === 'object') {
    Object.entries(value).forEach(([key, nestedValue]) => {
      const fieldKey = parentKey ? `${parentKey}.${key}` : key;
      if (!PRIVATE_FIELD.test(key) && !ignoredKeys.has(key)) {
        getNestedFields(nestedValue, fieldKey, fields, ignoredKeys);
      }
    });
    return fields;
  }
  if (parentKey) fields.push({ key: parentKey, value });
  return fields;
}

function normalizeCollectionResponse(response, collectionKeys, label) {
  const sources = getSources(response);
  let records = sources.find(Array.isArray);
  if (!records) {
    for (const source of sources) {
      records = collectionKeys.map((key) => source?.[key]).find(Array.isArray);
      if (records) break;
    }
  }
  if (!records) throw new Error(`${label} response did not contain a valid list.`);

  const metadata = sources
    .filter((source) => !Array.isArray(source))
    .reverse()
    .reduce((combined, source) => ({ ...combined, ...source }), {});
  return {
    ...metadata,
    records: records.filter((record) => record && typeof record === 'object' && !Array.isArray(record)),
  };
}

function getProfileData(response) {
  const sources = getSources(response);
  for (const source of sources) {
    for (const key of ['profile', 'member_profile', 'member', 'user', 'personal_details']) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        return source[key];
      }
    }
  }
  return sources[sources.length - 1] || {};
}

function getSafeExternalUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function getMemberName(member) {
  return member?.full_name
    || member?.member_name
    || member?.name
    || member?.member?.full_name
    || member?.member?.name
    || '—';
}

function getMemberCode(member) {
  return member?.member_code
    || member?.user_code
    || member?.member?.member_code
    || member?.member?.user_code
    || '—';
}

function StatusBadge({ value }) {
  if (!hasValue(value)) return null;
  const normalized = String(value).toLowerCase();
  const tone = /approved|complete|paid|success|active|credited/.test(normalized)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /pending|processing|initiated/.test(normalized)
      ? 'bg-amber-50 text-amber-700 ring-amber-200'
      : /reject|fail|declin|cancel/.test(normalized)
        ? 'bg-rose-50 text-rose-700 ring-rose-200'
        : 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span className={`inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {String(value).replace(/[_-]+/g, ' ')}
    </span>
  );
}

function Detail({ label, value, children, wide = false }) {
  if (!hasValue(value) && !children) return null;
  return (
    <div className={`min-w-0 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 break-words whitespace-pre-wrap text-sm font-semibold text-slate-800">
        {children || displayValue(value)}
      </dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="mb-4 text-base font-black text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

function ProfileDossier({ response }) {
  const profile = getProfileData(response);
  const nominee = profile.nominee && typeof profile.nominee === 'object' ? profile.nominee : {};
  const address = firstValue(
    profile.address,
    [
      profile.building_no,
      profile.street,
      profile.city,
      profile.district,
      profile.state,
      profile.country,
      profile.zip_code || profile.postal_code,
    ].filter(hasValue).join(', '),
  );
  const aadhaar = firstValue(profile.aadhaar_masked, profile.aadhaar_number, profile.aadhar_number);
  const aadhaarFront = getSafeExternalUrl(firstValue(profile.aadhaar_front_url, profile.aadhaar_front, profile.aadhar_front_url, profile.aadhar_front));
  const aadhaarBack = getSafeExternalUrl(firstValue(profile.aadhaar_back_url, profile.aadhaar_back, profile.aadhar_back_url, profile.aadhar_back));
  const paymentScreenshot = getSafeExternalUrl(firstValue(profile.payment_screenshot_url, profile.payment_proof_url));
  const excludedFields = new Set([
    'id', 'member_id', 'member_code', 'user_code', 'full_name', 'member_name', 'name',
    'phone', 'phone_number', 'mobile', 'email', 'date_of_birth', 'dob', 'address',
    'building_no', 'street', 'city', 'district', 'state', 'country', 'zip_code', 'postal_code',
    'aadhaar_number', 'aadhaar_masked', 'aadhaar_last4', 'aadhar_number', 'pan_number', 'pan_masked',
    'pan_last4', 'pan_last_4', 'aadhaar_front', 'aadhaar_front_url', 'aadhar_front',
    'aadhar_front_url', 'aadhaar_back', 'aadhaar_back_url', 'aadhar_back', 'aadhar_back_url',
    'payment_screenshot_url', 'payment_proof_url', 'nominee', 'nominee_name',
    'nominee_relationship', 'relationship', 'relationship_type', 'nominee_phone', 'nominee_mobile',
    'membership_fee', 'fee_amount', 'payment_status', 'payment_method', 'membership_payment_method',
    'transaction_id', 'payment_transaction_id', 'approved_at', 'approved_date',
  ]);
  const additionalFields = getNestedFields(
    Object.fromEntries(Object.entries(profile).filter(([key]) => !excludedFields.has(key.toLowerCase()))),
  );
  const hasIdentityDetails = [aadhaar, profile.pan_last4, profile.pan_last_4, profile.pan_masked, profile.pan_number, aadhaarFront, aadhaarBack]
    .some(hasValue);
  const hasNomineeDetails = [
    profile.nominee_name,
    nominee.nominee_name,
    nominee.name,
    profile.nominee_relationship,
    profile.relationship,
    profile.relationship_type,
    nominee.relationship,
    nominee.relationship_type,
    profile.nominee_phone,
    profile.nominee_mobile,
    nominee.phone,
    nominee.mobile,
  ].some(hasValue);
  const hasPaymentDetails = [
    profile.payment_status,
    profile.payment_method,
    profile.membership_payment_method,
    profile.transaction_id,
    profile.payment_transaction_id,
    profile.membership_fee,
    profile.fee_amount,
    profile.approved_at,
    profile.approved_date,
    paymentScreenshot,
  ].some(hasValue);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-50/80 to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700">Member Profile</h3>
            <p className="mt-1 text-xl font-black text-slate-900">
              {firstValue(profile.full_name, profile.member_name, profile.name) || 'Member'}
            </p>
            <p className="mt-1 text-sm text-slate-500">Member ID: {displayValue(firstValue(profile.member_code, profile.user_code, profile.member_id, profile.id))}</p>
          </div>
          <StatusBadge value={firstValue(profile.application_status, profile.approval_status, profile.status)} />
        </div>
      </section>

      {[profile.full_name, profile.member_name, profile.name, profile.phone, profile.phone_number, profile.mobile, profile.email, profile.date_of_birth, profile.dob, address, profile.gender].some(hasValue) && (
      <Section title="Personal Information">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Full Name" value={firstValue(profile.full_name, profile.member_name, profile.name)} />
          <Detail label="Phone" value={firstValue(profile.phone, profile.phone_number, profile.mobile)} />
          <Detail label="Email" value={profile.email} />
          <Detail label="Date of Birth" value={formatDate(firstValue(profile.date_of_birth, profile.dob))} />
          <Detail label="Address" value={address} wide />
          <Detail label="Gender" value={profile.gender} />
        </dl>
      </Section>)}

      {hasIdentityDetails && <Section title="Identity & KYC">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Aadhaar Number" value={aadhaar ? maskIdentifier(aadhaar) : null} />
          <Detail label="PAN Number" value={profile.pan_last4 || profile.pan_last_4 ? `•••• ${String(profile.pan_last4 || profile.pan_last_4).slice(-4)}` : null} />
          <Detail label="Aadhaar Front">
            {aadhaarFront && <a href={aadhaarFront} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline">View Document</a>}
          </Detail>
          <Detail label="Aadhaar Back">
            {aadhaarBack && <a href={aadhaarBack} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline">View Document</a>}
          </Detail>
        </dl>
      </Section>}

      {hasNomineeDetails && <Section title="Nominee Details">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Nominee Name" value={firstValue(profile.nominee_name, nominee.nominee_name, nominee.name)} />
          <Detail label="Relationship" value={firstValue(profile.nominee_relationship, profile.relationship, profile.relationship_type, nominee.relationship, nominee.relationship_type)} />
          <Detail label="Nominee Phone" value={firstValue(profile.nominee_phone, profile.nominee_mobile, nominee.phone, nominee.mobile)} />
        </dl>
      </Section>}

      {hasPaymentDetails && <Section title="Membership Payment">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hasValue(profile.payment_status) && <Detail label="Payment Status"><StatusBadge value={profile.payment_status} /></Detail>}
          <Detail label="Payment Method" value={firstValue(profile.payment_method, profile.membership_payment_method)} />
          <Detail label="Transaction ID" value={firstValue(profile.transaction_id, profile.payment_transaction_id)} />
          <Detail label="Membership Fee" value={formatCurrency(firstValue(profile.membership_fee, profile.fee_amount))} />
          <Detail label="Approved Date" value={formatDate(firstValue(profile.approved_at, profile.approved_date), true)} />
          <Detail label="Payment Screenshot">
            {paymentScreenshot && <a href={paymentScreenshot} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline">View Payment Screenshot</a>}
          </Detail>
        </dl>
      </Section>}

      {additionalFields.length > 0 && (
        <Section title="Additional Information">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {additionalFields.map(({ key, value }, index) => {
              const url = getSafeExternalUrl(value);
              return (
                <Detail
                  key={`${key}-${index}`}
                  label={formatLabel(key)}
                  value={url ? null : formatRecordValue(key, value)}
                >
                  {url && <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline">View</a>}
                </Detail>
              );
            })}
          </dl>
        </Section>
      )}
    </div>
  );
}

function formatRecordValue(key, value) {
  if (/account_number|account_no/i.test(key)) return maskIdentifier(value);
  if (/amount|balance|deposit|fee|share_value|total_value/i.test(key) && Number.isFinite(Number(value))) {
    return formatCurrency(value);
  }
  if (/(?:_at|_on|_date|date_of_birth)$/i.test(key)) return formatDate(value, /_at$/.test(key));
  if (/status/i.test(key)) return String(value).replace(/[_-]+/g, ' ');
  return displayValue(value);
}

function getRecordTitle(record, sectionId, index) {
  if (sectionId === 'savings') {
    return firstValue(record.scheme_name, record.scheme?.name, record.scheme_code) || `Savings Account ${index + 1}`;
  }
  if (sectionId === 'shares') {
    const number = firstValue(record.share_number, record.number, record.application_code);
    return number ? `Share ${number}` : `Share Holding ${index + 1}`;
  }
  if (sectionId === 'fixed_deposits') {
    return firstValue(
      record.scheme_name,
      record.scheme?.name,
      record.product_name,
      record.account_number,
      record.fd_account_number,
    ) || `Fixed Deposit ${index + 1}`;
  }
  return firstValue(
    record.scheme_name,
    record.scheme?.name,
    record.product_name,
    record.enrollment_code,
    record.application_code,
  ) || `Investment ${index + 1}`;
}

function RecordCard({ record, sectionId, index }) {
  const fields = getNestedFields(record);
  const relatedGroups = Object.entries(record)
    .filter(([, value]) => Array.isArray(value) && value.some((item) => item && typeof item === 'object'))
    .map(([key, records]) => [key, records]);
  const status = firstValue(record.status, record.application_status, record.approval_status, record.workflow_status);
  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-black text-slate-900">{getRecordTitle(record, sectionId, index)}</h3>
        <StatusBadge value={status} />
      </div>
      {fields.length > 0 && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(({ key, value }, fieldIndex) => {
            const url = getSafeExternalUrl(value);
            return (
              <Detail key={`${key}-${fieldIndex}`} label={formatLabel(key)} value={url ? null : formatRecordValue(key, value)}>
                {url && <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline">View</a>}
              </Detail>
            );
          })}
        </dl>
      )}
      {relatedGroups.map(([key, records]) => (
        <section key={key} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">{formatLabel(key)}</h4>
          <div className="space-y-3">
            {records.map((relatedRecord, relatedIndex) => (
              <dl key={relatedRecord.id || relatedRecord.transaction_id || relatedIndex} className="grid grid-cols-1 gap-3 border-b border-slate-200 pb-3 last:border-0 last:pb-0 sm:grid-cols-2 lg:grid-cols-3">
                {getNestedFields(relatedRecord).map(({ key: fieldKey, value }, fieldIndex) => (
                  <Detail key={`${fieldKey}-${fieldIndex}`} label={formatLabel(fieldKey)} value={formatRecordValue(fieldKey, value)} />
                ))}
              </dl>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}

function getInvestmentScheme(record) {
  return record.scheme && typeof record.scheme === 'object' && !Array.isArray(record.scheme)
    ? record.scheme
    : {};
}

function getInvestmentValue(record, ...keys) {
  const scheme = getInvestmentScheme(record);
  const member = record.member && typeof record.member === 'object' ? record.member : {};
  const values = {
    member_name: [record.member_name, member.member_name, member.full_name, member.name],
    member_code: [record.member_code, member.member_code, member.user_code],
    scheme_name: [record.scheme_name, scheme.scheme_name, scheme.name],
    scheme_code: [record.scheme_code, scheme.scheme_code, scheme.code],
    scheme_description: [record.scheme_description, scheme.scheme_description, scheme.description],
    daily_amount: [record.daily_amount, scheme.daily_amount],
    weekly_amount: [record.weekly_amount, scheme.weekly_amount],
    monthly_amount: [record.monthly_amount, scheme.monthly_amount],
    term_months: [record.term_months, scheme.term_months],
    annual_interest_rate: [record.annual_interest_rate, scheme.annual_interest_rate],
    interest_method: [record.interest_method, scheme.interest_method],
    early_withdrawal_allowed: [record.early_withdrawal_allowed, scheme.early_withdrawal_allowed],
    early_withdrawal_penalty_percent: [record.early_withdrawal_penalty_percent, scheme.early_withdrawal_penalty_percent],
  };
  return firstValue(...keys.flatMap((key) => values[key] || [record[key]]));
}

function getInvestmentStatus(record) {
  return firstValue(record.application_status, record.status, record.approval_status);
}

function InvestmentPurchaseCard({ record, onViewDetails }) {
  const status = getInvestmentStatus(record);
  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-200 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Investment purchase</p>
          <h3 className="mt-1 break-words text-lg font-black text-slate-900">
            {displayValue(getInvestmentValue(record, 'scheme_name'))}
          </h3>
          <p className="mt-1 font-mono text-xs text-slate-500">
            Application {displayValue(record.application_code)}
          </p>
        </div>
        <StatusBadge value={status} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Detail label="Scheme Code" value={getInvestmentValue(record, 'scheme_code')} />
        <Detail label="Payment Frequency" value={record.payment_frequency} />
        <Detail label="Installment Amount" value={formatCurrency(record.installment_amount)} />
        <Detail label="Installments Paid" value={displayValue(record.installments_paid)} />
        <Detail label="Total Amount Paid" value={formatCurrency(record.total_amount_paid)} />
      </dl>
      <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onViewDetails(record)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
        >
          <Eye className="h-4 w-4" /> View Details
        </button>
      </div>
    </article>
  );
}

function getPaymentReceiver(payment) {
  const receiver = payment.received_by || payment.receivedBy || payment.paid_by || payment.paidBy;
  if (typeof receiver === 'string') return receiver;
  return firstValue(receiver?.name, receiver?.full_name, receiver?.staff_code);
}

function InvestmentDetailsModal({ record, onClose }) {
  const payments = Array.isArray(record.payments)
    ? record.payments.filter((payment) => payment && typeof payment === 'object' && !Array.isArray(payment))
    : [];
  const schemeDetails = [
    ['Scheme Name', getInvestmentValue(record, 'scheme_name')],
    ['Scheme Code', getInvestmentValue(record, 'scheme_code')],
    ['Scheme Description', getInvestmentValue(record, 'scheme_description')],
    ['Daily Amount', formatCurrency(getInvestmentValue(record, 'daily_amount'))],
    ['Weekly Amount', formatCurrency(getInvestmentValue(record, 'weekly_amount'))],
    ['Monthly Amount', formatCurrency(getInvestmentValue(record, 'monthly_amount'))],
    ['Term Months', getInvestmentValue(record, 'term_months')],
    ['Annual Interest Rate', getInvestmentValue(record, 'annual_interest_rate')],
    ['Interest Method', getInvestmentValue(record, 'interest_method')],
    ['Early Withdrawal Allowed', getInvestmentValue(record, 'early_withdrawal_allowed')],
    ['Early Withdrawal Penalty Percentage', getInvestmentValue(record, 'early_withdrawal_penalty_percent')],
  ];

  return createPortal((
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="investment-purchase-details-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Investment purchase details</p>
            <h2 id="investment-purchase-details-title" className="mt-1 break-words text-lg font-black text-slate-900">
              {displayValue(getInvestmentValue(record, 'scheme_name'))}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">{displayValue(record.application_code)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close investment details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto p-4 sm:p-6">
          <Section title="Purchase Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Application Code" value={record.application_code} />
              <Detail label="Member Name" value={getInvestmentValue(record, 'member_name')} />
              <Detail label="Member Code" value={getInvestmentValue(record, 'member_code')} />
              <Detail label="Scheme Name" value={getInvestmentValue(record, 'scheme_name')} />
              <Detail label="Payment Frequency" value={record.payment_frequency} />
              <Detail label="Installment Amount" value={formatCurrency(record.installment_amount)} />
              <Detail label="Payment Method" value={record.payment_method} />
              <Detail label="Application Status">
                <StatusBadge value={getInvestmentStatus(record)} />
              </Detail>
              <Detail label="Created Date" value={formatDate(record.created_at)} />
            </dl>
          </Section>

          <Section title="Investment Scheme Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {schemeDetails.map(([label, value]) => (
                <Detail key={label} label={label} value={value} />
              ))}
            </dl>
          </Section>

          <Section title="Payment Details">
            <dl className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Detail label="Total Installments Paid" value={record.installments_paid} />
              <Detail label="Total Amount Paid" value={formatCurrency(record.total_amount_paid)} />
              <Detail label="Payment Method" value={record.payment_method} />
            </dl>
            {payments.length ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      {['Installment Number', 'Amount', 'Payment Date', 'Received By', 'Staff Code', 'Role'].map((heading) => (
                        <th key={heading} className="border-b border-slate-200 px-4 py-3">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment, index) => (
                      <tr key={payment.id || payment.payment_id || `${payment.installment_number || payment.installment_no || 'payment'}-${index}`} className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="border-b border-slate-100 px-4 py-3">{displayValue(firstValue(payment.installment_number, payment.installment_no))}</td>
                        <td className="border-b border-slate-100 px-4 py-3 font-semibold">{formatCurrency(payment.amount)}</td>
                        <td className="border-b border-slate-100 px-4 py-3">{formatDate(firstValue(payment.payment_date, payment.paid_at, payment.created_at))}</td>
                        <td className="border-b border-slate-100 px-4 py-3">{displayValue(getPaymentReceiver(payment))}</td>
                        <td className="border-b border-slate-100 px-4 py-3">{displayValue(firstValue(payment.staff_code, payment.received_by_staff_code, payment.received_by?.staff_code))}</td>
                        <td className="border-b border-slate-100 px-4 py-3">{displayValue(firstValue(payment.role, payment.role_name, payment.received_by?.role, payment.received_by?.role_name))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No payments recorded yet.
              </p>
            )}
          </Section>

          <Section title="Approval History">
            <WorkflowAuditTimeline
              value={record.workflow_audit || record.workflowAudit}
              fallbackCreatedAt={record.created_at}
            />
          </Section>
        </div>
      </section>
    </div>
  ), document.body);
}

function InvestmentDossier({ records }) {
  const [selectedInvestment, setSelectedInvestment] = useState(null);
  const summary = [
    { label: 'Total Investment Purchases', value: records.length, icon: WalletCards, tone: 'bg-teal-50 text-teal-700 ring-teal-100' },
    {
      label: 'Approved Investments',
      value: records.filter((record) => String(record.application_status || '').toLowerCase() === 'approved').length,
      icon: BadgeCheck,
      tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    },
    {
      label: 'Pending Investments',
      value: records.filter((record) => String(record.application_status || '').toLowerCase() === 'pending').length,
      icon: Clock3,
      tone: 'bg-amber-50 text-amber-700 ring-amber-100',
    },
    {
      label: 'Total Amount Paid',
      value: formatCurrency(records.reduce((total, record) => {
        const amount = Number(String(record.total_amount_paid ?? '').replace(/[₹,\s]/g, ''));
        return Number.isFinite(amount) ? total + amount : total;
      }, 0)),
      icon: IndianRupee,
      tone: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
    },
  ];
  return (
    <>
      <div className="space-y-5">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summary.map(({ label, value, icon: Icon, tone }) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold leading-5 text-slate-500">{label}</p>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 break-words text-2xl font-black text-slate-900">{value}</p>
            </article>
          ))}
        </section>
        {records.length ? (
          <div className="space-y-4">
            {records.map((record, index) => (
              <InvestmentPurchaseCard
                key={`${record.application_code || 'investment'}-${index}`}
                record={record}
                onViewDetails={setSelectedInvestment}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No investments are available for this member.
          </p>
        )}
      </div>
      {selectedInvestment && (
        <InvestmentDetailsModal record={selectedInvestment} onClose={() => setSelectedInvestment(null)} />
      )}
    </>
  );
}

function getSavingsScheme(record) {
  return record.scheme && typeof record.scheme === 'object' && !Array.isArray(record.scheme)
    ? record.scheme
    : {};
}

function getSavingsValue(record, key) {
  const scheme = getSavingsScheme(record);
  const nominee = record.nominee && typeof record.nominee === 'object'
    ? record.nominee
    : record.nominee_details && typeof record.nominee_details === 'object'
      ? record.nominee_details
      : {};
  const values = {
    scheme_name: [record.scheme_name, scheme.scheme_name, scheme.name],
    scheme_code: [record.scheme_code, scheme.scheme_code, scheme.code],
    scheme_description: [record.scheme_description, scheme.scheme_description, scheme.description],
    nominee_name: [record.nominee_name, nominee.nominee_name, nominee.name],
    nominee_relationship: [record.nominee_relationship, nominee.relationship, nominee.relationship_type],
    nominee_date_of_birth: [record.nominee_date_of_birth, nominee.date_of_birth, nominee.dob],
  };
  return firstValue(...(values[key] || [record[key]]));
}

function getOpeningDepositAmount(record) {
  const openingDeposit = record.opening_deposit;
  if (openingDeposit && typeof openingDeposit === 'object' && !Array.isArray(openingDeposit)) {
    return firstValue(
      openingDeposit.amount,
      openingDeposit.deposit_amount,
      record.opening_deposit_amount,
      record.deposit_amount,
    );
  }
  return firstValue(openingDeposit, record.opening_deposit_amount, record.deposit_amount);
}

function SavingsAccountCard({ account, onViewDetails }) {
  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-200 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Savings account</p>
          <h3 className="mt-1 break-words text-lg font-black text-slate-900">
            {displayValue(getSavingsValue(account, 'scheme_name'))}
          </h3>
          <p className="mt-1 font-mono text-xs text-slate-500">
            Application {displayValue(account.application_code)}
          </p>
        </div>
        <StatusBadge value={firstValue(account.application_status, account.status)} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Detail label="Scheme Code" value={getSavingsValue(account, 'scheme_code')} />
        <Detail label="Account Number" value={maskIdentifier(account.account_number)} />
        <Detail label="Opening Deposit" value={formatCurrency(getOpeningDepositAmount(account))} />
        <Detail label="Account Balance" value={formatCurrency(firstValue(account.account_balance, account.balance))} />
        <Detail label="Payment Method" value={account.payment_method} />
      </dl>
      <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onViewDetails(account)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
        >
          <Eye className="h-4 w-4" /> View Details
        </button>
      </div>
    </article>
  );
}

function SavingsAccountDetailsModal({ account, onClose }) {
  const transactions = Array.isArray(account.transactions)
    ? account.transactions.filter((transaction) => (
      transaction && typeof transaction === 'object' && !Array.isArray(transaction)
    ))
    : [];
  const paymentProof = getSafeExternalUrl(account.payment_proof_url);
  const accountNumber = maskIdentifier(account.account_number);
  const accountDetails = [
    ['Application Code', account.application_code],
    ['Account Number', accountNumber],
    ['Application Status', firstValue(account.application_status, account.status)],
    ['Account Opened Date', formatDate(firstValue(account.opened_at, account.opened_date), true)],
    ['Application Created Date', formatDate(firstValue(account.application_created_at, account.created_at), true)],
    ['Account Balance', formatCurrency(firstValue(account.account_balance, account.balance))],
  ];
  const paymentTransactionId = firstValue(
    account.payment_transaction_id,
    account.opening_deposit_transaction_id,
  );
  const paymentMethod = firstValue(account.payment_method, account.opening_deposit?.payment_method);

  return createPortal((
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="savings-account-details-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Savings account details</p>
            <h2 id="savings-account-details-title" className="mt-1 break-words text-lg font-black text-slate-900">
              {displayValue(getSavingsValue(account, 'scheme_name'))}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">{displayValue(account.application_code)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close savings account details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto p-4 sm:p-6">
          <Section title="Account Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accountDetails.map(([label, value]) => (
                <Detail key={label} label={label} value={value} />
              ))}
            </dl>
          </Section>

          <Section title="Savings Scheme Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Scheme Name" value={getSavingsValue(account, 'scheme_name')} />
              <Detail label="Scheme Code" value={getSavingsValue(account, 'scheme_code')} />
              <Detail label="Scheme Description" value={getSavingsValue(account, 'scheme_description')} wide />
            </dl>
          </Section>

          <Section title="Nominee Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Nominee Name" value={getSavingsValue(account, 'nominee_name')} />
              <Detail label="Nominee Relationship" value={getSavingsValue(account, 'nominee_relationship')} />
              <Detail label="Nominee Date of Birth" value={formatDate(getSavingsValue(account, 'nominee_date_of_birth'))} />
            </dl>
          </Section>

          <Section title="Opening Deposit & Payment Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Opening Deposit" value={formatCurrency(getOpeningDepositAmount(account))} />
              <Detail label="Payment Method" value={paymentMethod} />
              <Detail label="Payment Transaction ID" value={paymentTransactionId} />
              <Detail label="Payment Proof">
                {paymentProof ? (
                  <a href={paymentProof} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
                    View Payment Proof
                  </a>
                ) : (
                  <span className="font-medium text-slate-500">No payment proof available.</span>
                )}
              </Detail>
            </dl>
          </Section>

          <Section title="Transaction History">
            {transactions.length ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      {['Transaction Type', 'Amount', 'Balance After', 'Transaction Date'].map((heading) => (
                        <th key={heading} className="border-b border-slate-200 px-4 py-3">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction, index) => (
                      <tr
                        key={transaction.id || transaction.transaction_id || `transaction-${index}`}
                        className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}
                      >
                        <td className="border-b border-slate-100 px-4 py-3 capitalize">
                          {displayValue(firstValue(transaction.transaction_type, transaction.type))}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3 font-semibold">{formatCurrency(transaction.amount)}</td>
                        <td className="border-b border-slate-100 px-4 py-3">{formatCurrency(transaction.balance_after)}</td>
                        <td className="border-b border-slate-100 px-4 py-3">
                          {formatDate(firstValue(transaction.transaction_date, transaction.date, transaction.created_at), true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No transactions recorded yet.
              </p>
            )}
          </Section>
        </div>
      </section>
    </div>
  ), document.body);
}

function SavingsDossier({ records }) {
  const [selectedAccount, setSelectedAccount] = useState(null);
  const summary = [
    { label: 'Total Savings Accounts', value: records.length, icon: WalletCards, tone: 'bg-teal-50 text-teal-700 ring-teal-100' },
    {
      label: 'Approved Accounts',
      value: records.filter((record) => String(record.application_status || '').toLowerCase() === 'approved').length,
      icon: BadgeCheck,
      tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    },
    {
      label: 'Pending Accounts',
      value: records.filter((record) => String(record.application_status || '').toLowerCase() === 'pending').length,
      icon: Clock3,
      tone: 'bg-amber-50 text-amber-700 ring-amber-100',
    },
  ];

  return (
    <>
      <div className="space-y-5">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summary.map(({ label, value, icon: Icon, tone }) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold leading-5 text-slate-500">{label}</p>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 break-words text-2xl font-black text-slate-900">{value}</p>
            </article>
          ))}
        </section>
        {records.length ? (
          <div className="space-y-4">
            {records.map((account, index) => (
              <SavingsAccountCard
                key={`${account.application_code || account.account_number || 'savings-account'}-${index}`}
                account={account}
                onViewDetails={setSelectedAccount}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No savings accounts are available for this member.
          </p>
        )}
      </div>
      {selectedAccount && (
        <SavingsAccountDetailsModal account={selectedAccount} onClose={() => setSelectedAccount(null)} />
      )}
    </>
  );
}

function FixedDepositCard({ account, onViewDetails }) {
  const status = firstValue(account.application_status, account.status);
  const principal = firstValue(account.principal_amount, account.deposit_amount, account.amount);
  const rate = firstValue(account.annual_interest_rate, account.interest_rate);
  const term = firstValue(account.term_months, account.tenure_months);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-base font-black text-slate-900">
            {displayValue(firstValue(account.scheme_name, account.scheme?.name, 'Fixed Deposit Account'))}
          </h3>
          <p className="mt-1 font-mono text-xs font-semibold text-teal-800">
            {displayValue(firstValue(account.application_code, account.account_number))}
          </p>
        </div>
        <StatusBadge value={status} />
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Account Number" value={maskIdentifier(account.account_number)} />
        <Detail label="Principal Amount" value={formatCurrency(principal)} />
        <Detail label="Interest Rate" value={rate !== null && rate !== undefined && rate !== '' ? `${rate}%` : '—'} />
        <Detail label="Term" value={term !== null && term !== undefined && term !== '' ? `${term} Months` : '—'} />
      </dl>
      <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onViewDetails(account)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
        >
          <Eye className="h-4 w-4" /> View Details
        </button>
      </div>
    </article>
  );
}

function FixedDepositDetailsModal({ account, onClose }) {
  const principal = firstValue(account.principal_amount, account.deposit_amount, account.amount);
  const rate = firstValue(account.annual_interest_rate, account.interest_rate);
  const term = firstValue(account.term_months, account.tenure_months);
  const penalty = firstValue(account.early_withdrawal_penalty_percent, account.penalty_percent);
  const paymentProof = getSafeExternalUrl(firstValue(account.payment_proof_url, account.payment_screenshot_url));
  const nomineeAadhaarFront = getSafeExternalUrl(account.nominee_aadhaar_front_url);
  const nomineeAadhaarBack = getSafeExternalUrl(account.nominee_aadhaar_back_url);
  const formatBool = (val) => (val === true ? 'Yes' : val === false ? 'No' : displayValue(val));

  return createPortal((
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="fd-account-details-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Fixed Deposit Details</p>
            <h2 id="fd-account-details-title" className="mt-1 break-words text-lg font-black text-slate-900">
              {displayValue(firstValue(account.scheme_name, account.scheme?.name, 'Fixed Deposit Account'))}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {displayValue(firstValue(account.application_code, account.account_number))}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fixed deposit details"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto p-4 sm:p-6">
          <Section title="Account Overview">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Application Code" value={account.application_code} />
              <Detail label="Account Number" value={maskIdentifier(account.account_number)} />
              <Detail label="Principal Amount" value={formatCurrency(principal)} />
              <Detail label="Application Status" value={formatLabel(firstValue(account.application_status, account.status))} />
              <Detail label="Payment Status" value={formatLabel(account.payment_status)} />
              <Detail label="Opened At" value={formatDate(firstValue(account.opened_at, account.opened_date, account.created_at), true)} />
              {account.application_created_at && (
                <Detail label="Application Created At" value={formatDate(account.application_created_at, true)} />
              )}
              {(account.branch_name || account.branch_code) && (
                <Detail
                  label="Branch"
                  value={account.branch_name && account.branch_code
                    ? `${account.branch_name} (${account.branch_code})`
                    : firstValue(account.branch_name, account.branch_code)}
                />
              )}
              {account.maturity_date && (
                <Detail label="Maturity Date" value={formatDate(account.maturity_date)} />
              )}
              {account.maturity_amount !== null && account.maturity_amount !== undefined && (
                <Detail label="Maturity Amount" value={formatCurrency(account.maturity_amount)} />
              )}
            </dl>
          </Section>

          <Section title="Scheme & Interest Terms">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Scheme Name" value={firstValue(account.scheme_name, account.scheme?.name)} />
              <Detail label="Scheme Code" value={firstValue(account.scheme_code, account.scheme?.code)} />
              <Detail label="Term Months" value={term !== null && term !== undefined && term !== '' ? `${term} Months` : '—'} />
              <Detail label="Annual Interest Rate" value={rate !== null && rate !== undefined && rate !== '' ? `${rate}%` : '—'} />
              <Detail label="Interest Method" value={formatLabel(account.interest_method)} />
              <Detail label="Interest Payout Frequency" value={formatLabel(account.interest_payout_frequency)} />
              <Detail label="Scheme Description" value={firstValue(account.scheme_description, account.scheme?.description)} wide />
            </dl>
          </Section>

          <Section title="Withdrawal, Renewal & Loan Rules">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Early Withdrawal Allowed" value={formatBool(account.early_withdrawal_allowed)} />
              <Detail label="Early Withdrawal Penalty" value={penalty !== null && penalty !== undefined && penalty !== '' ? `${penalty}%` : '—'} />
              <Detail label="Auto Renewal Requested" value={formatBool(account.auto_renewal_requested)} />
              <Detail label="Auto Renewal Allowed" value={formatBool(account.auto_renewal_allowed)} />
              <Detail label="Loan Against Deposit Allowed" value={formatBool(account.loan_against_deposit_allowed)} />
            </dl>
          </Section>

          <Section title="Nominee Details">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Detail label="Nominee Name" value={account.nominee_name} />
              <Detail label="Nominee Relationship" value={account.nominee_relationship} />
              <Detail label="Nominee Date of Birth" value={formatDate(account.nominee_date_of_birth)} />
              <Detail label="Nominee Aadhaar Last 4" value={account.nominee_aadhaar_last4} />
              <Detail label="Nominee Aadhaar Front">
                {nomineeAadhaarFront ? (
                  <a href={nomineeAadhaarFront} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
                    View Aadhaar Front
                  </a>
                ) : (
                  <span className="font-medium text-slate-500">Not available</span>
                )}
              </Detail>
              <Detail label="Nominee Aadhaar Back">
                {nomineeAadhaarBack ? (
                  <a href={nomineeAadhaarBack} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
                    View Aadhaar Back
                  </a>
                ) : (
                  <span className="font-medium text-slate-500">Not available</span>
                )}
              </Detail>
            </dl>
          </Section>

          {(account.payment_method || account.source_savings_account_number || account.payment_transaction_id || paymentProof) && (
            <Section title="Payment Details">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {account.payment_method && <Detail label="Payment Method" value={formatLabel(account.payment_method)} />}
                {account.source_savings_account_number && (
                  <Detail label="Source Savings Account Number" value={account.source_savings_account_number} />
                )}
                {account.payment_transaction_id && <Detail label="Payment Transaction ID" value={account.payment_transaction_id} />}
                {paymentProof && (
                  <Detail label="Payment Proof">
                    <a href={paymentProof} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
                      View Payment Proof
                    </a>
                  </Detail>
                )}
              </dl>
            </Section>
          )}

          {(account.workflow_audit || account.workflowAudit) && (
            <Section title="Approval History">
              <WorkflowAuditTimeline
                value={account.workflow_audit || account.workflowAudit}
                fallbackCreatedAt={account.created_at}
              />
            </Section>
          )}
        </div>
      </section>
    </div>
  ), document.body);
}

function FixedDepositDossier({ records }) {
  const [selectedAccount, setSelectedAccount] = useState(null);
  const summary = [
    { label: 'Total FD/MIS Accounts', value: records.length, icon: WalletCards, tone: 'bg-teal-50 text-teal-700 ring-teal-100' },
    {
      label: 'Approved Accounts',
      value: records.filter((record) => ['approved', 'active'].includes(String(firstValue(record.application_status, record.status) || '').toLowerCase())).length,
      icon: BadgeCheck,
      tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    },
    {
      label: 'Pending Accounts',
      value: records.filter((record) => String(firstValue(record.application_status, record.status) || '').toLowerCase().includes('pending')).length,
      icon: Clock3,
      tone: 'bg-amber-50 text-amber-700 ring-amber-100',
    },
    {
      label: 'Total Principal Amount',
      value: formatCurrency(records.reduce((total, record) => {
        const raw = firstValue(record.principal_amount, record.deposit_amount, record.amount);
        const amount = Number(String(raw ?? '').replace(/[₹,\s]/g, ''));
        return Number.isFinite(amount) ? total + amount : total;
      }, 0)),
      icon: IndianRupee,
      tone: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
    },
  ];
  return (
    <>
      <div className="space-y-5">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summary.map(({ label, value, icon: Icon, tone }) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold leading-5 text-slate-500">{label}</p>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 break-words text-2xl font-black text-slate-900">{value}</p>
            </article>
          ))}
        </section>
        {records.length ? (
          <div className="space-y-4">
            {records.map((account, index) => (
              <FixedDepositCard
                key={`${account.application_code || account.account_number || 'fd-account'}-${index}`}
                account={account}
                onViewDetails={setSelectedAccount}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No fixed deposit accounts are available for this member.
          </p>
        )}
      </div>
      {selectedAccount && (
        <FixedDepositDetailsModal account={selectedAccount} onClose={() => setSelectedAccount(null)} />
      )}
    </>
  );
}

function CollectionDossier({ response, activeSection }) {
  const collection = normalizeCollectionResponse(response, activeSection.collectionKeys, activeSection.label);
  if (activeSection.id === 'investments') {
    return <InvestmentDossier records={collection.records} />;
  }
  if (activeSection.id === 'savings') {
    return <SavingsDossier records={collection.records} />;
  }
  if (activeSection.id === 'fixed_deposits') {
    return <FixedDepositDossier records={collection.records} />;
  }
  const summaryFields = getNestedFields(
    Object.fromEntries(Object.entries(collection).filter(([key, value]) => (
      !Array.isArray(value)
      && !['data', 'summary', 'totals', 'pagination'].includes(key.toLowerCase())
      && /total|balance|count|amount|shares/i.test(key)
    ))),
  );
  const summary = firstValue(collection.summary, collection.totals);
  const nestedSummaryFields = summary && typeof summary === 'object' ? getNestedFields(summary) : [];
  const allSummaryFields = [...summaryFields, ...nestedSummaryFields];
  const displayedSummaryFields = activeSection.id === 'shares'
    ? [
      ...allSummaryFields.filter(({ key }) => !/pending.*count/i.test(key)),
      {
        key: 'pending_share_count',
        value: collection.records.filter((record) => (
          String(firstValue(record.application_status, record.status, record.approval_status, record.workflow_status) || '')
            .toLowerCase() === 'pending'
        )).length,
      },
    ]
    : allSummaryFields;

  return (
    <div className="space-y-5">
      {displayedSummaryFields.length > 0 && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {displayedSummaryFields.map(({ key, value }, index) => (
            <div key={`${key}-${index}`} className="rounded-2xl border border-teal-100 bg-teal-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">{formatLabel(key)}</p>
              <p className="mt-2 text-xl font-black text-slate-900">{formatRecordValue(key, value)}</p>
            </div>
          ))}
        </section>
      )}
      {collection.records.length ? (
        <div className="space-y-4">
          {collection.records.map((record, index) => (
            <RecordCard
              key={record.id || record.account_number || record.share_number || record.enrollment_code || index}
              record={record}
              sectionId={activeSection.id}
              index={index}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No {activeSection.label.toLowerCase()} are available for this member.
        </p>
      )}
    </div>
  );
}

function ApprovedMemberDetailsPanel({ memberId, activeSection, audience }) {
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadMemberData = audience === 'super_admin'
    ? activeSection.superAdminLoad
    : audience === 'district_accountant'
      ? activeSection.districtLoad
      : audience === 'branch_accountant'
        ? activeSection.branchAccountantLoad
        : activeSection.load;

  useEffect(() => {
    loadMemberData(memberId)
      .then((response) => {
        if (activeSection.id !== 'profile') {
          normalizeCollectionResponse(response, activeSection.collectionKeys, activeSection.label);
        }
        setDetailData(response);
      })
      .catch((requestError) => {
        setError(requestError.message || `Unable to load ${activeSection.label.toLowerCase()}.`);
      })
      .finally(() => setLoading(false));
  }, [activeSection, loadMemberData, memberId]);

  const dossier = useMemo(() => {
    if (activeSection.id === 'profile') return <ProfileDossier response={detailData} />;
    return <CollectionDossier response={detailData} activeSection={activeSection} />;
  }, [activeSection, detailData]);
  return loading ? (
    <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading {activeSection.label.toLowerCase()}...
    </div>
  ) : error ? (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{error}</p>
    </div>
  ) : (
    dossier
  );
}

export function ApprovedMemberDetails({ member, activeTab, onTabChange, onClose, audience }) {
  const memberId = getMemberId(member);
  const activeSection = DETAIL_TABS.find((tab) => tab.id === activeTab) || DETAIL_TABS[0];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="branch-manager-member-details-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Approved member details</p>
            <h2 id="branch-manager-member-details-title" className="mt-1 break-words text-lg font-black text-slate-900">
              {getMemberName(member)}
            </h2>
            <p className="mt-1 text-xs text-slate-500">Member ID: {displayValue(memberId)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close member details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          <nav role="tablist" aria-label="Member profile sections" className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 sm:grid-cols-5">
            {DETAIL_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`branch-member-tab-${id}`}
                aria-selected={activeTab === id}
                aria-controls={`branch-member-panel-${id}`}
                onClick={() => onTabChange(id)}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${
                  activeTab === id ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div role="tabpanel" id={`branch-member-panel-${activeTab}`} aria-labelledby={`branch-member-tab-${activeTab}`} className="min-h-48">
            <ApprovedMemberDetailsPanel
              key={`${String(memberId)}-${activeTab}`}
              memberId={memberId}
              activeSection={activeSection}
              audience={audience}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

export default function BranchManagerAllMembers({
  portal = 'branch_manager',
  audience = 'branch_manager',
}) {
  const isDistrictAccountant = audience === 'district_accountant';
  const isBranchAccountant = audience === 'branch_accountant';
  const pageSize = isDistrictAccountant ? 50 : PAGE_SIZE;
  const [user] = useState(() => {
    try {
      const storedUser = portal === 'staff'
        ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
        : localStorage.getItem('branch_user') || localStorage.getItem('branch_manager_user');
      return JSON.parse(storedUser || '{}');
    } catch {
      return {};
    }
  });
  const [members, setMembers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(isDistrictAccountant);
  const [branchesError, setBranchesError] = useState('');
  const [selectedBranchCode, setSelectedBranchCode] = useState('');
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(null);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [activeDetailTab, setActiveDetailTab] = useState('profile');

  useEffect(() => {
    if (!isDistrictAccountant) return;
    getDistrictAccountantBranches()
      .then((response) => {
        const branchList = getBranchesList(response);
        setBranches(branchList);
        const firstBranch = branchList.find((branch) => getBranchCode(branch));
        if (firstBranch) setSelectedBranchCode(getBranchCode(firstBranch));
        else setLoading(false);
      })
      .catch((requestError) => {
        setBranchesError(requestError.message || 'Unable to load district branches.');
        setLoading(false);
      })
      .finally(() => setBranchesLoading(false));
  }, [isDistrictAccountant]);

  const loadMembers = useCallback(async (nextOffset) => {
    if (isDistrictAccountant && !selectedBranchCode) return;
    try {
      const response = isDistrictAccountant
        ? await getDistrictAccountantApprovedMembers({
          branchCode: selectedBranchCode,
          limit: pageSize,
          offset: nextOffset,
        })
        : isBranchAccountant
          ? await getBranchAccountantApprovedMembers({ limit: pageSize, offset: nextOffset })
          : await getBranchManagerApprovedMembers({ limit: pageSize, offset: nextOffset });
      const result = getMemberPage(response, nextOffset, pageSize);
      setMembers(result.members);
      setTotal(result.total);
      setHasNext(result.hasNext);
      setOffset(nextOffset);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load approved members.');
    } finally {
      setLoading(false);
    }
  }, [isBranchAccountant, isDistrictAccountant, pageSize, selectedBranchCode]);

  useEffect(() => {
    if (isDistrictAccountant && !selectedBranchCode) return;
    Promise.resolve().then(() => loadMembers(0));
  }, [isDistrictAccountant, loadMembers, selectedBranchCode]);

  const reloadMembers = (nextOffset) => {
    setLoading(true);
    setError('');
    void loadMembers(nextOffset);
  };

  const changeBranch = (branchCode) => {
    setSelectedBranchCode(branchCode);
    setOffset(0);
    setMembers([]);
    setTotal(null);
    setHasNext(false);
    setSearch('');
    setError('');
    setLoading(Boolean(branchCode));
  };

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return members;
    return members.filter((member) => JSON.stringify(member).toLowerCase().includes(query));
  }, [members, search]);

  const openMemberDetails = (member) => {
    setActiveDetailTab('profile');
    setSelectedMember(member);
  };

  return (
    <DashboardLayout role={portal} user={user} activeTab="all_members">
      <main className="space-y-6">
        <header className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Member directory</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">All Members</h1>
          <p className="mt-2 text-sm text-slate-600">
            {isDistrictAccountant
              ? 'Select a branch to view its approved members and their profile, savings, share, and investment details.'
              : 'View approved members and their profile, savings, share, and investment details.'}
          </p>
        </header>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          {isDistrictAccountant && (
            <label htmlFor="district-approved-members-branch" className="grid w-full gap-1 text-sm font-semibold text-slate-700 sm:max-w-sm">
              Branch
              <select
                id="district-approved-members-branch"
                value={selectedBranchCode}
                disabled={branchesLoading || Boolean(branchesError)}
                onChange={(event) => changeBranch(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-teal-500 disabled:opacity-50"
              >
                <option value="">
                  {branchesLoading ? 'Loading branches...' : 'Select a branch'}
                </option>
                {branches.map((branch, index) => {
                  const branchCode = getBranchCode(branch);
                  if (!branchCode) return null;
                  return (
                    <option key={branchCode || index} value={branchCode}>
                      {getBranchName(branch)} ({branchCode})
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          <label htmlFor="branch-manager-all-members-search" className="relative block w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="branch-manager-all-members-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search members on this page"
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
            />
          </label>
          <button
            type="button"
            onClick={() => reloadMembers(offset)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </section>

        {branchesError && isDistrictAccountant && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {branchesError}
          </p>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading approved members...
            </div>
          ) : error ? (
            <div role="alert" className="flex items-start gap-3 p-6 text-sm text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div className="flex-1">{error}</div>
              <button type="button" onClick={() => reloadMembers(offset)} className="font-bold underline">Try again</button>
            </div>
          ) : isDistrictAccountant && !selectedBranchCode ? (
            <p className="p-12 text-center text-sm text-slate-500">
              {branchesLoading ? 'Loading district branches...' : 'Select a branch to view its approved members.'}
            </p>
          ) : filteredMembers.length === 0 ? (
            <p className="p-12 text-center text-sm text-slate-500">
              {search.trim() ? 'No members match your search on this page.' : 'No approved members are available.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="border-b border-r border-slate-200 px-4 py-3">Member Code</th>
                    <th className="border-b border-r border-slate-200 px-4 py-3">Member Name</th>
                    <th className="border-b border-r border-slate-200 px-4 py-3">Phone</th>
                    <th className="border-b border-slate-200 px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((member, index) => {
                    const memberId = getMemberId(member);
                    return (
                      <tr key={memberId ?? index} className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="border-b border-r border-slate-200 px-4 py-3">{displayValue(getMemberCode(member))}</td>
                        <td className="border-b border-r border-slate-200 px-4 py-3 font-semibold text-slate-800">{getMemberName(member)}</td>
                        <td className="border-b border-r border-slate-200 px-4 py-3">{displayValue(member.phone || member.phone_number || member.mobile || member.member?.phone)}</td>
                        <td className="border-b border-slate-200 px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openMemberDetails(member)}
                            disabled={memberId === null || memberId === undefined}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
          )}

          {!loading && !error && (
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
              <p className="text-xs text-slate-500">
                Showing {members.length ? offset + 1 : 0}–{offset + members.length}
                {total !== null ? ` of ${total}` : ''}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reloadMembers(Math.max(0, offset - pageSize))}
                  disabled={offset === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  onClick={() => reloadMembers(offset + pageSize)}
                  disabled={!hasNext}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </footer>
          )}
        </section>
      </main>

      {selectedMember && (
        <ApprovedMemberDetails
          key={String(getMemberId(selectedMember))}
          member={selectedMember}
          activeTab={activeDetailTab}
          onTabChange={setActiveDetailTab}
          onClose={() => setSelectedMember(null)}
          audience={audience}
        />
      )}
    </DashboardLayout>
  );
}
