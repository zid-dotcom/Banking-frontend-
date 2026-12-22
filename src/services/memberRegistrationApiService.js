import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
let branchManagerPendingApprovalsRequest;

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

export function updateSuperAdminMemberRegistrationSettings({
  membershipFee,
  bankName,
  accountNumber,
  ifscCode,
  qrImage,
}) {
  const body = new FormData();
  body.append('membership_fee', String(membershipFee));
  body.append('bank_name', bankName.trim());
  body.append('account_number', accountNumber.trim());
  body.append('ifsc_code', ifscCode.trim().toUpperCase());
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
  if (!branchManagerPendingApprovalsRequest) {
    branchManagerPendingApprovalsRequest = request('/branch-manager/member-registration/applications/pending-approval')
      .finally(() => {
        branchManagerPendingApprovalsRequest = null;
      });
  }
  return branchManagerPendingApprovalsRequest;
}

export function getBranchManagerApprovedMemberApplications({ branchCode } = {}) {
  const query = branchCode ? `?branch_code=${encodeURIComponent(branchCode)}` : '';
  return request(`/member-registration/applications/approved${query}`);
}

export function getSuperAdminApprovedMemberApplications({
  branchCode = '',
  search = '',
  limit = 10,
  offset = 0,
} = {}) {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (branchCode) query.set('branch_code', branchCode);
  if (search.trim()) query.set('search', search.trim());
  return request(`/super-admin/member-registration/applications/approved?${query.toString()}`);
}

export function getSuperAdminApprovedMemberApplicationDetail(memberCode) {
  const normalizedMemberCode = String(memberCode || '').trim();
  if (!normalizedMemberCode) {
    throw new Error('A member code is required to load approved member details.');
  }
  return request(
    `/super-admin/member-registration/applications/approved/${encodeURIComponent(normalizedMemberCode)}`,
  );
}

function getSuperAdminApprovedMemberDetailPath(memberId, section) {
  const normalizedMemberId = String(memberId ?? '').trim();
  if (!normalizedMemberId) {
    throw new Error('A member ID is required to load approved member details.');
  }
  return `/super-admin/members/approved/${encodeURIComponent(normalizedMemberId)}/${section}`;
}

export function getSuperAdminApprovedMemberProfile(memberId) {
  return request(getSuperAdminApprovedMemberDetailPath(memberId, 'profile'));
}

export function getSuperAdminApprovedMemberSavingsAccounts(memberId) {
  return request(getSuperAdminApprovedMemberDetailPath(memberId, 'savings-accounts'));
}

export function getSuperAdminApprovedMemberShares(memberId) {
  return request(getSuperAdminApprovedMemberDetailPath(memberId, 'shares'));
}

export function getSuperAdminApprovedMemberInvestments(memberId) {
  return request(getSuperAdminApprovedMemberDetailPath(memberId, 'investments'));
}

export function getSuperAdminApprovedMemberFixedDeposits(memberId) {
  return request(getSuperAdminApprovedMemberDetailPath(memberId, 'fixed-deposit-accounts'));
}

export function updateSuperAdminApprovedMemberReferralCode(memberCode, referralCode) {
  const normalizedMemberCode = String(memberCode || '').trim();
  if (!normalizedMemberCode) {
    throw new Error('A member code is required to update the referral code.');
  }
  return request(
    `/super-admin/member-registration/applications/approved/${encodeURIComponent(normalizedMemberCode)}/referral-code`,
    {
      method: 'PATCH',
      json: true,
      body: JSON.stringify({ referral_code: referralCode || null }),
    },
  );
}

function getSuperAdminApprovedRecordQuery({ branchCode = '', search = '', limit = 10, offset = 0 } = {}) {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (branchCode.trim()) query.set('branch_code', branchCode.trim());
  if (search.trim()) query.set('search', search.trim());
  return query.toString();
}

export function getSuperAdminApprovedSavingsApplications(filters = {}) {
  const query = getSuperAdminApprovedRecordQuery(filters);
  return request(`/super-admin/savings-account-applications/approved?${query}`);
}

export function getSuperAdminApprovedFdAccounts(filters = {}) {
  const query = getSuperAdminApprovedRecordQuery(filters);
  return request(`/super-admin/fd-accounts/approved?${query}`);
}

export function getSuperAdminApprovedShares(filters = {}) {
  const query = getSuperAdminApprovedRecordQuery(filters);
  return request(`/super-admin/shares/approved?${query}`);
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
