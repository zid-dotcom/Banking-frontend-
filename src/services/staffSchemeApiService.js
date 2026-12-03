import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://banking-backend-qdoh.onrender.com';

export const STAFF_SCHEME_TYPES = {
  loan: { path: '/staff/loan-schemes', label: 'Loan Schemes' },
  investment: { path: '/staff/investment-schemes', label: 'Investment Schemes' },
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

const STAFF_SCHEME_APPLICATION_PATHS = {
  savings: '/staff/savings-account-applications',
  fd: '/staff/fd-account-applications',
};

export async function submitStaffSchemeApplication(type, formData) {
  const path = STAFF_SCHEME_APPLICATION_PATHS[type];
  if (!path) throw new Error(`Applications are not available for ${type} schemes.`);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to submit the scheme application.'));
  }

  return data;
}
