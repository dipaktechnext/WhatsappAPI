/**
 * Resolve frontend API paths against the separated production backend.
 * VITE_API_BASE_URL can override the base for local or custom deployments.
 */
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? ''
    : 'https://whatsappapi-api.onrender.com/api');

export interface TenantApiSession {
  tenantId: string;
  apiToken: string;
}

const TENANT_SESSION_STORAGE_KEY = 'whatsapp-tenant-api-session';

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!API_BASE_URL) return path;

  let base = API_BASE_URL.replace(/\/+$/, '');
  if (base.toLowerCase().endsWith('/api') && path.startsWith('/api/')) {
    base = base.slice(0, -4);
  }
  return `${base}${path}`;
}

export function getTenantApiSession(): TenantApiSession | null {
  if (typeof window === 'undefined') return null;

  const storedSession = window.sessionStorage.getItem(TENANT_SESSION_STORAGE_KEY);
  if (!storedSession) return null;

  try {
    const session = JSON.parse(storedSession) as Partial<TenantApiSession>;
    if (
      typeof session.tenantId === 'string' &&
      session.tenantId.trim() &&
      typeof session.apiToken === 'string' &&
      session.apiToken.trim()
    ) {
      return { tenantId: session.tenantId.trim(), apiToken: session.apiToken.trim() };
    }
  } catch (error) {
    console.error('Could not read the tenant API session from this browser tab:', error);
  }

  window.sessionStorage.removeItem(TENANT_SESSION_STORAGE_KEY);
  return null;
}

export function setTenantApiSession(session: TenantApiSession): void {
  window.sessionStorage.setItem(TENANT_SESSION_STORAGE_KEY, JSON.stringify(session));
}

function getTenantScopedPath(path: string): string {
  const queryIndex = path.indexOf('?');
  const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : path.slice(queryIndex);

  if (
    !pathname.startsWith('/api/') ||
    pathname.startsWith('/api/v1/') ||
    pathname.startsWith('/api/api-tokens')
  ) {
    return path;
  }

  return `/api/v1/${pathname.slice('/api/'.length)}${query}`;
}

export async function apiFetch(
  path: string,
  options?: RequestInit,
  sessionOverride?: TenantApiSession
): Promise<Response> {
  const session = sessionOverride || getTenantApiSession();
  const isTenantScopedRequest = Boolean(session && path.startsWith('/api/') && !path.startsWith('/api/api-tokens'));
  const headers = new Headers(options?.headers);

  if (session && isTenantScopedRequest) {
    headers.set('Authorization', `Bearer ${session.apiToken}`);
    headers.set('X-Tenant-ID', session.tenantId);
  }

  const requestPath = isTenantScopedRequest ? getTenantScopedPath(path) : path;
  return fetch(resolveApiUrl(requestPath), {
    ...options,
    headers,
    cache: options?.cache ?? 'no-store',
  });
}

/**
 * Safe JSON fetch utility that handles HTML proxy pages during server restarts
 * or non-JSON responses gracefully without throwing unhandled SyntaxErrors.
 */
export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit,
  sessionOverride?: TenantApiSession
): Promise<{ ok: boolean; status: number; data: T | null; isHtmlFallback?: boolean }> {
  try {
    const res = await apiFetch(url, options, sessionOverride);
    if (res.status === 304) {
      return { ok: true, status: 304, data: null };
    }

    const contentType = res.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      const text = await res.text();
      if (text.trim().startsWith('<!') || text.trim().startsWith('<html')) {
        return { ok: false, status: res.status, data: null, isHtmlFallback: true };
      }
      try {
        const parsed = JSON.parse(text) as T;
        return { ok: res.ok, status: res.status, data: parsed };
      } catch {
        return { ok: false, status: res.status, data: null };
      }
    }

    const data = (await res.json()) as T;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}
