import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
const SAVINGS_APPLICATION_PATH = '/savings-account-applications';
const FD_APPLICATION_PATH = '/fd-account-applications';

const PENDING_APPLICATION_PATHS = {
  cashier: {
    savings: '/cashier/savings-account-applications/pending-cash',
    fd: '/cashier/fd-account-applications/pending-cash',
  },
  accountant: {
    savings: '/accountant/savings-account-applications/pending-online',
    fd: '/accountant/fd-account-applications/pending-cash',
  },
  branch_manager: { fd: '/branch-manager/fd-account-applications/pending-approval' },
};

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
    throw new Error(parseApiError(data, response.status, 'Unable to process account applications.'));
  }

  return data;
}

export async function getPendingStaffAccountApplications(reviewer, accountType) {
  const path = PENDING_APPLICATION_PATHS[reviewer]?.[accountType];
  if (!path) {
    throw new Error(`Pending ${accountType} account applications are not available for ${reviewer}.`);
  }

  return request(path);
}

export function updateCashierFdCashReceipt(applicationCode, status, note = '') {
  return request(
    `/cashier/fd-account-applications/${encodeURIComponent(applicationCode)}/cash-receipt`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function updateAccountantFdCashApproval(applicationCode, status, note = '') {
  return request(
    `/accountant/fd-account-applications/${encodeURIComponent(applicationCode)}/cash-approval`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function decideBranchManagerFdApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerPendingFdChequeApplications() {
  return request('/branch-manager/fd-cheque-applications/pending-approval');
}

export function decideBranchManagerFdChequeApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager/fd-cheque-applications/${encodeURIComponent(applicationCode)}/decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function decideBranchManagerFdSavingsTransferApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/savings-transfer-decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getAccountantPendingFdCashApplications() {
  return request(`/accountant${FD_APPLICATION_PATH}/pending-cash`);
}

export function getAccountantPendingFdOnlineApplications() {
  return request(`/accountant${FD_APPLICATION_PATH}/pending-online`);
}

export function getAccountantPendingFdChequeApplications() {
  return request('/accountant/fd-cheque-applications/pending');
}

export function updateAccountantFdChequeClearance(applicationCode, status, note = '') {
  return request(
    `/accountant/fd-cheque-applications/${encodeURIComponent(applicationCode)}/clearance`,
    { method: 'PATCH', body: { status, note: note.trim() } },
  );
}

export function forwardAccountantFdChequeToDistrict(applicationCode) {
  return request(
    `/accountant/fd-cheque-applications/${encodeURIComponent(applicationCode)}/forward-to-district`,
    { method: 'PATCH' },
  );
}

export function forwardAccountantFdChequeToManager(applicationCode) {
  return request(
    `/accountant/fd-cheque-applications/${encodeURIComponent(applicationCode)}/forward-to-manager`,
    { method: 'PATCH' },
  );
}

export function getDistrictAccountantPendingFdChequeApplications() {
  return request('/district-accountant/fd-cheque-applications/pending');
}

export function updateDistrictAccountantFdChequeClearance(applicationCode, status, note = '') {
  return request(
    `/district-accountant/fd-cheque-applications/${encodeURIComponent(applicationCode)}/clearance`,
    { method: 'PATCH', body: { status, note: note.trim() } },
  );
}

export function getBranchAccountantApprovedFdAccounts() {
  return request('/branch-accountant/fd-accounts/approved');
}

export function getBranchManagerApprovedFdAccounts() {
  return request('/branch-manager/fd-accounts/approved');
}

export function updateAccountantFdOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/accountant${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function forwardAccountantFdApplicationToDistrict(applicationCode) {
  return request(
    `/accountant${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/forward-to-district`,
    { method: 'PATCH' },
  );
}

export function forwardAccountantFdApplicationToManager(applicationCode) {
  return request(
    `/accountant${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/forward-to-manager`,
    { method: 'PATCH' },
  );
}

export function getDistrictAccountantPendingFdOnlineApplications() {
  return request(`/district-accountant${FD_APPLICATION_PATH}/pending-online`);
}

export function updateDistrictAccountantFdOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/district-accountant${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerPendingFdOnlineApplications() {
  return request(`/branch-manager${FD_APPLICATION_PATH}/pending-online-approval`);
}

export function decideBranchManagerFdOnlineApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager${FD_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getCashierPendingSavingsApplications() {
  return request(`/cashier${SAVINGS_APPLICATION_PATH}/pending-cash`);
}

export function updateCashierSavingsCashReceipt(applicationCode, status, note = '') {
  return request(
    `/cashier${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/cash-receipt`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getAccountantPendingSavingsCashApplications() {
  return request(`/accountant${SAVINGS_APPLICATION_PATH}/pending-cash`);
}

export function getAccountantPendingSavingsOnlineApplications() {
  return request(`/accountant${SAVINGS_APPLICATION_PATH}/pending-online`);
}

export function getAccountantApprovedSavingsApplications() {
  return request(`/accountant${SAVINGS_APPLICATION_PATH}/approved`);
}

export function getStaffMySavingsApplications(status) {
  return request(`/staff${SAVINGS_APPLICATION_PATH}/my-applications/${encodeURIComponent(status)}`);
}

export function updateAccountantSavingsCashApproval(applicationCode, status, note = '') {
  return request(
    `/accountant${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/cash-approval`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function updateAccountantSavingsOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/accountant${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note ? { note } : {}) } },
  );
}

export function forwardAccountantSavingsApplicationToDistrict(applicationCode) {
  return request(
    `/accountant${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/forward-to-district`,
    { method: 'PATCH' },
  );
}

export function forwardAccountantSavingsApplicationToManager(applicationCode) {
  return request(
    `/accountant${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/forward-to-manager`,
    { method: 'PATCH' },
  );
}

export function getDistrictAccountantPendingSavingsOnlineApplications() {
  return request(`/district-accountant${SAVINGS_APPLICATION_PATH}/pending-online`);
}

export function updateDistrictAccountantSavingsOnlinePayment(applicationCode, status, note = '') {
  return request(
    `/district-accountant${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-payment`,
    { method: 'PATCH', body: { status, ...(note ? { note } : {}) } },
  );
}

export function getBranchManagerPendingSavingsApplications() {
  return request(`/branch-manager${SAVINGS_APPLICATION_PATH}/pending-approval`);
}

export function decideBranchManagerSavingsApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerPendingSavingsOnlineApplications() {
  return request(`/branch-manager${SAVINGS_APPLICATION_PATH}/pending-online-approval`);
}

export function decideBranchManagerSavingsOnlineApplication(applicationCode, status, note = '') {
  return request(
    `/branch-manager${SAVINGS_APPLICATION_PATH}/${encodeURIComponent(applicationCode)}/online-decision`,
    { method: 'PATCH', body: { status, ...(note.trim() ? { note: note.trim() } : {}) } },
  );
}

export function getBranchManagerApprovedSavingsApplications() {
  return request(`/branch-manager${SAVINGS_APPLICATION_PATH}/approved`);
}

export function getBranchManagerApprovedSavingsOnlineApplications() {
  return request(`/branch-manager${SAVINGS_APPLICATION_PATH}/approved-online`);
}

export function getDistrictAccountantBranches() {
  return request('/district-accountant/branches');
}

export function getSavingsAccountWorkflowHistory(role, { fromDate, toDate, branchCode } = {}) {
  const rolePath = {
    cashier: '/cashier/workflow-history',
    accountant: '/accountant/workflow-history',
    district_accountant: '/district-accountant/workflow-history',
    branch_manager: '/branch-manager/workflow-history',
  }[role];
  if (!rolePath) throw new Error(`Workflow history is not available for ${role}.`);
  const query = new URLSearchParams();
  if (role === 'district_accountant') {
    if (!branchCode) throw new Error('A branch code is required to load district accountant workflow history.');
    query.set('branch_code', branchCode);
  }
  if (fromDate) query.set('from_date', fromDate);
  if (toDate) query.set('to_date', toDate);
  const queryString = query.toString();
  return request(queryString ? `${rolePath}?${queryString}` : rolePath);
}
