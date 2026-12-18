import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

export const SUPER_ADMIN_SCHEME_TYPES = {
  loan: { path: '/superadmin/loan-schemes', label: 'Loan Schemes' },
  investment: { path: '/superadmin/investment-schemes', label: 'Investment Schemes' },
  deposit: { path: '/superadmin/deposit-schemes', label: 'FD / MIS Schemes' },
  savings: { path: '/superadmin/savings-schemes', label: 'Savings Schemes' },
};

async function requestJson(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...getAuthHeaders(),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Scheme request failed'));
  }
  return data;
}

function getSchemePath(type, schemeCode = '') {
  const config = SUPER_ADMIN_SCHEME_TYPES[type];
  if (!config) throw new Error(`Unknown scheme type: ${type}`);
  return `${config.path}${schemeCode ? `/${encodeURIComponent(schemeCode)}` : ''}`;
}

export async function getSuperAdminSchemes(type) {
  const data = await requestJson(getSchemePath(type));
  return Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
}

export function createSuperAdminScheme(type, payload) {
  return requestJson(getSchemePath(type), { method: 'POST', body: payload });
}

export function updateSuperAdminScheme(type, schemeCode, payload) {
  return requestJson(getSchemePath(type, schemeCode), { method: 'PATCH', body: payload });
}

export function updateSuperAdminSchemeStatus(type, schemeCode, isActive) {
  return requestJson(`${getSchemePath(type, schemeCode)}/status`, {
    method: 'PATCH',
    body: { status: isActive ? 'active' : 'inactive' },
  });
}

export function deactivateSuperAdminScheme(type, schemeCode) {
  return requestJson(getSchemePath(type, schemeCode), { method: 'DELETE' });
}
