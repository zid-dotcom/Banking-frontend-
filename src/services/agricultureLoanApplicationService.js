import { parseApiError } from './superadminApiService';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

function getAgricultureAuthHeaders() {
  const token =
    localStorage.getItem('access_token') ||
    localStorage.getItem('staff_token') ||
    localStorage.getItem('superadmin_token') ||
    localStorage.getItem('token');

  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

function extractList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.applications)) return data.applications;
  if (Array.isArray(data?.loan_applications)) return data.loan_applications;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestLoanApplication(path, options = {}, fallbackError = 'Request failed') {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getAgricultureAuthHeaders(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, fallbackError));
  }
  return data;
}

/**
 * POST /agriculture/loan-applications/
 */
export function createLoanApplication(payload) {
  return requestLoanApplication(
    '/agriculture/loan-applications/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create loan application.'
  );
}

/**
 * GET /agriculture/loan-applications/
 */
export async function listLoanApplications({
  search = '',
  farmer_id = '',
  scheme_id = '',
  status = '',
  skip = 0,
  limit = 10,
} = {}) {
  const query = buildQuery({ search, farmer_id, scheme_id, status, skip, limit });
  const data = await requestLoanApplication(
    `/agriculture/loan-applications/${query}`,
    { method: 'GET' },
    'Failed to load loan applications.'
  );
  return extractList(data);
}

/**
 * GET /agriculture/loan-applications/{application_id}
 */
export function getLoanApplication(applicationId) {
  return requestLoanApplication(
    `/agriculture/loan-applications/${encodeURIComponent(applicationId)}`,
    { method: 'GET' },
    'Failed to load loan application details.'
  );
}

/**
 * PUT /agriculture/loan-applications/{application_id}
 */
export function updateLoanApplication(applicationId, payload) {
  return requestLoanApplication(
    `/agriculture/loan-applications/${encodeURIComponent(applicationId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update loan application.'
  );
}

/**
 * PATCH /agriculture/loan-applications/{application_id}/submit
 */
export function submitLoanApplication(applicationId) {
  return requestLoanApplication(
    `/agriculture/loan-applications/${encodeURIComponent(applicationId)}/submit`,
    { method: 'PATCH' },
    'Failed to submit loan application.'
  );
}

/**
 * PATCH /agriculture/loan-applications/{application_id}/cancel
 */
export function cancelLoanApplication(applicationId) {
  return requestLoanApplication(
    `/agriculture/loan-applications/${encodeURIComponent(applicationId)}/cancel`,
    { method: 'PATCH' },
    'Failed to cancel loan application.'
  );
}
