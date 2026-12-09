const FETCH_HANDLER_KEY = '__aurumfxAuthExpiryFetchHandlerInstalled';
const EXPIRED_MESSAGE = 'Token is expired please login again';
const AUTH_STORAGE_KEYS = [
  'access_token',
  'token',
  'staff_token',
  'member_token',
  'superadmin_token',
  'branch_token',
  'staff_user',
  'member_user',
  'superadmin_user',
  'branch_user',
  'branch_manager_user',
];

function getLoginPath() {
  const pathname = window.location.pathname;
  if (pathname.startsWith('/member/') || pathname === '/member' || pathname === '/member-login' || pathname === '/member/login') {
    return '/member-login';
  }
  if (pathname.startsWith('/super-admin/')) {
    return '/super-admin/login';
  }
  if (localStorage.getItem('member_token') || localStorage.getItem('member_user')) return '/member-login';
  if (localStorage.getItem('superadmin_token') || localStorage.getItem('superadmin_user')) return '/super-admin/login';
  return '/staff-login';
}

function requestHasAuthorization(input, init) {
  const headers = new Headers(input instanceof Request ? input.headers : undefined);
  if (init?.headers) {
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  }
  return headers.has('authorization');
}

function expireSession() {
  const loginPath = getLoginPath();
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  sessionStorage.setItem('auth_expired_message', EXPIRED_MESSAGE);
  window.location.replace(`${loginPath}?expired=true`);
}

export function installAuthExpiryHandler() {
  if (window[FETCH_HANDLER_KEY]) return;

  const originalFetch = window.fetch.bind(window);
  const monitoredFetch = async (input, init) => {
    const response = await originalFetch(input, init);
    if (response.status >= 400 && requestHasAuthorization(input, init)) {
      if (response.status === 401) {
        expireSession();
        return response;
      }

      const errorBody = await response.clone().text();
      const expiredTokenError = /(?:invalid|expired)[\s\S]{0,40}token|token[\s\S]{0,40}(?:invalid|expired)/i.test(errorBody);

      if (expiredTokenError) expireSession();
    }
    return response;
  };

  window.fetch = monitoredFetch;
  window[FETCH_HANDLER_KEY] = true;
}
