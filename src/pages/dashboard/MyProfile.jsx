import { isValidElement, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CalendarDays,
  CreditCard,
  Eye,
  FileImage,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  getMemberMe,
  getMemberProfileFixedDeposits,
  getMemberProfileInvestments,
  getMemberProfileSavingsAccounts,
  getMemberProfileShares,
} from '../../services/memberService';
import { handleAuthExpired, isTokenExpiredError } from '../../services/branchService';

const CREDENTIAL_FIELD = /password|passwd|secret|access_?token|refresh_?token|activation_?code|otp|authorization|api_?key|private_?key/i;
const FIXED_DEPOSIT_USED_FIELDS = new Set([
  'id', 'scheme', 'scheme_name', 'scheme_code', 'product_name',
  'account_number', 'fd_account_number', 'account_no', 'account_type',
  'deposit_amount', 'principal_amount', 'amount', 'interest_rate',
  'annual_interest_rate', 'tenure', 'duration', 'term', 'maturity_date',
  'matures_on', 'maturity_amount', 'expected_maturity_amount',
  'payment_method', 'payment_details', 'payment', 'payment_status',
  'payment_transaction_id', 'transaction_id', 'opened_at',
  'account_opened_at', 'created_at', 'application_status',
  'account_status', 'status', 'payment_proof_url',
  'payment_screenshot_url', 'proof_url',
]);
const USED_PROFILE_FIELDS = new Set([
  'id', 'member_code', 'user_code', 'full_name', 'member_name', 'name',
  'status', 'application_status', 'approval_status', 'payment_status', 'payment_method',
  'transaction_id', 'membership_fee', 'fee_amount', 'approved_at', 'approved_date',
  'shares', 'total_shares', 'total_share_count', 'total_share_amount',
  'savings_accounts', 'total_savings_balance', 'total_savings',
  'investments', 'investment_enrollments', 'total_investments', 'total_investment_amount',
  'phone', 'mobile', 'email', 'date_of_birth', 'dob', 'address',
  'street', 'building_no', 'city', 'district', 'state', 'country', 'zip_code',
  'postal_code', 'referral_code', 'application_code', 'application_number',
  'aadhaar_number', 'aadhaar_masked', 'aadhaar_last4', 'aadhar_number', 'pan_number', 'pan_masked',
  'pan_last4', 'pan_last_4', 'aadhaar_front', 'aadhaar_front_url', 'aadhar_front',
  'aadhar_front_url', 'aadhaar_back', 'aadhaar_back_url', 'aadhar_back',
  'aadhar_back_url', 'payment_screenshot_url', 'nominee', 'nominee_name',
  'relationship', 'relationship_type', 'nominee_relationship', 'nominee_phone', 'nominee_mobile',
  'membership_payment_method', 'payment_transaction_id',
]);

function firstValue(...values) {
  return values.find((value) => value !== null && value !== undefined && String(value).trim() !== '');
}

function displayValue(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value).trim();
}

function formatCurrency(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  const amount = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(amount)) return displayValue(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value, includeTime = false) {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return displayValue(value);
  const options = includeTime && /T\d{2}:\d{2}/.test(String(value))
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { day: '2-digit', month: 'short', year: 'numeric' };
  return date.toLocaleString('en-IN', options);
}

function maskIdentifier(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  const compact = String(value).replace(/\s/g, '');
  if (compact.length <= 4) return '•'.repeat(Math.max(4, compact.length));
  return `${'•'.repeat(Math.min(8, compact.length - 4))}${compact.slice(-4)}`;
}

function getDocumentUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim(), import.meta.env.VITE_API_URL || window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function formatLabel(field) {
  return field
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function hasDisplayValue(value) {
  return value !== null
    && value !== undefined
    && String(value).trim() !== ''
    && String(value).trim() !== '—';
}

function StatusBadge({ value }) {
  if (!hasDisplayValue(value)) return null;
  const normalized = String(value || '').toLowerCase();
  const tone = /approved|complete|paid|success|active/.test(normalized)
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : /pending|processing|initiated/.test(normalized)
      ? 'bg-amber-50 text-amber-700 ring-amber-200'
      : /reject|fail|declin|cancel/.test(normalized)
        ? 'bg-rose-50 text-rose-700 ring-rose-200'
        : 'bg-slate-100 text-slate-700 ring-slate-200';
  const label = displayValue(value);
  return (
    <span className={`inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {label === '—' ? label : label.replace(/[_-]+/g, ' ')}
    </span>
  );
}

function Section({ title, description, children, icon: Icon }) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-5 flex items-start gap-3">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div>
          <h2 className="text-lg font-black text-slate-900">{title}</h2>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Detail({ label, value, children, wide = false }) {
  const emptyStatus = isValidElement(children)
    && children.type === StatusBadge
    && !hasDisplayValue(children.props.value);
  if (!hasDisplayValue(value) && (!children || emptyStatus)) return null;

  return (
    <div className={`min-w-0 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 break-words whitespace-pre-wrap text-sm font-semibold text-slate-800">
        {children || displayValue(value)}
      </dd>
    </div>
  );
}

function SummaryCard({ label, value, icon: Icon, prominent = false }) {
  if (!hasDisplayValue(value)) return null;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className={`mt-4 break-words font-black text-slate-900 ${prominent ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>{value}</p>
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center text-sm font-medium text-slate-500">
      {children}
    </div>
  );
}

function SectionError({ children }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-100 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
      {children}
    </div>
  );
}

function normalizeCollectionResponse(response, collectionKeys, label) {
  const sources = [];
  let current = response;
  while (current && typeof current === 'object' && !sources.includes(current)) {
    sources.push(current);
    if (Array.isArray(current) || !Object.prototype.hasOwnProperty.call(current, 'data')) break;
    current = current.data;
  }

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

function sumRecordValues(records, keys) {
  const values = records
    .map((record) => firstValue(...keys.map((key) => record?.[key])))
    .filter((value) => value !== undefined)
    .map((value) => Number(String(value).replace(/[₹,\s]/g, '')))
    .filter(Number.isFinite);
  return values.length ? values.reduce((total, value) => total + value, 0) : undefined;
}

function ShareRecord({ share }) {
  const payment = share?.payment_details && typeof share.payment_details === 'object'
    ? share.payment_details
    : share?.payment && typeof share.payment === 'object'
      ? share.payment
      : {};
  const shareNumber = firstValue(share?.share_number, share?.number);
  const numberOfShares = firstValue(share?.number_of_shares, share?.shares_count, share?.quantity);
  const paymentProof = getDocumentUrl(firstValue(
    share?.payment_proof_url,
    share?.payment_screenshot_url,
    share?.proof_url,
    payment?.payment_proof_url,
    payment?.proof_url,
  ));
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{hasDisplayValue(shareNumber) ? `Share ${shareNumber}` : 'Share holding'}</h3>
        <StatusBadge value={firstValue(share?.status, share?.approval_status, share?.payment_status)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Share Number" value={shareNumber} />
        <Detail label="Source Type" value={firstValue(share?.source_type, share?.source)} />
        <Detail label="Number of Shares" value={numberOfShares} />
        <Detail label="Share Amount" value={formatCurrency(firstValue(share?.share_amount, share?.amount, payment?.amount))} />
        <Detail label="Total Amount" value={formatCurrency(firstValue(share?.total_amount, share?.total_share_amount, payment?.total_amount))} />
        <Detail label="Payment Method" value={firstValue(share?.payment_method, share?.method, payment?.payment_method)} />
        <Detail label="Transaction ID" value={firstValue(share?.transaction_id, share?.payment_transaction_id, share?.txn_id, payment?.transaction_id)} />
        <Detail label="Payment Date" value={formatDate(firstValue(share?.paid_at, share?.payment_date, payment?.payment_date, share?.created_at), true)} />
        <Detail label="Approved Date" value={formatDate(firstValue(share?.approved_at, share?.approved_date), true)} />
        {paymentProof && (
          <Detail label="Payment Proof">
            <a href={paymentProof} target="_blank" rel="noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
              View payment proof
            </a>
          </Detail>
        )}
      </dl>
    </article>
  );
}

function SavingsAccount({ account }) {
  const nominee = account?.nominee && typeof account.nominee === 'object'
    ? account.nominee
    : account?.nominee_details && typeof account.nominee_details === 'object'
      ? account.nominee_details
      : {};
  const openingDeposit = account?.opening_deposit_transaction && typeof account.opening_deposit_transaction === 'object'
    ? account.opening_deposit_transaction
    : account?.opening_deposit && typeof account.opening_deposit === 'object'
      ? account.opening_deposit
    : {};
  const paymentProof = getDocumentUrl(firstValue(
    account?.payment_proof_url,
    account?.payment_screenshot_url,
    account?.opening_deposit_proof_url,
    openingDeposit?.payment_proof_url,
    openingDeposit?.proof_url,
  ));
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{firstValue(account?.scheme_name, account?.scheme_code) || 'Savings Account'}</h3>
        <StatusBadge value={firstValue(account?.application_status, account?.status)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Scheme Name" value={firstValue(account?.scheme_name, account?.scheme_code)} />
        <Detail label="Scheme Code" value={account?.scheme_code} />
        <Detail label="Account Number" value={maskIdentifier(firstValue(account?.account_number, account?.account_no))} />
        <Detail label="Opening Deposit" value={formatCurrency(firstValue(account?.deposit_amount, account?.opening_deposit_amount, account?.opening_deposit, account?.initial_deposit, openingDeposit?.amount))} />
        <Detail label="Account Balance" value={formatCurrency(firstValue(account?.account_balance, account?.balance))} />
        <Detail label="Nominee Name" value={firstValue(account?.nominee_name, nominee?.nominee_name, nominee?.name)} />
        <Detail label="Nominee Relationship" value={firstValue(account?.nominee_relationship, nominee?.relationship, nominee?.relationship_type)} />
        <Detail label="Nominee Phone" value={firstValue(account?.nominee_phone, nominee?.phone, nominee?.mobile)} />
        <Detail label="Opening Deposit Transaction" value={firstValue(
          account?.opening_deposit_transaction_id,
          account?.deposit_transaction_id,
          account?.transaction_id,
          openingDeposit?.transaction_id,
          openingDeposit?.reference_number,
        )} />
        <Detail label="Deposit Payment Method" value={firstValue(account?.payment_method, openingDeposit?.payment_method)} />
        <Detail label="Deposit Payment Status">
          <StatusBadge value={firstValue(account?.payment_status, openingDeposit?.payment_status, openingDeposit?.status)} />
        </Detail>
        <Detail label="Application Status">
          <StatusBadge value={firstValue(account?.application_status, account?.status)} />
        </Detail>
        <Detail label="Opened Date" value={formatDate(firstValue(account?.opened_at, account?.opened_date, account?.created_at), true)} />
        {paymentProof && (
          <Detail label="Payment Proof">
            <a href={paymentProof} target="_blank" rel="noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
              View payment proof
            </a>
          </Detail>
        )}
      </dl>
    </article>
  );
}

function FixedDepositAccount({ account }) {
  const scheme = account?.scheme && typeof account.scheme === 'object' ? account.scheme : {};
  const payment = account?.payment_details && typeof account.payment_details === 'object'
    ? account.payment_details
    : account?.payment && typeof account.payment === 'object'
      ? account.payment
      : {};
  const paymentProof = getDocumentUrl(firstValue(
    account?.payment_proof_url,
    account?.payment_screenshot_url,
    account?.proof_url,
    payment?.payment_proof_url,
    payment?.proof_url,
  ));
  const schemeName = firstValue(
    account?.scheme_name,
    scheme?.scheme_name,
    scheme?.name,
    account?.product_name,
  );
  const additionalDetails = Object.entries(account || {}).filter(([key, value]) => (
    !FIXED_DEPOSIT_USED_FIELDS.has(key.toLowerCase())
    && !CREDENTIAL_FIELD.test(key)
    && !/(?:url|image|document|photo|path)$/i.test(key)
    && hasDisplayValue(value)
    && ['string', 'number', 'boolean'].includes(typeof value)
  ));
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{schemeName || 'Fixed Deposit Account'}</h3>
        <StatusBadge value={firstValue(account?.application_status, account?.account_status, account?.status)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Account Number" value={maskIdentifier(firstValue(account?.account_number, account?.fd_account_number, account?.account_no))} />
        <Detail label="Account Type" value={account?.account_type} />
        <Detail label="Scheme Name" value={schemeName} />
        <Detail label="Scheme Code" value={firstValue(account?.scheme_code, scheme?.scheme_code, scheme?.code)} />
        <Detail label="Deposit Amount" value={formatCurrency(firstValue(account?.deposit_amount, account?.principal_amount, account?.amount))} />
        <Detail label="Interest Rate" value={firstValue(account?.interest_rate, account?.annual_interest_rate, scheme?.interest_rate, scheme?.annual_interest_rate)} />
        <Detail label="Tenure" value={firstValue(account?.tenure, account?.duration, account?.term, scheme?.tenure, scheme?.duration)} />
        <Detail label="Maturity Date" value={formatDate(firstValue(account?.maturity_date, account?.matures_on), true)} />
        <Detail label="Maturity Amount" value={formatCurrency(firstValue(account?.maturity_amount, account?.expected_maturity_amount))} />
        <Detail label="Payment Method" value={firstValue(account?.payment_method, payment?.payment_method)} />
        <Detail label="Payment Status"><StatusBadge value={firstValue(account?.payment_status, payment?.payment_status, payment?.status)} /></Detail>
        <Detail label="Transaction ID" value={firstValue(account?.payment_transaction_id, account?.transaction_id, payment?.transaction_id)} />
        <Detail label="Opened Date" value={formatDate(firstValue(account?.opened_at, account?.account_opened_at, account?.created_at), true)} />
        {paymentProof && (
          <Detail label="Payment Proof">
            <a href={paymentProof} target="_blank" rel="noreferrer" className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-2">
              View payment proof
            </a>
          </Detail>
        )}
      </dl>
      {additionalDetails.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Additional Fixed Deposit Details</h4>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {additionalDetails.map(([field, value]) => (
              <Detail
                key={field}
                label={formatLabel(field)}
                value={/(?:_at|_on|date)$/i.test(field)
                  ? formatDate(value, true)
                  : /(?:amount|balance|principal|deposit)$/i.test(field)
                    ? formatCurrency(value)
                    : displayValue(value)}
              />
            ))}
          </dl>
        </div>
      )}
    </article>
  );
}

function InvestmentEnrollment({ enrollment }) {
  const scheme = enrollment?.scheme && typeof enrollment.scheme === 'object' ? enrollment.scheme : {};
  const paymentDetails = enrollment?.payment_details && typeof enrollment.payment_details === 'object'
    ? enrollment.payment_details
    : {};
  const payments = [
    enrollment?.payments,
    enrollment?.installment_payments,
    enrollment?.payment_records,
  ].find(Array.isArray) || [];
  const enrollmentCode = firstValue(enrollment?.enrollment_code, enrollment?.application_code, enrollment?.enrollment_number, enrollment?.code);
  const schemeName = firstValue(enrollment?.scheme_name, scheme?.name, scheme?.scheme_name, enrollment?.product_name, scheme?.code);
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{schemeName || 'Investment Enrollment'}</h3>
        <StatusBadge value={firstValue(enrollment?.workflow_status, enrollment?.application_status, enrollment?.status)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Scheme" value={schemeName} />
        <Detail label="Enrollment Number" value={enrollmentCode} />
        <Detail label="Investment Amount" value={formatCurrency(firstValue(enrollment?.investment_amount, enrollment?.contribution_amount, enrollment?.installment_amount, enrollment?.deposit_amount, enrollment?.amount))} />
        <Detail label="Payment Frequency" value={firstValue(enrollment?.payment_frequency, enrollment?.installment_frequency, enrollment?.frequency, scheme?.payment_frequency)} />
        <Detail label="Payment Status"><StatusBadge value={firstValue(enrollment?.payment_status, paymentDetails?.status)} /></Detail>
        <Detail label="Payment Method" value={firstValue(enrollment?.payment_method, paymentDetails?.payment_method)} />
        <Detail label="Transaction ID" value={firstValue(enrollment?.transaction_id, enrollment?.payment_transaction_id, paymentDetails?.transaction_id)} />
        <Detail label="Recorded Payment" value={formatCurrency(firstValue(enrollment?.paid_amount, enrollment?.payment_amount, paymentDetails?.amount))} />
        <Detail label="Payment Date" value={formatDate(firstValue(enrollment?.paid_at, enrollment?.payment_date, paymentDetails?.paid_at, paymentDetails?.payment_date), true)} />
      </dl>
      {payments.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Recorded Payments</h4>
          <ul className="mt-3 space-y-2">
            {payments.map((payment, index) => (
              <li key={payment?.id || payment?.transaction_id || index} className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold text-slate-700">
                  {formatDate(firstValue(payment?.paid_at, payment?.payment_date, payment?.created_at), true)}
                </span>
                <span className="font-bold text-slate-900">{formatCurrency(firstValue(payment?.amount, payment?.paid_amount))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

async function requestMemberProfile() {
  const member = await getMemberMe();
  if (!member || typeof member !== 'object' || Array.isArray(member)) {
    throw new Error('Member profile data was not returned.');
  }
  return member;
}

function getProfileRequestError(requestError) {
  if (isTokenExpiredError(null, requestError?.message)) {
    handleAuthExpired('member');
    return '';
  }
  return requestError?.message || 'Unable to load your profile.';
}

export default function MyProfile() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState(null);
  const [savingsData, setSavingsData] = useState(null);
  const [sharesData, setSharesData] = useState(null);
  const [investmentsData, setInvestmentsData] = useState(null);
  const [fixedDepositsData, setFixedDepositsData] = useState(null);
  const [sectionErrors, setSectionErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [documentPreview, setDocumentPreview] = useState(null);
  const [activeTab, setActiveTab] = useState('profile');
  const requestSequence = useRef(0);
  const initialLoadSchedule = useRef(0);

  const loadProfile = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError('');
    setSectionErrors({});
    try {
      const [profileResult, savingsResult, sharesResult, investmentsResult, fixedDepositsResult] = await Promise.allSettled([
        requestMemberProfile(),
        getMemberProfileSavingsAccounts(),
        getMemberProfileShares(),
        getMemberProfileInvestments(),
        getMemberProfileFixedDeposits(),
      ]);
      if (requestId !== requestSequence.current) return;
      if (profileResult.status === 'rejected') throw profileResult.reason;

      setProfile(profileResult.value);
      const resolvedData = {};
      const resolvedErrors = {};
      const sections = [
        {
          key: 'savings',
          result: savingsResult,
          label: 'Savings accounts',
          collectionKeys: ['savings_accounts', 'member_savings_accounts', 'my_savings_accounts', 'accounts', 'records', 'items', 'results'],
        },
        {
          key: 'shares',
          result: sharesResult,
          label: 'Share holdings',
          collectionKeys: ['shares', 'my_shares', 'share_purchases', 'share_accounts', 'share_applications', 'my_share_applications', 'records', 'items', 'results'],
        },
        {
          key: 'investments',
          result: investmentsResult,
          label: 'Investment enrollments',
          collectionKeys: ['investments', 'investment_enrollments', 'my_investment_enrollments', 'enrollments', 'applications', 'my_applications', 'records', 'items', 'results'],
        },
        {
          key: 'fixedDeposits',
          result: fixedDepositsResult,
          label: 'Fixed deposit accounts',
          collectionKeys: ['fixed_deposit_accounts', 'fixed_deposits', 'fd_accounts', 'fd_mis_accounts', 'accounts', 'records', 'items', 'results'],
        },
      ];

      sections.forEach(({ key, result, label, collectionKeys }) => {
        if (result.status === 'rejected') {
          resolvedErrors[key] = result.reason?.message || `Unable to load ${label.toLowerCase()}.`;
          return;
        }
        try {
          resolvedData[key] = normalizeCollectionResponse(result.value, collectionKeys, label);
        } catch (sectionError) {
          resolvedErrors[key] = sectionError?.message || `Unable to load ${label.toLowerCase()}.`;
        }
      });

      setSavingsData(resolvedData.savings || null);
      setSharesData(resolvedData.shares || null);
      setInvestmentsData(resolvedData.investments || null);
      setFixedDepositsData(resolvedData.fixedDeposits || null);
      setSectionErrors(resolvedErrors);
    } catch (requestError) {
      if (requestId !== requestSequence.current) return;
      const message = getProfileRequestError(requestError);
      if (message) setError(message);
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const scheduleId = ++initialLoadSchedule.current;
    Promise.resolve().then(() => {
      if (scheduleId === initialLoadSchedule.current) loadProfile();
    });
    return () => {
      initialLoadSchedule.current += 1;
      requestSequence.current += 1;
    };
  }, [loadProfile]);

  const displayName = firstValue(profile?.full_name, profile?.member_name, profile?.name) || t('sidebar.myProfile', 'My Profile');
  const layoutUser = profile
    ? { ...profile, full_name: displayName, name: displayName }
    : {};
  const memberCode = firstValue(profile?.member_code, profile?.user_code, profile?.id);
  const applicationStatus = firstValue(profile?.application_status, profile?.approval_status, profile?.status);
  const shares = sharesData?.records || [];
  const savingsAccounts = savingsData?.records || [];
  const investments = investmentsData?.records || [];
  const fixedDeposits = fixedDepositsData?.records || [];
  const nominee = profile?.nominee && typeof profile.nominee === 'object' ? profile.nominee : {};
  const savingsSummary = savingsData?.summary || savingsData?.totals || {};
  const sharesSummary = sharesData?.summary || sharesData?.totals || {};
  const shareCount = firstValue(
    sharesData?.total_shares,
    sharesData?.total_share_count,
    sharesData?.total_approved_shares,
    sharesData?.approved_share_count,
    sharesSummary?.total_shares,
    sharesSummary?.total_share_count,
    sharesSummary?.total_approved_shares,
    sumRecordValues(shares, ['number_of_shares', 'shares_count', 'quantity']),
  );
  const shareAmount = firstValue(
    sharesData?.total_share_amount,
    sharesData?.total_share_value,
    sharesData?.total_amount,
    sharesSummary?.total_share_amount,
    sharesSummary?.total_share_value,
    sharesSummary?.total_amount,
    sumRecordValues(shares, ['total_amount', 'total_share_amount', 'amount']),
  );
  const savingsBalance = firstValue(
    savingsData?.total_savings_balance,
    savingsData?.total_savings,
    savingsData?.total_balance,
    savingsSummary?.total_savings_balance,
    savingsSummary?.total_savings,
    savingsSummary?.total_balance,
    sumRecordValues(savingsAccounts, ['account_balance', 'balance', 'current_balance']),
  );
  const memberFee = firstValue(profile?.membership_fee, profile?.fee_amount);
  const address = firstValue(
    profile?.address,
    [profile?.building_no, profile?.street, profile?.city, profile?.district, profile?.state, profile?.country, profile?.zip_code || profile?.postal_code]
      .filter((part) => part !== null && part !== undefined && String(part).trim())
      .join(', '),
  );
  const aadhaarLastFour = firstValue(profile?.aadhaar_last4);
  const aadhaar = firstValue(profile?.aadhaar_masked, profile?.aadhaar_number, profile?.aadhar_number);
  const pan = firstValue(profile?.pan_last4, profile?.pan_last_4, profile?.pan_masked, profile?.pan_number);
  const frontUrl = getDocumentUrl(firstValue(profile?.aadhaar_front_url, profile?.aadhaar_front, profile?.aadhar_front_url, profile?.aadhar_front));
  const backUrl = getDocumentUrl(firstValue(profile?.aadhaar_back_url, profile?.aadhaar_back, profile?.aadhar_back_url, profile?.aadhar_back));
  const paymentScreenshot = getDocumentUrl(profile?.payment_screenshot_url);
  const nomineeName = firstValue(profile?.nominee_name, nominee?.nominee_name, nominee?.name);
  const nomineeRelationship = firstValue(profile?.nominee_relationship, profile?.relationship, profile?.relationship_type, nominee?.relationship_type, nominee?.relationship);
  const nomineePhone = firstValue(profile?.nominee_phone, profile?.nominee_mobile, nominee?.phone, nominee?.mobile);
  const hasIdentityDetails = [aadhaarLastFour, aadhaar, pan, frontUrl, backUrl].some(hasDisplayValue);
  const hasNomineeDetails = [nomineeName, nomineeRelationship, nomineePhone].some(hasDisplayValue);
  const hasMembershipPaymentDetails = [
    profile?.payment_status,
    profile?.payment_method,
    profile?.membership_payment_method,
    profile?.transaction_id,
    profile?.payment_transaction_id,
    memberFee,
    profile?.approved_at,
    profile?.approved_date,
    paymentScreenshot,
  ].some(hasDisplayValue);
  const additionalDetails = Object.entries(profile || {}).filter(([key, value]) => (
    !USED_PROFILE_FIELDS.has(key.toLowerCase())
    && !CREDENTIAL_FIELD.test(key)
    && !/(?:url|image|document|photo|path)$/i.test(key)
    && hasDisplayValue(value)
    && ['string', 'number', 'boolean'].includes(typeof value)
  ));

  const openPreview = (title, rawUrl) => {
    const url = getDocumentUrl(rawUrl);
    if (url) setDocumentPreview({ title, url, loadError: false });
  };

  return (
    <DashboardLayout role="member" user={layoutUser} activeTab="profile">
      <main className="min-h-full bg-slate-50/70 px-4 py-6 sm:px-6 lg:px-8">
        <div className="w-full space-y-6">
          <header className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <UserRound className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">{t('sidebar.myProfile', 'My Profile')}</p>
              <h1 className="mt-1 break-words text-2xl font-black text-slate-900">{displayName}</h1>
              <p className="mt-1 text-sm font-medium text-slate-500">
                {t('memberProfile.memberCode', 'Member ID')}: {displayValue(memberCode)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {hasDisplayValue(applicationStatus) && (
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                    Application <StatusBadge value={applicationStatus} />
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={loadProfile}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {t('common.refresh', 'Refresh')}
            </button>
          </header>

          <nav
            role="tablist"
            aria-orientation="horizontal"
            aria-label="Profile sections"
            className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm sm:grid-cols-5"
          >
            {[
              { id: 'profile', label: 'Profile', icon: UserRound },
              { id: 'savings', label: 'Savings Accounts', icon: Wallet },
              { id: 'shares', label: 'Share Holdings', icon: ShieldCheck },
              { id: 'investments', label: 'Investments', icon: CreditCard },
              { id: 'fixedDeposits', label: 'Fixed Deposit', icon: Landmark },
            ].map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`member-profile-tab-${id}`}
                  aria-selected={selected}
                  aria-controls={`member-profile-panel-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${
                    selected
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-100 bg-white text-slate-500 shadow-sm">
              <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
              <p className="text-sm font-semibold">{t('memberProfile.loadingFullMemberProfileDossier', 'Loading your profile...')}</p>
            </div>
          ) : error ? (
            <div role="alert" className="rounded-3xl border border-red-100 bg-white p-6 shadow-sm">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <h2 className="font-bold text-slate-900">{t('common.error', 'Unable to load profile')}</h2>
                  <p className="mt-1 text-sm text-slate-600">{error}</p>
                  <button type="button" onClick={loadProfile} className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800">
                    {t('common.tryAgain', 'Try again')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'profile' && (
                <div
                  role="tabpanel"
                  id="member-profile-panel-profile"
                  aria-labelledby="member-profile-tab-profile"
                  className="space-y-6"
                >
                  {hasDisplayValue(formatCurrency(memberFee)) && (
                    <section aria-label="Member overview" className="grid grid-cols-1 gap-4">
                      <SummaryCard label="Membership Fee" value={formatCurrency(memberFee)} icon={CreditCard} />
                    </section>
                  )}

                  <Section title="Personal Information" icon={UserRound}>
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Detail label="Full Name" value={displayName} />
                      <Detail label="Phone" value={firstValue(profile?.phone, profile?.mobile)} />
                      <Detail label="Email" value={profile?.email} />
                      <Detail label="Date of Birth" value={formatDate(firstValue(profile?.date_of_birth, profile?.dob))} />
                      <Detail label="Address" value={address} wide />
                      <Detail label="Referral Code" value={profile?.referral_code} />
                      <Detail label="Application Code" value={firstValue(profile?.application_code, profile?.application_number)} />
                    </dl>
                  </Section>

                  {hasIdentityDetails && <Section title="Identity Verification" icon={ShieldCheck}>
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="Aadhaar Number" value={aadhaarLastFour ? `•••• •••• ${String(aadhaarLastFour).slice(-4)}` : maskIdentifier(aadhaar)} />
                      <Detail label="PAN Last 4" value={pan ? String(pan).replace(/\s/g, '').slice(-4) : '—'} />
                      <Detail label="Aadhaar Front">
                        {frontUrl ? (
                          <button type="button" onClick={() => openPreview('Aadhaar Front', frontUrl)} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
                            <Eye className="h-4 w-4" /> View Document
                          </button>
                        ) : null}
                      </Detail>
                      <Detail label="Aadhaar Back">
                        {backUrl ? (
                          <button type="button" onClick={() => openPreview('Aadhaar Back', backUrl)} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
                            <Eye className="h-4 w-4" /> View Document
                          </button>
                        ) : null}
                      </Detail>
                    </dl>
                  </Section>}

                  {hasNomineeDetails && <Section title="Nominee Details" icon={UserRound}>
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Detail label="Nominee Name" value={nomineeName} />
                      <Detail label="Relationship" value={nomineeRelationship} />
                      <Detail label="Nominee Phone" value={nomineePhone} />
                    </dl>
                  </Section>}

                  {hasMembershipPaymentDetails && <Section title="Membership Payment" icon={CreditCard}>
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Detail label="Payment Status"><StatusBadge value={profile?.payment_status} /></Detail>
                      <Detail label="Payment Method" value={firstValue(profile?.payment_method, profile?.membership_payment_method)} />
                      <Detail label="Transaction ID" value={firstValue(profile?.transaction_id, profile?.payment_transaction_id)} />
                      <Detail label="Membership Fee" value={formatCurrency(memberFee)} />
                      <Detail label="Approved Date" value={formatDate(firstValue(profile?.approved_at, profile?.approved_date), true)} />
                      <Detail label="Payment Screenshot">
                        {paymentScreenshot ? (
                          <button type="button" onClick={() => openPreview('Payment Screenshot', paymentScreenshot)} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
                            <FileImage className="h-4 w-4" /> View Payment Screenshot
                          </button>
                        ) : null}
                      </Detail>
                    </dl>
                  </Section>}

                  {additionalDetails.length > 0 && (
                    <Section title="Additional Information" icon={CalendarDays}>
                      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {additionalDetails.map(([field, value]) => {
                          const sensitive = /aadhaar|aadhar|(?:^|_)pan(?:_|$)|bank_account|account_?(?:number|no)|identity_?number|national_?id|ssn|passport_?number/i.test(field);
                          const date = /(?:_at|_on|date)$/i.test(field);
                          return (
                            <Detail
                              key={field}
                              label={formatLabel(field)}
                              value={sensitive ? maskIdentifier(value) : date ? formatDate(value, true) : displayValue(value)}
                            />
                          );
                        })}
                      </dl>
                    </Section>
                  )}
                </div>
              )}

              {activeTab === 'savings' && (
                <div
                  role="tabpanel"
                  id="member-profile-panel-savings"
                  aria-labelledby="member-profile-tab-savings"
                  className="space-y-6"
                >
                  <Section title="Savings Accounts" icon={Wallet}>
                    {hasDisplayValue(formatCurrency(savingsBalance)) && (
                      <div className="mb-5">
                        <SummaryCard label="Total Savings Balance" value={formatCurrency(savingsBalance)} icon={Wallet} prominent />
                      </div>
                    )}
                    {sectionErrors.savings ? (
                      <SectionError>{sectionErrors.savings}</SectionError>
                    ) : savingsAccounts.length ? (
                      <div className="space-y-4">
                        {savingsAccounts.map((account, index) => (
                          <SavingsAccount key={account.id || account.account_number || account.account_no || index} account={account} />
                        ))}
                      </div>
                    ) : <EmptyState>No savings accounts are available.</EmptyState>}
                  </Section>
                </div>
              )}

              {activeTab === 'shares' && (
                <div
                  role="tabpanel"
                  id="member-profile-panel-shares"
                  aria-labelledby="member-profile-tab-shares"
                  className="space-y-6"
                >
                  <Section title="Share Holdings" icon={ShieldCheck}>
                    {(hasDisplayValue(displayValue(shareCount)) || hasDisplayValue(formatCurrency(shareAmount))) && (
                      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <SummaryCard label="Total Shares" value={displayValue(shareCount)} icon={ShieldCheck} />
                        <SummaryCard label="Total Share Amount" value={formatCurrency(shareAmount)} icon={Wallet} />
                      </div>
                    )}
                    {sectionErrors.shares ? (
                      <SectionError>{sectionErrors.shares}</SectionError>
                    ) : shares.length ? (
                      <div className="space-y-4">{shares.map((share, index) => <ShareRecord key={share.id || share.share_number || index} share={share} />)}</div>
                    ) : <EmptyState>No share holdings are available.</EmptyState>}
                  </Section>
                </div>
              )}

              {activeTab === 'investments' && (
                <div
                  role="tabpanel"
                  id="member-profile-panel-investments"
                  aria-labelledby="member-profile-tab-investments"
                  className="space-y-6"
                >
                  <Section title="Investment Enrollments" icon={CreditCard}>
                    {sectionErrors.investments ? (
                      <SectionError>{sectionErrors.investments}</SectionError>
                    ) : investments.length ? (
                      <div className="space-y-4">
                        {investments.map((enrollment, index) => (
                          <InvestmentEnrollment
                            key={enrollment.id || enrollment.enrollment_code || enrollment.application_code || index}
                            enrollment={enrollment}
                          />
                        ))}
                      </div>
                    ) : <EmptyState>No investment enrollments are available.</EmptyState>}
                  </Section>
                </div>
              )}

              {activeTab === 'fixedDeposits' && (
                <div
                  role="tabpanel"
                  id="member-profile-panel-fixedDeposits"
                  aria-labelledby="member-profile-tab-fixedDeposits"
                  className="space-y-6"
                >
                  <Section title="Fixed Deposit Accounts" icon={Landmark}>
                    {sectionErrors.fixedDeposits ? (
                      <SectionError>{sectionErrors.fixedDeposits}</SectionError>
                    ) : fixedDeposits.length ? (
                      <div className="space-y-4">
                        {fixedDeposits.map((account, index) => (
                          <FixedDepositAccount
                            key={account.id || account.account_number || account.fd_account_number || index}
                            account={account}
                          />
                        ))}
                      </div>
                    ) : <EmptyState>No fixed deposit accounts are available.</EmptyState>}
                  </Section>
                </div>
              )}
            </>
          )}
        </div>

        {documentPreview && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6" role="presentation" onClick={() => setDocumentPreview(null)}>
            <section role="dialog" aria-modal="true" aria-label={documentPreview.title} className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
              <header className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
                <h2 className="font-bold text-slate-900">{documentPreview.title}</h2>
                <button type="button" onClick={() => setDocumentPreview(null)} className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-slate-900" aria-label={t('common.close', 'Close')}>
                  <X className="h-4 w-4" />
                </button>
              </header>
              <div className="flex min-h-64 flex-1 items-center justify-center overflow-auto bg-slate-100 p-3 sm:p-6">
                {documentPreview.loadError ? (
                  <p role="alert" className="rounded-lg bg-white px-4 py-3 text-sm font-semibold text-red-700 shadow">
                    This image is unavailable right now.
                  </p>
                ) : (
                  <img
                    src={documentPreview.url}
                    alt={documentPreview.title}
                    className="max-h-[75vh] max-w-full rounded-lg object-contain"
                    onError={() => setDocumentPreview((current) => (
                      current?.url === documentPreview.url ? { ...current, loadError: true } : current
                    ))}
                  />
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </DashboardLayout>
  );
}
