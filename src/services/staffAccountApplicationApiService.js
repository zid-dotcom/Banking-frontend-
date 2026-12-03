import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://banking-backend-qdoh.onrender.com';

const PENDING_APPLICATION_PATHS = {
  cashier: {
    savings: '/cashier/savings-account-applications/pending-cash',
    fd: '/cashier/fd-account-applications/pending-cash',
  },
  accountant: {
    savings: '/accountant/savings-account-applications/pending-online',
    fd: '/accountant/fd-account-applications/pending-online',
  },
};

export async function getPendingStaffAccountApplications(reviewer, accountType) {
  const path = PENDING_APPLICATION_PATHS[reviewer]?.[accountType];
  if (!path) {
    throw new Error(`Pending ${accountType} account applications are not available for ${reviewer}.`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load pending account applications.'));
  }

  return data;
}
