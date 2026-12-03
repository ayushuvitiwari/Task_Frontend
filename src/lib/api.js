const STORAGE_KEYS = {
  ADMIN: 'evijay_admin_session',
  CLIENT: 'evijay_client_session',
  PARTNER: 'evijay_partner_session'
};

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  if (!path || path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getStoredSession(portal) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[portal]);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(portal, session) {
  if (!session) {
    localStorage.removeItem(STORAGE_KEYS[portal]);
    return;
  }
  localStorage.setItem(STORAGE_KEYS[portal], JSON.stringify(session));
}

export function clearStoredSession(portal) {
  localStorage.removeItem(STORAGE_KEYS[portal]);
}

export async function apiRequest(portal, path, { method = 'GET', body = null, skipAuth = false } = {}) {
  const session = portal ? getStoredSession(portal) : null;
  const headers = { 'Content-Type': 'application/json' };
  if (!skipAuth && session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const targetUrl = apiUrl(path);
  let res = await fetch(targetUrl, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  // Auto-refresh on 401 if refresh_token exists
  if (res.status === 401 && !skipAuth && session?.refresh_token) {
    const refreshRes = await fetch(apiUrl('/api/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });

    if (refreshRes.ok) {
      const refData = await refreshRes.json();
      const updated = { ...session, access_token: refData.access_token };
      saveStoredSession(portal, updated);
      headers.Authorization = `Bearer ${refData.access_token}`;
      res = await fetch(targetUrl, {
        method,
        headers,
        body: body !== null ? JSON.stringify(body) : undefined
      });
    } else {
      clearStoredSession(portal);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details;
      throw err;
    }
    return data;
  }

  const text = await res.text();
  if (!res.ok) {
    throw new Error(text || `Request failed (${res.status})`);
  }
  return text;
}

export function formatCurrency(num) {
  const val = Number(num || 0);
  return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const normalized = iso.includes('T') || iso.endsWith('Z') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatRelativeTime(iso) {
  if (!iso) return 'Never active (GPS Unavailable)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr${diffHr > 1 ? 's' : ''} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
