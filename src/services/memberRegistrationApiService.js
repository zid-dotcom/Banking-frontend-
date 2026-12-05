import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://banking-backend-qdoh.onrender.com';

async function request(path, options = {}) {
  const headers = options.auth === false ? { Accept: 'application/json' } : getAuthHeaders();
  if (options.json) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    ...(options.body !== undefined ? { body: options.body } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Member registration request failed'));
  }

  return data;
}

export function getSuperAdminMemberRegistrationSettings() {
  return request('/superadmin/settings/member-registration');
}

export function getPublicMemberRegistrationSettings() {
  return request('/public/member-registration/settings', { auth: false });
}

export function updateSuperAdminMemberRegistrationSettings({ membershipFee, qrImage }) {
  const body = new FormData();
  body.append('membership_fee', String(membershipFee));
  if (qrImage) body.append('qr_image', qrImage);

  return request('/superadmin/settings/member-registration', {
    method: 'PUT',
    body,
  });
}

export function submitMemberRegistrationApplication(body) {
  return request('/member-registration/applications', {
    method: 'POST',
    body,
  });
}

export function getStaffReferralCode() {
  return request('/member-registration/referral-code');
}

export function getStaffMyMemberRegistrationApplications(status) {
  return request(`/staff/member-registration/my-applications/${encodeURIComponent(status)}`);
}

export function createStaffReferralCode() {
  return request('/member-registration/referral-code', { method: 'POST' });
}

export function getMemberRegistrationReferralCode(referralCode) {
  return request(`/member-registration/referral-codes/${encodeURIComponent(referralCode)}`);
}

export function getCashierPendingCashApplications() {
  return request('/cashier/member-registration/applications/pending-cash');
}

export function updateCashierCashReceipt(applicationCode, { status, note } = {}) {
  return request(`/cashier/member-registration/applications/${encodeURIComponent(applicationCode)}/cash-receipt`, {
    method: 'PATCH',
    json: true,
    body: JSON.stringify({ status, ...(note ? { note } : {}) }),
  });
}

export function getBranchAccountantPendingCashApplications() {
  return request('/accountant/member-registration/applications/pending-cash');
}

export function updateBranchAccountantCashApproval(applicationCode, { status, note } = {}) {
  return request(`/accountant/member-registration/applications/${encodeURIComponent(applicationCode)}/cash-approval`, {
    method: 'PATCH',
    json: true,
    body: JSON.stringify({ status, ...(note ? { note } : {}) }),
  });
}

export function getBranchAccountantPendingPayments() {
  return request('/accountant/member-registration/applications/pending-payment');
}

export function updateBranchAccountantPayment(applicationCode, { status, note } = {}) {
  return request(`/accountant/member-registration/applications/${encodeURIComponent(applicationCode)}/payment`, {
    method: 'PATCH',
    json: true,
    body: JSON.stringify({ status, ...(note ? { note } : {}) }),
  });
}

export function forwardBranchAccountantApplicationToDistrict(applicationCode) {
  return request(`/accountant/member-registration/applications/${encodeURIComponent(applicationCode)}/forward-to-district`, {
    method: 'PATCH',
  });
}

export function getDistrictAccountantPendingPayments() {
  return request('/district-accountant/member-registration/applications/pending-payment');
}

export function updateDistrictAccountantPayment(applicationCode, { status, note } = {}) {
  return request(`/district-accountant/member-registration/applications/${encodeURIComponent(applicationCode)}/payment`, {
    method: 'PATCH',
    json: true,
    body: JSON.stringify({ status, ...(note ? { note } : {}) }),
  });
}

export function forwardBranchAccountantApplicationToManager(applicationCode) {
  return request(`/accountant/member-registration/applications/${encodeURIComponent(applicationCode)}/forward-to-manager`, {
    method: 'PATCH',
  });
}

export function getBranchManagerPendingMemberApprovals() {
  return request('/branch-manager/member-registration/applications/pending-approval');
}

export function getBranchManagerApprovedMemberApplications({ branchCode } = {}) {
  const query = branchCode ? `?branch_code=${encodeURIComponent(branchCode)}` : '';
  return request(`/member-registration/applications/approved${query}`);
}

export function decideBranchManagerMemberRegistrationApplication(applicationCode, { status, note } = {}) {
  return request(`/branch-manager/member-registration/applications/${encodeURIComponent(applicationCode)}/decision`, {
    method: 'PATCH',
    json: true,
    body: JSON.stringify({ status, note }),
  });
}

export function resolveMemberRegistrationQrUrl(path) {
  if (!path) return '';
  try {
    const url = new URL(path, API_BASE_URL);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}
