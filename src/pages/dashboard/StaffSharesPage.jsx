import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Coins, Loader2, QrCode, RefreshCw, ShieldCheck, Upload, Users } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import BankTransferDetails from '../../components/dashboard/BankTransferDetails';
import glossyBankGrowthIllustration from '../../assets/Glossy Bank Growth Illustration.png';
import {
  getPublicMemberRegistrationSettings,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';
import {
  getApprovedShareMembers,
  getMySubmittedShares,
  submitShareApplication,
} from '../../services/shareApplicationService';

const EMPTY_FORM = {
  member_application_id: '',
  number_of_shares: '',
  payment_method: '',
  referral_code: '',
  transaction_id: '',
  payment_proof: null,
};

function getShareApplications(response) {
  if (Array.isArray(response)) return response;
  const list = response?.shares
    || response?.my_shares
    || response?.submitted_shares
    || response?.results
    || response?.items
    || response?.data?.shares
    || response?.data?.my_shares
    || response?.data?.results
    || response?.data?.items
    || response?.data;
  if (!Array.isArray(list)) {
    throw new Error('The submitted shares response is not a valid list.');
  }
  return list;
}

function getApprovedShareMembersList(response) {
  const list = Array.isArray(response)
    ? response
    : response?.approved_members
      || response?.members
      || response?.results
      || response?.items
      || response?.data?.approved_members
      || response?.data?.members
      || response?.data?.results
      || response?.data?.items
      || response?.data;
  if (!Array.isArray(list)) {
    throw new Error('The approved members response is not a valid list.');
  }

  const membersByApplicationId = new Map();
  list.forEach((item) => {
    const member = item?.member || item?.user || {};
    const application = item?.member_application || item?.application || {};
    const applicationId = getShareValue(item, ['member_application_id', 'application_id'])
      ?? getShareValue(application, ['id', 'application_id'])
      ?? getShareValue(member, ['member_application_id', 'application_id'])
      ?? item?.id;
    if (applicationId === undefined || applicationId === null || applicationId === '') return;

    const name = getShareValue(item, ['member_name', 'full_name', 'name', 'applicant_name'])
      || getShareValue(member, ['full_name', 'member_name', 'name'])
      || getShareValue(application, ['member_name', 'full_name', 'name'])
      || 'Member';
    const memberCode = getShareValue(item, ['member_code', 'user_code', 'code'])
      || getShareValue(member, ['member_code', 'user_code', 'code'])
      || getShareValue(application, ['member_code', 'user_code'])
      || 'Code unavailable';

    membersByApplicationId.set(String(applicationId), {
      applicationId: String(applicationId),
      label: `${name} (${memberCode})`,
    });
  });

  return Array.from(membersByApplicationId.values());
}

function formatValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if ((key === 'created_at' || key === 'submitted_at') && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function formatCurrency(value) {
  const amount = Number(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function getShareValue(share, keys) {
  for (const key of keys) {
    const value = share?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

export default function StaffSharesPage({ portal = 'staff' }) {
  const [user] = useState(() => {
    try {
      const cachedUser = portal === 'branch_manager'
        ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
        : localStorage.getItem('staff_user');
      return JSON.parse(cachedUser || '{}');
    } catch {
      return {};
    }
  });
  const [form, setForm] = useState(EMPTY_FORM);
  const [shares, setShares] = useState([]);
  const [approvedMembers, setApprovedMembers] = useState([]);
  const [approvedMembersLoading, setApprovedMembersLoading] = useState(true);
  const [approvedMembersError, setApprovedMembersError] = useState('');
  const [approvedMembersRetry, setApprovedMembersRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [paymentSettingsLoading, setPaymentSettingsLoading] = useState(true);
  const [paymentSettingsError, setPaymentSettingsError] = useState('');
  const [paymentSettingsRetry, setPaymentSettingsRetry] = useState(0);
  const formRef = useRef(null);
  const paymentProofInputRef = useRef(null);
  const qrImageUrl = resolveMemberRegistrationQrUrl(paymentSettings?.qr_image_url);
  const sharePrice = Number(paymentSettings?.share_amount ?? 0);
  const numberOfShares = Number(form.number_of_shares || 0);
  const shareTotal = sharePrice * numberOfShares;
  const sharePriceReady = sharePrice > 0;
  const onlinePaymentReady = sharePriceReady && Boolean(qrImageUrl);

  const loadShares = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError('');
    }
    try {
      setShares(getShareApplications(await getMySubmittedShares()));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load submitted share applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMySubmittedShares()
      .then((response) => {
        if (active) setShares(getShareApplications(response));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load submitted share applications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getApprovedShareMembers()
      .then((response) => {
        if (active) setApprovedMembers(getApprovedShareMembersList(response));
      })
      .catch((requestError) => {
        if (active) setApprovedMembersError(requestError.message || 'Unable to load approved members.');
      })
      .finally(() => {
        if (active) setApprovedMembersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [approvedMembersRetry]);

  useEffect(() => {
    let active = true;
    getPublicMemberRegistrationSettings()
      .then((settings) => {
        if (active) {
          setPaymentSettings(settings);
          setPaymentSettingsError('');
        }
      })
      .catch((requestError) => {
        if (active) {
          setPaymentSettingsError(requestError.message || 'Unable to load payment QR and share price.');
        }
      })
      .finally(() => {
        if (active) setPaymentSettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [paymentSettingsRetry]);

  const updateField = (event) => {
    const { name, value, files } = event.target;
    setForm((current) => {
      const next = {
        ...current,
        [name]: name === 'payment_proof' ? files?.[0] || null : value,
      };
      if (name === 'payment_method' && value !== 'online') {
        next.transaction_id = '';
        next.payment_proof = null;
      }
      return next;
    });
    if (name === 'payment_method' && value !== 'online' && paymentProofInputRef.current) {
      paymentProofInputRef.current.value = '';
    }
    setError('');
    setFeedback('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const memberApplicationId = Number(form.member_application_id);
    const numberOfShares = Number(form.number_of_shares);
    if (!Number.isInteger(memberApplicationId) || memberApplicationId < 1) {
      setError('Select an approved member.');
      return;
    }
    if (!Number.isInteger(numberOfShares) || numberOfShares < 1) {
      setError('Enter a valid number of shares.');
      return;
    }
    if (form.payment_method === 'online' && !onlinePaymentReady) {
      setError(paymentSettingsError || 'Online payment details are unavailable. Please retry loading the settings.');
      return;
    }

    const formData = new FormData();
    formData.append('member_application_id', String(memberApplicationId));
    formData.append('number_of_shares', String(numberOfShares));
    formData.append('payment_method', form.payment_method.trim());
    if (form.referral_code.trim()) formData.append('referral_code', form.referral_code.trim());
    if (form.transaction_id.trim()) formData.append('transaction_id', form.transaction_id.trim());
    if (form.payment_proof) formData.append('payment_proof', form.payment_proof);

    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const result = await submitShareApplication(formData);
      setForm({ ...EMPTY_FORM });
      formRef.current?.reset();
      setFeedback(result?.message || 'Share application submitted successfully.');
      await loadShares(false);
    } catch (requestError) {
      setError(requestError.message || 'Unable to submit the share application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout role={portal} user={user} activeTab="share_applications">
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#d8f6f0] via-[#e5faf5] to-[#cbf3eb] p-6 shadow-sm sm:p-7 lg:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-3.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-[#0f766e]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
                <span>{portal === 'branch_manager' ? 'Branch Manager Portal' : 'Staff Portal'}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-slate-700">
                <Coins className="w-3.5 h-3.5 text-teal-600" />
                <span>Share Capital &amp; Issuance</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/95 backdrop-blur-xs text-xs font-semibold border border-emerald-200 shadow-2xs text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Active</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                Shares
              </h1>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-xl">
              Submit share applications for approved society members, verify payment references, and track issuance status in real time.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                <Users className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-slate-500 font-medium">Approved Members:</span>
                <span className="font-bold text-slate-900">{approvedMembersLoading ? '...' : approvedMembers.length}</span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-slate-500 font-medium">Submitted:</span>
                <span className="font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200/60">
                  {loading ? '...' : shares.length}
                </span>
              </div>

              {sharePriceReady && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                  <Coins className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-slate-500 font-medium">Share Value:</span>
                  <span className="font-bold text-slate-900">{formatCurrency(sharePrice)}</span>
                </div>
              )}

              {(user?.branch?.name || user?.branch_name || user?.office_name) && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                  <Building2 className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-slate-500 font-medium">Branch:</span>
                  <span className="font-bold text-slate-900">{user?.branch?.name || user?.branch_name || user?.office_name}</span>
                </div>
              )}
            </div>
          </div>

          <div className="relative z-10 my-[-10px] sm:my-[-20px] lg:my-[-30px] flex justify-end pointer-events-none">
            <img
              src={glossyBankGrowthIllustration}
              alt="Glossy Bank Growth Illustration"
              className="h-44 sm:h-52 lg:h-64 w-auto object-contain drop-shadow-md select-none"
            />
          </div>

          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-teal-200/30 blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-emerald-200/30 blur-3xl pointer-events-none" />
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-black text-slate-900">Submit Share</h2>
          <form ref={formRef} onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-bold text-slate-700">
              Approved member *
              <select
                name="member_application_id"
                required
                disabled={approvedMembersLoading || approvedMembers.length === 0}
                value={form.member_application_id}
                onChange={updateField}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
              >
                <option value="">
                  {approvedMembersLoading ? 'Loading approved members...' : 'Select a member'}
                </option>
                {approvedMembers.map((member) => (
                  <option key={member.applicationId} value={member.applicationId}>
                    {member.label}
                  </option>
                ))}
              </select>
              {approvedMembersError ? (
                <span className="mt-1 flex items-center justify-between gap-2 text-xs font-medium text-rose-700">
                  {approvedMembersError}
                  <button
                    type="button"
                    onClick={() => {
                      setApprovedMembersLoading(true);
                      setApprovedMembersError('');
                      setApprovedMembersRetry((previous) => previous + 1);
                    }}
                    className="shrink-0 font-bold text-teal-800 underline"
                  >
                    Retry
                  </button>
                </span>
              ) : !approvedMembersLoading && approvedMembers.length === 0 ? (
                <span className="mt-1 block text-xs text-slate-500">No approved members are available.</span>
              ) : null}
            </label>
            <label className="text-sm font-bold text-slate-700">
              Number of shares *
              <input
                type="number"
                name="number_of_shares"
                min="1"
                step="1"
                required
                value={form.number_of_shares}
                onChange={updateField}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              Payment method *
              <select
                name="payment_method"
                required
                value={form.payment_method}
                onChange={updateField}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
              >
                <option value="" disabled>Please select a payment method</option>
                <option value="online">Online Payment</option>
                <option value="cash">Cash Payment</option>
              </select>
            </label>
            {form.payment_method && (
              <div className={`sm:col-span-2 grid gap-4 rounded-2xl border border-teal-100 bg-teal-50/60 p-4 ${form.payment_method === 'online' ? 'sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center' : ''}`}>
                <div>
                  <p className="text-sm font-bold text-slate-800">Share amount to pay</p>
                  {paymentSettingsLoading ? (
                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading payment details...
                    </p>
                  ) : paymentSettingsError ? (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <p className="text-sm text-rose-700">{paymentSettingsError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentSettingsLoading(true);
                          setPaymentSettingsError('');
                          setPaymentSettingsRetry((previous) => previous + 1);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 underline"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry
                      </button>
                    </div>
                  ) : sharePriceReady ? (
                    <>
                      <p className="mt-1 text-2xl font-black text-teal-800">{formatCurrency(shareTotal)}</p>
                      <p className="mt-1 text-xs text-slate-600">
                        {numberOfShares > 0
                          ? `${numberOfShares} shares × ${formatCurrency(sharePrice)} per share.${form.payment_method === 'online' ? ' Scan the QR code to pay.' : ' Collect this amount in cash.'}`
                          : `Share price: ${formatCurrency(sharePrice)}. Enter the number of shares to calculate the amount.`}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">Share price is not configured.</p>
                  )}
                </div>
                {form.payment_method === 'online' && (
                  <div className="flex min-h-40 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                    {paymentSettingsLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
                    ) : qrImageUrl ? (
                      <img
                        src={qrImageUrl}
                        alt="Share payment QR code"
                        className="max-h-36 max-w-full object-contain"
                      />
                    ) : (
                      <div className="text-center text-xs text-slate-400">
                        <QrCode className="mx-auto mb-2 h-7 w-7" />Payment QR unavailable
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {form.payment_method === 'online' && (
              <div className="sm:col-span-2">
                <BankTransferDetails
                  settings={paymentSettings}
                  referenceLabel="share application reference"
                  loading={paymentSettingsLoading}
                />
              </div>
            )}
            <label className="text-sm font-bold text-slate-700">
              Referral code (Optional)
              <input
                name="referral_code"
                value={form.referral_code}
                onChange={updateField}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
              />
            </label>
            {form.payment_method === 'online' && (
              <>
                <label className="text-sm font-bold text-slate-700">
                  Transaction ID
                  <input
                    name="transaction_id"
                    value={form.transaction_id}
                    onChange={updateField}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white"
                  />
                </label>
                <label className="text-sm font-bold text-slate-700">
                  Payment proof
                  <input
                    ref={paymentProofInputRef}
                    type="file"
                    name="payment_proof"
                    accept="image/*,.pdf"
                    onChange={updateField}
                    className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-bold file:text-teal-800"
                  />
                </label>
              </>
            )}
            {error && <p role="alert" className="sm:col-span-2 text-sm font-medium text-rose-700">{error}</p>}
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {submitting ? 'Submitting...' : 'Submit Share'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 p-5">
            <h2 className="text-lg font-black text-slate-900">My Submitted Shares</h2>
            <button
              type="button"
              onClick={() => loadShares()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-200 px-3 py-2 text-sm font-bold text-teal-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading submitted shares...
            </div>
          ) : shares.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No share applications have been submitted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Share number</th>
                    <th className="px-4 py-3">Member code</th>
                    <th className="px-4 py-3">Shares</th>
                    <th className="px-4 py-3">Payment method</th>
                    <th className="px-4 py-3">Referral code</th>
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shares.map((share, index) => (
                    <tr
                      key={getShareValue(share, ['id', 'share_id', 'application_id']) || index}
                      className="border-t border-slate-100"
                    >
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['share_number']), 'share_number')}</td>
                      <td className="px-4 py-3">
                        {formatValue(
                          getShareValue(share, ['member_code']) ?? share.member?.member_code,
                          'member_code',
                        )}
                      </td>
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['number_of_shares']), 'number_of_shares')}</td>
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['payment_method']), 'payment_method')}</td>
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['referral_code']), 'referral_code')}</td>
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['transaction_id']), 'transaction_id')}</td>
                      <td className="px-4 py-3">{formatValue(getShareValue(share, ['status', 'application_status']), 'status')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {feedback && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-submission-success-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"
          >
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 id="share-submission-success-title" className="mt-4 text-xl font-black text-slate-900">
              Share submitted successfully
            </h2>
            <p role="status" className="mt-2 text-sm text-slate-600">{feedback}</p>
            <button
              type="button"
              onClick={() => setFeedback('')}
              className="mt-6 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white"
            >
              OK
            </button>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
