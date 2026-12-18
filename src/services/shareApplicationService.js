import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
let mySubmittedSharesRequest;

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: getAuthHeaders(),
    ...(body !== undefined ? { body } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to process share applications.'));
  }

  return data;
}

export function getMySubmittedShares() {
  if (!mySubmittedSharesRequest) {
    mySubmittedSharesRequest = request('/shares/').finally(() => {
      mySubmittedSharesRequest = null;
    });
  }
  return mySubmittedSharesRequest;
}

export function getStaffMyShareApplications(status) {
  if (status !== 'pending' && status !== 'approved') {
    throw new Error(`Share applications are not available for status "${status}".`);
  }
  return request(`/staff/shares/my-applications/${status}`);
}

export function getApprovedShareMembers() {
  return request('/shares/members/approved');
}



export function submitShareApplication(formData) {
  return request('/shares/', { method: 'POST', body: formData });
}
