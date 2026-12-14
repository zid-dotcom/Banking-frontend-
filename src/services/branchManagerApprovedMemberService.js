import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://banking-backend-qdoh.onrender.com';

async function request(path) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load approved member data.'));
  }

  return data;
}

export function getBranchManagerApprovedMembers({ limit = 10, offset = 0 } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return request(`/branch-manager/members/approved?${query.toString()}`);
}

function getApprovedMemberPath(memberId, section) {
  const normalizedMemberId = String(memberId ?? '').trim();
  if (!normalizedMemberId) {
    throw new Error('The approved member record is missing its member ID.');
  }
  return `/branch-manager/members/approved/${encodeURIComponent(normalizedMemberId)}/${section}`;
}

export function getBranchManagerApprovedMemberProfile(memberId) {
  return request(getApprovedMemberPath(memberId, 'profile'));
}

export function getBranchManagerApprovedMemberSavingsAccounts(memberId) {
  return request(getApprovedMemberPath(memberId, 'savings-accounts'));
}

export function getBranchManagerApprovedMemberShares(memberId) {
  return request(getApprovedMemberPath(memberId, 'shares'));
}

export function getBranchManagerApprovedMemberInvestments(memberId) {
  return request(getApprovedMemberPath(memberId, 'investments'));
}

export function getDistrictAccountantApprovedMembers({ branchCode, limit = 50, offset = 0 } = {}) {
  const normalizedBranchCode = String(branchCode || '').trim();
  if (!normalizedBranchCode) {
    throw new Error('Select a branch to load its approved members.');
  }
  const query = new URLSearchParams({
    branch_code: normalizedBranchCode,
    limit: String(limit),
    offset: String(offset),
  });
  return request(`/district-accountant/members/approved?${query.toString()}`);
}

function getDistrictApprovedMemberPath(memberId, section) {
  const normalizedMemberId = String(memberId ?? '').trim();
  if (!normalizedMemberId) {
    throw new Error('The approved member record is missing its member ID.');
  }
  return `/district-accountant/members/approved/${encodeURIComponent(normalizedMemberId)}/${section}`;
}

export function getDistrictAccountantApprovedMemberProfile(memberId) {
  return request(getDistrictApprovedMemberPath(memberId, 'profile'));
}

export function getDistrictAccountantApprovedMemberSavingsAccounts(memberId) {
  return request(getDistrictApprovedMemberPath(memberId, 'savings-accounts'));
}

export function getDistrictAccountantApprovedMemberShares(memberId) {
  return request(getDistrictApprovedMemberPath(memberId, 'shares'));
}

export function getDistrictAccountantApprovedMemberInvestments(memberId) {
  return request(getDistrictApprovedMemberPath(memberId, 'investments'));
}
