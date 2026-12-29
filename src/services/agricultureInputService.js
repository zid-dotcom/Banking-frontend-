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

async function requestInput(path, options = {}, fallbackError = 'Request failed') {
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

export async function getInputMasterCategories() {
  const data = await requestInput(
    '/agriculture/inputs/categories',
    { method: 'GET' },
    'Failed to load input categories.'
  );
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.categories)
    ? data.categories
    : Array.isArray(data?.data)
    ? data.data
    : [];

  return rawList.map((cat) =>
    typeof cat === 'string'
      ? { id: cat, category_name: cat }
      : {
          ...cat,
          id: cat?.id ?? cat?.category_id ?? cat?.value,
          category_name:
            cat?.category_name ||
            cat?.name ||
            cat?.label ||
            cat?.title ||
            String(cat?.id ?? cat?.category_id ?? ''),
        }
  );
}

export async function createAgricultureInput(payload) {
  return requestInput(
    '/agriculture/inputs/',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create agriculture input.'
  );
}

export async function listAgricultureInputs(params = {}) {
  const query = buildQuery({
    search: params.search,
    category_id: params.category_id,
    unit: params.unit,
    status: params.status,
    skip: params.skip ?? 0,
    limit: params.limit ?? 50,
  });
  const data = await requestInput(
    `/agriculture/inputs/${query}`,
    { method: 'GET' },
    'Failed to load agriculture inputs.'
  );
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.inputs)) return data.inputs;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export async function getAgricultureInput(inputId) {
  return requestInput(
    `/agriculture/inputs/${inputId}`,
    { method: 'GET' },
    'Failed to load agriculture input details.'
  );
}

export async function updateAgricultureInput(inputId, payload) {
  return requestInput(
    `/agriculture/inputs/${inputId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update agriculture input.'
  );
}

export async function deactivateAgricultureInput(inputId) {
  return requestInput(
    `/agriculture/inputs/${inputId}`,
    {
      method: 'DELETE',
    },
    'Failed to deactivate agriculture input.'
  );
}
