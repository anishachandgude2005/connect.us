const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';
const TOKEN_STORAGE_KEY = 'connectus_token';

let handleUnauthorized = () => {};

export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

// Each tab keeps the token it signed in with. localStorage is shared by every tab, so reading it on each request
// let a sign-in as someone else in another tab switch whose data this tab loaded and whose name its changes were
// saved under. sessionStorage belongs to this tab and survives a reload; localStorage ("Remember me") only
// signs in tabs opened later.
let currentToken = sessionStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(TOKEN_STORAGE_KEY) || '';

export function getStoredToken() {
  return currentToken;
}

export function saveToken(token, remember = true) {
  if (!token) {
    // Signing out forgets only this tab's own remembered sign-in; another user remembered from another tab stays.
    if (currentToken && localStorage.getItem(TOKEN_STORAGE_KEY) === currentToken) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    currentToken = '';
    return;
  }
  currentToken = token;
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  if (remember) localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

// Signing out in one tab signs out the other tabs of the same sign-in; tabs signed in as someone else carry on.
window.addEventListener('storage', (event) => {
  const signedOutElsewhere =
    event.key === TOKEN_STORAGE_KEY && event.newValue === null && currentToken && event.oldValue === currentToken;
  if (signedOutElsewhere) handleUnauthorized();
});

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
