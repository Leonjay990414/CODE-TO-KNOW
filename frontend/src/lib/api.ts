const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error: string | null;
  message: string;
  requestId?: string;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = readCookie('zhiq_csrf');
    if (csrf) {
      headers.set('x-csrf-token', csrf);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const payload = (await res.json().catch(() => ({
    success: false,
    data: null,
    error: 'INVALID_RESPONSE',
    message: `HTTP ${res.status}`,
  }))) as ApiEnvelope<T>;

  if (!res.ok || !payload.success) {
    const err = new Error(payload.message || `請求失敗 (HTTP ${res.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = payload.error || undefined;
    err.status = res.status;
    throw err;
  }

  return payload.data;
}
