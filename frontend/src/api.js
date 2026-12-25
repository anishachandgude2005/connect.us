const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';

export function getStoredToken() {
  return localStorage.getItem('connectus_token') || sessionStorage.getItem('connectus_token') || '';
}

export function saveToken(token, remember = true) {
  localStorage.removeItem('connectus_token');
  sessionStorage.removeItem('connectus_token');
  if (!token) return;
  if (remember) {
    localStorage.setItem('connectus_token', token);
  } else {
    sessionStorage.setItem('connectus_token', token);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(
      data.error || 'Something went wrong. Please try again.'
    );
    error.status = res.status;
    throw error;
  }
  return data;
}
