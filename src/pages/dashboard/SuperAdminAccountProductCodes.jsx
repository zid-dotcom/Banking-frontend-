import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Loader2, RefreshCw, Save } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createAccountProductType,
  createAccountProductCode,
  getAccountProductCodes,
  getAccountProductTypes,
} from '../../services/accountProductCodeService';

function getProductLabel(productType, productTypes) {
  return productTypes.find((product) => product.product_type === productType)?.display_name
    || productType
    || '—';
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
  const [productTypes, setProductTypes] = useState([]);
  const [productType, setProductType] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [productTypesLoading, setProductTypesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [productTypeSaving, setProductTypeSaving] = useState(false);
  const [error, setError] = useState('');
  const [productTypesError, setProductTypesError] = useState('');
  const [success, setSuccess] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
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

  useEffect(() => {
    let active = true;
    getAccountProductTypes()
      .then((types) => {
        if (active) {
          setProductTypes(types);
          setProductTypesError('');
        }
      })
      .catch((requestError) => {
        if (active) setProductTypesError(requestError.message || 'Unable to load account product types.');
      })
      .finally(() => {
        if (active) setProductTypesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshVersion]);

  const configuredTypes = new Set(productCodes.map((code) => code.product_type));
  const availableProducts = productTypes.filter((product) => !configuredTypes.has(product.product_type));
  const selectedProductType = availableProducts.some((product) => product.product_type === productType)
    ? productType
    : '';

  const handleRefresh = () => {
    setLoading(true);
    setProductTypesLoading(true);
    setProductCodes([]);
    setProductTypes([]);
    setError('');
    setProductTypesError('');
    setSuccess('');
    setRefreshVersion((version) => version + 1);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (productTypes.length === 0) {
      setError('Load or create a product type before configuring its bank code.');
      return;
    }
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
      setSuccess(`${getProductLabel(createdCode.product_type, productTypes)} bank code ${createdCode.bank_code} configured successfully.`);
    } catch (requestError) {
      setError(requestError.message || 'Unable to configure the account product code.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProductType = async (event) => {
    event.preventDefault();
    setProductTypesError('');
    setError('');
    setSuccess('');
    const normalizedDisplayName = newDisplayName.trim();
    if (!normalizedDisplayName) {
      setProductTypesError('Enter a display name for the product type.');
      return;
    }

    setProductTypeSaving(true);
    try {
      const createdType = await createAccountProductType({ displayName: normalizedDisplayName });
      const updatedTypes = await getAccountProductTypes();
      setProductTypes(updatedTypes);
      const matchedType = updatedTypes.find(
        (type) => type.display_name.toLowerCase() === normalizedDisplayName.toLowerCase(),
      );
      if (matchedType) setProductType(matchedType.product_type);
      setNewDisplayName('');
      setSuccess(`${createdType?.display_name || normalizedDisplayName} product type created successfully.`);
    } catch (requestError) {
      setProductTypesError(requestError.message || 'Unable to create the account product type.');
    } finally {
      setProductTypeSaving(false);
    }
  };

  return (
    <DashboardLayout role="super_admin" user={user} activeTab="account_product_codes">
      <div className="space-y-6 pb-12">
        <section className="rounded-3xl border border-teal-200/60 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f766e]">Super Admin Configuration</p>
          <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">Account Product Codes</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Create account product types and configure a two-digit bank code for each type. Configured codes cannot be edited or deleted.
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

        {productTypesError && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{productTypesError}</span>
          </div>
        )}

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-5">
            <h2 className="text-lg font-black text-slate-900">Create a product type</h2>
            <p className="mt-1 text-sm text-slate-500">Add a product type for bank-code configuration.</p>
          </div>
          <form onSubmit={handleCreateProductType} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="block text-sm font-bold text-slate-700">
              Display name *
              <input
                type="text"
                required
                maxLength={100}
                value={newDisplayName}
                onChange={(event) => setNewDisplayName(event.target.value)}
                placeholder="e.g. Gold Deposit"
                disabled={productTypeSaving}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white disabled:opacity-60"
              />
            </label>
            <button
              type="submit"
              disabled={productTypeSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00a99d] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {productTypeSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {productTypeSaving ? 'Creating...' : 'Create product type'}
            </button>
          </form>
        </section>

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

          {loading || productTypesLoading ? (
            <div className="flex min-h-32 items-center justify-center gap-3 text-sm font-semibold text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading product types and configured codes...
            </div>
          ) : productTypesError ? (
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              The bank-code form is unavailable until product types can be loaded.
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
                  <option value="" disabled>Select a product type</option>
                  {availableProducts.map((product) => (
                    <option key={product.product_type} value={product.product_type}>
                      {product.display_name}
                    </option>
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
              <p className="text-sm text-slate-500">{productCodes.length} of {productTypes.length} product types configured</p>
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
                      <td className="px-5 py-4 font-semibold text-slate-900">{getProductLabel(code.product_type, productTypes)}</td>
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
