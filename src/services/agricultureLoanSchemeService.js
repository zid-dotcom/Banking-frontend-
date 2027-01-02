import { parseApiError } from './superadminApiService';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

function getAgricultureAuthHeaders() {
  const token =
    localStorage.getItem('access_token') ||
    localStorage.getItem('superadmin_token') ||
    localStorage.getItem('staff_token') ||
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
  if (Array.isArray(data?.schemes)) return data.schemes;
  if (Array.isArray(data?.loan_schemes)) return data.loan_schemes;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestLoanScheme(path, options = {}, fallbackError = 'Request failed') {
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
 * POST /agriculture/loan-schemes/
 */
export function createAgricultureLoanScheme(payload) {
  return requestLoanScheme(
    '/agriculture/loan-schemes/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create loan scheme.'
  );
}

/**
 * GET /agriculture/loan-schemes/
 */
export async function listAgricultureLoanSchemes({
  search = '',
  status = '',
  skip = 0,
  limit = 10,
} = {}) {
  const query = buildQuery({ search, status, skip, limit });
  const data = await requestLoanScheme(
    `/agriculture/loan-schemes/${query}`,
    { method: 'GET' },
    'Failed to load loan schemes.'
  );
  return extractList(data);
}

/**
 * GET /agriculture/loan-schemes/active
 */
export async function getActiveAgricultureLoanSchemes() {
  const data = await requestLoanScheme(
    '/agriculture/loan-schemes/active',
    { method: 'GET' },
    'Failed to load active loan schemes.'
  );
  return extractList(data);
}

/**
 * GET /agriculture/loan-schemes/{scheme_id}
 */
export function getAgricultureLoanScheme(schemeId) {
  return requestLoanScheme(
    `/agriculture/loan-schemes/${encodeURIComponent(schemeId)}`,
    { method: 'GET' },
    'Failed to load loan scheme details.'
  );
}

/**
 * PUT /agriculture/loan-schemes/{scheme_id}
 */
export function updateAgricultureLoanScheme(schemeId, payload) {
  return requestLoanScheme(
    `/agriculture/loan-schemes/${encodeURIComponent(schemeId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update loan scheme.'
  );
}

/**
 * PATCH /agriculture/loan-schemes/{scheme_id}/status?status=ACTIVE|INACTIVE
 */
export function updateAgricultureLoanSchemeStatus(schemeId, status) {
  const query = buildQuery({ status });
  return requestLoanScheme(
    `/agriculture/loan-schemes/${encodeURIComponent(schemeId)}/status${query}`,
    { method: 'PATCH' },
    'Failed to update loan scheme status.'
  );
}
