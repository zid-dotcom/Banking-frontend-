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

async function requestLand(path, options = {}, fallbackError = 'Request failed') {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getAgricultureAuthHeaders(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, fallbackError));
  }
  return data;
}

/**
 * POST /agriculture/land
 */
export function createLand(payload) {
  return requestLand(
    '/agriculture/land',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Unable to register land record.',
  );
}

/**
 * GET /agriculture/land
 */
export function listLand({
  farmer_id = '',
  branch_office_id = '',
  verification_status = '',
  skip = 0,
  limit = 20,
} = {}) {
  const query = buildQuery({ farmer_id, branch_office_id, verification_status, skip, limit });
  return requestLand(
    `/agriculture/land${query}`,
    { method: 'GET' },
    'Unable to load land records.',
  );
}

/**
 * GET /agriculture/land/{land_id}
 */
export function getLand(landId) {
  return requestLand(
    `/agriculture/land/${encodeURIComponent(landId)}`,
    { method: 'GET' },
    'Unable to load land details.',
  );
}

/**
 * PUT /agriculture/land/{land_id}
 */
export function updateLand(landId, payload) {
  return requestLand(
    `/agriculture/land/${encodeURIComponent(landId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Unable to update land record.',
  );
}

/**
 * DELETE /agriculture/land/{land_id}
 */
export function deactivateLand(landId) {
  return requestLand(
    `/agriculture/land/${encodeURIComponent(landId)}`,
    { method: 'DELETE' },
    'Unable to deactivate land record.',
  );
}

/**
 * PATCH /agriculture/land/{land_id}/verify
 */
export function verifyLand(landId, { verification_status, verification_remarks = null }) {
  return requestLand(
    `/agriculture/land/${encodeURIComponent(landId)}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        verification_status,
        verification_remarks: verification_remarks ? String(verification_remarks).trim() : null,
      }),
    },
    'Unable to verify land record.',
  );
}
