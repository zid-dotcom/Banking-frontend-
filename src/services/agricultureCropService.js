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

async function requestCrop(path, options = {}, fallbackError = 'Request failed') {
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

export async function createCrop(payload) {
  return requestCrop(
    '/agriculture/crops/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create crop.'
  );
}

export async function listCrops(params = {}) {
  const query = buildQuery({
    search: params.search,
    category: params.category,
    is_active: params.is_active,
    skip: params.skip ?? 0,
    limit: params.limit ?? 50,
  });
  const data = await requestCrop(`/agriculture/crops/${query}`, { method: 'GET' }, 'Failed to load crops.');
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.crops)) return data.crops;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export async function getCrop(cropId) {
  return requestCrop(`/agriculture/crops/${cropId}`, { method: 'GET' }, 'Failed to load crop details.');
}

export async function updateCrop(cropId, payload) {
  return requestCrop(
    `/agriculture/crops/${cropId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update crop.'
  );
}

export async function deactivateCrop(cropId) {
  return requestCrop(
    `/agriculture/crops/${cropId}`,
    {
      method: 'DELETE',
    },
    'Failed to deactivate crop.'
  );
}

export async function updateCropStatus(cropId, isActive) {
  const query = buildQuery({ is_active: Boolean(isActive) });
  return requestCrop(
    `/agriculture/crops/${cropId}/status${query}`,
    {
      method: 'PATCH',
    },
    'Failed to update crop status.'
  );
}
