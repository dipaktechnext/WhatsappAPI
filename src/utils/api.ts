/**
 * Safe JSON fetch utility that handles HTML proxy pages during server restarts
 * or non-JSON responses gracefully without throwing unhandled SyntaxErrors.
 */
export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; isHtmlFallback?: boolean }> {
  try {
    const res = await fetch(url, options);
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
