import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createShareSetting,
  getActiveShareSetting,
  getShareSettings,
} from '../../services/shareSettingsService';

function formatCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : '—';
}

function getSuperAdminUser() {
  const defaultUser = { name: 'Super Admin', role: 'Super Admin', avatarText: 'SA' };
  try {
    return { ...defaultUser, ...(JSON.parse(localStorage.getItem('superadmin_user') || 'null') || {}) };
  } catch {
    return defaultUser;
  }
}

export default function SuperAdminShareSettings() {
  const [user] = useState(getSuperAdminUser);
  const [settings, setSettings] = useState([]);
  const [activeSetting, setActiveSetting] = useState(null);
  const [shareAmount, setShareAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState('');
  const [activeError, setActiveError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getShareSettings(), getActiveShareSetting()])
      .then(([settingsResult, activeResult]) => {
        if (!active) return;
        if (settingsResult.status === 'fulfilled') {
          setSettings(settingsResult.value);
          setListError('');
        } else {
          setSettings([]);
          setListError(settingsResult.reason.message || 'Unable to load share settings.');
        }
        if (activeResult.status === 'fulfilled') {
          setActiveSetting(activeResult.value);
          setActiveError('');
        } else {
          setActiveSetting(null);
          setActiveError(activeResult.reason.message || 'Unable to load the active share setting.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshVersion]);

  const refreshSettings = (preserveSuccess = false) => {
    setLoading(true);
    setListError('');
    setActiveError('');
    if (!preserveSuccess) setSuccess('');
    setRefreshVersion((version) => version + 1);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    const amount = Number(shareAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Enter a share amount greater than zero.');
      return;
    }

    setSaving(true);
    setFormError('');
    setSuccess('');
    try {
      await createShareSetting(amount);
      setShareAmount('');
      setSuccess('Share setting created successfully.');
      refreshSettings(true);
    } catch (requestError) {
      setFormError(requestError.message || 'Unable to create the share setting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="share_settings">
      <div className="space-y-6 pb-12">
        <section className="rounded-3xl border border-teal-200/60 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f766e]">Super Admin Configuration</p>
          <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">Share Settings</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Configure the one-share amount and review active or previous settings.
          </p>
        </section>

        {success && (
          <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
        {formError && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="rounded-3xl border border-teal-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">Active share amount</h2>
                <p className="text-xs text-slate-500">Returned by the active settings endpoint</p>
              </div>
            </div>
            {activeError ? (
              <p role="alert" className="mt-5 text-sm text-rose-700">{activeError}</p>
            ) : loading ? (
              <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Loading active share setting...
              </div>
            ) : activeSetting ? (
              <div className="mt-5">
                <p className="text-3xl font-black text-teal-800">{formatCurrency(activeSetting.share_amount)}</p>
                <p className="mt-2 text-xs text-slate-500">
                  Setting #{activeSetting.id}
                  <span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 font-bold text-emerald-700">Active</span>
                </p>
              </div>
            ) : (
              <p className="mt-5 text-sm text-slate-500">No active share setting is configured.</p>
            )}
          </div>

          <form onSubmit={handleCreate} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-black text-slate-900">Create share setting</h2>
              <p className="mt-1 text-sm text-slate-500">Enter the amount for one share.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block flex-1 text-sm font-bold text-slate-700">
                One-share amount (INR) *
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={shareAmount}
                  onChange={(event) => setShareAmount(event.target.value)}
                  placeholder="e.g. 100"
                  disabled={saving}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
                />
              </label>
              <button
                type="submit"
                disabled={saving || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00a99d] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving...' : 'Create setting'}
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 p-5">
            <div>
              <h2 className="text-lg font-black text-slate-900">Share setting history</h2>
              <p className="mt-1 text-sm text-slate-500">Manage existing share amount settings.</p>
            </div>
            <button
              type="button"
              onClick={refreshSettings}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {listError ? (
            <div role="alert" className="flex items-center justify-between gap-3 p-5 text-sm text-rose-700">
              <span>{listError}</span>
              <button type="button" onClick={refreshSettings} className="font-bold underline">Retry</button>
            </div>
          ) : loading ? (
            <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading share settings...
            </div>
          ) : settings.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No share settings have been created yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Setting ID</th>
                    <th className="px-5 py-4">One-share amount</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {settings.map((setting) => (
                    <tr key={setting.id}>
                      <td className="px-5 py-4 font-mono text-slate-600">#{setting.id}</td>
                      <td className="px-5 py-4 font-bold text-slate-900">{formatCurrency(setting.share_amount)}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          setting.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {setting.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

    </DashboardLayout>
  );
}
