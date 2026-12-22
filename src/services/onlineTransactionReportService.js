import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

async function request(path) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load online transaction reports.'));
  }
  return data;
}

function getReportPath(rolePath, { from_date, to_date } = {}) {
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  const queryString = query.toString();
  return `/${rolePath}/online-transactions/report${queryString ? `?${queryString}` : ''}`;
}

function getSuperAdminReportPath(branchCode, params) {
  const normalizedBranchCode = String(branchCode || '').trim();
  if (!normalizedBranchCode) throw new Error('A branch code is required.');
  return getReportPath(
    `super-admin/branches/${encodeURIComponent(normalizedBranchCode)}`,
    params,
  );
}

export function getAccountantOnlineTransactionReport(params) {
  return request(getReportPath('accountant', params));
}

export function getBranchManagerOnlineTransactionReport(params) {
  return request(getReportPath('branch-manager', params));
}

export function getSuperAdminOnlineTransactionReport(branchCode, params) {
  return request(getSuperAdminReportPath(branchCode, params));
}
