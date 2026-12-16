const BASE_URL = (import.meta.env.BASE_URL || '/nutri-procat/').replace(/\/+$/, '');

export const API_BASE = `${BASE_URL}/api`;

export function assetUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return `${BASE_URL}/${clean}`;
}

export async function apiRequest(endpoint, options = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const config = {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
  };

  if (options.body !== undefined && typeof options.body !== 'string') {
    config.body = JSON.stringify(options.body);
  }

  const res = await fetch(`${API_BASE}${path}`, config);
  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Error ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
