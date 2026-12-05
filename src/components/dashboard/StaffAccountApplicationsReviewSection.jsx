import React, { useEffect, useMemo, useState } from 'react';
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

function formatStatus(value) {
  if (!value) return 'Pending';
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function flattenApplication(application, parentKey = '', result = {}) {
  Object.entries(application || {}).forEach(([key, value]) => {
    const columnKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenApplication(value, columnKey, result);
    } else {
      result[columnKey] = value;
    }
  });
  return result;
}

function formatCellValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (key.endsWith('_at') || key.endsWith('_on')) return formatDate(value);
  if (/amount|fee|balance/i.test(key)) return formatCurrency(value);
  if (/status/i.test(key)) return formatStatus(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '');
}

export default function StaffAccountApplicationsReviewSection({ reviewer, accountType }) {
  const [applications, setApplications] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [errorState, setErrorState] = useState({ key: '', message: '' });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestKey = `${reviewer}:${accountType}`;
  const loading = loadedKey !== requestKey;
  const error = errorState.key === requestKey ? errorState.message : '';
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const columns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    return [...keys].filter((column) => flattenedApplications.some(
      (application) => hasValue(application[column]),
    ));
  }, [flattenedApplications]);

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

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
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
            <table className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  {columns.map((column) => (
                    <th key={column} className="whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">
                      {column.replace(/\./g, ' / ').replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {applications.map((application, index) => {
                  const key = application.application_code || `${application.member_code || 'application'}-${index}`;
                  return (
                    <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                      {columns.map((column) => {
                        const value = flattenedApplications[index][column];
                        const url = typeof value === 'string'
                          && (column.endsWith('_url') || /^https?:\/\//i.test(value))
                          ? resolveMemberRegistrationQrUrl(value)
                          : '';
                        return (
                          <td key={column} className="max-w-72 border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                            {url ? (
                              <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 underline">
                                View receipt
                              </a>
                            ) : formatCellValue(value, column)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
        )}
      </div>
    </section>
  );
}
