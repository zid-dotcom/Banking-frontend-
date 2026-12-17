import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  getBranchManagerDailyWithdrawalLimit,
  updateBranchManagerDailyWithdrawalLimit,
} from '../../services/branchManagerWithdrawalLimitService';

function getWithdrawalLimitPayload(response) {
  const payload = response?.data && typeof response.data === 'object'
    ? response.data
    : response;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('The daily withdrawal limit response is invalid.');
  }
  return payload;
}

function getDailyLimit(response) {
  const payload = getWithdrawalLimitPayload(response);
  const limit = payload?.daily_limit;
  if (!Object.prototype.hasOwnProperty.call(payload || {}, 'daily_limit')) {
    throw new Error('The daily withdrawal limit response is invalid.');
  }
  if (limit === null || limit === '') return '';
  if (!Number.isFinite(Number(limit))) {
    throw new Error('The daily withdrawal limit response is invalid.');
  }
  return String(limit);
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return 'Not set';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(Number(value));
}

function formatUpdatedAt(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN');
}

function getBranchManagerUser() {
  for (const key of ['branch_user', 'branch_manager_user', 'staff_user']) {
    try {
      const storedUser = localStorage.getItem(key);
      if (storedUser) return JSON.parse(storedUser);
    } catch {
      continue;
    }
  }
  return {};
}

export default function BranchManagerWithdrawalLimit({ portalRole = 'branch_manager' }) {
  const [user] = useState(getBranchManagerUser);
  const [dailyLimit, setDailyLimit] = useState('');
  const [getData, setGetData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingLimit, setPendingLimit] = useState(null);
  const [successPopup, setSuccessPopup] = useState(null);

  const loadLimit = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getBranchManagerDailyWithdrawalLimit();
      setDailyLimit(getDailyLimit(response));
      setGetData(getWithdrawalLimitPayload(response));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load the daily withdrawal limit.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getBranchManagerDailyWithdrawalLimit()
      .then((response) => {
        if (active) {
          setDailyLimit(getDailyLimit(response));
          setGetData(getWithdrawalLimitPayload(response));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load the daily withdrawal limit.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    const numericLimit = Number(dailyLimit);
    if (!Number.isFinite(numericLimit) || numericLimit < 0) {
      setError('Enter a valid non-negative daily withdrawal limit.');
      return;
    }

    const normalizedLimit = numericLimit.toFixed(2);
    setError('');
    setSuccessPopup(null);
    setPendingLimit(normalizedLimit);
  };

  const confirmUpdateLimit = async () => {
    if (pendingLimit === null) return;
    setSaving(true);
    setError('');
    try {
      await updateBranchManagerDailyWithdrawalLimit(pendingLimit);
      setPendingLimit(null);
      let updatedLimit = pendingLimit;
      try {
        const response = await getBranchManagerDailyWithdrawalLimit();
        updatedLimit = getDailyLimit(response);
        setGetData(getWithdrawalLimitPayload(response));
      } catch (refreshError) {
        setError(`Limit saved, but its latest value could not be refreshed: ${refreshError.message}`);
      }
      setDailyLimit(updatedLimit);
      setSuccessPopup(updatedLimit);
    } catch (requestError) {
      setError(requestError.message || 'Unable to update the daily withdrawal limit.');
      setPendingLimit(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout role={portalRole} user={user} activeTab="withdrawal_limit">
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Branch Manager Portal</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-900">
            <Wallet className="h-6 w-6 text-teal-700" />
            Withdrawal Limit
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            View and update the daily savings withdrawal limit for your branch.
          </p>
        </section>

        <section className="w-full rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Daily Withdrawal Limit</h2>
              <p className="mt-1 text-sm text-slate-600">
                This limit applies to daily savings account withdrawals in your branch.
              </p>
            </div>
            <button
              type="button"
              onClick={loadLimit}
              disabled={loading || saving}
              aria-label="Refresh withdrawal limit"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-teal-200 px-3 py-2 text-sm font-bold text-teal-800 transition hover:bg-teal-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
              Loading withdrawal limit...
            </div>
          ) : (
            <>
              <form
                onSubmit={handleSubmit}
                className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
              >
                <label htmlFor="branch-daily-withdrawal-limit" className="block text-sm font-bold text-slate-700">
                  Daily limit (₹)
                  <input
                    id="branch-daily-withdrawal-limit"
                    name="daily_limit"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={dailyLimit}
                    onChange={(event) => {
                      setDailyLimit(event.target.value);
                      setError('');
                    }}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
                  />
                </label>

                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 lg:col-span-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving || pendingLimit !== null}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 lg:min-w-56"
                >
                  <Save className="h-4 w-4" />
                  Save Withdrawal Limit
                </button>
              </form>
              <section className="mt-8 border-t border-slate-100 pt-5" aria-labelledby="withdrawal-limit-current-data-title">
                <h3 id="withdrawal-limit-current-data-title" className="text-sm font-bold text-slate-800">
                  Current saved data
                </h3>
                <dl className="mt-3 grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Branch code</dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">{getData?.branch_code || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Daily limit</dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">
                      {formatCurrency(getData?.daily_limit)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last updated</dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900">
                      {formatUpdatedAt(getData?.updated_at)}
                    </dd>
                  </div>
                </dl>
              </section>
            </>
          )}
        </section>
      </div>
      {pendingLimit !== null && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="withdrawal-limit-confirm-title"
            aria-describedby="withdrawal-limit-confirm-description"
            className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"
          >
            <h2 id="withdrawal-limit-confirm-title" className="text-lg font-black text-slate-900">
              Confirm withdrawal limit
            </h2>
            <p id="withdrawal-limit-confirm-description" className="mt-2 text-sm text-slate-600">
              Set the daily withdrawal limit for your branch to{' '}
              <strong className="text-slate-900">
                ₹{Number(pendingLimit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </strong>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingLimit(null)}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmUpdateLimit}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? 'Updating...' : 'Confirm Update'}
              </button>
            </div>
          </section>
        </div>
      )}
      {successPopup !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="withdrawal-limit-success-title"
            aria-describedby="withdrawal-limit-success-description"
            className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="withdrawal-limit-success-title" className="flex items-center gap-2 text-lg font-black text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                Withdrawal limit updated
              </h2>
              <button
                type="button"
                aria-label="Close success message"
                onClick={() => setSuccessPopup(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p id="withdrawal-limit-success-description" className="mt-3 text-sm text-slate-600">
              The daily withdrawal limit is now{' '}
              <strong className="text-slate-900">
                ₹{Number(successPopup).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </strong>.
            </p>
            <button
              type="button"
              onClick={() => setSuccessPopup(null)}
              className="mt-6 w-full rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800"
            >
              Close
            </button>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
