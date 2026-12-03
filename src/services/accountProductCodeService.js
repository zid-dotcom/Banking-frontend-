import { getAuthHeaders, parseApiError } from './superadminApiService';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://banking-backend-qdoh.onrender.com';
const ACCOUNT_PRODUCT_CODES_PATH = '/superadmin/account-product-codes';

export async function getAccountProductCodes() {
  const response = await fetch(`${API_BASE_URL}${ACCOUNT_PRODUCT_CODES_PATH}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to load account product codes.'));
  }
  if (!Array.isArray(data)) {
    throw new Error('The account product codes response is not a valid list.');
  }

  return data;
}

export async function createAccountProductCode({ productType, bankCode }) {
  const response = await fetch(`${API_BASE_URL}${ACCOUNT_PRODUCT_CODES_PATH}`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      product_type: productType,
      bank_code: bankCode,
    }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(parseApiError(data, response.status, 'Unable to configure the account product code.'));
  }
  if (!data || !data.product_type || !data.bank_code) {
    throw new Error('The account product code response is incomplete.');
  }

  return data;
}
