const apiBase = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:4000/api';
export const apiOrigin = import.meta.env.VITE_API_BASE ? import.meta.env.VITE_API_BASE.replace(/\/api\/?$/, '') : 'http://127.0.0.1:4000';
let accessToken = '';
let refreshInFlight;

async function refreshAccess() {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${apiBase}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async response => {
        if (!response.ok) return null;
        const result = await response.json();
        accessToken = result.accessToken;
        return result.user;
      })
      .finally(() => { refreshInFlight = undefined; });
  }
  return refreshInFlight;
}

export async function restoreSession() { return refreshAccess(); }
export function currentAccessToken() { return accessToken; }

export async function authenticate(kind, values) {
  const response = await fetch(`${apiBase}/auth/${kind}`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not sign in right now.');
  accessToken = result.accessToken;
  return result.user;
}

export async function request(path, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${apiBase}${path}`, { ...options, headers, credentials: 'include' });
  if (response.status === 401 && retry && accessToken && !path.startsWith('/auth/')) {
    const user = await refreshAccess();
    if (user) return request(path, options, false);
    accessToken = '';
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

export async function signOut() {
  try { await request('/auth/logout', { method: 'POST' }, false); } finally { accessToken = ''; }
}
