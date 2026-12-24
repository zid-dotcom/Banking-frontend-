// Super Admin API Service
// Binds live backend APIs for Authentication, Central Dashboard, Offices, Roles, Employees, and Users.

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

export function getAuthHeaders() {
  const token =
    localStorage.getItem('access_token') ||
    localStorage.getItem('superadmin_token') ||
    localStorage.getItem('token');

  return {
    'Accept': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
}

export function parseApiError(errBody, status, fallbackMessage = 'Operation failed') {
  if (typeof errBody === 'string') return errBody;
  if (errBody?.detail) {
    if (typeof errBody.detail === 'string') return errBody.detail;
    if (Array.isArray(errBody.detail)) {
      return errBody.detail.map((e) => e.msg || e.message || JSON.stringify(e)).join(', ');
    }
    return JSON.stringify(errBody.detail);
  }
  if (errBody?.message) return errBody.message;
  return fallbackMessage;
}

/* =====================================================================
   1. AUTHENTICATION APIs
   ===================================================================== */

/**
 * Login and get JWT token
 * Endpoint: POST /auth/login
 * Request type: application/x-www-form-urlencoded
 */
export async function login({ username, password, grant_type = 'password', scope = '', client_id = null, client_secret = null }) {
  const params = new URLSearchParams();
  if (grant_type) params.append('grant_type', grant_type);
  params.append('username', (username || '').trim());
  params.append('password', password || '');
  if (scope) params.append('scope', scope);
  if (client_id) params.append('client_id', client_id);
  if (client_secret) params.append('client_secret', client_secret);

  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json',
    },
    body: params.toString(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Invalid username or password');
    throw new Error(errorMsg);
  }

  return data; // { access_token: string, token_type: string }
}

/**
 * Get current user information
 * Endpoint: GET /auth/me
 */
export async function getMe() {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch user profile');
    throw new Error(errorMsg);
  }

  return data; // { username, full_name, role_code, role_name, office_code, office_name }
}

/* =====================================================================
   2. CENTRAL DASHBOARD API
   ===================================================================== */

/**
 * Get central office overview
 * Endpoint: GET /central/dashboard
 */
export async function getCentralDashboard() {
  const response = await fetch(`${API_BASE_URL}/central/dashboard`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch central dashboard data');
    throw new Error(errorMsg);
  }

  return data;
}

/* =====================================================================
   3. OFFICES APIs (/superadmin/offices)
   ===================================================================== */

/**
 * List offices, optionally filtered by type or parent
 * Endpoint: GET /superadmin/offices?office_type=...&parent_code=...
 */
export async function getOffices({ office_type, parent_code } = {}) {
  const query = new URLSearchParams();
  if (office_type) query.append('office_type', office_type);
  if (parent_code) query.append('parent_code', parent_code);
  const queryString = query.toString();
  const url = `${API_BASE_URL}/superadmin/offices${queryString ? `?${queryString}` : ''}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch offices');
    throw new Error(errorMsg);
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Create an office
 * Endpoint: POST /superadmin/offices
 */
export async function createOffice({ name, office_type, parent_code = null }) {
  const body = {
    name: (name || '').trim(),
    office_type,
    parent_code: parent_code && parent_code.trim() ? parent_code.trim() : null,
  };

  const response = await fetch(`${API_BASE_URL}/superadmin/offices`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to create office');
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Correct an office name
 * Endpoint: PATCH /superadmin/offices/{office_code}
 */
export async function updateOfficeName(officeCode, { name }) {
  const body = { name: (name || '').trim() };

  const response = await fetch(`${API_BASE_URL}/superadmin/offices/${encodeURIComponent(officeCode)}`, {
    method: 'PATCH',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to update office name');
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Soft-delete an office
 * Endpoint: DELETE /superadmin/offices/{office_code}
 */
export async function deleteOffice(officeCode) {
  const response = await fetch(`${API_BASE_URL}/superadmin/offices/${encodeURIComponent(officeCode)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to delete office');
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Activate or deactivate an office
 * Endpoint: PATCH /superadmin/offices/{office_code}/status
 */
export async function updateOfficeStatus(officeCode, { status }) {
  const body = { status };

  const response = await fetch(`${API_BASE_URL}/superadmin/offices/${encodeURIComponent(officeCode)}/status`, {
    method: 'PATCH',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to update office status');
    throw new Error(errorMsg);
  }

  return data;
}

/* =====================================================================
   7. FINANCE COST-CENTRE APIs (/finance/cost-centres)
   ===================================================================== */

export async function getCostCentres() {
  const response = await fetch(`${API_BASE_URL}/finance/cost-centres`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to fetch cost centres'));
  }
  return Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
}

export async function getBranchBankBalance(branchCode, { from_date, to_date, limit, offset } = {}) {
  const normalizedBranchCode = String(branchCode ?? '').trim();
  if (!normalizedBranchCode || normalizedBranchCode.length > 30) {
    throw new Error('A valid branch code is required to fetch the bank balance.');
  }

  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  const queryString = query.toString();

  const response = await fetch(
    `${API_BASE_URL}/super-admin/branches/${encodeURIComponent(normalizedBranchCode)}/bank-balance${queryString ? `?${queryString}` : ''}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to fetch branch bank balance.'));
  }
  return data;
}

export async function createBranchBankCredit(branchCode, { amount, note } = {}) {
  const normalizedBranchCode = String(branchCode ?? '').trim();
  if (!normalizedBranchCode || normalizedBranchCode.length > 30) {
    throw new Error('A valid branch code is required to add a bank credit.');
  }

  const body = {
    amount,
    ...(note === undefined ? {} : { note }),
  };
  const response = await fetch(
    `${API_BASE_URL}/super-admin/branches/${encodeURIComponent(normalizedBranchCode)}/bank-balance/credits`,
    {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to add branch bank credit.'));
  }
  return data;
}

export async function createCostCentre({ code = null, name }) {
  const body = {
    ...(code?.trim() ? { code: code.trim() } : {}),
    name: (name || '').trim(),
  };
  const response = await fetch(`${API_BASE_URL}/finance/cost-centres`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to create cost centre'));
  }
  return data;
}

export async function assignCostCentre(costCentreCode, { branch_office_code, office_code, branch_code = null }) {
  const body = {
    branch_office_code: (branch_office_code || office_code || branch_code || '').trim(),
  };
  const response = await fetch(`${API_BASE_URL}/finance/cost-centres/${encodeURIComponent(costCentreCode)}/assign`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to assign cost centre'));
  }
  return data;
}

export async function correctCostCentreBranch(costCentreCode, { branch_office_code, office_code, branch_code = null }) {
  const body = {
    branch_office_code: (branch_office_code || office_code || branch_code || '').trim(),
  };
  const response = await fetch(`${API_BASE_URL}/finance/cost-centres/${encodeURIComponent(costCentreCode)}/branch`, {
    method: 'PATCH',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Failed to correct cost centre branch'));
  }
  return data;
}

/* =====================================================================
   4. ROLES APIs (/superadmin/roles)
   ===================================================================== */

/**
 * List all roles
 * Endpoint: GET /superadmin/roles
 */
export async function getRoles() {
  const response = await fetch(`${API_BASE_URL}/superadmin/roles`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch roles');
    throw new Error(errorMsg);
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Create a role
 * Endpoint: POST /superadmin/roles
 */
export async function createRole({ name }) {
  const body = { name: (name || '').trim() };

  const response = await fetch(`${API_BASE_URL}/superadmin/roles`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to create role');
    throw new Error(errorMsg);
  }

  return data;
}

/* =====================================================================
   5. EMPLOYEES APIs (/superadmin/employees)
   ===================================================================== */

/**
 * List all employee records
 * Endpoint: GET /superadmin/employees
 */
export async function getEmployees() {
  const response = await fetch(`${API_BASE_URL}/superadmin/employees`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch employees');
    throw new Error(errorMsg);
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Add employee record and login (office-based employee code)
 * Endpoint: POST /superadmin/employees
 */
export async function createEmployee({
  full_name,
  role_code,
  office_code,
  phone = null,
  email = null,
  address = null,
  aadhaar_number = null,
  joining_date = null,
  password = null,
}) {
  const body = {
    full_name: (full_name || '').trim(),
    role_code,
    office_code,
    phone: phone ? phone.trim() : null,
    email: email ? email.trim() : null,
    address: address ? address.trim() : null,
    aadhaar_number: aadhaar_number ? aadhaar_number.trim() : null,
    joining_date: joining_date || null,
    password: password || '',
  };

  const response = await fetch(`${API_BASE_URL}/superadmin/employees`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to create employee');
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Edit an employee record
 * Endpoint: PATCH /superadmin/employees/{employee_code}
 */
export async function updateEmployee(
  employeeCode,
  {
    full_name = null,
    role_code = null,
    office_code = null,
    phone = null,
    email = null,
    address = null,
    aadhaar_number = null,
    joining_date = null,
  }
) {
  const body = {
    full_name: full_name ? full_name.trim() : null,
    role_code: role_code || null,
    office_code: office_code || null,
    phone: phone ? phone.trim() : null,
    email: email ? email.trim() : null,
    address: address ? address.trim() : null,
    aadhaar_number: aadhaar_number ? aadhaar_number.trim() : null,
    joining_date: joining_date || null,
  };

  const response = await fetch(`${API_BASE_URL}/superadmin/employees/${encodeURIComponent(employeeCode)}`, {
    method: 'PATCH',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to update employee');
    throw new Error(errorMsg);
  }

  return data;
}

/* =====================================================================
   6. USERS APIs (/superadmin/users)
   ===================================================================== */

/**
 * List all user logins
 * Endpoint: GET /superadmin/users
 */
export async function getUsers() {
  const response = await fetch(`${API_BASE_URL}/superadmin/users`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to fetch users');
    throw new Error(errorMsg);
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Create user login (any role except SUPER_ADMIN)
 * Endpoint: POST /superadmin/users
 */
export async function createUser({ username, password, full_name, role_code, office_code }) {
  const body = {
    username: (username || '').trim(),
    password: password || '',
    full_name: (full_name || '').trim(),
    role_code,
    office_code,
  };

  const response = await fetch(`${API_BASE_URL}/superadmin/users`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = parseApiError(data, response.status, 'Failed to create user login');
    throw new Error(errorMsg);
  }

  return data;
}
