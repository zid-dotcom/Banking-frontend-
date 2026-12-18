import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
const DAILY_WITHDRAWAL_LIMIT_PATH = '/branch-manager/savings/daily-withdrawal-limit';

async function request(path, { method = 'GET', body } = {}) {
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
    throw new Error(parseApiError(
      data,
      response.status,
      method === 'GET'
        ? 'Unable to load the daily withdrawal limit.'
        : 'Unable to update the daily withdrawal limit.',
    ));
  }

  return data;
}

export function getBranchManagerDailyWithdrawalLimit() {
  return request(DAILY_WITHDRAWAL_LIMIT_PATH);
}

export function updateBranchManagerDailyWithdrawalLimit(dailyLimit) {
  return request(DAILY_WITHDRAWAL_LIMIT_PATH, {
    method: 'PUT',
    body: { daily_limit: dailyLimit },
  });
}
