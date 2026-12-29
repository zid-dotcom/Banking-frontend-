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
  if (Array.isArray(data?.expenses)) return data.expenses;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function requestCultivationExpense(path, options = {}, fallbackError = 'Request failed') {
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

export async function createCultivationExpense(payload) {
  return requestCultivationExpense(
    '/agriculture/cultivation-expenses',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create cultivation expense.'
  );
}

export async function listCultivationExpenses(params = {}) {
  const query = buildQuery({
    cultivation_id: params.cultivation_id,
    expense_type: params.expense_type,
    status: params.status,
    payment_method: params.payment_method,
    skip: params.skip ?? 0,
    limit: params.limit ?? 20,
  });
  const data = await requestCultivationExpense(
    `/agriculture/cultivation-expenses${query}`,
    { method: 'GET' },
    'Failed to load cultivation expenses.'
  );
  return extractList(data);
}

export async function getExpensesByCultivation(cultivationId) {
  const data = await requestCultivationExpense(
    `/agriculture/cultivation-expenses/cultivation/${cultivationId}`,
    { method: 'GET' },
    'Failed to load expenses for cultivation.'
  );
  return extractList(data);
}

export async function getCultivationExpense(expenseId) {
  return requestCultivationExpense(
    `/agriculture/cultivation-expenses/${expenseId}`,
    { method: 'GET' },
    'Failed to load cultivation expense details.'
  );
}

export async function updateCultivationExpense(expenseId, payload) {
  return requestCultivationExpense(
    `/agriculture/cultivation-expenses/${expenseId}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation expense.'
  );
}

export async function updateCultivationExpenseStatus(expenseId, payload) {
  return requestCultivationExpense(
    `/agriculture/cultivation-expenses/${expenseId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    'Failed to update cultivation expense status.'
  );
}
