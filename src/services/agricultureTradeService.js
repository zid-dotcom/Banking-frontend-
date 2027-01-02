import { parseApiError } from './superadminApiService';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';

function getAgricultureAuthHeaders() {
  const token =
    localStorage.getItem('access_token') ||
    localStorage.getItem('superadmin_token') ||
    localStorage.getItem('staff_token') ||
    localStorage.getItem('token');

  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

function extractList(data, extraKeys = []) {
  if (Array.isArray(data)) return data;
  const keys = ['items', 'results', ...extraKeys, 'data'];
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

async function requestTrade(path, options = {}, fallbackError = 'Request failed') {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...getAgricultureAuthHeaders(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, fallbackError));
  }
  return data;
}

/**
 * POST /agriculture/trade/suppliers
 */
export function createSupplier(payload) {
  return requestTrade(
    '/agriculture/trade/suppliers',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create supplier.'
  );
}

/**
 * GET /agriculture/trade/suppliers
 */
export async function listSuppliers({ status = 'ACTIVE' } = {}) {
  const query = buildQuery({ status });
  const data = await requestTrade(
    `/agriculture/trade/suppliers${query}`,
    { method: 'GET' },
    'Failed to load suppliers.'
  );
  return extractList(data, ['suppliers']);
}

/**
 * POST /agriculture/trade/buyers
 */
export function createBuyer(payload) {
  return requestTrade(
    '/agriculture/trade/buyers',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create buyer.'
  );
}

/**
 * GET /agriculture/trade/buyers
 */
export async function listBuyers({ status = 'ACTIVE' } = {}) {
  const query = buildQuery({ status });
  const data = await requestTrade(
    `/agriculture/trade/buyers${query}`,
    { method: 'GET' },
    'Failed to load buyers.'
  );
  return extractList(data, ['buyers']);
}

/**
 * POST /agriculture/trade/procurements
 */
export function createProcurement(payload) {
  return requestTrade(
    '/agriculture/trade/procurements',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create procurement.'
  );
}

/**
 * GET /agriculture/trade/procurements
 */
export async function listProcurements({
  item_type = '',
  status = '',
  farmer_id = '',
  supplier_id = '',
  skip = 0,
  limit = 100,
} = {}) {
  const query = buildQuery({
    item_type,
    status,
    farmer_id,
    supplier_id,
    skip,
    limit,
  });
  const data = await requestTrade(
    `/agriculture/trade/procurements${query}`,
    { method: 'GET' },
    'Failed to load procurements.'
  );
  return extractList(data, ['procurements']);
}

/**
 * GET /agriculture/trade/procurements/{procurement_id}
 */
export function getProcurementDetail(procurementId) {
  return requestTrade(
    `/agriculture/trade/procurements/${encodeURIComponent(procurementId)}`,
    { method: 'GET' },
    'Failed to load procurement details.'
  );
}

/**
 * PATCH /agriculture/trade/procurements/{procurement_id}/status
 */
export function updateProcurementStatus(procurementId, payload) {
  return requestTrade(
    `/agriculture/trade/procurements/${encodeURIComponent(procurementId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    'Failed to update procurement status.'
  );
}

/**
 * GET /agriculture/trade/stock
 */
export async function listTradeStock({ item_type = '', item_id = '' } = {}) {
  const query = buildQuery({ item_type, item_id });
  const data = await requestTrade(
    `/agriculture/trade/stock${query}`,
    { method: 'GET' },
    'Failed to load stock.'
  );
  return extractList(data, ['stock', 'stocks']);
}

/**
 * GET /agriculture/trade/stock/{stock_id}/movements
 */
export async function getStockMovements(stockId) {
  const data = await requestTrade(
    `/agriculture/trade/stock/${encodeURIComponent(stockId)}/movements`,
    { method: 'GET' },
    'Failed to load stock movements.'
  );
  return extractList(data, ['movements']);
}

/**
 * POST /agriculture/trade/sales
 */
export function createSale(payload) {
  return requestTrade(
    '/agriculture/trade/sales',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Failed to create sale.'
  );
}

/**
 * GET /agriculture/trade/sales
 */
export async function listSales({
  item_type = '',
  status = '',
  farmer_id = '',
  buyer_id = '',
  skip = 0,
  limit = 100,
} = {}) {
  const query = buildQuery({
    item_type,
    status,
    farmer_id,
    buyer_id,
    skip,
    limit,
  });
  const data = await requestTrade(
    `/agriculture/trade/sales${query}`,
    { method: 'GET' },
    'Failed to load sales.'
  );
  return extractList(data, ['sales']);
}

/**
 * GET /agriculture/trade/sales/{sale_id}
 */
export function getSaleDetail(saleId) {
  return requestTrade(
    `/agriculture/trade/sales/${encodeURIComponent(saleId)}`,
    { method: 'GET' },
    'Failed to load sale details.'
  );
}

/**
 * PATCH /agriculture/trade/sales/{sale_id}/status
 */
export function updateSaleStatus(saleId, payload) {
  return requestTrade(
    `/agriculture/trade/sales/${encodeURIComponent(saleId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    'Failed to update sale status.'
  );
}

/**
 * Optional lookup helper: GET /agriculture/harvests
 */
export async function listTradeHarvests({ status = '', skip = 0, limit = 100 } = {}) {
  const query = buildQuery({ status, skip, limit });
  const data = await requestTrade(
    `/agriculture/harvests${query}`,
    { method: 'GET' },
    'Failed to load harvests.'
  );
  return extractList(data, ['harvests']);
}
