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
  if (Array.isArray(data?.approvals)) return data.approvals;
  if (Array.isArray(data?.applications)) return data.applications;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestApproval(path, options = {}, fallbackError = 'Request failed') {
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
 * GET /agriculture/loan-approvals/pending
 */
export async function listPendingLoanApprovals() {
  const data = await requestApproval(
    '/agriculture/loan-approvals/pending',
    { method: 'GET' },
    'Failed to load pending loan approvals.'
  );
  return extractList(data);
}

/**
 * POST /agriculture/loan-approvals/{application_id}/decision
 */
export function decideLoanApplication(applicationId, payload) {
  return requestApproval(
    `/agriculture/loan-approvals/${encodeURIComponent(applicationId)}/decision`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to submit loan approval decision.'
  );
}

/**
 * GET /agriculture/loan-approvals/application/{application_id}
 */
export function getLoanApprovalByApplication(applicationId) {
  return requestApproval(
    `/agriculture/loan-approvals/application/${encodeURIComponent(applicationId)}`,
    { method: 'GET' },
    'Failed to load loan approval record.'
  );
}

/**
 * GET /agriculture/loan-approvals/
 */
export async function listLoanApprovals({ decision = '' } = {}) {
  const query = buildQuery({ decision });
  const data = await requestApproval(
    `/agriculture/loan-approvals/${query}`,
    { method: 'GET' },
    'Failed to load loan approvals.'
  );
  return extractList(data);
}
