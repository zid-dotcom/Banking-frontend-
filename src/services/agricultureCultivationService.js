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
  if (Array.isArray(data?.cultivations)) return data.cultivations;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestCultivation(path, options = {}, fallbackError = 'Request failed') {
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

export async function createCultivation(payload) {
  return requestCultivation(
    '/agriculture/cultivations',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create cultivation record.'
  );
}

export async function listCultivations(params = {}) {
  const query = buildQuery({
    farmer_id: params.farmer_id,
    land_id: params.land_id,
    crop_id: params.crop_id,
    status: params.status,
    search: params.search,
    skip: params.skip ?? 0,
    limit: params.limit ?? 20,
  });
  const data = await requestCultivation(
    `/agriculture/cultivations${query}`,
    { method: 'GET' },
    'Failed to load cultivations.'
  );
  return extractList(data);
}

export async function getCultivationById(cultivationId) {
  return requestCultivation(
    `/agriculture/cultivations/${cultivationId}`,
    { method: 'GET' },
    'Failed to load cultivation details.'
  );
}

export async function updateCultivation(cultivationId, payload) {
  return requestCultivation(
    `/agriculture/cultivations/${cultivationId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation record.'
  );
}

export async function getFarmerCultivations(farmerId) {
  const data = await requestCultivation(
    `/agriculture/cultivations/farmer/${farmerId}`,
    { method: 'GET' },
    'Failed to load farmer cultivations.'
  );
  return extractList(data);
}

export async function getLandCultivations(landId) {
  const data = await requestCultivation(
    `/agriculture/cultivations/land/${landId}`,
    { method: 'GET' },
    'Failed to load land cultivations.'
  );
  return extractList(data);
}

export async function getCropCultivations(cropId) {
  const data = await requestCultivation(
    `/agriculture/cultivations/crop/${cropId}`,
    { method: 'GET' },
    'Failed to load crop cultivations.'
  );
  return extractList(data);
}

export async function submitCultivation(cultivationId) {
  return requestCultivation(
    `/agriculture/cultivations/${cultivationId}/submit`,
    { method: 'PATCH' },
    'Failed to submit cultivation.'
  );
}

export async function updateCultivationStatus(cultivationId, payload) {
  return requestCultivation(
    `/agriculture/cultivations/${cultivationId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation status.'
  );
}
