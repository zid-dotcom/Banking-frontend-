import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Loader2, RefreshCw, Save } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createAccountProductCode,
  getAccountProductCodes,
} from '../../services/accountProductCodeService';

const PRODUCT_TYPES = [
  { value: 'savings', label: 'Savings' },
  { value: 'fixed_deposit', label: 'Fixed Deposit' },
  { value: 'recurring_deposit', label: 'Recurring Deposit' },
];

function getProductLabel(productType) {
  return PRODUCT_TYPES.find((product) => product.value === productType)?.label || productType || '—';
}

function formatCreatedAt(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function getSuperAdminUser() {
  const defaultUser = { name: 'Super Admin', role: 'Super Admin', avatarText: 'SA' };
  try {
    return { ...defaultUser, ...(JSON.parse(localStorage.getItem('superadmin_user') || 'null') || {}) };
  } catch {
    return defaultUser;
  }
}

export default function SuperAdminAccountProductCodes() {
  const [user] = useState(getSuperAdminUser);
  const [productCodes, setProductCodes] = useState([]);
  const [productType, setProductType] = useState('savings');
  const [bankCode, setBankCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getAccountProductCodes()
      .then((codes) => {
        if (active) {
          setProductCodes(codes);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load account product codes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshVersion]);

  const configuredTypes = new Set(productCodes.map((code) => code.product_type));
  const availableProducts = PRODUCT_TYPES.filter((product) => !configuredTypes.has(product.value));
  const selectedProductType = availableProducts.some((product) => product.value === productType)
    ? productType
    : availableProducts[0]?.value || '';

  const handleRefresh = () => {
    setLoading(true);
    setProductCodes([]);
    setError('');
    setSuccess('');
    setRefreshVersion((version) => version + 1);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedProductType) {
      setError('All product types already have a configured bank code.');
      return;
    }
    if (!/^\d{2}$/.test(bankCode)) {
      setError('Enter a two-digit bank code.');
      return;
    }

    setSaving(true);
    try {
      const createdCode = await createAccountProductCode({
        productType: selectedProductType,
        bankCode,
      });
      setProductCodes((current) => [
        ...current.filter((code) => code.product_type !== createdCode.product_type),
        createdCode,
      ]);
      setBankCode('');
      setSuccess(`${getProductLabel(createdCode.product_type)} bank code ${createdCode.bank_code} configured successfully.`);
    } catch (requestError) {
      setError(requestError.message || 'Unable to configure the account product code.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="account_product_codes">
      <div className="space-y-6 pb-12">
        <section className="rounded-3xl border border-teal-200/60 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f766e]">Super Admin Configuration</p>
          <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">Account Product Codes</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Configure a two-digit bank code once for Savings, Fixed Deposit, or Recurring Deposit. Configured codes cannot be edited or deleted.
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

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Configure a bank code</h2>
              <p className="mt-1 text-sm text-slate-500">Each product type can be configured only once.</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex min-h-32 items-center justify-center gap-3 text-sm font-semibold text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading configured codes...
            </div>
          ) : error && productCodes.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              The form is unavailable until configured codes can be loaded.
            </div>
          ) : availableProducts.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              All supported product types have a bank code configured.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <label className="block text-sm font-bold text-slate-700">
                Product type *
                <select
                  required
                  value={selectedProductType}
                  onChange={(event) => setProductType(event.target.value)}
                  disabled={saving}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
                >
                  {availableProducts.map((product) => (
                    <option key={product.value} value={product.value}>{product.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-bold text-slate-700">
                Two-digit bank code *
                <input
                  name="bank_code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{2}"
                  maxLength={2}
                  required
                  value={bankCode}
                  onChange={(event) => setBankCode(event.target.value.replace(/\D/g, '').slice(0, 2))}
                  placeholder="e.g. 01"
                  disabled={saving}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
                />
              </label>
              <button
                type="submit"
                disabled={saving || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00a99d] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving...' : 'Configure code'}
              </button>
            </form>
          )}
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Configured product codes</h2>
              <p className="text-sm text-slate-500">{productCodes.length} of {PRODUCT_TYPES.length} product types configured</p>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-32 items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading configured codes...
            </div>
          ) : error && productCodes.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">Configured codes could not be loaded.</div>
          ) : productCodes.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No product bank codes have been configured yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Product Type</th>
                    <th className="px-5 py-4">Bank Code</th>
                    <th className="px-5 py-4">Configured On</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {productCodes.map((code) => (
                    <tr key={code.id} className="text-slate-700">
                      <td className="px-5 py-4 font-semibold text-slate-900">{getProductLabel(code.product_type)}</td>
                      <td className="px-5 py-4 font-mono font-bold text-teal-800">{code.bank_code}</td>
                      <td className="px-5 py-4">{formatCreatedAt(code.created_at)}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Configured</span>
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
