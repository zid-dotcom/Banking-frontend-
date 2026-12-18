// IT Admin & HR Head API Service
// Binds live FastAPI backend endpoints for /itadmin/* and /hr/* roles,
// reusing auth helpers from superadminApiService.

import {
  getAuthHeaders,
  parseApiError,
  login,
  getMe,
} from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

export { login, getMe };

async function requestJson(path, options = {}, fallbackError = 'Request failed') {
  const { method = 'GET', body } = options;
  const headers = {
    ...getAuthHeaders(),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, fallbackError));
  }
  return data;
}

/* =====================================================================
   IT ADMIN APIs (/itadmin/...) - Allowed roles: IT_ADMIN, SUPER_ADMIN
   ===================================================================== */

/**
 * List active employees who do not have a login
 * Endpoint: GET /itadmin/employees/pending-login
 */
export async function getItAdminPendingLogins() {
  const data = await requestJson(
    '/itadmin/employees/pending-login',
    { method: 'GET' },
    'Failed to fetch employees pending login'
  );
  return Array.isArray(data) ? data : [];
}

/**
 * Create a login from an employee record
 * Endpoint: POST /itadmin/users/from-employee
 */
export async function createItAdminUserFromEmployee({ employee_code, username, password }) {
  return requestJson(
    '/itadmin/users/from-employee',
    {
      method: 'POST',
      body: {
        employee_code: (employee_code || '').trim(),
        username: (username || '').trim(),
        password: password || '',
      },
    },
    'Failed to create login from employee record'
  );
}

/**
 * List all user logins
 * Endpoint: GET /itadmin/users
 */
export async function getItAdminUsers() {
  const data = await requestJson(
    '/itadmin/users',
    { method: 'GET' },
    'Failed to fetch user logins'
  );
  return Array.isArray(data) ? data : [];
}

/**
 * Create user login (not IT_ADMIN, not SUPER_ADMIN)
 * Endpoint: POST /itadmin/users
 */
export async function createItAdminUser({ username, password, full_name, role_code, office_code }) {
  return requestJson(
    '/itadmin/users',
    {
      method: 'POST',
      body: {
        username: (username || '').trim(),
        password: password || '',
        full_name: (full_name || '').trim(),
        role_code: (role_code || '').trim(),
        office_code: (office_code || '').trim(),
      },
    },
    'Failed to create user login'
  );
}

/* =====================================================================
   HR HEAD APIs (/hr/...) - Allowed roles: HR_HEAD, SUPER_ADMIN
   ===================================================================== */

/**
 * List designations (roles) for the employee form dropdown
 * Endpoint: GET /hr/designations
 */
export async function getHrDesignations() {
  const data = await requestJson(
    '/hr/designations',
    { method: 'GET' },
    'Failed to fetch designations'
  );
  return Array.isArray(data) ? data : [];
}

/**
 * List active offices for employee assignment
 * Endpoint: GET /hr/offices
 */
export async function getHrOffices() {
  const data = await requestJson(
    '/hr/offices',
    { method: 'GET' },
    'Failed to fetch active offices'
  );
  return Array.isArray(data) ? data : [];
}

/**
 * List all employees
 * Endpoint: GET /hr/employees
 */
export async function getHrEmployees() {
  const data = await requestJson(
    '/hr/employees',
    { method: 'GET' },
    'Failed to fetch employees'
  );
  return Array.isArray(data) ? data : [];
}

/**
 * Add employee record (office-based employee code)
 * Endpoint: POST /hr/employees
 */
export async function createHrEmployee({
  full_name,
  role_code,
  office_code,
  phone = null,
  email = null,
  joining_date = null,
}) {
  return requestJson(
    '/hr/employees',
    {
      method: 'POST',
      body: {
        full_name: (full_name || '').trim(),
        role_code,
        office_code,
        phone: phone ? phone.trim() : null,
        email: email ? email.trim() : null,
        joining_date: joining_date || null,
      },
    },
    'Failed to create employee record'
  );
}

/**
 * Edit an employee record
 * Endpoint: PATCH /hr/employees/{employee_code}
 */
export async function updateHrEmployee(
  employeeCode,
  { full_name = null, role_code = null, office_code = null, phone = null, email = null, joining_date = null }
) {
  return requestJson(
    `/hr/employees/${encodeURIComponent(employeeCode)}`,
    {
      method: 'PATCH',
      body: {
        full_name: full_name ? full_name.trim() : null,
        role_code: role_code || null,
        office_code: office_code || null,
        phone: phone ? phone.trim() : null,
        email: email ? email.trim() : null,
        joining_date: joining_date || null,
      },
    },
    'Failed to update employee record'
  );
}

/**
 * Soft-delete an employee
 * Endpoint: DELETE /hr/employees/{employee_code}
 */
export async function deleteHrEmployee(employeeCode) {
  return requestJson(
    `/hr/employees/${encodeURIComponent(employeeCode)}`,
    { method: 'DELETE' },
    'Failed to delete employee record'
  );
}

/**
 * Activate or deactivate an employee
 * Endpoint: PATCH /hr/employees/{employee_code}/status
 */
export async function updateHrEmployeeStatus(employeeCode, { status }) {
  return requestJson(
    `/hr/employees/${encodeURIComponent(employeeCode)}/status`,
    {
      method: 'PATCH',
      body: { status },
    },
    'Failed to update employee status'
  );
}
