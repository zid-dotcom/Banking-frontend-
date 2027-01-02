import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, FileText, Loader2, QrCode, Upload, X } from 'lucide-react';
import {
  getPublicMemberRegistrationSettings,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';
import {
  getStaffFdApplicationNominee,
  submitStaffSchemeApplication,
} from '../../services/staffSchemeApiService';
import BankTransferDetails from './BankTransferDetails';

const INPUT_CLASS = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-teal-500 focus:bg-white';

function getMinimumDeposit(scheme) {
  const amountFields = [
    'min_amount',
    'min_opening_balance',
    'minimum_opening_balance',
    'min_deposit_amount',
    'minimum_fd_mis_amount',
  ];
  const amount = amountFields
    .map((field) => Number(scheme[field]))
    .find((value) => Number.isFinite(value) && value > 0);
  return amount || 0;
}

const INTEREST_PAYOUT_OPTIONS = [
  { value: 'maturity', label: 'At maturity' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
];

function normalizeInterestPayoutOption(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'on_maturity') return 'maturity';
  return INTEREST_PAYOUT_OPTIONS.some((option) => option.value === normalized)
    ? normalized
    : '';
}

export default function StaffSchemeApplicationModal({ scheme, type, onClose }) {
  const isInvestment = type === 'investment';
  const isFd = type === 'fd';
  const autoRenewalExplicitlyDisallowed = scheme.auto_renewal_allowed === false
    || String(scheme.auto_renewal_allowed).toLowerCase() === 'false';
  const [interestPayoutFrequency, setInterestPayoutFrequency] = useState(() => normalizeInterestPayoutOption(
    scheme.interest_payout_frequency || scheme.payout_frequency || scheme.interest_payout_type,
  ));
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentFrequency, setPaymentFrequency] = useState('daily');
  const [memberCode, setMemberCode] = useState('');
  const [depositAmount, setDepositAmount] = useState(() => {
    const minimum = getMinimumDeposit(scheme);
    return minimum ? String(minimum) : '';
  });
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelationship, setNomineeRelationship] = useState('');
  const [nomineeDateOfBirth, setNomineeDateOfBirth] = useState('');
  const [nomineeAadhaarNumber, setNomineeAadhaarNumber] = useState('');
  const [nomineePanNumber, setNomineePanNumber] = useState('');
  const [nomineeAadhaarFront, setNomineeAadhaarFront] = useState(null);
  const [nomineeAadhaarBack, setNomineeAadhaarBack] = useState(null);
  const [nomineeSource, setNomineeSource] = useState('');
  const [registeredNominee, setRegisteredNominee] = useState(null);
  const [nomineeLoading, setNomineeLoading] = useState(false);
  const [nomineeError, setNomineeError] = useState('');
  const [viewingNomineeDocument, setViewingNomineeDocument] = useState(null);
  const [autoRenewalRequested, setAutoRenewalRequested] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [savingsAccountNumber, setSavingsAccountNumber] = useState('');
  const [paymentReceipt, setPaymentReceipt] = useState(null);
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    getPublicMemberRegistrationSettings()
      .then((settings) => {
        if (active) setPaymentSettings(settings);
      })
      .catch((requestError) => {
        if (active) setSettingsError(requestError.message || 'Unable to load payment QR settings.');
      })
      .finally(() => {
        if (active) setSettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const qrImageUrl = resolveMemberRegistrationQrUrl(paymentSettings?.qr_image_url);
  const nomineeAadhaarFrontUrl = resolveMemberRegistrationQrUrl(registeredNominee?.nominee_aadhaar_front_url);
  const nomineeAadhaarBackUrl = resolveMemberRegistrationQrUrl(registeredNominee?.nominee_aadhaar_back_url);

  const loadRegisteredNominee = async () => {
    if (!memberCode.trim()) {
      setNomineeError('Enter the member code before checking for a registered nominee.');
      return;
    }

    setNomineeLoading(true);
    setNomineeError('');
    setRegisteredNominee(null);
    setNomineeSource('');
    try {
      const nominee = await getStaffFdApplicationNominee(memberCode);
      setRegisteredNominee(nominee);
      setNomineeSource(nominee?.nominee_available ? 'existing' : 'new');
    } catch (requestError) {
      setNomineeError(requestError.message || 'Unable to load the registered nominee.');
    } finally {
      setNomineeLoading(false);
    }
  };

  const handleMemberCodeChange = (event) => {
    setMemberCode(event.target.value);
    setRegisteredNominee(null);
    setNomineeSource('');
    setNomineeError('');
    setNomineeName('');
    setNomineeRelationship('');
    setNomineeDateOfBirth('');
    setNomineeAadhaarNumber('');
    setNomineePanNumber('');
    setNomineeAadhaarFront(null);
    setNomineeAadhaarBack(null);
  };

  const handlePaymentMethodChange = (event) => {
    const nextMethod = event.target.value;
    setPaymentMethod(nextMethod);
    setError('');
    if (nextMethod === 'cash') {
      setTransactionId('');
      setPaymentReceipt(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const schemeCode = String(scheme.scheme_code || scheme.code || '').trim();
    if (!schemeCode || schemeCode.length > 20) {
      setError('This scheme has an invalid scheme code and cannot be submitted.');
      return;
    }
    if (!memberCode.trim()) {
      setError('Enter the member code to continue.');
      return;
    }

    if (isInvestment) {
      if (!paymentFrequency) {
        setError('Select a payment frequency to continue.');
        return;
      }
      if (!paymentMethod) {
        setError('Select a payment method to continue.');
        return;
      }

      let payload = {
        member_code: memberCode.trim(),
        scheme_code: schemeCode,
        payment_frequency: paymentFrequency,
        payment_method: paymentMethod,
      };
      if (paymentMethod === 'savings_transfer') {
        const trimmedSavingsAcc = savingsAccountNumber.trim();
        if (!trimmedSavingsAcc) {
          setError('Savings account number is required for a Savings-to-FD transfer.');
          return;
        }
        payload.append('savings_account_number', trimmedSavingsAcc);
      }
      if (paymentMethod === 'online') {
        if (!qrImageUrl) {
          setError(settingsError || 'Online payment QR is unavailable. Please contact an administrator.');
          return;
        }
        const trimmedTransactionId = transactionId.trim();
        if (trimmedTransactionId.length < 3 || trimmedTransactionId.length > 120) {
          setError('Enter a valid payment transaction ID (3–120 characters).');
          return;
        }
        if (!paymentReceipt) {
          setError('Upload the payment receipt to continue.');
          return;
        }
        payload = new FormData();
        payload.append('member_code', memberCode.trim());
        payload.append('scheme_code', schemeCode);
        payload.append('payment_frequency', paymentFrequency);
        payload.append('payment_method', paymentMethod);
        payload.append('payment_transaction_id', trimmedTransactionId);
        payload.append('payment_proof', paymentReceipt);
      }

      setSubmitting(true);
      try {
        await submitStaffSchemeApplication(type, payload);
        setSubmitted(true);
      } catch (requestError) {
        setError(requestError.message || 'Unable to submit the investment enrollment.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!paymentMethod) {
      setError('Select a payment method to continue.');
      return;
    }
    if (paymentMethod === 'online' && !qrImageUrl) {
      setError(settingsError || 'Online payment QR is unavailable. Please contact an administrator.');
      return;
    }
    if (paymentMethod === 'online' && !paymentReceipt) {
      setError('Upload the payment receipt to continue.');
      return;
    }

    const depositAmountNumber = Number(depositAmount);
    const minimumDeposit = getMinimumDeposit(scheme);
    if (!depositAmount || !Number.isFinite(depositAmountNumber) || depositAmountNumber <= 0) {
      setError('Enter a valid deposit amount greater than zero.');
      return;
    }
    if (minimumDeposit > 0 && depositAmountNumber < minimumDeposit) {
      setError(`The deposit amount must be at least ${new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(minimumDeposit)}.`);
      return;
    }

    if (isFd) {
      if (!interestPayoutFrequency) {
        setError('Select an interest payout frequency to continue.');
        return;
      }
      if (!autoRenewalRequested) {
        setError('Please select auto renewal status.');
        return;
      }
      if (!nomineeSource) {
        setError('Check the member nominee and select an existing or new nominee.');
        return;
      }
      if (nomineeSource === 'existing' && !registeredNominee?.nominee_available) {
        setError('The selected registered nominee is no longer available. Check the member nominee again.');
        return;
      }
      if (nomineeSource === 'new') {
        if (!nomineeName.trim() || !nomineeRelationship.trim() || !nomineeDateOfBirth) {
          setError('Complete the new nominee name, relationship, and date of birth.');
          return;
        }
        if (!/^\d{12}$/.test(nomineeAadhaarNumber.trim())) {
          setError('Enter the new nominee Aadhaar number as 12 digits.');
          return;
        }
        if (!nomineeAadhaarFront || !nomineeAadhaarBack) {
          setError('Upload both front and back images of the new nominee Aadhaar.');
          return;
        }
      }

      const payload = new FormData();
      payload.append('member_code', memberCode.trim());
      payload.append('scheme_code', schemeCode);
      payload.append('deposit_amount', String(depositAmountNumber));
      payload.append('payment_method', paymentMethod);
      payload.append('nominee_source', nomineeSource);
      payload.append('interest_payout_frequency', interestPayoutFrequency);
      payload.append('auto_renewal_requested', autoRenewalRequested);
      if (nomineeSource === 'new') {
        payload.append('nominee_name', nomineeName.trim());
        payload.append('nominee_relationship', nomineeRelationship.trim());
        payload.append('nominee_date_of_birth', nomineeDateOfBirth);
        payload.append('nominee_aadhaar_number', nomineeAadhaarNumber.trim());
        payload.append('nominee_aadhaar_front', nomineeAadhaarFront);
        payload.append('nominee_aadhaar_back', nomineeAadhaarBack);
        if (nomineePanNumber.trim()) payload.append('nominee_pan_number', nomineePanNumber.trim().toUpperCase());
      }
      if (paymentMethod === 'savings_transfer') {
        const trimmedSavingsAcc = savingsAccountNumber.trim();
        if (!trimmedSavingsAcc) {
          setError('Savings account number is required for a Savings-to-FD transfer.');
          return;
        }
        payload.append('savings_account_number', trimmedSavingsAcc);
      }
      if (paymentMethod === 'online') {
        const trimmedTransactionId = transactionId.trim();
        if (trimmedTransactionId.length < 3 || trimmedTransactionId.length > 120) {
          setError('Enter a valid payment transaction ID (3–120 characters).');
          return;
        }
        if (!paymentReceipt) {
          setError('Upload the payment receipt to continue.');
          return;
        }
        payload.append('payment_transaction_id', trimmedTransactionId);
        payload.append('payment_screenshot', paymentReceipt);
      }

      setSubmitting(true);
      try {
        await submitStaffSchemeApplication(type, payload);
        setSubmitted(true);
      } catch (requestError) {
        setError(requestError.message || 'Unable to submit the FD/MIS application.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const payload = new FormData();
    payload.append('member_code', memberCode.trim());
    payload.append('scheme_code', schemeCode);
    payload.append('deposit_amount', String(depositAmountNumber));
    payload.append('payment_method', paymentMethod);
    payload.append('nominee_name', nomineeName.trim());
    payload.append('nominee_relationship', nomineeRelationship.trim());
    payload.append('nominee_date_of_birth', nomineeDateOfBirth);
    if (nomineeAadhaarNumber.trim()) {
      payload.append('nominee_aadhaar_number', nomineeAadhaarNumber.trim());
    }
    if (paymentMethod === 'online') {
      const trimmedTransactionId = transactionId.trim();
      if (trimmedTransactionId.length < 3 || trimmedTransactionId.length > 120) {
        setError('Enter a valid payment transaction ID (3–120 characters).');
        return;
      }
      payload.append('payment_transaction_id', trimmedTransactionId);
      payload.append('payment_screenshot', paymentReceipt);
    }

    setSubmitting(true);
    try {
      await submitStaffSchemeApplication(type, payload);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || 'Unable to submit the scheme application.');
    } finally {
      setSubmitting(false);
    }
  };

  const schemeName = scheme.name || scheme.scheme_name || 'Selected scheme';
  const schemeCode = scheme.code || scheme.scheme_code;
  const minimumDeposit = getMinimumDeposit(scheme);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="scheme-application-title"
        className="w-full max-w-5xl overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-teal-100 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
              {type === 'fd' ? 'FD / MIS Scheme' : type === 'investment' ? 'Investment Scheme' : 'Savings Scheme'}
            </p>
            <h2 id="scheme-application-title" className="mt-1 text-xl font-black text-slate-900">
              {submitted ? 'Application submitted' : 'Apply for this scheme'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {schemeName}{schemeCode ? ` · ${schemeCode}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-full p-2 text-slate-500 transition hover:bg-white/80 hover:text-slate-800 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {submitted ? (
          <div className="space-y-4 p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <p className="text-sm text-slate-600">Your application for {schemeName} was submitted successfully.</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-5 overflow-y-auto p-5 sm:p-6">
            <label className="block text-sm font-bold text-slate-700">
              Member code *
              <input
                name="member_code"
                required
                maxLength={40}
                value={memberCode}
                disabled={isFd && nomineeLoading}
                onChange={isFd ? handleMemberCodeChange : (event) => setMemberCode(event.target.value)}
                placeholder="Enter the member code"
                className={INPUT_CLASS}
              />
            </label>

            {isFd && (
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-52 flex-1 text-sm font-bold text-slate-700">
                    Nominee source *
                    <select
                      name="nominee_source"
                      required
                      disabled={nomineeLoading}
                      value={nomineeSource}
                      onChange={(event) => {
                        setNomineeSource(event.target.value);
                        setError('');
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select a nominee</option>
                      {registeredNominee?.nominee_available && (
                        <option value="existing">Use registered nominee</option>
                      )}
                      <option value="new">Enter a new nominee</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={nomineeLoading || !memberCode.trim()}
                    onClick={loadRegisteredNominee}
                    className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {nomineeLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {nomineeLoading ? 'Checking...' : 'Check registered nominee'}
                  </button>
                </div>
                {!registeredNominee && !nomineeError && !nomineeSource && (
                  <p className="text-xs text-slate-500">Choose a new nominee, or check for the member’s registered nominee.</p>
                )}
                {registeredNominee?.nominee_available && (
                  <section className="space-y-4 rounded-xl border border-emerald-200 bg-white p-4">
                    <h3 className="text-sm font-bold text-slate-800">Registered nominee details</h3>
                    <dl className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-semibold text-slate-500">Name</dt>
                        <dd className="mt-1 text-sm font-medium text-slate-800">{registeredNominee.nominee_name || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-slate-500">Relationship</dt>
                        <dd className="mt-1 text-sm font-medium text-slate-800">{registeredNominee.nominee_relationship || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-slate-500">Date of birth</dt>
                        <dd className="mt-1 text-sm font-medium text-slate-800">{registeredNominee.nominee_date_of_birth || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-slate-500">Aadhaar number</dt>
                        <dd className="mt-1 text-sm font-medium text-slate-800">
                          {registeredNominee.nominee_aadhaar_last4
                            ? `•••• •••• ${registeredNominee.nominee_aadhaar_last4}`
                            : 'Not available'}
                        </dd>
                      </div>
                    </dl>
                    {registeredNominee.nominee_pan_last4 && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-slate-500">PAN (last four characters)</p>
                        <p className="mt-1 text-sm font-medium text-slate-800">••••••{registeredNominee.nominee_pan_last4}</p>
                      </div>
                    )}
                    <div>
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Aadhaar documents</h4>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[
                          { label: 'Aadhaar front', url: nomineeAadhaarFrontUrl },
                          { label: 'Aadhaar back', url: nomineeAadhaarBackUrl },
                        ].map((document) => (
                          <div key={document.label} className="rounded-xl border border-slate-200 p-3">
                            <p className="mb-2 text-xs font-bold text-slate-600">{document.label}</p>
                            {document.url ? (
                              <>
                                <img
                                  src={document.url}
                                  alt={`${document.label} preview`}
                                  referrerPolicy="no-referrer"
                                  className="h-36 w-full rounded-lg bg-slate-50 object-contain"
                                />
                                <button
                                  type="button"
                                  onClick={() => setViewingNomineeDocument(document)}
                                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View full
                                </button>
                              </>
                            ) : (
                              <div className="flex h-36 items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-500">
                                <FileText className="mr-2 h-4 w-4" /> Image unavailable
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
                {registeredNominee && !registeredNominee.nominee_available && (
                  <p className="text-xs text-amber-700">No registered nominee was found. Enter a new nominee to continue.</p>
                )}
                {nomineeError && <p role="alert" className="text-xs font-medium text-rose-700">{nomineeError}</p>}
              </section>
            )}

            {isInvestment ? (
              <>
                <label className="block text-sm font-bold text-slate-700">
                  Payment frequency *
                  <select
                    name="payment_frequency"
                    required
                    value={paymentFrequency}
                    onChange={(event) => {
                      setPaymentFrequency(event.target.value);
                      setError('');
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="daily">
                      Daily{Number(scheme.daily_contribution) > 0 ? ` (₹${Number(scheme.daily_contribution).toLocaleString('en-IN')})` : ''}
                    </option>
                    <option value="weekly">
                      Weekly{Number(scheme.weekly_contribution) > 0 ? ` (₹${Number(scheme.weekly_contribution).toLocaleString('en-IN')})` : ''}
                    </option>
                    <option value="monthly">
                      Monthly{Number(scheme.monthly_contribution) > 0 ? ` (₹${Number(scheme.monthly_contribution).toLocaleString('en-IN')})` : ''}
                    </option>
                  </select>
                </label>
                <label className="block text-sm font-bold text-slate-700">
                  Payment method *
                  <select
                    name="payment_method"
                    required
                    value={paymentMethod}
                    onChange={handlePaymentMethodChange}
                    className={INPUT_CLASS}
                  >
                    <option value="" disabled>Please select a payment method</option>
                    <option value="online">Online Payment</option>
                    <option value="cash">Cash Payment</option>
                    {type === 'fd' && <option value="savings_transfer">Savings to FD Transfer</option>}
                  </select>
                </label>

                {paymentMethod === 'savings_transfer' && (
                  <label className="block text-sm font-bold text-slate-700">
                    Savings account number *
                    <input
                      type="text"
                      name="savings_account_number"
                      required
                      maxLength={16}
                      value={savingsAccountNumber}
                      onChange={(e) => setSavingsAccountNumber(e.target.value)}
                      placeholder="Enter member's savings account number"
                      className={INPUT_CLASS}
                    />
                  </label>
                )}
              </>
            ) : (
              <>
                <label className="block text-sm font-bold text-slate-700">
                  {type === 'fd' ? 'Deposit amount (₹) *' : 'Initial deposit amount (₹) *'}
                  {minimumDeposit > 0 && (
                    <span className="ml-2 text-xs font-medium text-slate-500">
                      Minimum: {new Intl.NumberFormat('en-IN', {
                        style: 'currency',
                        currency: 'INR',
                        maximumFractionDigits: 2,
                      }).format(minimumDeposit)}
                    </span>
                  )}
                  <input
                    name="deposit_amount"
                    type="number"
                    required
                    min={minimumDeposit > 0 ? minimumDeposit : 0.01}
                    step="0.01"
                    value={depositAmount}
                    onChange={(event) => setDepositAmount(event.target.value)}
                    placeholder="Enter deposit amount"
                    className={INPUT_CLASS}
                  />
                </label>

                {isFd ? nomineeSource === 'existing' ? (
                  <fieldset className="rounded-2xl border border-slate-200 bg-emerald-50 p-4">
                    <legend className="px-1 text-sm font-bold text-slate-700">Registered nominee</legend>
                    <p className="text-sm text-slate-700">
                      This application will use the member’s registered nominee. Aadhaar details remain masked.
                    </p>
                  </fieldset>
                ) : nomineeSource === 'new' ? (
                  <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-4">
                    <legend className="px-1 text-sm font-bold text-slate-700">New nominee details</legend>
                    <label className="block text-sm font-bold text-slate-700">
                      Nominee name *
                      <input
                        name="nominee_name"
                        required
                        minLength={2}
                        maxLength={150}
                        value={nomineeName}
                        onChange={(event) => setNomineeName(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-bold text-slate-700">
                        Relationship *
                        <input
                          name="nominee_relationship"
                          required
                          minLength={2}
                          maxLength={60}
                          value={nomineeRelationship}
                          onChange={(event) => setNomineeRelationship(event.target.value)}
                          className={INPUT_CLASS}
                        />
                      </label>
                      <label className="block text-sm font-bold text-slate-700">
                        Date of birth *
                        <input
                          name="nominee_date_of_birth"
                          type="date"
                          required
                          value={nomineeDateOfBirth}
                          onChange={(event) => setNomineeDateOfBirth(event.target.value)}
                          className={INPUT_CLASS}
                        />
                      </label>
                    </div>
                    <label className="block text-sm font-bold text-slate-700">
                      Aadhaar number *
                      <input
                        name="nominee_aadhaar_number"
                        required
                        inputMode="numeric"
                        pattern="[0-9]{12}"
                        maxLength={12}
                        value={nomineeAadhaarNumber}
                        onChange={(event) => setNomineeAadhaarNumber(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-bold text-slate-700">
                        Aadhaar front image *
                        <input
                          name="nominee_aadhaar_front"
                          type="file"
                          accept="image/*"
                          required
                          onChange={(event) => setNomineeAadhaarFront(event.target.files?.[0] || null)}
                          className={INPUT_CLASS}
                        />
                      </label>
                      <label className="block text-sm font-bold text-slate-700">
                        Aadhaar back image *
                        <input
                          name="nominee_aadhaar_back"
                          type="file"
                          accept="image/*"
                          required
                          onChange={(event) => setNomineeAadhaarBack(event.target.files?.[0] || null)}
                          className={INPUT_CLASS}
                        />
                      </label>
                    </div>
                    <label className="block text-sm font-bold text-slate-700">
                      PAN number
                      <input
                        name="nominee_pan_number"
                        maxLength={10}
                        value={nomineePanNumber}
                        onChange={(event) => setNomineePanNumber(event.target.value.toUpperCase())}
                        placeholder="Optional"
                        className={INPUT_CLASS}
                      />
                    </label>
                  </fieldset>
                ) : null : (
                  <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-4">
                    <legend className="px-1 text-sm font-bold text-slate-700">Nominee details</legend>
                  <label className="block text-sm font-bold text-slate-700">
                    Nominee name *
                    <input
                      name="nominee_name"
                      required
                      minLength={2}
                      maxLength={150}
                      value={nomineeName}
                      onChange={(event) => setNomineeName(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-bold text-slate-700">
                      Relationship *
                      <input
                        name="nominee_relationship"
                        required
                        minLength={2}
                        maxLength={60}
                        value={nomineeRelationship}
                        onChange={(event) => setNomineeRelationship(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </label>
                    <label className="block text-sm font-bold text-slate-700">
                      Date of birth *
                      <input
                        name="nominee_date_of_birth"
                        type="date"
                        required
                        value={nomineeDateOfBirth}
                        onChange={(event) => setNomineeDateOfBirth(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>
                  <label className="block text-sm font-bold text-slate-700">
                    Nominee Aadhaar number
                    <input
                      name="nominee_aadhaar_number"
                      inputMode="numeric"
                      maxLength={12}
                      value={nomineeAadhaarNumber}
                      onChange={(event) => setNomineeAadhaarNumber(event.target.value)}
                      placeholder="Optional"
                      className={INPUT_CLASS}
                    />
                  </label>
                  </fieldset>
                )}

                {isFd && (
                  <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                    <label className="block text-sm font-bold text-slate-700">
                      Interest payout frequency *
                      <select
                        name="interest_payout_frequency"
                        required
                        value={interestPayoutFrequency}
                        onChange={(event) => {
                          setInterestPayoutFrequency(event.target.value);
                          setError('');
                        }}
                        className={INPUT_CLASS}
                      >
                        <option value="">Select...</option>
                        {INTEREST_PAYOUT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-bold text-slate-700">
                      Auto renewal *
                      <select
                        name="auto_renewal_requested"
                        required
                        value={autoRenewalRequested}
                        onChange={(event) => {
                          setAutoRenewalRequested(event.target.value);
                          setError('');
                        }}
                        className={INPUT_CLASS}
                      >
                        <option value="" disabled>Please select auto renewal status</option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                      {autoRenewalExplicitlyDisallowed && (
                        <span className="mt-1.5 block text-xs font-medium text-amber-700">
                          Auto-renewal is marked as not allowed for this scheme.
                        </span>
                      )}
                    </label>
                  </div>
                )}

                <label className="block text-sm font-bold text-slate-700">
                  Payment method *
                  <select
                    name="payment_method"
                    required
                    value={paymentMethod}
                    onChange={handlePaymentMethodChange}
                    className={INPUT_CLASS}
                  >
                    <option value="" disabled>Please select a payment method</option>
                    <option value="online">Online Payment</option>
                    <option value="cash">Cash Payment</option>
                    {isFd && <option value="cheque">Cheque Payment</option>}
                    {type === 'fd' && <option value="savings_transfer">Savings to FD Transfer</option>}
                  </select>
                </label>

                {paymentMethod === 'savings_transfer' && (
                  <label className="block text-sm font-bold text-slate-700">
                    Savings account number *
                    <input
                      type="text"
                      name="savings_account_number"
                      required
                      maxLength={16}
                      value={savingsAccountNumber}
                      onChange={(e) => setSavingsAccountNumber(e.target.value)}
                      placeholder="Enter member's savings account number"
                      className={INPUT_CLASS}
                    />
                  </label>
                )}
              </>
            )}

            {paymentMethod === 'online' && (
              <BankTransferDetails
                settings={paymentSettings}
                referenceLabel={isInvestment ? 'investment scheme reference' : 'scheme name or code'}
                loading={settingsLoading}
              />
            )}

            {paymentMethod === 'online' && (
              <div className="space-y-4">
                <div className="grid gap-4 rounded-2xl border border-teal-100 bg-teal-50/60 p-4 sm:grid-cols-[minmax(0,1fr)_160px] sm:items-center">
                  <div>
                    <p className="text-sm font-bold text-slate-800">Online payment</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Scan the payment QR, then enter the transaction ID and upload the receipt.
                    </p>
                    {settingsLoading && (
                      <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Loading payment QR...
                      </p>
                    )}
                    {!settingsLoading && !qrImageUrl && (
                      <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                        {settingsError || 'Online payment QR is unavailable.'}
                      </p>
                    )}
                  </div>
                  <div className="flex min-h-36 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                    {settingsLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
                    ) : qrImageUrl ? (
                      <img src={qrImageUrl} alt="Online payment QR code" className="max-h-32 max-w-full object-contain" />
                    ) : (
                      <div className="text-center text-xs text-slate-400">
                        <QrCode className="mx-auto mb-2 h-7 w-7" />Payment QR unavailable
                      </div>
                    )}
                  </div>
                </div>

                <label className="block text-sm font-bold text-slate-700">
                  Payment transaction ID *
                  <input
                    name="payment_transaction_id"
                    required
                    minLength={3}
                    maxLength={120}
                    value={transactionId}
                    onChange={(event) => setTransactionId(event.target.value)}
                    placeholder="Enter the UPI or bank transaction reference"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-700">
                  <span className="mb-3 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-teal-700" /> Payment receipt *
                  </span>
                  <input
                    name={isInvestment ? 'payment_proof' : 'payment_screenshot'}
                    type="file"
                    accept="image/*,.pdf"
                    required
                    onChange={(event) => setPaymentReceipt(event.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2.5 file:py-2 file:font-bold file:text-teal-800"
                  />
                  {paymentReceipt && (
                    <span className="mt-2 block truncate text-xs font-medium text-slate-500">{paymentReceipt.name}</span>
                  )}
                </label>
              </div>
            )}

            {paymentMethod === 'cash' && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Cash applications do not require a transaction ID or payment receipt.
              </p>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || (paymentMethod === 'online' && (settingsLoading || !qrImageUrl))}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {submitting ? 'Submitting...' : 'Submit application'}
              </button>
            </div>
          </form>
        )}
      </section>
      {viewingNomineeDocument && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 p-4"
          onMouseDown={(event) => event.target === event.currentTarget && setViewingNomineeDocument(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Full size ${viewingNomineeDocument.label}`}
            className="w-full max-w-4xl rounded-2xl bg-white p-4 shadow-2xl sm:p-6"
          >
            <header className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-slate-900">{viewingNomineeDocument.label}</h2>
              <button
                type="button"
                onClick={() => setViewingNomineeDocument(null)}
                aria-label="Close full-size nominee document"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <img
              src={viewingNomineeDocument.url}
              alt={`${viewingNomineeDocument.label} full size`}
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[75vh] max-w-full object-contain"
            />
          </section>
        </div>
      )}
    </div>
  );
}
