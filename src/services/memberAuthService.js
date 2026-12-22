import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

async function requestMemberAuth(path, { method = 'GET', body, authenticated = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated) {
    const token = localStorage.getItem('member_token')
      || localStorage.getItem('access_token')
      || localStorage.getItem('token');
    if (!token) throw new Error('Sign in to your member account to continue.');
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Member account request failed.'));
  }

  return data;
}

export async function issueMemberActivationCode(memberCode) {
  const response = await fetch(`${API_BASE_URL}/member-auth/activation-code`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ member_code: memberCode.trim() }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to issue a member activation code.'));
  }

  return data;
}

export async function issueMemberPasswordResetCode(memberCode) {
  const response = await fetch(`${API_BASE_URL}/member-auth/password-reset-code`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ member_code: memberCode.trim() }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to issue a member password reset code.'));
  }

  return data;
}

export function setMemberPassword({ memberCode, activationCode, password, confirmPassword }) {
  return requestMemberAuth('/member-auth/set-password', {
    method: 'POST',
    body: {
      member_code: memberCode.trim(),
      activation_code: activationCode.trim(),
      password,
      confirm_password: confirmPassword,
    },
  });
}

export function resetMemberPassword({ memberCode, resetCode, newPassword, confirmPassword }) {
  return requestMemberAuth('/member-auth/reset-password', {
    method: 'POST',
    body: {
      member_code: memberCode.trim(),
      reset_code: resetCode.trim(),
      password: newPassword,
      confirm_password: confirmPassword,
    },
  });
}

export async function loginMember({ memberCode, password }) {
  const response = await requestMemberAuth('/member-auth/login', {
    method: 'POST',
    body: { member_code: memberCode.trim(), password },
  });
  const payload = response?.data && typeof response.data === 'object' ? response.data : response;
  const accessToken = payload?.access_token || payload?.token || response?.access_token;
  if (typeof accessToken !== 'string' || !accessToken.trim()) {
    throw new Error('Member login succeeded without returning an access token.');
  }

  const member = payload?.member || payload?.user || response?.member || response?.user;
  const profile = {
    ...(response && typeof response === 'object' && !Array.isArray(response) ? response : {}),
    ...(payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}),
    ...(member && typeof member === 'object' && !Array.isArray(member) ? member : {}),
  };
  delete profile.data;
  delete profile.access_token;
  delete profile.accessToken;
  delete profile.refresh_token;
  delete profile.token;
  delete profile.token_type;
  delete profile.member;
  delete profile.user;
  localStorage.setItem('member_token', accessToken);
  localStorage.setItem('access_token', accessToken);
  localStorage.setItem('token', accessToken);
  localStorage.removeItem('member_user');
  if (Object.keys(profile).length > 0) {
    localStorage.setItem('member_user', JSON.stringify(profile));
  }

  return response;
}

export async function getMemberAuthMe() {
  const response = await requestMemberAuth('/member-auth/me', { authenticated: true });
  const topLevel = response && typeof response === 'object' && !Array.isArray(response) ? response : {};
  const nested = topLevel.data && typeof topLevel.data === 'object' && !Array.isArray(topLevel.data)
    ? topLevel.data
    : {};
  const member = topLevel.member
    || topLevel.user
    || nested.member
    || nested.user
    || (Object.keys(nested).length ? nested : topLevel);
  const profile = { ...topLevel, ...nested, ...(member && typeof member === 'object' ? member : {}) };
  delete profile.data;
  delete profile.member;
  delete profile.user;
  localStorage.setItem('member_user', JSON.stringify(profile));
  return profile;
}

export function getMemberAuthSavingsAccounts() {
  return requestMemberAuth('/member-auth/me/savings-accounts', { authenticated: true });
}

export function getMemberAuthShares() {
  return requestMemberAuth('/member-auth/me/shares', { authenticated: true });
}

export function getMemberAuthInvestments() {
  return requestMemberAuth('/member-auth/me/investments', { authenticated: true });
}

export function getMemberAuthFixedDeposits() {
  return requestMemberAuth('/member-auth/me/fixed-deposit-accounts', { authenticated: true });
}
