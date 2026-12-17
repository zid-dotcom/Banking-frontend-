import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, RefreshCw, Save } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  getSuperAdminMemberRegistrationSettings,
  resolveMemberRegistrationQrUrl,
  updateSuperAdminMemberRegistrationSettings,
} from '../../services/memberRegistrationApiService';

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return 'Not configured';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 'Not configured';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function SuperAdminMemberRegistrationSettings() {
  const [settings, setSettings] = useState(null);
  const [membershipFee, setMembershipFee] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [qrImage, setQrImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const qrInputRef = useRef(null);

  const loadSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getSuperAdminMemberRegistrationSettings();
      setSettings(data);
      setMembershipFee(data.membership_fee ?? '');
      setBankName(data.bank_name ?? '');
      setBankAccountNumber(data.account_number ?? data.bank_account_number ?? '');
      setIfscCode(data.ifsc_code ?? '');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load member registration settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isCurrent = true;
    getSuperAdminMemberRegistrationSettings()
      .then((data) => {
        if (isCurrent) {
          setSettings(data);
          setMembershipFee(data.membership_fee ?? '');
          setBankName(data.bank_name ?? '');
          setBankAccountNumber(data.account_number ?? data.bank_account_number ?? '');
          setIfscCode(data.ifsc_code ?? '');
        }
      })
      .catch((requestError) => {
        if (isCurrent) setError(requestError.message || 'Unable to load member registration settings.');
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  const qrPreview = resolveMemberRegistrationQrUrl(settings?.qr_image_url);

  const handleSave = async (event) => {
    event.preventDefault();
    const amount = Number(membershipFee);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a membership fee greater than zero.');
      return;
    }
    if (!bankName.trim() || !bankAccountNumber.trim() || !ifscCode.trim()) {
      setError('Provide the bank account number, IFSC code, and bank name together.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const updated = await updateSuperAdminMemberRegistrationSettings({
        membershipFee: amount,
        bankName,
        accountNumber: bankAccountNumber,
        ifscCode,
        qrImage,
      });
      setSettings(updated);
      setMembershipFee(updated.membership_fee ?? amount);
      setBankName(updated.bank_name ?? bankName);
      setBankAccountNumber(updated.account_number ?? updated.bank_account_number ?? bankAccountNumber);
      setIfscCode(updated.ifsc_code ?? ifscCode);
      setQrImage(null);
      if (qrInputRef.current) qrInputRef.current.value = '';
      setSuccess('Member registration settings saved successfully.');
      await loadSettings();
    } catch (requestError) {
      setError(requestError.message || 'Unable to save member registration settings.');
    } finally {
      setSaving(false);
    }
  };

  let user = { name: 'Super Admin', role: 'Super Admin', avatarText: 'SA' };
  try {
    user = { ...user, ...(JSON.parse(localStorage.getItem('superadmin_user') || 'null') || {}) };
  } catch {
    // Keep the standard Super Admin profile when cached data is unavailable.
  }

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="member_registration_settings">
      <div className="w-full space-y-6 pb-12">
        <section className="rounded-3xl border border-teal-200/60 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f766e]">Super Admin Configuration</p>
          <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">Member Registration Settings</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Set the membership fee and payment QR code used when submitting a new member application.
          </p>
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Payment details</h2>
              <p className="mt-1 text-sm text-slate-500">The latest saved values are returned by the registration API.</p>
            </div>
            <button type="button" onClick={loadSettings} disabled={loading || saving} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-50">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex min-h-40 items-center justify-center gap-3 text-sm font-semibold text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading settings...
            </div>
          ) : (
            <>
              <label className="block max-w-sm text-sm font-bold text-slate-700">
                Membership fee (INR)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={membershipFee}
                  onChange={(event) => setMembershipFee(event.target.value)}
                  placeholder="e.g. 500"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-bold text-slate-700">
                  Bank name
                  <input
                    type="text"
                    name="bank_name"
                    required
                    value={bankName}
                    onChange={(event) => setBankName(event.target.value)}
                    placeholder="Enter bank name"
                    autoComplete="organization"
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-normal outline-none focus:border-teal-500 focus:bg-white"
                  />
                </label>
                <label className="block text-sm font-bold text-slate-700">
                  Bank account number
                  <input
                    type="text"
                    name="account_number"
                    required
                    value={bankAccountNumber}
                    onChange={(event) => setBankAccountNumber(event.target.value)}
                    placeholder="Enter bank account number"
                    autoComplete="off"
                    inputMode="numeric"
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-normal outline-none focus:border-teal-500 focus:bg-white"
                  />
                </label>
                <label className="block text-sm font-bold text-slate-700 sm:col-span-2">
                  IFSC code
                  <input
                    type="text"
                    name="ifsc_code"
                    required
                    value={ifscCode}
                    onChange={(event) => setIfscCode(event.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    autoComplete="off"
                    maxLength={11}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-normal uppercase outline-none focus:border-teal-500 focus:bg-white sm:max-w-sm"
                  />
                </label>
              </div>

              <div className="mt-7 grid gap-6 md:grid-cols-[minmax(0,1fr)_220px]">
                <label className="flex cursor-pointer flex-col justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 hover:border-teal-400">
                  <span className="mb-2 flex items-center gap-2 font-bold text-slate-800"><ImagePlus className="h-5 w-5 text-teal-600" /> Payment QR image</span>
                  <span className="mb-4 text-xs">Choose an image to replace the current payment QR code.</span>
                  <input
                    ref={qrInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      setQrImage(file);
                      setError(file && !file.type.startsWith('image/') ? 'Choose a valid image file for the payment QR code.' : '');
                      if (file && !file.type.startsWith('image/')) {
                        setQrImage(null);
                        event.target.value = '';
                      }
                    }}
                    className="block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-bold file:text-teal-800"
                  />
                  {qrImage && <span className="mt-2 truncate text-xs text-teal-700">{qrImage.name}</span>}
                </label>
                <div className="flex min-h-52 items-center justify-center rounded-2xl border border-slate-200 bg-white p-4">
                  {qrPreview ? (
                    <img src={qrPreview} alt="Member registration payment QR code" className="max-h-48 max-w-full object-contain" />
                  ) : (
                    <p className="text-center text-xs text-slate-400">No payment QR image has been configured.</p>
                  )}
                </div>
              </div>

              <div className="mt-8 flex justify-end border-t border-slate-100 pt-5">
                <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-[#00a99d] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? 'Saving...' : 'Save settings'}
                </button>
              </div>
            </>
          )}
        </form>

        {settings && (
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-5">
              <h2 className="text-lg font-black text-slate-900">Saved payment details</h2>
              <p className="mt-1 text-sm text-slate-500">Latest values refreshed from the registration API.</p>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Membership fee', formatCurrency(settings.membership_fee)],
                ['Bank name', settings.bank_name || 'Not configured'],
                ['Bank account number', settings.account_number || settings.bank_account_number || 'Not configured'],
                ['IFSC code', settings.ifsc_code || 'Not configured'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-2 break-all text-sm font-bold text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
            {qrPreview && (
              <div className="mt-4 flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4">
                <img src={qrPreview} alt="Saved member registration payment QR code" className="h-20 w-20 rounded-lg border border-slate-200 bg-white object-contain p-1" />
                <p className="text-sm font-semibold text-slate-700">Saved payment QR code</p>
              </div>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
