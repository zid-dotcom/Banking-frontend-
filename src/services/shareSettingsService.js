import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
const SHARE_SETTINGS_PATH = '/admin/share-settings/';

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
    throw new Error(parseApiError(data, response.status, 'Share settings request failed.'));
  }

  return data;
}

export async function getShareSettings() {
  const settings = await request(SHARE_SETTINGS_PATH);
  if (!Array.isArray(settings)) {
    throw new Error('The share settings response is not a valid list.');
  }
  return settings;
}

export async function getActiveShareSetting() {
  const response = await fetch(`${API_BASE_URL}${SHARE_SETTINGS_PATH}active`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load the active share setting.'));
  }
  return data;
}

export function getShareSetting(settingId) {
  return request(`${SHARE_SETTINGS_PATH}${encodeURIComponent(settingId)}`);
}

export function createShareSetting(shareAmount) {
  return request(SHARE_SETTINGS_PATH, {
    method: 'POST',
    body: { share_amount: shareAmount },
  });
}

export function updateShareSetting(settingId, shareAmount) {
  return request(`${SHARE_SETTINGS_PATH}${encodeURIComponent(settingId)}`, {
    method: 'PUT',
    body: { share_amount: shareAmount },
  });
}

export function deleteShareSetting(settingId) {
  return request(`${SHARE_SETTINGS_PATH}${encodeURIComponent(settingId)}`, {
    method: 'DELETE',
  });
}
