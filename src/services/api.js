import axios from 'axios';

const rawApiBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL =
  rawApiBase !== undefined && rawApiBase.trim() !== ''
    ? rawApiBase.trim()
    : import.meta.env.PROD
      ? ''
      : 'http://localhost:5000';

let onUnauthorizedCallback = null;
let inMemoryCsrfToken = '';

/**
 * Register a callback invoked when a protected API request receives HTTP 401.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

/**
 * Store CSRF token in memory (never localStorage) for cross-origin API calls.
 */
export function setCsrfToken(token) {
  inMemoryCsrfToken = token || '';
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

/**
 * Central Axios instance configured for session-based authentication
 * using HttpOnly cookies and CSRF token header forwarding.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 60000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (
    inMemoryCsrfToken &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    !config.headers['X-XSRF-TOKEN']
  ) {
    config.headers['X-XSRF-TOKEN'] = inMemoryCsrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    const isAuthCheck =
      requestUrl.includes('/api/auth/me') ||
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register') ||
      requestUrl.includes('/api/auth/google');

    if (
      status === 401 &&
      !isAuthCheck &&
      typeof onUnauthorizedCallback === 'function'
    ) {
      setCsrfToken('');
      onUnauthorizedCallback();
    }

    return Promise.reject(error);
  }
);

/**
 * Normalize Axios / backend error payloads into a user-friendly string.
 */
export function extractErrorMessage(
  error,
  fallback = 'An unexpected error occurred.'
) {
  if (!error) return fallback;

  if (!error.response) {
    return 'Unable to reach the TrustVault server. Please verify the backend service is running and try again.';
  }

  const data = error.response.data;
  if (typeof data === 'string' && data.trim()) {
    return data;
  }
  if (data?.message) {
    return data.message;
  }
  if (data?.error) {
    return data.error;
  }
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((err) => err.msg || err.message || String(err)).join(' ');
  }

  return fallback;
}

export default api;
