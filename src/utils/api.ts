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

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!API_BASE_URL) return path;

  let base = API_BASE_URL.replace(/\/+$/, '');
  if (base.toLowerCase().endsWith('/api') && path.startsWith('/api/')) {
    base = base.slice(0, -4);
  }
  return `${base}${path}`;
}

/**
 * Safe JSON fetch utility that handles HTML proxy pages during server restarts
 * or non-JSON responses gracefully without throwing unhandled SyntaxErrors.
 */
export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; isHtmlFallback?: boolean }> {
  try {
    const res = await fetch(resolveApiUrl(url), {
      ...options,
      cache: options?.cache ?? 'no-store',
    });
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
