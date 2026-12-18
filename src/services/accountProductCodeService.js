import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://bankingbackend-production-58c88825.up.railway.app';
const ACCOUNT_PRODUCT_CODES_PATH = '/superadmin/account-product-codes';
const ACCOUNT_PRODUCT_TYPES_PATH = '/superadmin/account-product-types';

async function request(path, {
  method = 'GET',
  body,
  fallbackMessage = 'Unable to process account product types and codes.',
} = {}) {
  const headers = getAuthHeaders();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, fallbackMessage));
  }
  return data;
}

export async function getAccountProductCodes() {
  const data = await request(ACCOUNT_PRODUCT_CODES_PATH, {
    fallbackMessage: 'Unable to load account product codes.',
  });
  if (!Array.isArray(data)) {
    throw new Error('The account product codes response is not a valid list.');
  }

  return data;
}

export async function getAccountProductTypes() {
  const response = await request(ACCOUNT_PRODUCT_TYPES_PATH, {
    fallbackMessage: 'Unable to load account product types.',
  });
  const data = response?.data ?? response;
  const productTypes = Array.isArray(data)
    ? data
    : data?.product_types || data?.items || data?.results;
  if (!Array.isArray(productTypes)) {
    throw new Error('The account product types response is not a valid list.');
  }
  if (productTypes.some((product) => (
    !product
    || typeof product.product_type !== 'string'
    || !product.product_type.trim()
    || typeof product.display_name !== 'string'
    || !product.display_name.trim()
  ))) {
    throw new Error('The account product types response contains an invalid product type.');
  }
  return productTypes;
}

export async function createAccountProductType({ displayName }) {
  const response = await request(ACCOUNT_PRODUCT_TYPES_PATH, {
    method: 'POST',
    fallbackMessage: 'Unable to create the account product type.',
    body: {
      display_name: displayName,
    },
  });
  const data = response?.data ?? response;
  return data;
}

export async function createAccountProductCode({ productType, bankCode }) {
  const data = await request(ACCOUNT_PRODUCT_CODES_PATH, {
    method: 'POST',
    fallbackMessage: 'Unable to configure the account product code.',
    body: {
      product_type: productType,
      bank_code: bankCode,
    },
  });
  if (!data || !data.product_type || !data.bank_code) {
    throw new Error('The account product code response is incomplete.');
  }

  return data;
}
