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

async function requestAgriculture(path, options = {}, fallbackError = 'Request failed') {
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
 * GET /agriculture/farmers/eligible-members
 */
export function getEligibleFarmerMembers({ search = '', branch_office_id = '', skip = 0, limit = 50 } = {}) {
  const query = buildQuery({ search, branch_office_id, skip, limit });
  return requestAgriculture(
    `/agriculture/farmers/eligible-members${query}`,
    { method: 'GET' },
    'Unable to load eligible members.',
  );
}

/**
 * POST /agriculture/farmers/
 */
export function createFarmer(payload) {
  return requestAgriculture(
    '/agriculture/farmers/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Unable to register farmer.',
  );
}

/**
 * GET /agriculture/farmers/
 */
export function listFarmers({ search = '', status = '', branch_office_id = '', skip = 0, limit = 20 } = {}) {
  const query = buildQuery({ search, status, branch_office_id, skip, limit });
  return requestAgriculture(
    `/agriculture/farmers/${query}`,
    { method: 'GET' },
    'Unable to load farmers.',
  );
}

/**
 * GET /agriculture/farmers/{farmer_id}
 */
export function getFarmer(farmerId) {
  return requestAgriculture(
    `/agriculture/farmers/${encodeURIComponent(farmerId)}`,
    { method: 'GET' },
    'Unable to load farmer details.',
  );
}

/**
 * PUT /agriculture/farmers/{farmer_id}
 */
export function updateFarmer(farmerId, payload) {
  return requestAgriculture(
    `/agriculture/farmers/${encodeURIComponent(farmerId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Unable to update farmer.',
  );
}

/**
 * DELETE /agriculture/farmers/{farmer_id}
 */
export function deactivateFarmer(farmerId) {
  return requestAgriculture(
    `/agriculture/farmers/${encodeURIComponent(farmerId)}`,
    { method: 'DELETE' },
    'Unable to deactivate farmer.',
  );
}
