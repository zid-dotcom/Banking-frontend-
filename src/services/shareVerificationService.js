import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

async function request(path, { method = 'GET', body } = {}) {
  const headers = getAuthHeaders();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to process share verification.'));
  }

  return data;
}

export function getBranchAccountantPendingShares() {
  return request('/shares/online/accountant/pending');
}

export function getBranchAccountantApprovedShares() {
  return request('/branch-accountant/shares/approved');
}

export function updateBranchAccountantSharePayment(shareId, status, note = '') {
  return request(`/shares/online/accountant/${encodeURIComponent(shareId)}/payment`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}

export function forwardShareToDistrict(shareId) {
  return request(`/shares/online/accountant/${encodeURIComponent(shareId)}/forward-to-district`, {
    method: 'PATCH',
  });
}

export function forwardShareToBranchManager(shareId) {
  return request(`/shares/online/accountant/${encodeURIComponent(shareId)}/forward-to-manager`, {
    method: 'PATCH',
  });
}

export function getDistrictAccountantPendingShares() {
  return request('/shares/online/district-accountant/pending');
}

export function getDistrictAccountantApprovedShares({ branchCode } = {}) {
  const query = new URLSearchParams();
  if (branchCode) query.set('branch_code', branchCode);
  const queryString = query.toString();
  return request(`/district-accountant/shares/approved${queryString ? `?${queryString}` : ''}`);
}

export function updateDistrictAccountantSharePayment(shareId, status, note = '') {
  return request(`/shares/online/district-accountant/${encodeURIComponent(shareId)}/payment`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}

export function getBranchManagerPendingShareApprovals() {
  return request('/shares/online/branch-manager/pending-approval');
}

export function getBranchManagerApprovedShares() {
  return request('/branch-manager/shares/approved');
}

export function decideBranchManagerShare(shareId, status, note = '') {
  return request(`/shares/online/branch-manager/${encodeURIComponent(shareId)}/decision`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}

export function getCashierPendingCashShares() {
  return request('/shares/cashier/pending-cash');
}

export function recordCashierShareReceipt(shareId, status, note = '') {
  return request(`/shares/cashier/${encodeURIComponent(shareId)}/cash-receipt`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}

export function getBranchAccountantPendingCashShares() {
  return request('/shares/accountant/pending-cash');
}

export function updateBranchAccountantCashCredit(shareId, status, note = '') {
  return request(`/shares/accountant/${encodeURIComponent(shareId)}/cash-credit`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}

export function forwardCashShareToBranchManager(shareId) {
  return request(`/shares/accountant/${encodeURIComponent(shareId)}/forward-to-manager`, {
    method: 'PATCH',
  });
}

export function getBranchManagerPendingCashShareApprovals() {
  return request('/shares/branch-manager/pending-approval');
}

export function decideBranchManagerCashShare(shareId, status, note = '') {
  return request(`/shares/branch-manager/${encodeURIComponent(shareId)}/decision`, {
    method: 'PATCH',
    body: { status, ...(note.trim() ? { note: note.trim() } : {}) },
  });
}
