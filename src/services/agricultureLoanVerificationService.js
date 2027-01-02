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
  if (Array.isArray(data?.verifications)) return data.verifications;
  if (Array.isArray(data?.applications)) return data.applications;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestVerification(path, options = {}, fallbackError = 'Request failed') {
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
 * PATCH /agriculture/loan-verifications/{application_id}/start
 */
export function startLoanVerification(applicationId) {
  return requestVerification(
    `/agriculture/loan-verifications/${encodeURIComponent(applicationId)}/start`,
    { method: 'PATCH' },
    'Failed to start loan verification.'
  );
}

/**
 * POST /agriculture/loan-verifications/{application_id}/complete
 */
export function completeLoanVerification(applicationId, payload) {
  return requestVerification(
    `/agriculture/loan-verifications/${encodeURIComponent(applicationId)}/complete`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to complete loan verification.'
  );
}

/**
 * GET /agriculture/loan-verifications/pending
 */
export async function listPendingLoanVerifications({ skip = 0, limit = 10 } = {}) {
  const query = buildQuery({ skip, limit });
  const data = await requestVerification(
    `/agriculture/loan-verifications/pending${query}`,
    { method: 'GET' },
    'Failed to load pending loan verifications.'
  );
  return extractList(data);
}

/**
 * GET /agriculture/loan-verifications/application/{application_id}
 */
export function getLoanVerificationByApplication(applicationId) {
  return requestVerification(
    `/agriculture/loan-verifications/application/${encodeURIComponent(applicationId)}`,
    { method: 'GET' },
    'Failed to load loan verification record.'
  );
}

/**
 * GET /agriculture/loan-verifications/
 */
export async function listLoanVerifications({ decision = '', skip = 0, limit = 10 } = {}) {
  const query = buildQuery({ decision, skip, limit });
  const data = await requestVerification(
    `/agriculture/loan-verifications/${query}`,
    { method: 'GET' },
    'Failed to load loan verifications.'
  );
  return extractList(data);
}
