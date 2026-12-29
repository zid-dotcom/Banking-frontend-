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

async function requestInputCategory(path, options = {}, fallbackError = 'Request failed') {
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

export async function createInputCategory(payload) {
  return requestInputCategory(
    '/agriculture/input-categories/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create input category.'
  );
}

export async function listInputCategories(params = {}) {
  const query = buildQuery({
    search: params.search,
    is_active: params.is_active,
    skip: params.skip ?? 0,
    limit: params.limit ?? 20,
  });
  const data = await requestInputCategory(
    `/agriculture/input-categories/${query}`,
    { method: 'GET' },
    'Failed to load input categories.'
  );
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.categories)) return data.categories;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export async function getInputCategory(categoryId) {
  return requestInputCategory(
    `/agriculture/input-categories/${categoryId}`,
    { method: 'GET' },
    'Failed to load input category details.'
  );
}

export async function updateInputCategory(categoryId, payload) {
  return requestInputCategory(
    `/agriculture/input-categories/${categoryId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update input category.'
  );
}

export async function deleteInputCategory(categoryId) {
  return requestInputCategory(
    `/agriculture/input-categories/${categoryId}`,
    {
      method: 'DELETE',
    },
    'Failed to delete input category.'
  );
}

export async function updateInputCategoryStatus(categoryId, isActive) {
  return requestInputCategory(
    `/agriculture/input-categories/${categoryId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ is_active: Boolean(isActive) }),
    },
    'Failed to update input category status.'
  );
}
