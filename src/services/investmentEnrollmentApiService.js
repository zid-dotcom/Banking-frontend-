import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
const ENROLLMENT_PATH = '/investment-enrollments';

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
    throw new Error(parseApiError(data, response.status, 'Unable to process investment enrollments.'));
  }

  return data;
}

export function getCashierPendingInvestmentEnrollments() {
  return request(`/cashier${ENROLLMENT_PATH}/pending`);
}

export function updateCashierInvestmentCashReceipt(applicationCode, status, note = '') {
  return request(
    `/cashier${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/cash-receipt`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getAccountantPendingInvestmentEnrollments() {
  return request(`/accountant${ENROLLMENT_PATH}/pending-cash`);
}

export function getAccountantPendingOnlineInvestmentEnrollments() {
  return request(`/accountant${ENROLLMENT_PATH}/pending-online`);
}

export function updateAccountantInvestmentOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/accountant${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function forwardAccountantInvestmentEnrollmentToDistrict(applicationCode) {
  return request(
    `/accountant${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/forward-to-district`,
    { method: 'PATCH' },
  );
}

export function forwardAccountantInvestmentEnrollmentToManager(applicationCode) {
  return request(
    `/accountant${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/forward-to-manager`,
    { method: 'PATCH' },
  );
}

export function getAccountantApprovedInvestmentEnrollments() {
  return request(`/accountant${ENROLLMENT_PATH}/approved`);
}

export function updateAccountantInvestmentCashApproval(applicationCode, status, note = '') {
  const apiStatus = status === 'rejected' ? 'not_approved' : status;
  return request(
    `/accountant${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/cash-approval`,
    { method: 'PATCH', body: { status: apiStatus, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getDistrictAccountantPendingOnlineInvestmentEnrollments() {
  return request(`/district-accountant${ENROLLMENT_PATH}/pending-online`);
}

export function updateDistrictAccountantInvestmentOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/district-accountant${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerPendingInvestmentEnrollments() {
  return request(`/branch-manager${ENROLLMENT_PATH}/pending-approval`);
}

export function getBranchManagerPendingOnlineInvestmentEnrollments() {
  return request(`/branch-manager${ENROLLMENT_PATH}/pending-online-approval`);
}

export function decideBranchManagerOnlineInvestmentEnrollment(applicationCode, status, note = '') {
  return request(
    `/branch-manager${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/online-decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerApprovedInvestmentEnrollments() {
  return request(`/branch-manager${ENROLLMENT_PATH}/approved`);
}

export function getStaffMyInvestmentEnrollments(status) {
  if (status !== 'pending' && status !== 'approved') {
    throw new Error(`Investment enrollments are not available for status "${status}".`);
  }
  return request(`/staff${ENROLLMENT_PATH}/my-applications/${status}`);
}

export function getCollectionAgentCurrentCashDay() {
  return request('/collection-agent/branch-cash-days/current');
}

export function getCollectionAgentCashDayTransactions(cashDayId) {
  const normalizedCashDayId = String(cashDayId ?? '').trim();
  if (!/^\d+$/.test(normalizedCashDayId) || Number(normalizedCashDayId) <= 0) {
    throw new Error('A valid cash day is required to view submitted collections.');
  }
  return request(
    `/collection-agent/branch-cash-days/${encodeURIComponent(normalizedCashDayId)}/transactions`,
  );
}

export function getCollectionAgentApprovedInvestmentEnrollments() {
  return request('/collection-agent/investment-enrollments/approved');
}

export function submitCollectionAgentInvestmentCollections(cashDayId, transactions) {
  const normalizedCashDayId = String(cashDayId ?? '').trim();
  if (!/^\d+$/.test(normalizedCashDayId) || Number(normalizedCashDayId) <= 0) {
    throw new Error('A valid open cash day is required to record collections.');
  }
  if (!Array.isArray(transactions) || transactions.length < 1 || transactions.length > 100) {
    throw new Error('Submit between 1 and 100 investment collections at a time.');
  }
  return request(
    `/collection-agent/branch-cash-days/${encodeURIComponent(normalizedCashDayId)}/transactions/bulk`,
    { method: 'POST', body: { transactions } },
  );
}

export function decideBranchManagerInvestmentEnrollment(applicationCode, status, note = '') {
  return request(
    `/branch-manager${ENROLLMENT_PATH}/${encodeURIComponent(applicationCode)}/decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}
