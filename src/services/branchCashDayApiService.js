import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

async function request(path, { method = 'GET', body } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...getAuthHeaders(),
      ...(body === undefined || isFormData ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: isFormData ? body : JSON.stringify(body) }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Branch cash day request failed.'));
  }
  return data;
}

function getCashDayIdPath(rolePath, cashDayId, suffix = '') {
  const normalizedId = String(cashDayId ?? '').trim();
  if (!/^\d+$/.test(normalizedId) || Number(normalizedId) <= 0) {
    throw new Error('A valid cash day ID is required.');
  }
  return `/${rolePath}/branch-cash-days/${encodeURIComponent(normalizedId)}${suffix}`;
}

export function submitAccountantBranchOpening(payload) {
  return request('/accountant/branch-cash-days/opening', { method: 'POST', body: payload });
}

export function correctAccountantBranchOpening(cashDayId, payload) {
  return request(getCashDayIdPath('accountant', cashDayId, '/opening'), { method: 'PATCH', body: payload });
}

export function submitAccountantAdditionalOpeningCash(cashDayId, payload) {
  return request(getCashDayIdPath('accountant', cashDayId, '/additional-openings'), {
    method: 'POST',
    body: payload,
  });
}

export function markAccountantBranchHoliday(payload) {
  return request('/accountant/branch-cash-days/holiday', { method: 'POST', body: payload });
}

export function getAccountantTodayBranchCashDays() {
  return request('/accountant/branch-cash-days/today');
}

export function getAccountantBranchBankBalance({ limit, offset, from_date, to_date } = {}) {
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  const queryString = query.toString();
  return request(`/accountant/branch-bank-balance${queryString ? `?${queryString}` : ''}`);
}

export function submitAccountantBranchBankOutflow(payload) {
  return request('/accountant/branch-bank-balance/outflows', { method: 'POST', body: payload });
}

export function getAccountantMemberRegistrationBankDetails() {
  return request('/accountant/member-registration/bank-details');
}

export function getBranchBankOutflowPaymentProof(endpointOrId) {
  const raw = String(endpointOrId ?? '').trim();
  if (!raw) {
    throw new Error('A valid outflow ID or payment proof endpoint is required.');
  }
  const path = raw.startsWith('/')
    ? raw
    : `/branch-bank-balance/outflows/${encodeURIComponent(raw)}/payment-proof`;
  return request(path);
}

export function getAccountantBranchHolidays({ from_date, to_date, limit, offset } = {}) {
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  const queryString = query.toString();
  return request(`/accountant/branch-cash-days/holidays${queryString ? `?${queryString}` : ''}`);
}

export function getCashierBranchHolidays() {
  return request('/cashier/branch-cash-days/holidays');
}

export function getBranchManagerBranchHolidays() {
  return request('/branch-manager/branch-cash-days/holidays');
}

function getBranchCashDayReport(rolePath, {
  from_date,
  to_date,
  limit,
  offset,
  bank_transaction_limit,
  bank_transaction_offset,
} = {}) {
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  if (bank_transaction_limit !== undefined && bank_transaction_limit !== null && bank_transaction_limit !== '') {
    query.set('bank_transaction_limit', String(bank_transaction_limit));
  }
  if (bank_transaction_offset !== undefined && bank_transaction_offset !== null && bank_transaction_offset !== '') {
    query.set('bank_transaction_offset', String(bank_transaction_offset));
  }
  const queryString = query.toString();
  return request(`/${rolePath}/branch-cash-days/report${queryString ? `?${queryString}` : ''}`);
}

function requestSuperAdminBranchCashDayReport(branchCode, params) {
  const normalizedBranchCode = String(branchCode || '').trim();
  if (!normalizedBranchCode) throw new Error('A branch code is required.');
  const {
    from_date,
    to_date,
    limit,
    offset,
    bank_transaction_limit,
    bank_transaction_offset,
  } = params || {};
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  if (bank_transaction_limit !== undefined && bank_transaction_limit !== null && bank_transaction_limit !== '') {
    query.set('bank_transaction_limit', String(bank_transaction_limit));
  }
  if (bank_transaction_offset !== undefined && bank_transaction_offset !== null && bank_transaction_offset !== '') {
    query.set('bank_transaction_offset', String(bank_transaction_offset));
  }
  const queryString = query.toString();
  return request(
    `/super-admin/branches/${encodeURIComponent(normalizedBranchCode)}/cash-days/report${queryString ? `?${queryString}` : ''}`,
  );
}

export function getCashierBranchCashDayReport(params) {
  return getBranchCashDayReport('cashier', params);
}

export function getAccountantBranchCashDayReport(params) {
  return getBranchCashDayReport('accountant', params);
}

export function getBranchManagerBranchCashDayReport(params) {
  return getBranchCashDayReport('branch-manager', params);
}

export function getSuperAdminBranchCashDayReport(branchCode, params) {
  return requestSuperAdminBranchCashDayReport(branchCode, params);
}

function getBranchCashDaySummary(rolePath, {
  from_date,
  to_date,
  super_admin_credit_limit,
  super_admin_credit_offset,
  bank_outflow_limit,
  bank_outflow_offset,
} = {}) {
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (super_admin_credit_limit !== undefined && super_admin_credit_limit !== null && super_admin_credit_limit !== '') {
    query.set('super_admin_credit_limit', String(super_admin_credit_limit));
  }
  if (super_admin_credit_offset !== undefined && super_admin_credit_offset !== null && super_admin_credit_offset !== '') {
    query.set('super_admin_credit_offset', String(super_admin_credit_offset));
  }
  if (bank_outflow_limit !== undefined && bank_outflow_limit !== null && bank_outflow_limit !== '') {
    query.set('bank_outflow_limit', String(bank_outflow_limit));
  }
  if (bank_outflow_offset !== undefined && bank_outflow_offset !== null && bank_outflow_offset !== '') {
    query.set('bank_outflow_offset', String(bank_outflow_offset));
  }
  const queryString = query.toString();
  return request(`/${rolePath}/branch-cash-days/summary${queryString ? `?${queryString}` : ''}`);
}

function requestSuperAdminBranchCashDaySummary(branchCode, params) {
  const normalizedBranchCode = String(branchCode || '').trim();
  if (!normalizedBranchCode) throw new Error('A branch code is required.');
  const {
    from_date,
    to_date,
    super_admin_credit_limit,
    super_admin_credit_offset,
    bank_outflow_limit,
    bank_outflow_offset,
  } = params || {};
  const query = new URLSearchParams();
  if (from_date) query.set('from_date', from_date);
  if (to_date) query.set('to_date', to_date);
  if (super_admin_credit_limit !== undefined && super_admin_credit_limit !== null && super_admin_credit_limit !== '') {
    query.set('super_admin_credit_limit', String(super_admin_credit_limit));
  }
  if (super_admin_credit_offset !== undefined && super_admin_credit_offset !== null && super_admin_credit_offset !== '') {
    query.set('super_admin_credit_offset', String(super_admin_credit_offset));
  }
  if (bank_outflow_limit !== undefined && bank_outflow_limit !== null && bank_outflow_limit !== '') {
    query.set('bank_outflow_limit', String(bank_outflow_limit));
  }
  if (bank_outflow_offset !== undefined && bank_outflow_offset !== null && bank_outflow_offset !== '') {
    query.set('bank_outflow_offset', String(bank_outflow_offset));
  }
  const queryString = query.toString();
  return request(
    `/super-admin/branches/${encodeURIComponent(normalizedBranchCode)}/cash-days/summary${queryString ? `?${queryString}` : ''}`,
  );
}

export function getAccountantBranchCashDaySummary(params) {
  return getBranchCashDaySummary('accountant', params);
}

export function getBranchManagerBranchCashDaySummary(params) {
  return getBranchCashDaySummary('branch-manager', params);
}

export function getSuperAdminBranchCashDaySummary(branchCode, params) {
  return requestSuperAdminBranchCashDaySummary(branchCode, params);
}

export function getBranchManagerBranchBankBalance() {
  return request('/branch-manager/branch-bank-balance');
}

export function getBranchManagerBranchBankOutflows({ status, limit, offset } = {}) {
  const query = new URLSearchParams();
  if (status) query.set('status', status);
  if (limit !== undefined && limit !== null && limit !== '') query.set('limit', String(limit));
  if (offset !== undefined && offset !== null && offset !== '') query.set('offset', String(offset));
  const queryString = query.toString();
  return request(`/branch-manager/branch-bank-balance/outflows${queryString ? `?${queryString}` : ''}`);
}

export function decideBranchManagerBranchBankOutflow(outflowId, payload) {
  const normalizedId = String(outflowId ?? '').trim();
  if (!/^\d+$/.test(normalizedId) || Number(normalizedId) <= 0) {
    throw new Error('A valid outflow ID is required.');
  }
  return request(`/branch-manager/branch-bank-balance/outflows/${encodeURIComponent(normalizedId)}/decision`, {
    method: 'PATCH',
    body: payload,
  });
}

export function getAccountantPendingBranchClosings() {
  return request('/accountant/branch-cash-days/pending-closing');
}

export function getAccountantBranchCashDay(cashDayId) {
  return request(getCashDayIdPath('accountant', cashDayId));
}

export function decideAccountantBranchClosing(cashDayId, payload) {
  return request(getCashDayIdPath('accountant', cashDayId, '/closing-decision'), { method: 'PATCH', body: payload });
}

export function getCashierPendingBranchOpenings() {
  return request('/cashier/branch-cash-days/pending-opening');
}

export function getCashierPendingAdditionalOpenings() {
  return request('/cashier/branch-cash-days/additional-openings/pending');
}

export function decideCashierBranchOpening(cashDayId, payload) {
  return request(getCashDayIdPath('cashier', cashDayId, '/opening-decision'), { method: 'PATCH', body: payload });
}

export function decideCashierAdditionalOpening(cashDayId, allocationId, payload) {
  const normalizedAllocationId = String(allocationId ?? '').trim();
  if (!/^\d+$/.test(normalizedAllocationId) || Number(normalizedAllocationId) <= 0) {
    throw new Error('A valid additional opening allocation ID is required.');
  }
  const path = getCashDayIdPath(
    'cashier',
    cashDayId,
    `/additional-openings/${encodeURIComponent(normalizedAllocationId)}/decision`,
  );
  return request(path, { method: 'PATCH', body: payload });
}

export function getCashierCurrentBranchCashDay() {
  return request('/cashier/branch-cash-days/current');
}

export function createCashierBranchCollection(cashDayId, payload) {
  return request(getCashDayIdPath('cashier', cashDayId, '/transactions'), { method: 'POST', body: payload });
}

export function lookupCashierSavingsAccount(accountNumber) {
  const normalizedAccountNumber = String(accountNumber ?? '').trim();
  if (!normalizedAccountNumber || normalizedAccountNumber.length > 16) {
    throw new Error('A savings account number must contain between 1 and 16 characters.');
  }
  return request(`/cashier/savings-accounts/${encodeURIComponent(normalizedAccountNumber)}/lookup`);
}

export function createCashierSavingsTransaction(cashDayId, payload) {
  return request(getCashDayIdPath('cashier', cashDayId, '/savings-transactions'), {
    method: 'POST',
    body: payload,
  });
}

export function getCashierPendingBranchCollections(cashDayId) {
  return request(getCashDayIdPath('cashier', cashDayId, '/transactions/pending'));
}

export function decideCashierBranchCollection(cashDayId, transactionId, payload) {
  const normalizedTransactionId = String(transactionId ?? '').trim();
  if (!/^\d+$/.test(normalizedTransactionId) || Number(normalizedTransactionId) <= 0) {
    throw new Error('A valid transaction ID is required.');
  }
  const path = getCashDayIdPath(
    'cashier',
    cashDayId,
    `/transactions/${encodeURIComponent(normalizedTransactionId)}`,
  );
  return request(path, { method: 'PATCH', body: payload });
}

export function submitCashierBranchClosing(cashDayId, payload) {
  return request(getCashDayIdPath('cashier', cashDayId, '/closing'), { method: 'POST', body: payload });
}
