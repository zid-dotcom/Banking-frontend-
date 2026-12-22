import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

export const STAFF_SCHEME_TYPES = {
  loan: { path: '/staff/loan-schemes', label: 'Loan Schemes' },
  investment: { path: '/staff/investment-schemes?active_only=true', label: 'Investment Schemes' },
  fd: { path: '/staff/fd-schemes', label: 'FD / MIS Schemes' },
  savings: { path: '/staff/savings-schemes', label: 'Savings Schemes' },
};

export async function getStaffSchemes(type) {
  const config = STAFF_SCHEME_TYPES[type];
  if (!config) throw new Error(`Unknown staff scheme type: ${type}`);

  const response = await fetch(`${API_BASE_URL}${config.path}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, `Unable to load ${config.label.toLowerCase()}.`));
  }

  if (Array.isArray(data)) return data;
  const typeKeys = type === 'fd' ? ['fd_schemes', 'fd_mis_schemes'] : [`${type}_schemes`];
  const schemes = [
    data?.schemes,
    data?.items,
    data?.results,
    ...typeKeys.map((key) => data?.[key]),
    data?.data?.schemes,
    data?.data?.items,
    ...typeKeys.map((key) => data?.data?.[key]),
    data?.data,
  ].find(Array.isArray);
  if (schemes) return schemes;
  throw new Error(`The ${config.label.toLowerCase()} response is not a valid list.`);
}

export async function getStaffFdApplicationNominee(memberCode) {
  const normalizedMemberCode = String(memberCode || '').trim();
  if (!normalizedMemberCode) throw new Error('A member code is required to load the registered nominee.');

  const response = await fetch(
    `${API_BASE_URL}/staff/fd-account-applications/member/${encodeURIComponent(normalizedMemberCode)}/nominee`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    },
  );
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load the member nominee.'));
  }
  return data;
}

const STAFF_SCHEME_APPLICATION_PATHS = {
  savings: '/staff/savings-account-applications',
  fd: '/staff/fd-account-applications',
  investment: '/staff/investment-enrollments',
};

export async function submitStaffSchemeApplication(type, payload) {
  const path = STAFF_SCHEME_APPLICATION_PATHS[type];
  if (!path) throw new Error(`Applications are not available for ${type} schemes.`);

  const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
  const headers = getAuthHeaders();
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: isFormData ? payload : JSON.stringify(payload),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to submit the scheme application.'));
  }

  return data;
}
