import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CalendarDays,
  CreditCard,
  Eye,
  FileImage,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { getMemberMe } from '../../services/memberService';
import { handleAuthExpired, isTokenExpiredError } from '../../services/branchService';

const CREDENTIAL_FIELD = /password|passwd|secret|access_?token|refresh_?token|activation_?code|otp|authorization|api_?key|private_?key/i;
const USED_PROFILE_FIELDS = new Set([
  'id', 'member_code', 'user_code', 'full_name', 'member_name', 'name',
  'status', 'application_status', 'approval_status', 'payment_status', 'payment_method',
  'transaction_id', 'membership_fee', 'fee_amount', 'approved_at', 'approved_date',
  'shares', 'total_shares', 'total_share_count', 'total_share_amount',
  'savings_accounts', 'total_savings_balance', 'total_savings',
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

function StatusBadge({ value }) {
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

function ShareRecord({ share }) {
  const shareNumber = firstValue(share?.share_number, share?.number);
  const numberOfShares = firstValue(share?.number_of_shares, share?.shares_count, share?.quantity);
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">Share {displayValue(shareNumber)}</h3>
        <StatusBadge value={firstValue(share?.source_type, share?.source)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Share Number" value={shareNumber} />
        <Detail label="Source Type" value={firstValue(share?.source_type, share?.source)} />
        <Detail label="Number of Shares" value={numberOfShares} />
        <Detail label="Share Amount" value={formatCurrency(firstValue(share?.share_amount, share?.amount))} />
        <Detail label="Total Amount" value={formatCurrency(firstValue(share?.total_amount, share?.total_share_amount))} />
        <Detail label="Payment Method" value={firstValue(share?.payment_method, share?.method)} />
        <Detail label="Transaction ID" value={firstValue(share?.transaction_id, share?.payment_transaction_id, share?.txn_id)} />
        <Detail label="Approved Date" value={formatDate(firstValue(share?.approved_at, share?.approved_date), true)} />
      </dl>
    </article>
  );
}

function SavingsAccount({ account }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-900">{displayValue(firstValue(account?.scheme_name, account?.scheme_code))}</h3>
        <StatusBadge value={firstValue(account?.application_status, account?.status)} />
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Scheme Name" value={firstValue(account?.scheme_name, account?.scheme_code)} />
        <Detail label="Scheme Code" value={account?.scheme_code} />
        <Detail label="Account Number" value={maskIdentifier(firstValue(account?.account_number, account?.account_no))} />
        <Detail label="Opening Deposit" value={formatCurrency(firstValue(account?.deposit_amount, account?.opening_deposit, account?.initial_deposit))} />
        <Detail label="Account Balance" value={formatCurrency(firstValue(account?.account_balance, account?.balance))} />
        <Detail label="Application Status">
          <StatusBadge value={firstValue(account?.application_status, account?.status)} />
        </Detail>
        <Detail label="Opened Date" value={formatDate(firstValue(account?.opened_at, account?.opened_date, account?.created_at), true)} />
      </dl>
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [documentPreview, setDocumentPreview] = useState(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setProfile(await requestMemberProfile());
    } catch (requestError) {
      const message = getProfileRequestError(requestError);
      if (message) setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    requestMemberProfile()
      .then((member) => {
        if (!cancelled) setProfile(member);
      })
      .catch((requestError) => {
        if (!cancelled) {
          const message = getProfileRequestError(requestError);
          if (message) setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayName = firstValue(profile?.full_name, profile?.member_name, profile?.name) || t('sidebar.myProfile', 'My Profile');
  const memberCode = firstValue(profile?.member_code, profile?.user_code, profile?.id);
  const shares = Array.isArray(profile?.shares) ? profile.shares.filter((item) => item && typeof item === 'object') : [];
  const savingsAccounts = Array.isArray(profile?.savings_accounts)
    ? profile.savings_accounts.filter((item) => item && typeof item === 'object')
    : [];
  const nominee = profile?.nominee && typeof profile.nominee === 'object' ? profile.nominee : {};
  const shareCount = firstValue(profile?.total_shares, profile?.total_share_count);
  const savingsBalance = firstValue(profile?.total_savings_balance, profile?.total_savings);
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
  const additionalDetails = Object.entries(profile || {}).filter(([key, value]) => (
    !USED_PROFILE_FIELDS.has(key.toLowerCase())
    && !CREDENTIAL_FIELD.test(key)
    && !/(?:url|image|document|photo|path)$/i.test(key)
    && (value === null || ['string', 'number', 'boolean'].includes(typeof value))
  ));

  const openPreview = (title, rawUrl) => {
    const url = getDocumentUrl(rawUrl);
    if (url) setDocumentPreview({ title, url, loadError: false });
  };

  return (
    <DashboardLayout role="member" activeTab="profile">
      <main className="min-h-full bg-slate-50/70 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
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
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                  Application <StatusBadge value={firstValue(profile?.application_status, profile?.approval_status, profile?.status)} />
                </span>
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
              <section aria-label="Member overview" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <SummaryCard label="Membership Fee" value={formatCurrency(memberFee)} icon={CreditCard} />
                <SummaryCard label="Total Shares" value={displayValue(shareCount)} icon={ShieldCheck} />
                <SummaryCard label="Total Savings Balance" value={formatCurrency(savingsBalance)} icon={Wallet} />
              </section>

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

              <Section title="Identity Verification" icon={ShieldCheck}>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Aadhaar Number" value={aadhaarLastFour ? `•••• •••• ${String(aadhaarLastFour).slice(-4)}` : maskIdentifier(aadhaar)} />
                  <Detail label="PAN Last 4" value={pan ? String(pan).replace(/\s/g, '').slice(-4) : '—'} />
                  <Detail label="Aadhaar Front">
                    {frontUrl ? (
                      <button type="button" onClick={() => openPreview('Aadhaar Front', frontUrl)} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
                        <Eye className="h-4 w-4" /> View Document
                      </button>
                    ) : <span className="text-slate-500">Not available</span>}
                  </Detail>
                  <Detail label="Aadhaar Back">
                    {backUrl ? (
                      <button type="button" onClick={() => openPreview('Aadhaar Back', backUrl)} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50">
                        <Eye className="h-4 w-4" /> View Document
                      </button>
                    ) : <span className="text-slate-500">Not available</span>}
                  </Detail>
                </dl>
              </Section>

              <Section title="Nominee Details" icon={UserRound}>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Detail label="Nominee Name" value={nomineeName} />
                  <Detail label="Relationship" value={nomineeRelationship} />
                  <Detail label="Nominee Phone" value={nomineePhone} />
                </dl>
              </Section>

              <Section title="Membership Payment" icon={CreditCard}>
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
                    ) : <span className="text-slate-500">Not available</span>}
                  </Detail>
                </dl>
              </Section>

              <Section title="Share Holdings" icon={ShieldCheck}>
                <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SummaryCard label="Total Shares" value={displayValue(shareCount)} icon={ShieldCheck} />
                  <SummaryCard label="Total Share Amount" value={formatCurrency(firstValue(profile?.total_share_amount))} icon={Wallet} />
                </div>
                {shares.length ? (
                  <div className="space-y-4">{shares.map((share, index) => <ShareRecord key={share.id || share.share_number || index} share={share} />)}</div>
                ) : <EmptyState>No share holdings are available.</EmptyState>}
              </Section>

              <Section title="Savings Accounts" icon={Wallet}>
                <div className="mb-5">
                  <SummaryCard label="Total Savings Balance" value={formatCurrency(savingsBalance)} icon={Wallet} prominent />
                </div>
                {savingsAccounts.length ? (
                  <div className="space-y-4">
                    {savingsAccounts.map((account, index) => (
                      <SavingsAccount key={account.id || account.account_number || account.account_no || index} account={account} />
                    ))}
                  </div>
                ) : <EmptyState>No savings accounts are available.</EmptyState>}
              </Section>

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
