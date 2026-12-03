import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import {
  getBranchManagerApprovedMemberApplications,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';

function getApprovedApplications(response) {
  if (Array.isArray(response)) return response;
  return response?.approved_members
    || response?.approved_applications
    || response?.applications
    || response?.items
    || response?.results
    || response?.data?.approved_members
    || response?.data?.approved_applications
    || response?.data?.applications
    || response?.data
    || [];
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

function formatColumnLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCellValue(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if ((key.endsWith('_at') || key.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

export default function ApprovedMembersSection({
  title = 'Branch Manager Approved Members',
  branchCode = '',
}) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const columns = useMemo(() => {
    const keys = new Set(flattenedApplications.flatMap((application) => Object.keys(application)));
    const preferredOrder = ['application_code', 'full_name', 'created_at', 'phone', 'email', 'branch_code'];
    return [...keys].sort((first, second) => {
      const firstIndex = preferredOrder.indexOf(first);
      const secondIndex = preferredOrder.indexOf(second);
      if (firstIndex !== -1 || secondIndex !== -1) {
        return (firstIndex === -1 ? Number.MAX_SAFE_INTEGER : firstIndex)
          - (secondIndex === -1 ? Number.MAX_SAFE_INTEGER : secondIndex);
      }
      return first.localeCompare(second);
    });
  }, [flattenedApplications]);

  const fetchApprovedApplications = useCallback(async () => {
    const response = await getBranchManagerApprovedMemberApplications({ branchCode });
    const list = getApprovedApplications(response);
    if (!Array.isArray(list)) throw new Error('The approved member response is not a valid array.');
    return list;
  }, [branchCode]);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      setApplications(await fetchApprovedApplications());
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load branch manager approved members.');
    } finally {
      setLoading(false);
    }
  }, [fetchApprovedApplications]);

  useEffect(() => {
    let active = true;
    const loadInitialApplications = async () => {
      try {
        const list = await fetchApprovedApplications();
        if (active) {
          setApplications(list);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load branch manager approved members.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitialApplications();
    return () => {
      active = false;
    };
  }, [fetchApprovedApplications]);

  return (
    <section
      role="tabpanel"
      className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            Approved member registrations available to your role and office scope.
          </p>
        </div>
        <button
          type="button"
          onClick={loadApplications}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      {loading ? (
        <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading approved members...
        </div>
      ) : error ? (
        <div role="alert" className="p-8 text-center text-sm font-medium text-rose-700">{error}</div>
      ) : applications.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">There are no branch manager approved members to display.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
              <tr>
                {columns.map((column) => (
                  <th key={column} className="min-w-[140px] whitespace-nowrap border-b border-r border-slate-200 px-4 py-3">
                    {formatColumnLabel(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {applications.map((application, index) => {
                const row = flattenedApplications[index];
                const key = application.application_code
                  || application.applicationCode
                  || application.id
                  || `approved-member-${index}`;
                return (
                  <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                    {columns.map((column) => {
                      const value = row[column];
                      const cellValue = formatCellValue(value, column);
                      const isUrl = typeof value === 'string'
                        && (column.endsWith('_url') || /^https?:\/\//i.test(value));
                      const href = isUrl ? resolveMemberRegistrationQrUrl(value) : '';
                      return (
                        <td key={column} className="max-w-64 border-b border-r border-slate-200 px-4 py-2 text-slate-700">
                          <div className="max-w-64 truncate" title={cellValue}>
                            {href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-teal-700 underline"
                              >
                                {cellValue}
                              </a>
                            ) : cellValue}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
