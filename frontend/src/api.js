const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';
const TOKEN_STORAGE_KEY = 'connectus_token';

let handleUnauthorized = () => {};

export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function saveToken(token, remember = true) {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (!token) return;
  if (remember) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

function toQueryString(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

/**
 * `body` may be a plain object (sent as JSON) or a pre-serialised string.
 * `auth: false` sends no token, so a 401 from that call means bad credentials, not an expired session.
 */
export async function apiRequest(path, { auth = true, body, params, headers, ...options } = {}) {
  const token = auth ? getStoredToken() : '';
  const requestHeaders = {
    'Content-Type': 'application/json',
    ...(headers || {}),
  };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}${toQueryString(params)}`, {
    ...options,
    headers: requestHeaders,
    body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      handleUnauthorized();
    }
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}
