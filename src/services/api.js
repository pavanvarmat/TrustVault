import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

let onUnauthorizedCallback = null;

/**
 * Register a callback invoked when a protected API request receives HTTP 401.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

/**
 * Central Axios instance configured for session-based authentication
 * using HttpOnly cookies and CSRF token header forwarding.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Avoid triggering session-expired redirect during initial /me check or login attempts
    const isAuthCheck =
      requestUrl.includes('/api/auth/me') ||
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register');

    if (status === 401 && !isAuthCheck && typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }

    return Promise.reject(error);
  }
);

/**
 * Normalize Axios / backend error payloads into a user-friendly string.
 */
export function extractErrorMessage(error, fallback = 'An unexpected error occurred.') {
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
