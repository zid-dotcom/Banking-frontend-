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
  if (Array.isArray(data?.records)) return data.records;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestCultivationInput(path, options = {}, fallbackError = 'Request failed') {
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

export async function createCultivationInput(payload) {
  return requestCultivationInput(
    '/agriculture/cultivation-inputs',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create cultivation input.'
  );
}

export async function listCultivationInputs(params = {}) {
  const query = buildQuery({
    cultivation_id: params.cultivation_id,
    input_id: params.input_id,
    status: params.status,
    skip: params.skip ?? 0,
    limit: params.limit ?? 20,
  });
  const data = await requestCultivationInput(
    `/agriculture/cultivation-inputs${query}`,
    { method: 'GET' },
    'Failed to load cultivation inputs.'
  );
  return extractList(data);
}

export async function getInputsByCultivation(cultivationId) {
  const data = await requestCultivationInput(
    `/agriculture/cultivation-inputs/cultivation/${cultivationId}`,
    { method: 'GET' },
    'Failed to load inputs for cultivation.'
  );
  return extractList(data);
}

export async function getCultivationInput(recordId) {
  return requestCultivationInput(
    `/agriculture/cultivation-inputs/${recordId}`,
    { method: 'GET' },
    'Failed to load cultivation input details.'
  );
}

export async function updateCultivationInput(recordId, payload) {
  return requestCultivationInput(
    `/agriculture/cultivation-inputs/${recordId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation input.'
  );
}

export async function updateCultivationInputStatus(recordId, payload) {
  return requestCultivationInput(
    `/agriculture/cultivation-inputs/${recordId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation input status.'
  );
}
