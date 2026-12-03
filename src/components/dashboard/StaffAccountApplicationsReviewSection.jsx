import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';
import { getPendingStaffAccountApplications } from '../../services/staffAccountApplicationApiService';

function getApplicationsResponse(response) {
  if (Array.isArray(response)) return response;
  return response?.applications
    || response?.pending_applications
    || response?.items
    || response?.results
    || response?.data?.applications
    || response?.data;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : '—';
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function formatPaymentMethod(value) {
  if (value === 'cash') return 'Cash Payment';
  if (value === 'online') return 'Online Payment';
  return value || '—';
}

function formatStatus(value) {
  if (!value) return 'Pending';
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function StaffAccountApplicationsReviewSection({ reviewer, accountType }) {
  const [applications, setApplications] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorState, setErrorState] = useState({ key: '', message: '' });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestKey = `${reviewer}:${accountType}`;
  const loading = loadedKey !== requestKey;
  const error = errorState.key === requestKey ? errorState.message : '';
  const showPaymentEvidence = reviewer !== 'cashier';

  useEffect(() => {
    let active = true;
    getPendingStaffAccountApplications(reviewer, accountType)
      .then((response) => {
        const list = getApplicationsResponse(response);
        if (!Array.isArray(list)) {
          throw new Error('The pending account applications response is not a valid list.');
        }
        if (active) {
          setApplications(list);
          setLoadedKey(requestKey);
          setErrorState({ key: '', message: '' });
        }
      })
      .catch((requestError) => {
        if (active) {
          setApplications([]);
          setLoadedKey(requestKey);
          setErrorState({
            key: requestKey,
            message: requestError.message || 'Unable to load pending account applications.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [accountType, refreshVersion, requestKey, reviewer]);

  const handleRefresh = () => {
    setApplications([]);
    setLoadedKey('');
    setErrorState({ key: '', message: '' });
    setRefreshVersion((version) => version + 1);
  };

  return (
    <section className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
          <button type="button" onClick={handleRefresh} className="shrink-0 font-bold underline">Retry</button>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading account applications...
          </div>
        ) : error ? (
          <div className="p-12 text-center text-sm text-slate-500">Applications could not be loaded.</div>
        ) : applications.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            There are no pending {accountType === 'fd' ? 'FD / MIS' : 'savings'} account applications.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Application</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Member Code</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Member Name</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Scheme</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Deposit Amount</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Payment Method</th>
                  {showPaymentEvidence && (
                    <>
                      <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Transaction ID</th>
                      <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Receipt</th>
                    </>
                  )}
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Nominee</th>
                  <th className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">Submitted</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application, index) => {
                  const key = application.application_code || `${application.member_code || 'application'}-${index}`;
                  const receiptUrl = resolveMemberRegistrationQrUrl(application.payment_screenshot_url);
                  return (
                    <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 font-mono font-bold text-teal-800">
                        {application.application_code || '—'}
                      </td>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {application.member_code || '—'}
                      </td>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {application.member_name || '—'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div className="whitespace-nowrap font-semibold">{application.scheme_name || '—'}</div>
                        {application.scheme_code && (
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{application.scheme_code}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 font-semibold text-slate-800">
                        {formatCurrency(application.deposit_amount)}
                      </td>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {formatPaymentMethod(application.payment_method)}
                      </td>
                      {showPaymentEvidence && (
                        <>
                          <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 font-mono text-xs text-slate-700">
                            {application.payment_transaction_id || '—'}
                          </td>
                          <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">
                            {receiptUrl ? (
                              <a href={receiptUrl} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 underline">
                                View receipt
                              </a>
                            ) : application.payment_screenshot_attached ? 'Attached' : '—'}
                          </td>
                        </>
                      )}
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div>{application.nominee_name || '—'}</div>
                        {application.nominee_relationship && (
                          <div className="mt-0.5 text-xs text-slate-500">{application.nominee_relationship}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {formatDate(application.created_at)}
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-200 px-4 py-3">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                          {formatStatus(application.application_status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
