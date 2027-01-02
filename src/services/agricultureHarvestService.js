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
  if (Array.isArray(data?.harvests)) return data.harvests;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestHarvest(path, options = {}, fallbackError = 'Request failed') {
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

export function createHarvest(payload) {
  return requestHarvest(
    '/agriculture/harvests',
    { method: 'POST', body: JSON.stringify(payload) },
    'Failed to create harvest record.'
  );
}

export async function listHarvests(params = {}) {
  const query = buildQuery({
    cultivation_id: params.cultivation_id,
    farmer_id: params.farmer_id,
    status: params.status,
    quality_grade: params.quality_grade,
    skip: params.skip ?? 0,
    limit: params.limit ?? 20,
  });
  const data = await requestHarvest(
    `/agriculture/harvests${query}`,
    { method: 'GET' },
    'Failed to load harvests.'
  );
  return extractList(data);
}

export async function getFarmerHarvests(farmerId) {
  const data = await requestHarvest(
    `/agriculture/harvests/farmer/${encodeURIComponent(farmerId)}`,
    { method: 'GET' },
    'Failed to load farmer harvests.'
  );
  return extractList(data);
}

export async function getCultivationHarvests(cultivationId) {
  const data = await requestHarvest(
    `/agriculture/harvests/cultivation/${encodeURIComponent(cultivationId)}`,
    { method: 'GET' },
    'Failed to load cultivation harvests.'
  );
  return extractList(data);
}

export function getCultivationHarvestSummary(cultivationId) {
  return requestHarvest(
    `/agriculture/harvests/summary/cultivation/${encodeURIComponent(cultivationId)}`,
    { method: 'GET' },
    'Failed to load harvest summary.'
  );
}

export function getHarvestById(harvestId) {
  return requestHarvest(
    `/agriculture/harvests/${encodeURIComponent(harvestId)}`,
    { method: 'GET' },
    'Failed to load harvest details.'
  );
}

export function updateHarvest(harvestId, payload) {
  return requestHarvest(
    `/agriculture/harvests/${encodeURIComponent(harvestId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    'Failed to update harvest record.'
  );
}

export function submitHarvest(harvestId) {
  return requestHarvest(
    `/agriculture/harvests/${encodeURIComponent(harvestId)}/submit`,
    { method: 'PATCH' },
    'Failed to submit harvest record.'
  );
}

export function updateHarvestStatus(harvestId, payload) {
  return requestHarvest(
    `/agriculture/harvests/${encodeURIComponent(harvestId)}/status`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    'Failed to update harvest status.'
  );
}
