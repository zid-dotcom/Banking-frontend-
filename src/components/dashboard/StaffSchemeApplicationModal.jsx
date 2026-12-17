import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, QrCode, Upload, X } from 'lucide-react';
import {
  getPublicMemberRegistrationSettings,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';
import { submitStaffSchemeApplication } from '../../services/staffSchemeApiService';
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

export default function StaffSchemeApplicationModal({ scheme, type, onClose }) {
  const isInvestment = type === 'investment';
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
  const [transactionId, setTransactionId] = useState('');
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
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl"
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
                onChange={(event) => setMemberCode(event.target.value)}
                placeholder="Enter the member code"
                className={INPUT_CLASS}
              />
            </label>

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
                  </select>
                </label>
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
                  </select>
                </label>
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
    </div>
  );
}
