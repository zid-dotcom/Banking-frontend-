import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, TicketCheck } from 'lucide-react';
import { createStaffReferralCode, getStaffReferralCode } from '../../services/memberRegistrationApiService';

function readReferralCode(response) {
  if (typeof response === 'string') return response;
  return response?.referral_code || response?.code || response?.data?.referral_code || '';
}

export default function StaffReferralCodeCard() {
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadReferralCode = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError('');
      setMessage('');
    }
    try {
      const response = await getStaffReferralCode();
      setReferralCode(readReferralCode(response));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load your referral code.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReferralCode(false);
  }, [loadReferralCode]);

  const handleCreate = async () => {
    setCreating(true);
    setError('');
    setMessage('');
    try {
      const response = await createStaffReferralCode();
      const code = readReferralCode(response);
      if (!code) throw new Error('The referral-code response did not include a code.');
      setReferralCode(code);
    } catch (requestError) {
      setError(requestError.message || 'Unable to create your referral code.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setMessage('Referral code copied.');
    } catch {
      setError('Unable to copy the referral code. Select and copy it manually.');
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <TicketCheck className="h-4 w-4 text-teal-700" /> Your member referral code
        </div>
        <p className="mt-1 text-xs text-slate-500">Share this code with applicants to attribute their registration.</p>
        {loading ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading code...</p>
        ) : referralCode ? (
          <p className="mt-3 font-mono text-lg font-black tracking-wide text-teal-800">{referralCode}</p>
        ) : (
          <p className="mt-3 text-xs text-slate-500">No referral code is available yet.</p>
        )}
        {error && <p role="alert" className="mt-2 flex items-center gap-1 text-xs text-rose-700"><AlertCircle className="h-3.5 w-3.5" />{error}</p>}
        {message && <p role="status" className="mt-2 text-xs text-emerald-700">{message}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {referralCode ? (
          <button type="button" onClick={handleCopy} className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white">
            Copy code
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCreate}
            disabled={loading || creating}
            className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {creating ? 'Creating...' : 'Create referral code'}
          </button>
        )}
        <button type="button" onClick={loadReferralCode} disabled={loading} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
    </section>
  );
}
