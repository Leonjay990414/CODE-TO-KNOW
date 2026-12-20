/**
 * CODE TO KNOW (碼上學) Frontend API Client
 * Configured with HTTP-only session cookies and CSRF protection.
 * Supports static GitHub Pages Preview Demo Mode via VITE_DEMO_MODE=true.
 */

export interface ApiConfigOptions {
  isDemo?: boolean;
  isProd?: boolean;
  envApiUrl?: string;
}

export function resolveApiConfiguration(options?: ApiConfigOptions) {
  const isDemo = options?.isDemo ?? (import.meta.env.VITE_DEMO_MODE === 'true');
  const isProd = options?.isProd ?? Boolean(import.meta.env.PROD);
  const rawUrl = (options?.envApiUrl ?? import.meta.env.VITE_API_URL ?? '').trim();

  const isMissing = isProd && !isDemo && !rawUrl;
  const baseUrl = isDemo
    ? ''
    : rawUrl
      ? rawUrl
      : isProd
        ? ''
        : 'http://localhost:4001/api';

  const mode = isDemo ? 'demo' : isProd ? 'production' : 'development';

  return {
    mode: mode as 'demo' | 'production' | 'development',
    baseUrl,
    isDemoMode: isDemo,
    isProduction: isProd,
    isProductionApiMissing: isMissing,
    configured: isDemo || (!isMissing && !!baseUrl),
  };
}

const currentConfig = resolveApiConfiguration();

export const isDemoMode = currentConfig.isDemoMode;
export const isProduction = currentConfig.isProduction;
export const isProductionApiMissing = currentConfig.isProductionApiMissing;
export const API_BASE_URL: string = currentConfig.baseUrl;

export function getApiConfigurationStatus() {
  return resolveApiConfiguration();
}

export const DEMO_STORAGE_KEY = 'ctk_demo_user';
export const DEMO_TEACHER_APP_STORAGE_KEY = 'ctk_demo_teacher_app';

export const DEMO_STUDENT_USER: User = {
  id: 'demo-student',
  email: 'student.demo@codetoknow.edu',
  displayName: '訪客示範學員',
  roles: ['STUDENT'],
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
};

export const DEMO_TEACHER_USER: User = {
  id: 'demo-teacher',
  email: 'teacher.demo@codetoknow.edu',
  displayName: '示範認證教師',
  roles: ['TEACHER'],
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
};

/**
 * Read the already-issued CSRF token synchronously for keepalive requests that
 * cannot wait for an asynchronous token fetch during page unload.
 */
export function getCachedCsrfToken(): string {
  if (cachedCsrfToken) return cachedCsrfToken;

  const cookieStr = typeof document !== 'undefined' ? document.cookie : '';
  const match = cookieStr.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  if (!match) return '';

  try {
    cachedCsrfToken = decodeURIComponent(match[1]);
  } catch {
    cachedCsrfToken = match[1];
  }
  return cachedCsrfToken;
}

export interface UserProfileDto {
  id?: string;
  userId?: string;
  nickname?: string | null;
  timezone?: string;
  language?: string;
  educationLevel?: string | null;
  bio?: string | null;
  updatedAt?: string;
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  gender?: 'MALE' | 'FEMALE' | 'UNDISCLOSED' | string;
  birthday?: string | null;
  roles: string[];
  profile?: UserProfileDto | null;
  avatarUrl?: string | null;
  avatarType?: 'PRESET' | 'UPLOAD' | 'URL' | string;
  avatarPresetId?: string | null;
  status?: string;
  emailVerifiedAt?: string | null;
  mustChangePassword?: boolean;
  hasLocalPassword?: boolean;
  authProviders?: Array<'EMAIL' | 'GOOGLE'>;
  googleLinked?: boolean;
  googleEmailVerified?: boolean;
  latestTeacherApplication?: {
    id: string;
    status: string;
    schoolName?: string;
    subject?: string;
    reviewedAt?: string | null;
    reviewNote?: string | null;
  } | null;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

let cachedCsrfToken: string | null = null;
const inFlightRequests = new Map<string, Promise<ApiResponse<any>>>();
const shortGetCache = new Map<string, { expiresAt: number; value: ApiResponse<any> }>();
const SHORT_GET_TTL_MS = 3_000;

function isShortCacheablePublicGet(endpoint: string): boolean {
  return endpoint.startsWith('/announcements') || endpoint === '/system/status';
}

export function clearApiCache(): void {
  inFlightRequests.clear();
  shortGetCache.clear();
  cachedCsrfToken = null;
}

export function invalidateUserSnapshotInFlight(): void {
  inFlightRequests.delete(`GET:${API_BASE_URL}/auth/me`);
  inFlightRequests.delete(`GET:${API_BASE_URL}/student/dashboard`);
}

export function isLocalApiTarget(baseUrl: string): boolean {
  const trimmed = baseUrl.trim();
  if (!trimmed) return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(trimmed);
}

export function formatApiConnectionMessage(
  baseUrl: string,
  kind:
    | 'waking_up'
    | 'csrf_unavailable'
    | 'csrf_timeout'
    | 'csrf_network'
    | 'request_timeout'
    | 'request_network',
  httpStatus?: number
): string {
  const isLocal = isLocalApiTarget(baseUrl);
  const statusCode = httpStatus ?? 503;

  switch (kind) {
    case 'waking_up':
      return isLocal
        ? `無法連線至本機後端伺服器（${baseUrl} 回傳 HTTP ${statusCode}），請確認本機後端與 PostgreSQL 已啟動後重試`
        : `雲端後端服務正在冷啟動喚醒中 (HTTP ${statusCode})，請稍候 15–30 秒後重試`;
    case 'csrf_unavailable':
      return isLocal
        ? `無法連線至本機後端伺服器（${baseUrl} 暫時無法回應 HTTP ${statusCode}），請確認本機後端服務狀態後再試`
        : `雲端後端服務暫時無法回應 (HTTP ${statusCode})，請稍候再試`;
    case 'csrf_timeout':
      return isLocal
        ? `連線至本機後端安全驗證逾時（${baseUrl}），請確認本機後端服務與資料庫運行狀態後再試`
        : '連線後端安全驗證逾時（雲端服務目前無回應或正在啟動），請稍候再試';
    case 'csrf_network':
      return isLocal
        ? `無法連線至後端伺服器（本機 API ${baseUrl} 可能尚未啟動或被本地連線設定阻擋），請確認本機後端服務已啟動後再試`
        : '無法連線至後端伺服器（雲端服務可能正在冷啟動喚醒或暫時無法存取），請稍候 15–30 秒再試或檢查網路狀態';
    case 'request_timeout':
      return isLocal
        ? `本機後端伺服器回應逾時（${baseUrl}），請確認本機後端與資料庫運行狀態後再試`
        : '伺服器回應逾時（雲端服務可能正在冷啟動中），請稍候幾秒後再試';
    case 'request_network':
      return isLocal
        ? `無法連線至伺服器（本機 API ${baseUrl} 可能尚未啟動或暫時無回應），請確認本機後端服務已啟動後再試`
        : '無法連線至伺服器（雲端服務可能正在冷啟動喚醒或暫時無回應），請稍候幾秒後再試';
  }
}

/**
 * Fetch and refresh the CSRF token from backend
 */
export async function getCsrfToken(): Promise<string> {
  if (isDemoMode) {
    return 'demo-csrf-token';
  }

  if (isProductionApiMissing || !API_BASE_URL) {
    return '';
  }

  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }

  // Reuse the synchronously readable double-submit cookie when available.
  const existingToken = getCachedCsrfToken();
  if (existingToken) return existingToken;

  lastCsrfFailure = null;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const csrfController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const csrfTimer = csrfController ? setTimeout(() => csrfController.abort(), 15_000) : null;
    try {
      const res = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
        method: 'GET',
        credentials: 'include',
        signal: csrfController?.signal,
      });
      if (res.status === 503) {
        lastCsrfFailure = {
          code: 'SERVICE_WAKING_UP',
          message: formatApiConnectionMessage(API_BASE_URL, 'waking_up', 503),
        };
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        return '';
      }
      const contentType = res.headers?.get?.('content-type') || '';
      if (contentType.includes('application/json') || (!contentType && typeof res.json === 'function')) {
        const data: ApiResponse<{ csrfToken: string }> = await res.json();
        if (data.success && data.data?.csrfToken) {
          cachedCsrfToken = data.data.csrfToken;
          return cachedCsrfToken;
        }
        if (res.status === 429 || data.error?.code === 'TOO_MANY_REQUESTS') {
          lastCsrfFailure = {
            code: data.error?.code || 'TOO_MANY_REQUESTS',
            message: data.error?.message || '伺服器流量限制，請稍後再試',
          };
        }
        return '';
      } else {
        console.warn(`[API] CSRF endpoint returned non-JSON content-type: ${contentType} (HTTP ${res.status})`);
        if (res.status >= 500) {
          lastCsrfFailure = {
            code: 'SERVICE_UNAVAILABLE',
            message: formatApiConnectionMessage(API_BASE_URL, 'csrf_unavailable', res.status),
          };
        }
        return '';
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      lastCsrfFailure = {
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
        message: formatApiConnectionMessage(
          API_BASE_URL,
          isTimeout ? 'csrf_timeout' : 'csrf_network'
        ),
      };
      if (attempt < maxAttempts && (isTimeout || (typeof navigator !== 'undefined' && navigator.onLine))) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      console.error('Failed to fetch CSRF token:', err);
    } finally {
      if (csrfTimer) clearTimeout(csrfTimer);
    }
  }

  return '';
}

let lastCsrfFailure: { code: string; message: string } | null = null;

/**
 * Core HTTP Request Wrapper
 */
async function request<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  if (isDemoMode) {
    return {
      success: false,
      error: {
        code: 'DEMO_MODE_NOTICE',
        message: '展示模式已啟用，所有操作皆為前端純靜態模擬，不發送外部網路請求。',
      },
    };
  }

  if (isProductionApiMissing) {
    return {
      success: false,
      error: {
        code: 'PRODUCTION_API_NOT_CONFIGURED',
        message:
          '正式環境尚未設定後端 API 伺服器位址 (VITE_API_URL)。若為預覽站台，請開啟展示模式 (VITE_DEMO_MODE=true) 或聯絡系統管理員配置 API 端點。',
      },
    };
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const method = (options.method || 'GET').toUpperCase();

  // Short-lived cache + In-flight request deduplication for idempotent GET requests
  const cacheKey = `${method}:${url}`;
  if (method === 'GET') {
    if (isShortCacheablePublicGet(endpoint)) {
      const hit = shortGetCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return hit.value as ApiResponse<T>;
      }
    }
    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey)! as Promise<ApiResponse<T>>;
    }
  }

  const executeRequest = async (): Promise<ApiResponse<T>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    // For mutating HTTP requests, attach CSRF token header
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const csrfToken = await getCsrfToken();
      if (options.signal?.aborted) {
        return {
          success: false,
          error: {
            code: 'REQUEST_ABORTED',
            message: '已停止生成（使用者取消）',
          },
        };
      }
      if (!csrfToken && lastCsrfFailure) {
        return {
          success: false,
          error: lastCsrfFailure,
        };
      }
      if (csrfToken) {
        headers['x-csrf-token'] = csrfToken;
      }
    }

    const requestTimeoutMs = endpoint.startsWith('/auth/')
      ? 20_000
      : endpoint.startsWith('/ai/')
        ? 45_000
        : 25_000;
    const maxAttempts = method === 'GET' && !options.signal ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (options.signal?.aborted) {
        return {
          success: false,
          error: {
            code: 'REQUEST_ABORTED',
            message: '已停止生成（使用者取消）',
          },
        };
      }

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const onCallerAbort = () => controller?.abort();
      if (options.signal && controller) {
        options.signal.addEventListener('abort', onCallerAbort, { once: true });
      }
      const timeoutId = controller ? setTimeout(() => controller.abort(), requestTimeoutMs) : null;

      let response: Response;
      try {
        response = await fetch(url, {
          ...options,
          headers,
          credentials: 'include', // Transmit session cookie
          signal: controller?.signal ?? options.signal,
        });
      } catch (networkError) {
        const isCallerAborted = Boolean(options.signal?.aborted);
        const isTimeout = !isCallerAborted && networkError instanceof Error && networkError.name === 'AbortError';
        return {
          success: false,
          error: {
            code: isCallerAborted ? 'REQUEST_ABORTED' : isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
            message: isCallerAborted
              ? '已停止生成（使用者取消）'
              : formatApiConnectionMessage(
                  API_BASE_URL,
                  isTimeout ? 'request_timeout' : 'request_network'
                ),
            details: networkError,
          },
        };
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (options.signal && controller) {
          options.signal.removeEventListener('abort', onCallerAbort);
        }
      }

      if (response.status === 503 && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }

      const contentType = response.headers?.get?.('content-type') || '';
      if (contentType.includes('application/json') || (!contentType && typeof response.json === 'function')) {
        try {
          const body: ApiResponse<T> = await response.json();

          // If CSRF error occurred, invalidate cache
          if (!response.ok && body.error?.code === 'CSRF_VALIDATION_FAILED') {
            cachedCsrfToken = null;
          }

          // Keep token refreshed if returned in data
          if (body.data && typeof body.data === 'object' && 'csrfToken' in body.data) {
            cachedCsrfToken = (body.data as { csrfToken: string }).csrfToken;
          }

          return body;
        } catch (jsonError) {
          return {
            success: false,
            error: {
              code: 'INVALID_JSON_RESPONSE',
              message: `伺服器回應格式異常 (HTTP ${response.status})，無法解析 JSON 內容`,
              details: jsonError,
            },
          };
        }
      } else {
        // Non-JSON response received (e.g. 404 HTML, 502 Bad Gateway HTML, 503 Render wakeup splash, SPA index.html fallback)
        const text = typeof response.text === 'function' ? await response.text() : '';
        const isRenderWakingSplash =
          response.status === 503 ||
          /INCOMING HTTP REQUEST DETECTED|SERVICE WAKING UP/i.test(text);
        return {
          success: false,
          error: {
            code: isRenderWakingSplash ? 'SERVICE_WAKING_UP' : `HTTP_${response.status}`,
            message:
              isRenderWakingSplash
                ? formatApiConnectionMessage(API_BASE_URL, 'waking_up', response.status)
                : response.status === 404
                  ? `API 端點不存在 (HTTP 404 Not Found)：${url}`
                  : response.status >= 500
                    ? `後端伺服器異常 (HTTP ${response.status})`
                    : `伺服器回應非預期內容 (HTTP ${response.status})`,
            details: text.slice(0, 300),
          },
        };
      }
    }

    return {
      success: false,
      error: {
        code: 'SERVICE_WAKING_UP',
        message: formatApiConnectionMessage(API_BASE_URL, 'waking_up', 503),
      },
    };
  };

  const promise = executeRequest().then((result) => {
    if (method === 'GET' && result.success && isShortCacheablePublicGet(endpoint)) {
      shortGetCache.set(cacheKey, { expiresAt: Date.now() + SHORT_GET_TTL_MS, value: result });
    }
    return result;
  });

  if (method === 'GET') {
    inFlightRequests.set(cacheKey, promise);
    promise.finally(() => {
      inFlightRequests.delete(cacheKey);
    });
  }

  return promise;
}

export type TeacherApplicationStatus =
  | 'PENDING'
  | 'NEEDS_REVISION'
  | 'RESUBMITTED'
  | 'APPROVED'
  | 'REJECTED';

export interface TeacherVerificationDocumentItem {
  id: string;
  applicationId: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  status: 'ACTIVE' | 'SUPERSEDED' | 'PURGED' | string;
  expiresAt?: string | null;
  purgedAt?: string | null;
  createdAt: string;
}

export interface TeacherApplicationReviewLogItem {
  id: string;
  actorRole: string;
  action: string;
  previousStatus?: string | null;
  nextStatus?: string | null;
  note?: string | null;
  createdAt: string;
  actor?: {
    id: string;
    displayName: string;
    email?: string;
  } | null;
}

export interface TeacherDocumentSignedUrlResponse {
  documentId: string;
  applicationId: string;
  originalFileName: string;
  mimeType: string;
  signedUrl: string;
  expiresInSeconds: number;
  expiresAt: string;
}

export interface TeacherApplication {
  id: string;
  userId: string;
  schoolName: string;
  subject: string;
  reason: string;
  proofUrl?: string | null;
  status: TeacherApplicationStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  revisionDueAt?: string | null;
  revisionCount?: number;
  createdAt: string;
  updatedAt: string;
  reviewer?: {
    id: string;
    displayName: string;
    email: string;
  } | null;
  documents?: TeacherVerificationDocumentItem[];
  reviewLogs?: TeacherApplicationReviewLogItem[];
  _count?: {
    documents: number;
    reviewLogs: number;
  };
}

export interface LegalIdentityDto {
  legalName: string | null;
  legalNameVerifiedAt: string | null;
  legalNameSource: string | null;
}

export interface UserSessionDto {
  id: string;
  ipAddressMasked: string | null;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface UserIdentityDto {
  id: string;
  provider: string;
  providerEmail: string | null;
  providerEmailVerified: boolean;
  displayName: string | null;
  avatarUrl?: string | null;
  linkedAt: string;
  lastLoginAt: string | null;
}

export interface AuthIdentitiesSummaryDto {
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  hasLocalPassword: boolean;
  authProviders: Array<'EMAIL' | 'GOOGLE'>;
  googleLinked: boolean;
  googleEmailVerified: boolean;
  canUnlinkGoogle: boolean;
  googleOAuthConfigured: boolean;
  identities: UserIdentityDto[];
}

export interface GoogleOAuthStatusDto {
  configured: boolean;
  provider: string;
  scopes: string[];
}

export const authApi = {
  login: async (data: { email: string; password: string }) => {
    clearApiCache();
    if (isDemoMode) {
      const isTeacher = data.email.toLowerCase().includes('teacher');
      const demoUser: User = isTeacher
        ? { ...DEMO_TEACHER_USER, email: data.email || DEMO_TEACHER_USER.email }
        : { ...DEMO_STUDENT_USER, email: data.email || DEMO_STUDENT_USER.email };
      try {
        sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
      } catch {
        // Ignore sessionStorage quota error
      }
      return {
        success: true,
        data: {
          user: demoUser,
          csrfToken: 'demo-csrf-token',
          message: '展示模式模擬登入成功',
        },
      };
    }

    return request<{ user: User; csrfToken: string; message: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  register: async (data: {
    email: string;
    password: string;
    displayName: string;
    nickname?: string | null;
    gender?: 'MALE' | 'FEMALE' | 'UNDISCLOSED';
    birthday?: string | null;
    verificationCode?: string;
  }) => {
    if (isDemoMode) {
      const demoUser: User = {
        id: 'demo-registered-' + Date.now(),
        email: data.email,
        displayName: data.displayName || '訪客示範學員',
        gender: data.gender || 'UNDISCLOSED',
        birthday: data.birthday || null,
        roles: ['STUDENT'],
        status: 'ACTIVE',
        emailVerifiedAt: new Date().toISOString(),
      };
      try {
        sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
      } catch {
        // Ignore sessionStorage quota error
      }
      return {
        success: true,
        message: '展示模式模擬註冊成功（展示版不儲存真實帳號資料）',
        data: {
          user: demoUser,
          message: '展示模式模擬註冊成功',
        },
      };
    }

    return request<{ user: User; message: string; verificationToken?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  logout: async () => {
    clearApiCache();
    if (isDemoMode) {
      try {
        sessionStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // Ignore sessionStorage error
      }
      return {
        success: true,
        data: {
          message: '展示模式已登出',
        },
      };
    }

    return request<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  getMe: async () => {
    if (isDemoMode) {
      try {
        const stored = sessionStorage.getItem(DEMO_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as User;
          return {
            success: true,
            data: { user: parsed },
          };
        }
      } catch {
        // Ignore sessionStorage error
      }
      return {
        success: true,
        data: { user: null as unknown as User },
      };
    }

    return request<{ user: User }>('/auth/me', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  forgotPassword: async (email: string) => {
    if (isDemoMode) {
      return {
        success: true,
        message: '【展示模式模擬】已模擬寄出密碼重設信（展示環境不發送真實郵件）。',
      };
    }

    return request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword: async (data: { token: string; newPassword: string }) => {
    if (isDemoMode) {
      return {
        success: true,
        message: '【展示模式模擬】密碼重設模擬成功。',
      };
    }

    return request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  resendVerification: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          cooldownSeconds: 60,
          deliveryStatus: 'MOCKED',
          message: '【展示模式模擬】已模擬重新寄送驗證信（展示環境不發送真實郵件）。',
        },
      };
    }

    return request<{ cooldownSeconds: number; deliveryStatus: string; message: string }>(
      '/auth/resend-verification',
      { method: 'POST' }
    );
  },

  verifyEmail: async (token: string) => {
    if (isDemoMode) {
      return {
        success: true,
        message: '【展示模式模擬】電子郵件驗證模擬成功。',
      };
    }

    return request<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  completeOnboardingProfile: async (data: {
    displayName: string;
    nickname: string;
    birthday: string;
    gender: 'MALE' | 'FEMALE' | 'UNDISCLOSED';
  }) => {
    return request<{ user: User }>('/auth/profile/onboarding', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  updateProfile: async (data: {
    nickname?: string | null;
    timezone?: string | null;
    language?: string | null;
    educationLevel?: string | null;
    bio?: string | null;
  }) => {
    return request<{ profile: Record<string, unknown>; message?: string }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }).then((res) => {
      if (res.success) invalidateUserSnapshotInFlight();
      return res;
    });
  },

  changePassword: async (data: {
    currentPassword?: string;
    newEmail?: string;
    newPassword: string;
    verificationCode?: string;
  }) => {
    return request<{ message?: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  issueVerificationCode: async (data: {
    purpose:
      | 'REGISTER'
      | 'PASSWORD_RESET'
      | 'PASSWORD_CHANGE'
      | 'PROFILE_UPDATE'
      | 'EMAIL_CHANGE_OLD'
      | 'EMAIL_CHANGE_NEW'
      | 'GOOGLE_LINK'
      | 'SECURITY_VERIFY';
    email?: string;
    displayName?: string;
  }) => {
    return request<{
      challengeId: string;
      expiresAt: string;
      cooldownSeconds: number;
      dispatched: boolean;
      dispatchStatus: string;
      deliveryStage?: 'API_ACCEPTED' | 'SENT_BY_GMAIL' | 'FAILED' | 'TEST_ONLY_NO_TRANSPORT';
    }>('/auth/verification-codes/issue', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  verifyVerificationCode: async (data: {
    purpose:
      | 'REGISTER'
      | 'PASSWORD_RESET'
      | 'PASSWORD_CHANGE'
      | 'PROFILE_UPDATE'
      | 'EMAIL_CHANGE_OLD'
      | 'EMAIL_CHANGE_NEW'
      | 'GOOGLE_LINK'
      | 'SECURITY_VERIFY';
    email?: string;
    code: string;
  }) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          challengeId: 'demo-verified-challenge',
          verified: true as const,
        },
      };
    }

    return request<{ challengeId: string; verified: true }>('/auth/verification-codes/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  resetPasswordWithCode: async (data: { email: string; code: string; newPassword: string }) => {
    return request<{ message?: string }>('/auth/reset-password-code', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateSensitiveProfile: async (data: {
    displayName?: string;
    gender?: 'MALE' | 'FEMALE' | 'UNDISCLOSED';
    birthday?: string | null;
    avatarPresetId?: string | null;
    verificationCode: string;
  }) => {
    return request<{ user?: User; message?: string }>('/auth/profile/sensitive', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }).then((res) => {
      if (res.success) invalidateUserSnapshotInFlight();
      return res;
    });
  },

  confirmEmailChange: async (data: {
    newEmail: string;
    oldEmailCode: string;
    newEmailCode: string;
  }) => {
    return request<{ email: string; emailVerifiedAt: string | null }>('/auth/change-email/confirm', {
      method: 'POST',
      body: JSON.stringify(data),
    }).then((res) => {
      if (res.success) invalidateUserSnapshotInFlight();
      return res;
    });
  },

  getLegalIdentity: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          legalName: null,
          legalNameVerifiedAt: null,
          legalNameSource: null,
        } as LegalIdentityDto,
      };
    }
    return request<LegalIdentityDto>('/auth/identity/legal', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  updateLegalIdentity: async (legalName: string | null) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          legalName: legalName ? legalName.trim() : null,
          legalNameVerifiedAt: null,
          legalNameSource: legalName && legalName.trim() ? 'SELF_DECLARED' : null,
        } as LegalIdentityDto,
        message: '【展示模式模擬】真實身分資料僅保存於個人隔離區。',
      };
    }
    return request<LegalIdentityDto>('/auth/identity/legal', {
      method: 'PATCH',
      body: JSON.stringify({ legalName }),
    });
  },

  listSessions: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          sessions: [
            {
              id: 'demo-current-session',
              ipAddressMasked: '127.0.0.*',
              userAgent: 'Demo Browser Session',
              createdAt: new Date().toISOString(),
              expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
              isCurrent: true,
            },
          ] as UserSessionDto[],
        },
      };
    }
    return request<{ sessions: UserSessionDto[] }>('/auth/sessions', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  revokeSession: async (sessionId: string) => {
    if (isDemoMode) {
      return {
        success: true,
        data: { revokedSessionId: sessionId, revokedCurrent: false },
      };
    }
    return request<{ revokedSessionId: string; revokedCurrent: boolean }>(
      `/auth/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' }
    );
  },

  logoutAll: async (includeCurrent = false) => {
    if (isDemoMode) {
      return {
        success: true,
        data: { revokedCount: 0, includeCurrent },
      };
    }
    return request<{ revokedCount: number; includeCurrent: boolean }>('/auth/logout-all', {
      method: 'POST',
      body: JSON.stringify({ includeCurrent }),
    });
  },

  getGoogleStatus: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          configured: false,
          provider: 'GOOGLE',
          scopes: ['openid', 'email', 'profile'],
        } as GoogleOAuthStatusDto,
      };
    }
    return request<GoogleOAuthStatusDto>('/auth/google/status', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  getGoogleLoginUrl: (returnTo?: string): string => {
    const base = API_BASE_URL.replace(/\/+$/, '');
    const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
    return `${base}/auth/google${query}`;
  },

  listIdentities: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          email: DEMO_STUDENT_USER.email,
          emailVerified: true,
          emailVerifiedAt: DEMO_STUDENT_USER.emailVerifiedAt || null,
          hasLocalPassword: true,
          authProviders: ['EMAIL'],
          googleLinked: false,
          googleEmailVerified: false,
          canUnlinkGoogle: false,
          googleOAuthConfigured: false,
          identities: [],
        } as AuthIdentitiesSummaryDto,
      };
    }
    return request<AuthIdentitiesSummaryDto>('/auth/identities', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  startGoogleLink: async (data: {
    currentPassword?: string;
    verificationCode?: string;
    returnTo?: string;
  }) => {
    if (isDemoMode) {
      return {
        success: false,
        error: {
          code: 'DEMO_MODE_UNSUPPORTED',
          message: '靜態展示模式無法執行真實 Google OAuth 帳號連結。',
        },
      };
    }
    return request<{ authorizationUrl: string }>('/auth/google/link', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  unlinkGoogle: async () => {
    if (isDemoMode) {
      return {
        success: false,
        error: {
          code: 'DEMO_MODE_UNSUPPORTED',
          message: '靜態展示模式不支援變更帳號連結。',
        },
      };
    }
    return request<{ unlinked: boolean; provider: string; message: string }>('/auth/google/link', {
      method: 'DELETE',
    }).then((res) => {
      if (res.success) invalidateUserSnapshotInFlight();
      return res;
    });
  },
};

export const teacherApi = {
  submitApplication: async (data: { schoolName: string; subject: string; reason: string; proofUrl?: string }) => {
    if (isDemoMode) {
      const mockApp: TeacherApplication = {
        id: 'demo-app-' + Date.now(),
        userId: 'demo-user-id',
        schoolName: data.schoolName,
        subject: data.subject,
        reason: data.reason,
        proofUrl: data.proofUrl || null,
        status: 'PENDING',
        reviewNote: '【展示模式】申請資料已模擬記錄，管理員審核模擬中。',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      try {
        sessionStorage.setItem(DEMO_TEACHER_APP_STORAGE_KEY, JSON.stringify(mockApp));
      } catch {
        // Ignore sessionStorage error
      }
      return {
        success: true,
        data: {
          application: mockApp,
          message: '教育者資格申請已成功送出！（展示模式模擬）',
        },
      };
    }

    return request<{ application: TeacherApplication; message: string }>('/teachers/applications', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMyApplication: async () => {
    if (isDemoMode) {
      try {
        const stored = sessionStorage.getItem(DEMO_TEACHER_APP_STORAGE_KEY);
        if (stored) {
          const app = JSON.parse(stored) as TeacherApplication;
          return {
            success: true,
            data: { application: app },
          };
        }
      } catch {
        // Ignore sessionStorage error
      }
      return {
        success: true,
        data: { application: null },
      };
    }

    return request<{ application: TeacherApplication | null }>('/teachers/my-application', {
      method: 'GET',
    });
  },

  listMyApplications: async () => {
    if (isDemoMode) {
      const res = await teacherApi.getMyApplication();
      return {
        success: true,
        data: {
          applications: res.data?.application ? [res.data.application] : [],
        },
      };
    }

    return request<{ applications: TeacherApplication[] }>('/teachers/applications', {
      method: 'GET',
    });
  },

  resubmitApplication: async (
    applicationId: string,
    data: {
      schoolName: string;
      subject: string;
      reason: string;
      proofUrl?: string;
      revisionNote?: string;
    }
  ) => {
    if (isDemoMode) {
      const updated: TeacherApplication = {
        id: applicationId,
        userId: 'demo-user-id',
        schoolName: data.schoolName,
        subject: data.subject,
        reason: data.reason,
        proofUrl: data.proofUrl || null,
        status: 'RESUBMITTED',
        revisionCount: 1,
        reviewNote: data.revisionNote || '【展示模式】已模擬補件並重新送審。',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      try {
        sessionStorage.setItem(DEMO_TEACHER_APP_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore sessionStorage error
      }
      return {
        success: true,
        data: { application: updated, message: '補件資料已重新送審！（展示模式模擬）' },
      };
    }

    return request<{ application: TeacherApplication; message: string }>(
      `/teachers/applications/${applicationId}/resubmit`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },

  uploadDocument: async (
    applicationId: string,
    file: File
  ): Promise<ApiResponse<{ document: TeacherVerificationDocumentItem; message: string }>> => {
    if (isDemoMode) {
      return {
        success: false,
        error: {
          code: 'DEMO_MODE_NOTICE',
          message: '公開展示模式不支援上傳實體檔案，請於正式或 Staging 環境操作。',
        },
      };
    }

    if (isProductionApiMissing || !API_BASE_URL) {
      return {
        success: false,
        error: {
          code: 'PRODUCTION_API_NOT_CONFIGURED',
          message: '尚未設定後端 API 伺服器位址 (VITE_API_URL)，無法上傳證明文件。',
        },
      };
    }

    const csrfToken = await getCsrfToken();
    const headers: Record<string, string> = {
      'Content-Type': file.type || 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
    };
    if (csrfToken) {
      headers['x-csrf-token'] = csrfToken;
    }

    const uploadController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const uploadTimer = uploadController ? setTimeout(() => uploadController.abort(), 60_000) : null;
    try {
      const response = await fetch(`${API_BASE_URL}/teachers/applications/${applicationId}/documents`, {
        method: 'POST',
        headers,
        body: file,
        credentials: 'include',
        signal: uploadController?.signal,
      });

      const contentType = response.headers?.get?.('content-type') || '';
      if (contentType.includes('application/json')) {
        const body = (await response.json()) as ApiResponse<{
          document: TeacherVerificationDocumentItem;
          message: string;
        }>;
        if (!response.ok && body.error?.code === 'CSRF_VALIDATION_FAILED') {
          cachedCsrfToken = null;
        }
        return body;
      }

      return {
        success: false,
        error: {
          code: `HTTP_${response.status}`,
          message:
            response.status === 413
              ? '檔案超過 5 MB 上限，請壓縮後重新上傳'
              : `上傳失敗 (HTTP ${response.status})`,
        },
      };
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        success: false,
        error: {
          code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
          message: isTimeout ? '上傳證明文件逾時，請確認網路狀態後重試' : '無法連線至伺服器，上傳證明文件失敗',
          details: err,
        },
      };
    } finally {
      if (uploadTimer) clearTimeout(uploadTimer);
    }
  },

  getDocumentViewUrl: async (applicationId: string, docId: string) => {
    return request<TeacherDocumentSignedUrlResponse>(
      `/teachers/applications/${applicationId}/documents/${docId}/view`,
      {
        method: 'GET',
      }
    );
  },

  getMyProfile: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          profile: {
            id: 'demo-teacher-profile',
            userId: 'demo-teacher-id',
            schoolName: '示範資訊教育學院',
            department: '網頁設計與資訊科',
            title: '認證教師（展示）',
            isVerified: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      };
    }

    return request<{
      profile: {
        id: string;
        userId: string;
        schoolName: string;
        department: string;
        title: string | null;
        isVerified: boolean;
        createdAt: string;
        updatedAt: string;
      } | null;
    }>('/teachers/profile', {
      method: 'GET',
    });
  },

  updateMyProfile: async (payload: {
    schoolName: string;
    department: string;
    title?: string | null;
  }) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          profile: {
            id: 'demo-teacher-profile',
            userId: 'demo-teacher-id',
            schoolName: payload.schoolName,
            department: payload.department,
            title: payload.title || null,
            isVerified: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          message: '教師個人教學檔案已模擬更新（展示模式）。',
        },
      };
    }

    return request<{
      profile: {
        id: string;
        userId: string;
        schoolName: string;
        department: string;
        title: string | null;
        isVerified: boolean;
        createdAt: string;
        updatedAt: string;
      };
      message: string;
    }>('/teachers/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export interface AuditLogEntry {
  id: string;
  userId: string | null;
  action: string;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user?: {
    id: string;
    email: string;
    displayName: string;
  } | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminTeacherApplicationWithUser extends TeacherApplication {
  user?: {
    id: string;
    email: string;
    displayName: string;
    status: string;
    createdAt: string;
    roles?: Array<{ role: { name: string } }>;
  };
}

export interface SystemHealthData {
  status: 'healthy' | 'degraded';
  service: string;
  timestamp: string;
  database: {
    status: string;
    latencyMs: number | null;
  };
}

const DEMO_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'demo-audit-001',
    userId: 'demo-admin-01',
    action: 'TEACHER_APPLICATION_APPROVED',
    details: { applicationId: 'demo-app-101', school: '國立示範高級中學', note: '資格文件審核通過' },
    ipAddress: '192.168.1.10',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    user: { id: 'demo-admin-01', email: 'admin@codetoknow.edu', displayName: '平台管理員' },
  },
  {
    id: 'demo-audit-002',
    userId: 'demo-teacher-01',
    action: 'TEACHER_APPLICATION_SUBMITTED',
    details: { school: '市立科技技術中學', subject: '網頁設計' },
    ipAddress: '192.168.1.55',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    user: { id: 'demo-teacher-01', email: 'teacher.wang@school.edu', displayName: '王老師' },
  },
  {
    id: 'demo-audit-003',
    userId: 'demo-student-01',
    action: 'EXAM_SUBMITTED',
    details: { examCode: '17300-MOCK-01', score: 85, durationSeconds: 2400 },
    ipAddress: '192.168.2.14',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    user: { id: 'demo-student-01', email: 'student.lin@school.edu', displayName: '林同學' },
  },
  {
    id: 'demo-audit-004',
    userId: 'demo-user-09',
    action: 'USER_REGISTERED',
    details: { email: 'newbie@school.edu' },
    ipAddress: '192.168.2.88',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    createdAt: new Date(Date.now() - 1000 * 60 * 600).toISOString(),
    user: { id: 'demo-user-09', email: 'newbie@school.edu', displayName: '新學員' },
  },
];

export const adminApi = {
  listTeacherApplications: async (
    status?: TeacherApplicationStatus,
    page = 1,
    limit = 20,
    search?: string
  ) => {
    if (isDemoMode) {
      let apps: AdminTeacherApplicationWithUser[] = [
        {
          id: 'demo-app-pending-01',
          userId: 'demo-user-01',
          schoolName: '國立示範高級中學',
          subject: '資訊科技 / 網頁設計',
          reason: '高中部實習處資訊課程授課教師，需掌握班級學生 17300 丙級證照模擬考練習歷程。',
          proofUrl: 'https://example.edu.tw/proof/cert-01.pdf',
          status: 'PENDING',
          revisionCount: 0,
          createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
          user: {
            id: 'demo-user-01',
            email: 'teacher.chang@demo.edu.tw',
            displayName: '張志豪老師',
            status: 'ACTIVE',
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
          },
        },
        {
          id: 'demo-app-approved-02',
          userId: 'demo-user-02',
          schoolName: '市立大安高級工業職業學校',
          subject: '電子商務 / 程式設計',
          reason: '資訊科專任教師，輔導三年級學生考取 17300 網頁設計丙級。',
          proofUrl: null,
          status: 'APPROVED',
          revisionCount: 0,
          reviewNote: '審核通過，已開通教師教學主控台權限',
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          user: {
            id: 'demo-user-02',
            email: 'teacher.chen@taipei.edu.tw',
            displayName: '陳美玲老師',
            status: 'ACTIVE',
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
          },
        },
      ];

      if (status) {
        apps = apps.filter((a) => a.status === status);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        apps = apps.filter(
          (a) =>
            a.schoolName.toLowerCase().includes(q) ||
            a.subject.toLowerCase().includes(q) ||
            (a.user?.displayName || '').toLowerCase().includes(q) ||
            (a.user?.email || '').toLowerCase().includes(q)
        );
      }

      return {
        success: true,
        data: {
          applications: apps,
          pagination: {
            page,
            limit,
            total: apps.length,
            totalPages: Math.ceil(apps.length / limit) || 1,
          },
        },
      };
    }

    const queryParams = new URLSearchParams();
    if (status) queryParams.set('status', status);
    if (search && search.trim()) queryParams.set('search', search.trim());
    queryParams.set('page', String(page));
    queryParams.set('limit', String(limit));

    return request<{
      applications: AdminTeacherApplicationWithUser[];
      pagination: PaginationMeta;
    }>(`/admin/teacher-applications?${queryParams.toString()}`, {
      method: 'GET',
    });
  },

  getTeacherApplicationDetail: async (id: string) => {
    return request<{ application: AdminTeacherApplicationWithUser }>(
      `/admin/teacher-applications/${id}`,
      {
        method: 'GET',
      }
    );
  },

  approveTeacherApplication: async (id: string, reviewNote?: string): Promise<ApiResponse<{ application?: TeacherApplication; message: string }>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          message: '【展示模式】教師身分審核已模擬核准，該使用者已獲得 TEACHER 權限',
        },
      };
    }

    return request<{
      application?: TeacherApplication;
      message: string;
    }>(`/admin/teacher-applications/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote }),
    });
  },

  requestTeacherRevision: async (
    id: string,
    reviewNote: string,
    revisionDueDays = 14
  ): Promise<ApiResponse<{ application?: TeacherApplication; message: string }>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          message: '【展示模式】已模擬通知申請人補件 (NEEDS_REVISION)',
        },
      };
    }

    return request<{
      application?: TeacherApplication;
      message: string;
    }>(`/admin/teacher-applications/${id}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote, revisionDueDays }),
    });
  },

  rejectTeacherApplication: async (id: string, reviewNote: string): Promise<ApiResponse<{ application?: TeacherApplication; message: string }>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          message: '【展示模式】教師身分審核已模擬退回',
        },
      };
    }

    return request<{
      application?: TeacherApplication;
      message: string;
    }>(`/admin/teacher-applications/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote }),
    });
  },

  getTeacherDocumentViewUrl: async (applicationId: string, docId: string) => {
    return request<TeacherDocumentSignedUrlResponse>(
      `/admin/teacher-applications/${applicationId}/documents/${docId}/view`,
      {
        method: 'GET',
      }
    );
  },

  purgeExpiredTeacherDocuments: async () => {
    return request<{
      checkedCount: number;
      purgedCount: number;
      purgedDocumentIds: string[];
    }>('/admin/teacher-applications/documents/purge-expired', {
      method: 'POST',
    });
  },

  listAuditLogs: async (
    page = 1,
    limit = 50,
    filters?: { action?: string; search?: string; from?: string; to?: string }
  ) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          logs: DEMO_AUDIT_LOGS,
          pagination: {
            page,
            limit,
            total: DEMO_AUDIT_LOGS.length,
            totalPages: 1,
          },
        },
      };
    }

    const queryParams = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (filters?.action) queryParams.set('action', filters.action);
    if (filters?.search) queryParams.set('search', filters.search);
    if (filters?.from) queryParams.set('from', filters.from);
    if (filters?.to) queryParams.set('to', filters.to);

    return request<{
      logs: AuditLogEntry[];
      pagination: PaginationMeta;
    }>(`/admin/audit-logs?${queryParams.toString()}`, {
      method: 'GET',
    });
  },

  getHealth: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          status: 'healthy' as const,
          service: 'CODE TO KNOW API (GitHub Pages Preview)',
          timestamp: new Date().toISOString(),
          database: {
            status: 'connected',
            latencyMs: 8,
          },
        },
      };
    }

    if (isProductionApiMissing || !API_BASE_URL) {
      return {
        success: false,
        error: {
          code: 'PRODUCTION_API_NOT_CONFIGURED',
          message: '正式環境尚未設定後端 API 伺服器位址，無法執行系統健康檢查',
        },
      };
    }

    const healthController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const healthTimer = healthController ? setTimeout(() => healthController.abort(), 15_000) : null;
    try {
      const healthEndpoint = API_BASE_URL.endsWith('/api')
        ? `${API_BASE_URL.slice(0, -4)}/api/health`
        : `${API_BASE_URL}/health`;
      const res = await fetch(healthEndpoint, {
        method: 'GET',
        credentials: 'include',
        signal: healthController?.signal,
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data: SystemHealthData = await res.json();
        return {
          success: true,
          data,
        };
      } else {
        return {
          success: false,
          error: {
            code: `HTTP_${res.status}`,
            message: `健康檢查回應格式異常 (HTTP ${res.status})，未回傳有效 JSON`,
          },
        };
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        success: false,
        error: {
          code: isTimeout ? 'REQUEST_TIMEOUT' : 'HEALTH_CHECK_FAILED',
          message: isTimeout ? '健康檢查請求逾時' : '無法連線至後端健康檢查端點',
          details: err,
        },
      };
    } finally {
      if (healthTimer) clearTimeout(healthTimer);
    }
  },

  getOverview: async () => {
    return request<PlatformOverviewResponse>('/admin/overview', {
      method: 'GET',
    });
  },

  listUsers: async (params?: { page?: number; limit?: number; search?: string; role?: string; status?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', String(params.page));
    if (params?.limit) queryParams.set('limit', String(params.limit));
    if (params?.search) queryParams.set('search', params.search);
    if (params?.role) queryParams.set('role', params.role);
    if (params?.status) queryParams.set('status', params.status);

    const queryStr = queryParams.toString() ? `?${queryParams.toString()}` : '';
    return request<AdminUsersListResponse>(`/admin/users${queryStr}`, {
      method: 'GET',
    });
  },

  updateUserStatus: async (userId: string, status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED') => {
    return request<{ message: string; data: AdminUserItem }>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  updateUserRole: async (
    userId: string,
    role: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR',
    action: 'grant' | 'revoke',
    reason?: string
  ) => {
    return request<{ message: string; data: AdminUserItem }>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role, action, ...(reason ? { reason } : {}) }),
    });
  },

  listQuestions: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    subjectCode?: string;
    questionType?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
    status?: 'ACTIVE' | 'DEPRECATED' | 'ALL';
  }) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          questions: [] as AdminQuestionItem[],
          subjects: [] as AdminQuestionSubjectOption[],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      };
    }

    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', String(params.page));
    if (params?.limit) queryParams.set('limit', String(params.limit));
    if (params?.search) queryParams.set('search', params.search);
    if (params?.subjectCode) queryParams.set('subjectCode', params.subjectCode);
    if (params?.questionType) queryParams.set('questionType', params.questionType);
    if (params?.status) queryParams.set('status', params.status);

    const qs = queryParams.toString();
    return request<AdminQuestionsListResponse>(`/admin/questions${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  createQuestion: async (payload: {
    subjectCode: string;
    officialNumber?: number | null;
    questionText: string;
    codeSnippet?: string | null;
    questionType?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    correctAnswer: string;
    explanation: string;
    sourceName?: string;
    sourceVersion?: string;
    options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  }) => {
    return request<{ question: AdminQuestionItem }>('/admin/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateQuestion: async (
    id: string,
    payload: Partial<{
      questionText: string;
      codeSnippet: string | null;
      imageUrl: string | null;
      questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
      difficulty: 'EASY' | 'MEDIUM' | 'HARD';
      correctAnswer: string;
      explanation: string;
      sourceName: string;
      sourceVersion: string;
      reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED';
      revisionNote: string;
      confirmOfficialOverride: boolean;
      status: 'ACTIVE' | 'DEPRECATED';
      options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
    }>
  ) => {
    return request<{ question: AdminQuestionItem }>(`/admin/questions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getQuestionRevisions: async (id: string) => {
    return request<{
      question: {
        id: string;
        officialNumber?: number | null;
        sourceName: string;
        sourceOrigin?: string;
        reviewStatus?: string;
        version?: number;
        isOfficialProtected: boolean;
        updatedAt: string;
      };
      revisions: Array<{
        id: string;
        version: number;
        note?: string | null;
        snapshotJson: Record<string, unknown>;
        editedBy?: { id: string; displayName: string; email: string } | null;
        createdAt: string;
      }>;
    }>(`/admin/questions/${id}/revisions`, { method: 'GET' });
  },

  importQuestionsBatch: async (
    questions: Array<{
      subjectCode: string;
      officialNumber?: number | null;
      questionText: string;
      codeSnippet?: string | null;
      imageUrl?: string | null;
      questionType?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
      correctAnswer: string;
      explanation: string;
      sourceName?: string;
      sourceVersion?: string;
      options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
    }>
  ) => {
    return request<{ importedCount: number; questionIds: string[] }>('/admin/questions/import', {
      method: 'POST',
      body: JSON.stringify({ questions }),
    });
  },

  exportQuestions: async (params?: { subjectCode?: string; status?: 'ACTIVE' | 'DEPRECATED' | 'ALL' }) => {
    const qp = new URLSearchParams();
    if (params?.subjectCode) qp.set('subjectCode', params.subjectCode);
    if (params?.status) qp.set('status', params.status);
    const qs = qp.toString();
    return request<{ exportedAt: string; total: number; questions: unknown[] }>(
      `/admin/questions/export${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  archiveQuestion: async (id: string) => {
    return request<{ question: { id: string; status: string } }>(`/admin/questions/${id}`, {
      method: 'DELETE',
    });
  },

  listPracticals: async () => {
    if (isDemoMode) {
      return { success: true, data: { tasks: [] as AdminPracticalTaskItem[] } };
    }
    return request<{ tasks: AdminPracticalTaskItem[] }>('/admin/practicals', {
      method: 'GET',
    });
  },

  updatePracticalTask: async (
    id: string,
    payload: Partial<{
      title: string;
      theme: string;
      estimatedMinutes: number;
      status: 'AVAILABLE' | 'MAINTENANCE';
    }>
  ) => {
    return request<{ task: AdminPracticalTaskItem }>(`/admin/practicals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  updatePracticalStep: async (
    stepId: string,
    payload: Partial<{
      title: string;
      description: string;
      pitfallWarning: string | null;
    }>
  ) => {
    return request<{ step: AdminPracticalStepItem }>(`/admin/practicals/steps/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // CTK-ADMIN-01 Centralized Governance & Telemetry Endpoints
  getDashboardMetrics: async (range: 7 | 30 = 7) => {
    return request<AdminDashboardMetricsResponse>(`/admin/dashboard?range=${range}`, {
      method: 'GET',
    });
  },

  getUserDetail: async (userId: string) => {
    return request<AdminUserDetailResponse>(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'GET',
    });
  },

  listStudents: async (params?: { search?: string; page?: number; limit?: number }) => {
    const qp = new URLSearchParams();
    if (params?.search) qp.set('search', params.search);
    if (params?.page) qp.set('page', String(params.page));
    if (params?.limit) qp.set('limit', String(params.limit));
    const qs = qp.toString();
    return request<{ students: AdminStudentItem[]; pagination: PaginationMeta }>(
      `/admin/students${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  listClassrooms: async (params?: { search?: string; status?: string; page?: number; limit?: number }) => {
    const qp = new URLSearchParams();
    if (params?.search) qp.set('search', params.search);
    if (params?.status) qp.set('status', params.status);
    if (params?.page) qp.set('page', String(params.page));
    if (params?.limit) qp.set('limit', String(params.limit));
    const qs = qp.toString();
    return request<{ classrooms: AdminClassroomItem[]; pagination: PaginationMeta }>(
      `/admin/classes${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  getClassroomDetail: async (classId: string) => {
    return request<AdminClassroomDetailResponse>(`/admin/classes/${encodeURIComponent(classId)}`, {
      method: 'GET',
    });
  },

  getLearningAnalytics: async () => {
    return request<AdminLearningAnalyticsResponse>('/admin/learning-analytics', {
      method: 'GET',
    });
  },

  getAiServiceGovernance: async () => {
    return request<AdminAiGovernanceResponse>('/admin/ai-status', {
      method: 'GET',
    });
  },

  updateAiConfig: async (payload: {
    aiEnabled?: boolean;
    rateLimitPerMinute?: number;
    maxPromptLength?: number;
  }) => {
    return request<{
      config: {
        aiEnabled: boolean;
        rateLimitPerMinute: number;
        maxPromptLength: number;
        updatedAt?: string;
      };
      message?: string;
    }>('/admin/ai/config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getSystemHealthTelemetry: async () => {
    return request<AdminSystemHealthTelemetryResponse>('/admin/system/health', {
      method: 'GET',
    });
  },

  listSystemAlerts: async (params?: { status?: string; category?: string; page?: number; limit?: number }) => {
    const qp = new URLSearchParams();
    if (params?.status) qp.set('status', params.status);
    if (params?.category) qp.set('category', params.category);
    if (params?.page) qp.set('page', String(params.page));
    if (params?.limit) qp.set('limit', String(params.limit));
    const qs = qp.toString();
    return request<{ alerts: AdminSystemAlertItem[]; pagination: PaginationMeta }>(
      `/admin/system/alerts${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  updateSystemAlert: async (
    alertId: string,
    payload: { status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'; resolutionNote?: string }
  ) => {
    return request<{ alert: AdminSystemAlertItem }>(`/admin/system/alerts/${encodeURIComponent(alertId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  listSecurityEvents: async (params?: {
    eventType?: string;
    severity?: string;
    search?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) => {
    const qp = new URLSearchParams();
    if (params?.eventType) qp.set('eventType', params.eventType);
    if (params?.severity) qp.set('severity', params.severity);
    if (params?.search) qp.set('search', params.search);
    if (params?.from) qp.set('from', params.from);
    if (params?.to) qp.set('to', params.to);
    if (params?.page) qp.set('page', String(params.page));
    if (params?.limit) qp.set('limit', String(params.limit));
    const qs = qp.toString();
    return request<{ events: AdminSecurityEventItem[]; pagination: PaginationMeta }>(
      `/admin/security-events${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  listRolesMatrix: async () => {
    return request<{ roles: AdminRoleMatrixItem[] }>('/admin/roles', { method: 'GET' });
  },

  getSystemSettings: async () => {
    return request<{ settings: AdminSystemSettingItem[] }>('/admin/settings', { method: 'GET' });
  },

  updateSystemSetting: async (key: string, valueJson: unknown, description?: string) => {
    return request<{ setting: AdminSystemSettingItem }>(`/admin/settings/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      body: JSON.stringify({ valueJson, ...(description !== undefined ? { description } : {}) }),
    });
  },

  listQuestionExplanations: async (params?: {
    status?: 'ALL' | 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
    section?: 'ALL' | '01' | '02' | '03' | '04';
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const qp = new URLSearchParams();
    if (params?.status) qp.set('status', params.status);
    if (params?.section) qp.set('section', params.section);
    if (params?.search) qp.set('search', params.search);
    if (params?.page) qp.set('page', String(params.page));
    if (params?.limit) qp.set('limit', String(params.limit));
    const qs = qp.toString();
    return request<{
      summary: { total: number; verifiedCount: number; needsReviewCount: number; draftCount: number };
      pagination: PaginationMeta;
      items: AdminQuestionExplanationListItem[];
    }>(`/admin/question-explanations${qs ? `?${qs}` : ''}`, { method: 'GET' });
  },

  updateQuestionExplanation: async (
    questionKey: string,
    payload: {
      conceptTag?: string;
      examPoint?: string;
      correctAnalysis?: string;
      distractorAnalysis?: DistractorAnalysisItem[];
      practicalApplication?: string;
      memoryTip?: string;
      relatedConcepts?: string[];
      status?: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
      reviewReason?: string | null;
    }
  ) => {
    return request<QuestionDeepExplanationDto>(
      `/admin/question-explanations/${encodeURIComponent(questionKey)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  regenerateExplanationDraft: async (questionKey: string) => {
    return request<QuestionDeepExplanationDto>(
      `/admin/question-explanations/${encodeURIComponent(questionKey)}/regenerate-draft`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  // CTK-ADMIN-CORE-01: Student Detailed Governance
  getStudentLearningDetail: async (studentId: string) => {
    return request<AdminStudentLearningDetailResponse>(
      `/admin/students/${encodeURIComponent(studentId)}/detail`,
      { method: 'GET' }
    );
  },

  // Teacher Profile Management
  listTeachers: async (search?: string) => {
    const qp = new URLSearchParams();
    if (search?.trim()) qp.set('search', search.trim());
    const qs = qp.toString();
    return request<{ teachers: AdminTeacherItem[] }>(`/admin/teachers${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  updateTeacherProfile: async (
    teacherId: string,
    payload: { schoolName?: string; department?: string; title?: string | null; isVerified?: boolean }
  ) => {
    return request<{ teacherProfile: AdminTeacherProfileItem }>(
      `/admin/teachers/${encodeURIComponent(teacherId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  // Admin Classroom CRUD & Member / Announcement / Assignment Governance
  createClassroom: async (payload: {
    name: string;
    description?: string | null;
    teacherId: string;
    certificationCode?: string;
  }) => {
    return request<{ classroom: AdminClassroomItem }>('/admin/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateClassroom: async (
    classId: string,
    payload: { name?: string; description?: string | null; status?: 'ACTIVE' | 'ARCHIVED'; teacherId?: string }
  ) => {
    return request<{ classroom: AdminClassroomItem }>(`/admin/classes/${encodeURIComponent(classId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  addClassroomMember: async (
    classId: string,
    payload: { studentId?: string; studentEmail?: string; seatNumber?: string | null }
  ) => {
    return request<{ member: unknown }>(`/admin/classes/${encodeURIComponent(classId)}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  removeClassroomMember: async (classId: string, studentId: string) => {
    return request<{ classId: string; studentId: string }>(
      `/admin/classes/${encodeURIComponent(classId)}/members/${encodeURIComponent(studentId)}`,
      { method: 'DELETE' }
    );
  },

  listClassroomAnnouncements: async (classId: string) => {
    return request<{ announcements: AnnouncementItem[] }>(
      `/admin/classes/${encodeURIComponent(classId)}/announcements`,
      { method: 'GET' }
    );
  },

  createClassroomAnnouncement: async (
    classId: string,
    payload: { title: string; content: string; isPinned?: boolean }
  ) => {
    return request<{ announcement: AnnouncementItem }>(
      `/admin/classes/${encodeURIComponent(classId)}/announcements`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  createClassroomAssignment: async (
    classId: string,
    payload: {
      title: string;
      type: 'MOCK_EXAM' | 'PRACTICAL_TASK';
      practicalTaskId?: string | null;
      examPaperId?: string | null;
      deadline: string;
      passingScore?: number;
    }
  ) => {
    return request<{ assignment: unknown }>(`/admin/classes/${encodeURIComponent(classId)}/assignments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteClassroomAssignment: async (classId: string, assignmentId: string) => {
    return request<{ id: string }>(
      `/admin/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}`,
      { method: 'DELETE' }
    );
  },

  // HTML File Management & Direct Isolated Links
  listHtmlMaterials: async (params?: { status?: string; category?: string; search?: string }) => {
    const qp = new URLSearchParams();
    if (params?.status) qp.set('status', params.status);
    if (params?.category) qp.set('category', params.category);
    if (params?.search) qp.set('search', params.search);
    const qs = qp.toString();
    return request<{ materials: AdminHtmlMaterialItem[] }>(
      `/admin/html-materials${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  getHtmlMaterialDetail: async (id: string) => {
    return request<{ material: AdminHtmlMaterialDetail }>(
      `/admin/html-materials/${encodeURIComponent(id)}`,
      { method: 'GET' }
    );
  },

  createHtmlMaterial: async (payload: {
    slug: string;
    title: string;
    category?: 'PRACTICAL_REF' | 'LESSON' | 'INTERACTIVE' | 'GENERAL';
    description?: string | null;
    entryFile?: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    accessLevel?: 'PUBLIC' | 'AUTHENTICATED';
    summaryNote?: string;
    files: AdminHtmlMaterialFileInput[];
  }) => {
    return request<{ material: AdminHtmlMaterialItem }>('/admin/html-materials', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateHtmlMaterial: async (
    id: string,
    payload: Partial<{
      title: string;
      category: 'PRACTICAL_REF' | 'LESSON' | 'INTERACTIVE' | 'GENERAL';
      description: string | null;
      entryFile: string;
      status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
      accessLevel: 'PUBLIC' | 'AUTHENTICATED';
      summaryNote: string;
      files: AdminHtmlMaterialFileInput[];
    }>
  ) => {
    return request<{ material: AdminHtmlMaterialItem }>(
      `/admin/html-materials/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  deleteHtmlMaterial: async (id: string) => {
    return request<{ id: string; slug: string }>(
      `/admin/html-materials/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  getPublicHtmlMaterialMeta: async (slug: string, preview = false) => {
    return request<AdminHtmlMaterialItem>(
      `/resources/html/${encodeURIComponent(slug)}/meta${preview ? '?preview=1' : ''}`,
      { method: 'GET' }
    );
  },

  // Game Configs & Participation Telemetry (PostgreSQL backed)
  listGameConfigs: async () => {
    return request<{
      configs: AdminGameConfigDbItem[];
      recentSessions: AdminGameSessionLog[];
    }>('/admin/game-configs', { method: 'GET' });
  },

  updateGameConfig: async (
    gameType: 'puzzle' | 'css' | 'bug-hunter' | 'quiz-rush' | 'web-builder',
    payload: Partial<{
      isEnabled: boolean;
      timeLimitSeconds: number;
      tolerancePercentage: number;
      scoreMultiplier: number;
      levelCount: number;
      questionCount: number;
    }>
  ) => {
    return request<{ config: AdminGameConfigDbItem }>(
      `/admin/game-configs/${encodeURIComponent(gameType)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  resetGameConfigs: async () => {
    return request<{
      configs: AdminGameConfigDbItem[];
      recentSessions: AdminGameSessionLog[];
    }>('/admin/game-configs/reset', { method: 'POST', body: JSON.stringify({}) });
  },

  // Backups & Deployment Logs
  listBackups: async () => {
    return request<{ backups: AdminBackupRecordItem[] }>('/admin/system/backups', { method: 'GET' });
  },

  createBackupRecord: async (payload: {
    backupType: 'CURRICULUM_SNAPSHOT' | 'QUESTION_BANK_SNAPSHOT' | 'CONFIG_SNAPSHOT';
    notes?: string;
  }) => {
    return request<{ record: AdminBackupRecordItem }>('/admin/system/backups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listDeploymentLogs: async () => {
    return request<{
      runtime: {
        nodeEnv: string;
        frontendUrl: string;
        renderServiceName: string | null;
        renderGitCommit: string | null;
        gasEnvironment: string | null;
        emailProvider: string;
        senderEmail: string;
      };
      logs: AdminDeploymentLogItem[];
    }>('/admin/system/deployments', { method: 'GET' });
  },

  createDeploymentLog: async (payload: {
    environment: 'local' | 'staging' | 'production';
    serviceName: string;
    gitBranch?: string;
    gitSha?: string;
    status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'RECORDED';
    notes?: string;
  }) => {
    return request<{ log: AdminDeploymentLogItem }>('/admin/system/deployments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export interface AdminStudentLearningDetailResponse {
  student: {
    id: string;
    email: string;
    displayName: string;
    status: string;
    createdAt: string;
    roles: string[];
    profile?: { nickname?: string | null; educationLevel?: string | null; bio?: string | null; timezone?: string } | null;
  };
  enrolledClasses: Array<{ classId: string; name: string; joinCode: string; teacherName: string; joinedAt: string }>;
  unitProgresses: Array<{
    subjectCode: string;
    subjectTitle: string;
    completedQuestions: number;
    accuracyRate: number;
    status: string;
    lastStudiedAt: string;
  }>;
  wrongQuestions: Array<{
    id: string;
    questionId: string;
    officialNumber?: number | null;
    subjectTitle: string;
    questionText: string;
    wrongCount: number;
    masteryStatus: string;
    lastWrongAt: string;
  }>;
  bookmarks: Array<{
    id: string;
    questionId: string;
    officialNumber?: number | null;
    subjectTitle: string;
    questionText: string;
    note?: string | null;
    createdAt: string;
  }>;
  resourceAnnotations: Array<{
    id: string;
    assetKey: string;
    pageNumber: number;
    readingPage: number;
    bookmarked: boolean;
    personalNote?: string | null;
    highlightCount: number;
    updatedAt: string;
  }>;
  practicalProgresses: Array<{
    id: string;
    taskNumber: number;
    taskCode: string;
    taskTitle: string;
    status: string;
    practiceCount: number;
    completedAt?: string | null;
    updatedAt: string;
  }>;
  examAttempts: Array<{
    id: string;
    paperTitle: string;
    score?: number | null;
    correctCount?: number | null;
    totalQuestions?: number | null;
    status: string;
    startedAt: string;
    submittedAt?: string | null;
  }>;
  studySummary: {
    recentLoggedMinutes: number;
    recentLogsCount: number;
    recentActivity: Array<{ studyDate: string; activityType: string; durationSec: number }>;
  };
  gamePlaySessions: Array<{
    id: string;
    gameType: string;
    level: number;
    score: number;
    accuracyPct?: number | null;
    createdAt: string;
  }>;
}

export interface AdminTeacherProfileItem {
  id: string;
  userId: string;
  schoolName: string;
  department: string;
  title?: string | null;
  isVerified: boolean;
}

export interface AdminTeacherItem {
  id: string;
  email: string;
  displayName: string;
  status: string;
  createdAt: string;
  teacherProfile?: AdminTeacherProfileItem | null;
  classCount: number;
  classes: Array<{ id: string; name: string; status: string; studentCount: number }>;
  latestApplication?: { id: string; status: string; schoolName: string; reviewedAt?: string | null } | null;
}

export interface AdminHtmlMaterialFileInput {
  relativePath: string;
  contentText: string;
  encoding?: 'utf8' | 'base64';
  mimeType?: string;
}

export interface AdminHtmlMaterialItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  description?: string | null;
  entryFile: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  accessLevel: 'PUBLIC' | 'AUTHENTICATED';
  version: number;
  totalBytes: number;
  fileCount: number;
  filesManifestJson: Array<{ relativePath: string; mimeType: string; sizeBytes: number; sha256Hash: string }>;
  directSiteHash: string;
  isolatedRenderUrl: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; displayName: string } | null;
  updatedBy?: { id: string; displayName: string } | null;
}

export interface AdminHtmlMaterialDetail extends AdminHtmlMaterialItem {
  files: Array<{
    id: string;
    relativePath: string;
    mimeType: string;
    encoding: 'utf8' | 'base64';
    contentText: string;
    sizeBytes: number;
    sha256Hash: string;
  }>;
  revisions: Array<{
    id: string;
    version: number;
    title: string;
    entryFile: string;
    status: string;
    summaryNote?: string | null;
    createdAt: string;
    createdBy?: { id: string; displayName: string } | null;
  }>;
}

export interface AdminGameConfigDbItem {
  id: string;
  gameType: 'puzzle' | 'css' | 'bug-hunter' | 'quiz-rush' | 'web-builder';
  gameName: string;
  isEnabled: boolean;
  timeLimitSeconds: number;
  tolerancePercentage: number;
  scoreMultiplier: number;
  levelCount: number;
  questionCount: number;
  updatedAt: string;
  stats: {
    totalPlays: number;
    averageScore: number | null;
    averageAccuracyPct: number | null;
  };
}

export interface AdminGameSessionLog {
  id: string;
  gameType: string;
  level: number;
  score: number;
  accuracyPct?: number | null;
  durationSeconds: number;
  completed: boolean;
  createdAt: string;
  player?: { id: string; displayName: string; email: string } | null;
}

export interface AdminBackupRecordItem {
  id: string;
  backupType: string;
  scope: string;
  status: string;
  targetLabel: string;
  sizeBytes: number;
  checksumSha256?: string | null;
  summaryJson?: Record<string, unknown> | null;
  createdAt: string;
  createdBy?: { id: string; displayName: string; email: string } | null;
}

export interface AdminDeploymentLogItem {
  id: string;
  environment: string;
  serviceName: string;
  gitBranch?: string | null;
  gitSha?: string | null;
  status: string;
  notes?: string | null;
  createdAt: string;
  recordedBy?: { id: string; displayName: string } | null;
}

export interface AdminDashboardMetricsResponse {
  generatedAt: string;
  rangeDays: 7 | 30;
  summary: {
    studentsTotal: number;
    teachersTotal: number;
    adminsTotal: number;
    systemOperatorsTotal: number;
    pendingTeacherApplications: number;
    approvedTeacherApplications: number;
    rejectedTeacherApplications: number;
    newUsersToday: number;
    dailyLoginsToday: number;
    learningActivitiesToday: number;
    theoryPracticeEventsCount: number;
    mockExamsCompletedCount: number;
    practicalPracticesCount: number;
    apiHealthStatus: 'healthy' | 'degraded';
    databaseStatus: 'connected' | 'disconnected';
    databaseLatencyMs: number | null;
    gasServiceState: 'CONFIGURED_UNPROBED' | 'DEGRADED' | 'NOT_CONFIGURED';
    pendingSystemAlertsCount: number;
  };
  trends: {
    hasUserGrowthData: boolean;
    hasLearningTrendData: boolean;
    hasTeacherTrendData: boolean;
    hasErrorTrendData: boolean;
    userGrowth: Array<{ date: string; count: number }>;
    learningActivity: Array<{ date: string; exams: number; practicals: number }>;
    teacherApplications: Array<{ date: string; submitted: number; approved: number; rejected: number }>;
    systemErrors: Array<{ date: string; count: number }>;
  };
}

export interface AdminUserDetailResponse {
  id: string;
  email: string;
  displayName: string;
  status: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  hasLocalPassword?: boolean;
  authProviders?: Array<'EMAIL' | 'GOOGLE'>;
  googleLinked?: boolean;
  googleEmailVerified?: boolean;
  identities?: Array<{
    id: string;
    provider: string;
    providerEmail: string | null;
    providerEmailVerified: boolean;
    displayName: string | null;
    linkedAt: string | null;
    lastLoginAt: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  roles: string[];
  teacherProfile?: { schoolName: string; department: string; title?: string | null; isVerified: boolean } | null;
  teacherApplications: Array<{ id: string; schoolName: string; subject: string; status: string; createdAt: string }>;
  createdClasses: Array<{ id: string; name: string; status: string; joinCode: string; _count: { enrollments: number } }>;
  classEnrollments: Array<{ class: { id: string; name: string; status: string; creator: { displayName: string } } }>;
  sessions: Array<{ id: string; createdAt: string; expiresAt: string; revokedAt?: string | null; ipAddress?: string | null }>;
  examAttempts: Array<{ id: string; score?: number | null; submittedAt?: string | null; startedAt: string }>;
  practicalProgresses: Array<{ id: string; taskId: string; status: string; practiceCount: number; completedAt?: string | null }>;
  _count: { wrongQuestions: number; questionBookmarks: number; studyTimeLogs: number; aiChatSessions: number };
  recentAuditLogs: Array<{ id: string; action: string; details?: string | null; ipAddress?: string | null; createdAt: string }>;
}

export interface AdminStudentItem {
  id: string;
  email: string;
  displayName: string;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  enrolledClassCount: number;
  wrongQuestionsCount: number;
  completedExamsCount: number;
  averageExamScore: number | null;
  practicalStartedCount: number;
  practicalCompletedCount: number;
}

export interface AdminClassroomItem {
  id: string;
  name: string;
  description?: string | null;
  joinCode: string;
  status: string;
  createdAt: string;
  teacher: { id: string; displayName: string; email: string };
  certification: { code: string; name: string };
  studentCount: number;
  assignmentCount: number;
}

export interface AdminClassroomDetailResponse {
  id: string;
  name: string;
  description?: string | null;
  joinCode: string;
  status: string;
  teacher: { id: string; displayName: string; email: string };
  certification: { code: string; name: string };
  assignments: Array<{ id: string; title: string; type: string; deadline: string; passingScore: number }>;
  students: Array<{
    id: string;
    displayName: string;
    email: string;
    status: string;
    joinedAt: string;
    examsCompleted: number;
    averageScore: number | null;
    practicalCompletedCount: number;
    wrongQuestionsCount: number;
  }>;
  hotspots: Array<{
    questionId: string;
    wrongCount: number;
    question: { id: string; officialNumber?: number | null; questionText: string; subject: { code: string; title: string } } | null;
  }>;
}

export interface AdminLearningAnalyticsResponse {
  generatedAt: string;
  theory: {
    subjects: Array<{ code: string; title: string; questionCount: number; practicedEvents: number; averageAccuracy: number | null }>;
    topWrongHotspots: Array<{
      questionId: string;
      wrongCount: number;
      question: { id: string; officialNumber?: number | null; questionText: string; subject: { code: string; title: string } } | null;
    }>;
  };
  mockExam: {
    totalAttemptsStarted: number;
    totalCompleted: number;
    completionRatePct: number | null;
    averageScore: number | null;
    scoreBands: { under60: number; s60to69: number; s70to79: number; s80to89: number; s90to100: number };
  };
  practical: {
    totalStudySeconds: number;
    studySessionCount: number;
    groups: Array<{ taskNumber: number; groupLabel: string; startedCount: number; completedCount: number; averageCompletionPct: number | null }>;
    bottleneckSteps: Array<{
      stepId: string;
      incompleteUsersCount: number;
      step: { id: string; stepNumber: number; title: string; task: { taskNumber: number; title: string } } | null;
    }>;
  };
}

export interface AdminAiGovernanceResponse {
  generatedAt: string;
  providerMode: 'OFFLINE_RULES' | 'DISABLED' | 'OLLAMA_QWEN_RAG' | 'LOCAL_RAG_SOCRATIC' | string;
  externalProviderConnected: boolean;
  usage: {
    aiCoachSessions: number;
    aiCoachMessages: number;
    weaknessDiagnosesCount: number;
    tokenUsage: number | null;
    estimatedCostUsd: number | null;
    averageLatencyMs: number | null;
  };
  localLlm?: {
    enabled?: boolean;
    ollamaReachable?: boolean;
    ollamaConnected?: boolean;
    qwenModelReady?: boolean;
    activeModel?: string;
    ollamaModel?: string;
    license?: string;
    langflowConfigured?: boolean;
    langflowConnected?: boolean;
    ragCorpusCount?: number;
    ragIndexCount?: number;
    requestsTotal?: number;
    errorsTotal?: number;
    rateLimitPerMinute?: number;
    maxPromptLength?: number;
  };
  config?: {
    aiEnabled: boolean;
    rateLimitPerMinute: number;
    maxPromptLength: number;
    updatedAt?: string;
  };
  transparencyNotice: string;
}

export interface AdminSystemHealthTelemetryResponse {
  checkedAt: string;
  api: {
    status: 'healthy' | 'degraded';
    environment: string;
    uptimeSeconds: number;
    highSeveritySecurityEvents24h: number;
    rateLimited24h?: number;
  };
  apm?: {
    windowMinutes: number;
    recentRequests: number;
    requestsPerMinute: number;
    avgLatencyMs: number | null;
    p50LatencyMs: number | null;
    p95LatencyMs: number | null;
    recent4xx: number;
    recent5xx: number;
    recent429: number;
    errorRatePct: number;
    lifetime: {
      totalRequests: number;
      total4xx: number;
      total5xx: number;
      total429: number;
    };
    hotspots: Array<{
      method: string;
      route: string;
      count: number;
      errors: number;
      avgLatencyMs: number;
      maxLatencyMs: number;
    }>;
  };
  database: {
    status: 'connected' | 'disconnected';
    latencyMs: number | null;
    sizeBytes?: number | null;
    activeConnections?: number | null;
    totalTablesCount: number;
    requiredTablesStatus: Array<{ tableName: string; exists: boolean }>;
    migrationsApplied: Array<{ migration_name: string; finished_at: string | null }>;
  };
  render: {
    source: string;
    serviceName: string | null;
    deployedGitSha: string | null;
    frontendUrl: string;
    note: string;
  };
  storage: {
    configured: boolean;
    status: 'AVAILABLE' | 'DEGRADED' | 'NOT_CONFIGURED' | 'BLOCKED_PROD';
    buckets: Array<{ name: string; exists: boolean | null; public: boolean | null }>;
    note: string;
  };
  gas: {
    configured: boolean;
    environment: string | null;
    status: 'HEALTHY' | 'UNCONFIGURED' | 'ERROR';
    detail: string;
  };
}

export interface AdminSystemAlertItem {
  id: string;
  category: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  title: string;
  message: string;
  source: string;
  createdAt: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
  acknowledgedBy?: { displayName: string; email: string } | null;
  resolvedBy?: { displayName: string; email: string } | null;
}

export interface AdminSecurityEventItem {
  id: string;
  eventType: string;
  severity: string;
  userId?: string | null;
  actorEmailMasked?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestPath?: string | null;
  requestMethod?: string | null;
  requestId?: string | null;
  detailsJson?: unknown;
  createdAt: string;
}

export interface AdminRoleMatrixItem {
  role: string;
  label: string;
  memberCount: number;
  permissions: string[];
  restrictions: string[];
}

export interface AdminSystemSettingItem {
  key: string;
  category: string;
  valueJson: unknown;
  description?: string | null;
  isPublic: boolean;
  updatedAt?: string | null;
}

export interface AdminPracticalStepItem {
  id: string;
  version: string;
  stepNumber: number;
  title: string;
  description: string;
  pitfallWarning?: string | null;
  updatedAt?: string;
}

export interface AdminPracticalTaskItem {
  id: string;
  taskCode: string;
  taskNumber: number;
  title: string;
  theme: string;
  canvasWidth: string;
  estimatedMinutes: number;
  materialPath: string;
  status: 'AVAILABLE' | 'MAINTENANCE' | string;
  stepCount: number;
  practiceCount: number;
  updatedAt?: string;
  steps: AdminPracticalStepItem[];
}

export interface AdminQuestionOptionItem {
  id: string;
  key: 'A' | 'B' | 'C' | 'D' | string;
  text: string;
  displayOrder: number;
}

export interface AdminQuestionSubjectOption {
  id: string;
  code: string;
  title: string;
  questionCount: number;
}

export interface AdminQuestionItem {
  id: string;
  officialNumber?: number | null;
  questionText: string;
  codeSnippet?: string | null;
  questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | string;
  correctAnswer: string;
  explanation: string;
  sourceName: string;
  sourceVersion: string;
  status: 'ACTIVE' | 'DEPRECATED' | string;
  createdAt?: string;
  updatedAt?: string;
  subject: {
    id: string;
    code: string;
    title: string;
    certification?: { code: string; name: string };
  };
  options: AdminQuestionOptionItem[];
}

export interface AdminQuestionsListResponse {
  questions: AdminQuestionItem[];
  subjects: AdminQuestionSubjectOption[];
  pagination: PaginationMeta;
}

export interface PlatformOverviewResponse {
  users: {
    total: number;
    active: number;
    students: number;
    teachers: number;
    admins: number;
  };
  classrooms: {
    total: number;
    active: number;
  };
  content: {
    officialQuestionsCount: number;
    examAttemptsTaken: number;
    practicalPracticesCount: number;
  };
  governance: {
    pendingTeacherApplications: number;
    totalAuditLogs: number;
  };
}

export interface AdminUserItem {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  status: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  hasLocalPassword?: boolean;
  authProviders?: Array<'EMAIL' | 'GOOGLE'>;
  googleLinked?: boolean;
  googleEmailVerified?: boolean;
  googleLinkedAt?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  roles: string[];
  activityCounts?: {
    exams: number;
    practicals: number;
    enrolledClasses: number;
  };
}

export interface AdminUsersListResponse {
  users: AdminUserItem[];
  pagination: PaginationMeta;
}

export interface ClassroomItem {
  id: string;
  name: string;
  joinCode: string;
  description?: string | null;
  certificationId: string;
  creatorId: string;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  memberCount?: number;
  certification?: {
    id: string;
    name: string;
    code: string;
  };
}

export interface EnrolledClassItem {
  enrollmentId: string;
  seatNumber?: string | null;
  joinedAt: string;
  class: ClassroomItem & {
    creator?: {
      id: string;
      displayName: string;
      email: string;
    };
  };
}

export interface ClassroomMemberItem {
  enrollmentId: string;
  studentId: string;
  displayName: string;
  email: string;
  seatNumber?: string | null;
  joinedAt: string;
}

export const DEMO_CLASSROOMS_STORAGE_KEY = 'ctk_demo_classrooms';
export const DEMO_ENROLLMENTS_STORAGE_KEY = 'ctk_demo_enrolled_classrooms';

export const classroomApi = {
  createClassroom: async (data: { name: string; description?: string; certificationId: string }) => {
    if (isDemoMode) {
      const stored = sessionStorage.getItem(DEMO_CLASSROOMS_STORAGE_KEY);
      const classes: ClassroomItem[] = stored ? JSON.parse(stored) : [];
      const newClass: ClassroomItem = {
        id: `demo-class-${Date.now()}`,
        name: data.name,
        description: data.description || null,
        certificationId: data.certificationId,
        creatorId: 'demo-teacher',
        joinCode: '23456789'.slice(0, 8),
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        memberCount: 0,
      };
      classes.unshift(newClass);
      sessionStorage.setItem(DEMO_CLASSROOMS_STORAGE_KEY, JSON.stringify(classes));
      return { success: true, data: { classroom: newClass } };
    }
    return request<{ classroom: ClassroomItem }>('/classrooms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMyTeachingClassrooms: async () => {
    if (isDemoMode) {
      const stored = sessionStorage.getItem(DEMO_CLASSROOMS_STORAGE_KEY);
      const classes: ClassroomItem[] = stored
        ? JSON.parse(stored)
        : [
            {
              id: 'demo-class-1',
              name: '高一資訊科技甲班',
              description: '104300 網頁設計丙級術科輔導',
              certificationId: 'web-design-c',
              creatorId: 'demo-teacher',
              joinCode: '8K9MN2PX',
              status: 'ACTIVE' as const,
              createdAt: '2026-10-01T08:00:00.000Z',
              memberCount: 28,
            },
          ];
      return { success: true, data: { classrooms: classes } };
    }
    return request<{ classrooms: ClassroomItem[] }>('/classrooms/my-teaching', {
      method: 'GET',
    });
  },

  getMyEnrolledClassrooms: async () => {
    if (isDemoMode) {
      const stored = sessionStorage.getItem(DEMO_ENROLLMENTS_STORAGE_KEY);
      const enrolled: EnrolledClassItem[] = stored
        ? JSON.parse(stored)
        : [
            {
              enrollmentId: 'demo-enroll-1',
              seatNumber: '12',
              joinedAt: '2026-10-02T09:00:00.000Z',
              class: {
                id: 'demo-class-1',
                name: '高一資訊科技甲班',
                description: '104300 網頁設計丙級術科輔導',
                certificationId: 'web-design-c',
                creatorId: 'demo-teacher',
                joinCode: '8K9MN2PX',
                status: 'ACTIVE' as const,
                createdAt: '2026-10-01T08:00:00.000Z',
                creator: {
                  id: 'demo-teacher',
                  displayName: '示範認證教師',
                  email: 'teacher.demo@codetoknow.edu',
                },
              },
            },
          ];
      return { success: true, data: { enrolled } };
    }
    return request<{ enrolled: EnrolledClassItem[] }>('/classrooms/my-enrolled', {
      method: 'GET',
    });
  },

  joinClassroom: async (data: { joinCode: string; seatNumber?: string }) => {
    if (isDemoMode) {
      const code = data.joinCode.trim().toUpperCase();
      const stored = sessionStorage.getItem(DEMO_ENROLLMENTS_STORAGE_KEY);
      const enrolled: EnrolledClassItem[] = stored ? JSON.parse(stored) : [];
      const newEnroll: EnrolledClassItem = {
        enrollmentId: `demo-enroll-${Date.now()}`,
        seatNumber: data.seatNumber || null,
        joinedAt: new Date().toISOString(),
        class: {
          id: `demo-class-${code}`,
          name: '高一資訊科技甲班',
          description: '104300 網頁設計丙級術科輔導',
          certificationId: 'web-design-c',
          creatorId: 'demo-teacher',
          joinCode: code,
          status: 'ACTIVE',
          createdAt: new Date().toISOString(),
          creator: {
            id: 'demo-teacher',
            displayName: '示範認證教師',
            email: 'teacher.demo@codetoknow.edu',
          },
        },
      };
      enrolled.unshift(newEnroll);
      sessionStorage.setItem(DEMO_ENROLLMENTS_STORAGE_KEY, JSON.stringify(enrolled));
      return {
        success: true,
        message: '成功加入班級！',
        data: {
          enrollmentId: newEnroll.enrollmentId,
          classId: newEnroll.class.id,
          className: newEnroll.class.name,
          teacherName: '示範認證教師',
          joinedAt: newEnroll.joinedAt,
        },
      };
    }
    return request<{
      enrollmentId: string;
      classId: string;
      className: string;
      teacherName: string;
      joinedAt: string;
    }>('/classrooms/join', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getClassroomMembers: async (classId: string) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          class: {
            id: classId,
            name: '高一資訊科技甲班',
            joinCode: '8K9MN2PX',
            status: 'ACTIVE',
          },
          members: [
            {
              enrollmentId: 'mem-1',
              studentId: 'demo-student',
              displayName: '訪客示範學員',
              email: 'student.demo@codetoknow.edu',
              seatNumber: '12',
              joinedAt: '2026-10-02T09:00:00.000Z',
            },
          ],
        },
      };
    }
    return request<{
      class: { id: string; name: string; joinCode: string; status: string };
      members: ClassroomMemberItem[];
    }>(`/classrooms/${classId}/members`, {
      method: 'GET',
    });
  },

  removeMember: async (classId: string, studentId: string) => {
    if (isDemoMode) {
      return { success: true, message: '已成功將該學員自班級移除' };
    }
    return request<{ success: boolean; message: string }>(`/classrooms/${classId}/members/${studentId}`, {
      method: 'DELETE',
    });
  },

  getClassroomAnalytics: async (classId: string) => {
    return request<ClassroomAnalyticsResponse>(`/classrooms/${classId}/analytics`, {
      method: 'GET',
    });
  },

  getClassroomHotspots: async (classId: string) => {
    return request<{
      classroomId: string;
      classroomName: string;
      totalStudents: number;
      hotspots: Array<{
        questionId: string;
        officialNumber: number | null;
        sectionCode: string;
        sectionTitle: string;
        questionText: string;
        totalWrongCount: number;
        affectedStudentsCount: number;
        unresolvedCount: number;
      }>;
    }>(`/classrooms/${classId}/hotspots`, {
      method: 'GET',
    });
  },

  getStudentClassroomProgress: async (classId: string, studentId: string) => {
    return request<StudentClassroomProgressResponse>(`/classrooms/${classId}/students/${studentId}/progress`, {
      method: 'GET',
    });
  },

  createAssignment: async (
    classId: string,
    data: {
      title: string;
      type: 'MOCK_EXAM' | 'PRACTICAL_TASK';
      examPaperId?: string | null;
      practicalTaskId?: string | null;
      deadline: string;
      passingScore?: number;
    }
  ) => {
    return request<{ assignment: ClassAssignmentItem }>(`/classrooms/${classId}/assignments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  listAssignments: async (classId: string) => {
    return request<{ assignments: ClassAssignmentItem[] }>(`/classrooms/${classId}/assignments`, {
      method: 'GET',
    });
  },

  deleteAssignment: async (classId: string, assignmentId: string) => {
    return request<{ success: boolean; message: string }>(`/classrooms/${classId}/assignments/${assignmentId}`, {
      method: 'DELETE',
    });
  },

  getAssignmentSubmissions: async (classId: string, assignmentId: string) => {
    return request<{
      assignment: ClassAssignmentItem;
      submissions: Array<{
        student: {
          id: string;
          email: string;
          displayName: string;
          avatarUrl?: string | null;
        };
        status: 'COMPLETED' | 'PENDING';
        isCompleted: boolean;
        score: number | null;
        isPassed: boolean | null;
        submittedAt: string | null;
      }>;
    }>(`/classrooms/${classId}/assignments/${assignmentId}/submissions`, {
      method: 'GET',
    });
  },

  updateClassroom: async (
    classId: string,
    data: { name?: string; description?: string | null; status?: 'ACTIVE' | 'ARCHIVED' }
  ) => {
    return request<{ classroom: ClassroomItem }>(`/classrooms/${classId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteOrArchiveClassroom: async (classId: string) => {
    return request<{ action: 'DELETED' | 'ARCHIVED'; id: string; status?: string; message: string }>(
      `/classrooms/${classId}`,
      { method: 'DELETE' }
    );
  },

  downloadRosterExport: async (classId: string, format: 'xlsx' | 'csv') => {
    return downloadAuthenticatedFile(`/classrooms/${classId}/roster-export?format=${format}`, `班級名單.${format}`);
  },

  downloadAnalyticsExport: async (classId: string, format: 'xlsx' | 'csv' | 'pdf') => {
    return downloadAuthenticatedFile(
      `/classrooms/${classId}/analytics-export?format=${format}`,
      `班級學習統計.${format}`
    );
  },
};

export interface ClassAssignmentItem {
  id: string;
  classId: string;
  title: string;
  type: 'MOCK_EXAM' | 'PRACTICAL_TASK';
  examPaperId?: string | null;
  practicalTaskId?: string | null;
  deadline: string;
  passingScore: number;
  createdAt: string;
  updatedAt: string;
  stats?: {
    totalStudents: number;
    completedCount: number;
  };
  submission?: {
    isCompleted: boolean;
    score: number | null;
    isPassed: boolean | null;
    submittedAt: string | null;
  };
  class?: {
    id: string;
    name: string;
    joinCode: string;
    creator?: {
      id: string;
      displayName: string;
      email: string;
    };
  };
  examPaper?: {
    id: string;
    title: string;
    totalQuestions?: number;
    timeLimitMinutes?: number;
  } | null;
  practicalTask?: {
    id: string;
    taskNumber: number;
    title: string;
  } | null;
}

export interface ClassroomAnalyticsResponse {
  classId: string;
  className: string;
  certificationName: string;
  totalStudents: number;
  activeStudentsCount: number;
  examStats: {
    totalExamsTaken: number;
    passedExamsCount: number;
    passRate: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
  };
  practicalStats: {
    averageCompletedStepsVA: number;
    averageCompletedStepsVB: number;
    studentsWithPracticalRecords: number;
  };
  wrongQuestionStats: {
    totalUnresolved: number;
    totalMastered: number;
  };
}

export interface StudentClassroomProgressResponse {
  student: {
    id: string;
    email: string;
    displayName: string;
    seatNumber?: string | null;
    joinedAt: string;
  };
  class: {
    id: string;
    name: string;
  };
  exams: {
    totalTaken: number;
    history: Array<{
      id: string;
      paperTitle: string;
      score: number | null;
      isPassed: boolean;
      correctCount: number;
      wrongCount: number;
      submittedAt: string | null;
    }>;
  };
  practicals: Array<{
    taskId: string;
    taskNumber: number;
    taskTitle: string;
    version: string;
    completedStepsCount: number;
    hasSavedCode: boolean;
    lastPracticedAt: string | null;
  }>;
  wrongQuestions: {
    total: number;
    unresolved: number;
  };
}

// ============================================================================
// Question & Certification API
// ============================================================================

export interface QueryQuestionsParams {
  certificationCode?: string;
  subjectCode?: string;
  workItem?: '01' | '02' | '03' | '04';
  questionType?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
  search?: string;
  page?: number;
  limit?: number;
  random?: boolean;
}

export interface QuestionOptionItem {
  key: string;
  text: string;
}

export interface ApiQuestionItem {
  id: string;
  officialNumber: number;
  officialSection: '01' | '02' | '03' | '04';
  sectionName: string;
  question: string;
  codeSnippet?: string | null;
  questionType: string;
  difficulty: 'easy' | 'medium' | 'hard';
  correctAnswer: string;
  explanation: string;
  sourceName: string;
  sourceVersion: string;
  options: QuestionOptionItem[];
}

export interface QuestionListResponse {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
  questions: ApiQuestionItem[];
}

export const questionApi = {
  getCertifications: async () => {
    return request<Array<{
      id: string;
      code: string;
      name: string;
      level: string;
      category: string;
      officialVersion: string;
      subjects: Array<{
        id: string;
        code: string;
        title: string;
        examType: string;
        questionCount: number;
      }>;
    }>>('/certifications', { method: 'GET' });
  },

  getQuestions: async (params?: QueryQuestionsParams) => {
    const searchParams = new URLSearchParams();
    if (params) {
      if (params.certificationCode) searchParams.append('certificationCode', params.certificationCode);
      if (params.subjectCode) searchParams.append('subjectCode', params.subjectCode);
      if (params.workItem) searchParams.append('workItem', params.workItem);
      if (params.questionType) searchParams.append('questionType', params.questionType);
      if (params.search) searchParams.append('search', params.search);
      if (params.page) searchParams.append('page', String(params.page));
      if (params.limit) searchParams.append('limit', String(params.limit));
      if (params.random !== undefined) searchParams.append('random', String(params.random));
    }
    const queryStr = searchParams.toString();
    const endpoint = `/questions${queryStr ? `?${queryStr}` : ''}`;
    return request<QuestionListResponse>(endpoint, { method: 'GET' });
  },

  getQuestionById: async (id: string) => {
    return request<ApiQuestionItem>(`/questions/${id}`, { method: 'GET' });
  },

  getDeepExplanation: async (questionKey: string) => {
    return request<PersonalizedQuestionAnalysisResponse>(
      `/questions/deep-explanation/${encodeURIComponent(questionKey)}`,
      { method: 'GET' }
    );
  },

  analyzeExplanation: async (
    questionKey: string,
    payload: { selectedAnswer?: 'A' | 'B' | 'C' | 'D'; timeSpentSeconds?: number }
  ) => {
    return request<PersonalizedQuestionAnalysisResponse>(
      `/questions/deep-explanation/${encodeURIComponent(questionKey)}/analyze`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  askExplanationFollowup: async (
    questionKey: string,
    payload: { prompt: string; selectedAnswer?: 'A' | 'B' | 'C' | 'D' }
  ) => {
    return request<ExplanationFollowupResponse>(
      `/questions/deep-explanation/${encodeURIComponent(questionKey)}/followup`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
};

export interface DistractorAnalysisItem {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  concept: string;
  reason: string;
  confusionNote: string;
  whenApplicable: string;
}

export interface QuestionDeepExplanationDto {
  questionId: string;
  officialNumber: number;
  officialSection: '01' | '02' | '03' | '04';
  officialPage: number;
  officialSource?: string;
  chapter?: string;
  correctAnswer?: string;
  correctAnswerText?: string;
  conceptTag: string;
  examPoint: string;
  correctAnalysis: string;
  distractorAnalysis: DistractorAnalysisItem[];
  practicalApplication: string;
  memoryTip: string;
  relatedConcepts: string[];
  status: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
  reviewReason?: string | null;
  source: string;
  version: number;
  updatedAt?: string;
}

export interface PersonalizedQuestionAnalysisResponse {
  question: {
    id: string;
    officialNumber: number;
    officialSection: '01' | '02' | '03' | '04';
    sectionName: string;
    question: string;
    options: Record<'A' | 'B' | 'C' | 'D', string>;
    correctAnswer: 'A' | 'B' | 'C' | 'D';
    officialPage: number;
  };
  explanation: QuestionDeepExplanationDto;
  recommendedQuestions: Array<{
    questionId: string;
    officialNumber: number;
    officialSection: string;
    conceptTag: string;
    question: string;
  }>;
  personalization: {
    mode: 'AUTHENTICATED_CLOUD';
    selectedAnswer: 'A' | 'B' | 'C' | 'D' | null;
    isWrong: boolean;
    selectedDistractor: DistractorAnalysisItem | null;
    history: {
      previousWrongCount: number;
      consecutiveCorrectCount: number;
      masteryStatus: string | null;
      lastUserAnswer: string | null;
      lastAttemptAt: string | null;
      sameWorkItemAccuracyPct: number | null;
      sameWorkItemCompleted: number;
      sameConceptWrongCount: number;
      personalNote: string | null;
    };
    personalizedNarrative: string;
    actionSuggestion: string;
  } | null;
}

export interface ExplanationFollowupResponse {
  questionKey: string;
  prompt: string;
  reply: string;
  groundedInRealHistory: boolean;
}

export interface AdminQuestionExplanationListItem {
  questionId: string;
  officialNumber: number;
  officialSection: '01' | '02' | '03' | '04';
  sectionName: string;
  question: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: QuestionDeepExplanationDto;
}

export interface ApiExamQuestionItem {
  order: number;
  id: string;
  officialNumber: number;
  questionText: string;
  codeSnippet?: string | null;
  questionType: string;
  difficulty: string;
  subject: {
    code: string;
    title: string;
  };
  options: Array<{
    optionId?: string;
    displayLabel?: string;
    key: string;
    text: string;
  }>;
}

export interface GeneratedExamResponse {
  attemptId: string;
  examPaperId: string;
  paperVersionId?: string | null;
  sourceVersionLabel?: string | null;
  assignmentId?: string | null;
  paperTitle: string;
  randomSeed?: string;
  questionOrderMode?: string;
  optionOrderMode?: string;
  pointsPerQuestion?: number;
  passingScore?: number;
  showCorrectAnswer?: boolean;
  showExplanation?: boolean;
  timeLimitMinutes: number;
  totalQuestions: number;
  startedAt: string;
  expiresAt?: string;
  remainingSeconds?: number;
  draftAnswers?: Record<string, string>;
  draftMarked?: Record<string, boolean>;
  questions: ApiExamQuestionItem[];
}

export interface ExamSnapshotItem {
  order: number;
  questionId: string;
  officialNumber?: number | null;
  subjectCode?: string | null;
  subjectTitle?: string | null;
  chapter?: string | null;
  categoryTag?: string | null;
  sourceName?: string | null;
  explanationStatus?: string | null;
  questionType?: string;
  questionText: string;
  options: Array<{
    optionId?: string;
    displayLabel?: string;
    originalKey?: string;
    key: string;
    text: string;
  }>;
  correctAnswer: string | null;
  correctOptionIds?: string[];
  userAnswer?: string | null;
  selectedOptionIds?: string[];
  isCorrect: boolean;
  explanation?: string | null;
  structuredExplanation?: {
    questionId: string;
    officialNumber?: number;
    officialSection?: string;
    officialSource?: string;
    conceptTag?: string;
    examPoint?: string;
    correctAnalysis?: string;
    distractorAnalysis?: Array<{
      key: string;
      text: string;
      concept?: string;
      reason: string;
      confusionNote?: string;
      whenApplicable?: string;
    }>;
    practicalApplication?: string;
    memoryTip?: string;
    relatedConcepts?: string[];
    status?: string;
    reviewReason?: string | null;
    source?: string;
  } | null;
  scoreObtained: number;
}

export interface ExamSectionBreakdown {
  sectionCode: string;
  sectionTitle: string;
  total: number;
  correct: number;
  percentage: number;
}

export interface ExamSubmitResponse {
  attemptId: string;
  status: string;
  randomSeed?: string | null;
  paperVersionId?: string | null;
  sourceVersionLabel?: string | null;
  score: number;
  passingScore?: number;
  isPassed: boolean;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  durationSeconds: number;
  submittedAt: string;
  sectionBreakdown: ExamSectionBreakdown[];
  snapshots: ExamSnapshotItem[];
}

export interface WrongQuestionRecordItem {
  id: string;
  questionId: string;
  officialNumber?: number;
  sectionCode: string;
  sectionTitle: string;
  questionText: string;
  codeSnippet?: string | null;
  options: Array<{ key: string; text: string }>;
  correctAnswer: string;
  explanation: string;
  lastUserAnswer: string;
  wrongCount: number;
  consecutiveCorrectCount: number;
  masteryStatus: 'UNRESOLVED' | 'REVIEWING' | 'MASTERED';
  isResolved: boolean;
  firstWrongAt: string;
  lastAttemptAt: string;
  resolvedAt?: string | null;
}

export interface WrongQuestionsListResponse {
  stats: {
    totalRecorded: number;
    unresolvedCount: number;
    reviewingCount: number;
    masteredCount: number;
    bySection: Record<string, { total: number; unresolved: number; mastered: number }>;
  };
  items: WrongQuestionRecordItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PracticeReviewResult {
  recordId: string;
  questionId: string;
  isCorrect: boolean;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  consecutiveCorrectCount: number;
  masteryStatus: 'UNRESOLVED' | 'REVIEWING' | 'MASTERED';
  isResolved: boolean;
  resolvedAt?: string | null;
  wrongCount: number;
  lastAttemptAt: string;
}

export const examApi = {
  generateExam: async (data?: {
    mode?: 'official_100' | 'practice_60';
    strategy?: 'stratified' | 'random';
    certificationCode?: string;
    examPaperId?: string;
    paperVersionId?: string;
    assignmentId?: string;
    excludeFirstQuestionId?: string;
  }) => {
    return request<GeneratedExamResponse>('/exams/generate', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getActiveAttempt: async () => {
    return request<GeneratedExamResponse | null>('/exams/active', { method: 'GET' });
  },

  getAttemptById: async (attemptId: string) => {
    return request<GeneratedExamResponse>(`/exams/${attemptId}`, { method: 'GET' });
  },

  saveDraftProgress: async (
    attemptId: string,
    data: { answers?: Record<string, string>; markedForReview?: Record<string, boolean> }
  ) => {
    return request<{ attemptId: string; answeredCount: number }>(`/exams/${attemptId}/draft`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  submitExam: async (
    attemptId: string,
    data: { answers: Record<string, string>; durationSeconds?: number }
  ) => {
    return request<ExamSubmitResponse>(`/exams/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getScoreReport: async (attemptId: string) => {
    return request<ExamSubmitResponse>(`/exams/${attemptId}/report`, {
      method: 'GET',
    });
  },

  getHistory: async () => {
    return request<
      Array<{
        id: string;
        paperTitle: string;
        paperVersionId?: string | null;
        paperVersionLabel?: string | null;
        assignmentId?: string | null;
        assignmentTitle?: string | null;
        score: number;
        isPassed: boolean;
        correctCount: number;
        wrongCount: number;
        durationSeconds: number;
        submittedAt: string;
      }>
    >('/exams/history', { method: 'GET' });
  },
};

export const wrongQuestionApi = {
  getWrongQuestions: async (params?: {
    status?: string;
    section?: string;
    page?: number;
    limit?: number;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.append('status', params.status);
    if (params?.section) searchParams.append('section', params.section);
    if (params?.page) searchParams.append('page', String(params.page));
    if (params?.limit) searchParams.append('limit', String(params.limit));
    const queryStr = searchParams.toString();
    return request<WrongQuestionsListResponse>(
      `/wrong-questions${queryStr ? `?${queryStr}` : ''}`,
      { method: 'GET' }
    );
  },

  practiceReview: async (recordId: string, answer: string) => {
    return request<PracticeReviewResult>(`/wrong-questions/${recordId}/practice`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });
  },

  recordWrongQuestion: async (data: {
    questionId: string;
    selectedAnswer?: string;
    source?: 'THEORY_PRACTICE' | 'MOCK_EXAM' | 'MANUAL';
  }) => {
    return request<WrongQuestionRecordItem>('/wrong-questions/record', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

export interface PracticalTaskSummaryItem {
  id: string;
  taskNumber: number;
  taskCode: string;
  title: string;
  theme: string;
  canvasWidth: string;
  estimatedMinutes: number;
  materialPath: string;
  status: string;
  progress: {
    versionA: {
      version: string;
      status: string;
      completedSteps: number;
      totalSteps: number;
      isCompleted: boolean;
      lastPracticedAt?: string | null;
    };
    versionB: {
      version: string;
      status: string;
      completedSteps: number;
      totalSteps: number;
      isCompleted: boolean;
      lastPracticedAt?: string | null;
    };
  };
}

export interface PracticalTaskStepItem {
  id: string;
  stepNumber: number;
  title: string;
  description: string;
  videoUrl?: string | null;
  videoStartSeconds?: number | null;
  pitfallWarning?: string | null;
  isCompleted: boolean;
}

export interface PracticalTaskDetailResponse {
  task: {
    id: string;
    taskNumber: number;
    taskCode: string;
    title: string;
    theme: string;
    canvasWidth: string;
    estimatedMinutes: number;
    materialPath: string;
    defaultHtmlCode: string;
    defaultCssCode: string;
    defaultJsCode: string;
  };
  version: 'VERSION_A' | 'VERSION_B';
  progress: {
    status: string;
    practiceCount: number;
    completedStepsCount: number;
    totalStepsCount: number;
    isCompleted: boolean;
    lastPracticedAt?: string | null;
    savedHtmlCode: string;
    savedCssCode: string;
    savedJsCode: string;
  };
  steps: PracticalTaskStepItem[];
}

export interface PracticalSavedCodeResponse {
  taskId: string;
  taskCode: string;
  version: string;
  hasSavedCode: boolean;
  savedHtmlCode: string;
  savedCssCode: string;
  savedJsCode: string;
  defaultHtmlCode: string;
  defaultCssCode: string;
  defaultJsCode: string;
  lastPracticedAt?: string | null;
}

export interface SavePracticalProgressBody {
  version?: 'VERSION_A' | 'VERSION_B' | 'A' | 'B';
  stepId?: string;
  isStepCompleted?: boolean;
  completedStepNumbers?: number[];
  savedHtmlCode?: string;
  savedCssCode?: string;
  savedJsCode?: string;
  status?: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
}

export interface SavePracticalProgressResponse {
  progressId: string;
  taskId: string;
  version: string;
  status: string;
  completedStepsCount: number;
  totalStepsCount: number;
  isCompleted: boolean;
  lastPracticedAt: string;
}

export const practicalApi = {
  getTasks: async () => {
    return request<PracticalTaskSummaryItem[]>('/practical-tasks', { method: 'GET' });
  },

  getTaskDetails: async (taskId: string | number, version?: string) => {
    const query = version ? `?version=${version}` : '';
    return request<PracticalTaskDetailResponse>(`/practical-tasks/${taskId}${query}`, {
      method: 'GET',
    });
  },

  saveProgress: async (taskId: string | number, data: SavePracticalProgressBody) => {
    return request<SavePracticalProgressResponse>(`/practical-tasks/${taskId}/progress`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSavedCode: async (taskId: string | number, version?: string) => {
    const query = version ? `?version=${version}` : '';
    return request<PracticalSavedCodeResponse>(`/practical-tasks/${taskId}/code${query}`, {
      method: 'GET',
    });
  },
};

// ============================================================================
// Student API
// ============================================================================

export interface StudentDashboardResponse {
  student: {
    id: string;
    email: string;
    displayName: string;
    nickname?: string | null;
    avatarUrl?: string | null;
    avatarType?: string;
    avatarPresetId?: string | null;
    status: string;
    bio?: string | null;
    educationLevel?: string | null;
    timezone?: string | null;
    language?: string | null;
    roles: string[];
    createdAt: string;
  };
  overview: {
    totalExamsTaken: number;
    passedExamsCount: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
    recentScore: number | null;
    recentExamTitle: string | null;
    recentExamDate: string | null;
    wrongQuestionsTotal: number;
    wrongQuestionsUnresolved: number;
    wrongQuestionsMastered: number;
    startedPracticalTasksCount: number;
    totalPracticalStepsCompletedVA: number;
    totalPracticalStepsCompletedVB: number;
    enrolledClassesCount: number;
  };
  examHistory: Array<{
    id: string;
    paperTitle: string;
    score: number | null;
    isPassed: boolean;
    correctCount: number;
    wrongCount: number;
    durationSeconds: number;
    submittedAt: string | null;
  }>;
  wrongStats: {
    total: number;
    unresolved: number;
    reviewing: number;
    mastered: number;
  };
  practicalTasks: Array<{
    taskId: string;
    taskNumber: number;
    taskCode: string;
    title: string;
    versionA: {
      status: string;
      completedSteps: number;
      totalSteps: number;
      hasSavedCode: boolean;
      lastPracticedAt: string | null;
    };
    versionB: {
      status: string;
      completedSteps: number;
      totalSteps: number;
      hasSavedCode: boolean;
      lastPracticedAt: string | null;
    };
  }>;
  enrolledClasses: Array<{
    enrollmentId: string;
    seatNumber?: string | null;
    joinedAt: string;
    class: {
      id: string;
      name: string;
      joinCode: string;
      description?: string | null;
      status: string;
      teacherName: string;
      teacherEmail: string;
      certificationName: string;
    };
  }>;
  recentActivities: Array<{
    type: 'EXAM_SUBMISSION' | 'PRACTICAL_PRACTICE' | 'CLASS_JOINED';
    title: string;
    timestamp: string;
    details?: Record<string, unknown>;
  }>;
}

export interface UpdateStudentProfileBody {
  displayName?: string;
  avatarUrl?: string | null;
  avatarPresetId?: string | null;
  bio?: string | null;
}

export interface AvatarPresetDto {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  glyph: string;
}

export interface StudyTimeSummaryResponse {
  totalSeconds: number;
  totalHours: number;
  weeklySeconds: number;
  weeklyHours: number;
  byModule: Record<string, number>;
  dailyLogs: Array<{
    date: string;
    seconds: number;
    minutes: number;
  }>;
}

export interface StudyTimeRecordResponse {
  record: {
    id: string;
    studyDate: string;
    moduleType: string;
    durationSeconds: number;
  };
  summary: StudyTimeSummaryResponse;
}

export interface SubjectAnalyticsItem {
  id: string;
  code: string;
  workNumber: string;
  title: string;
  totalQuestions: number;
  completedQuestions: number;
  correctCount: number;
  wrongCount: number;
  accuracyRate: number;
  masteryRate: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'MASTERED' | string;
  lastStudiedAt: string | null;
}

export interface StudentProgressAnalyticsResponse {
  overview: {
    totalOfficialQuestions: number;
    totalAttempted: number;
    completionRate: number;
    overallAccuracy: number | null;
    totalStudyHours: number;
    weeklyStudyHours: number;
    highestExamScore: number | null;
    recentScore: number | null;
    totalExamsTaken: number;
    passedExamsCount: number;
    practicalTasksCompletedVA: number;
    practicalTasksCompletedVB: number;
  };
  subjects: SubjectAnalyticsItem[];
  studyTime: StudyTimeSummaryResponse;
  wrongStats: {
    total: number;
    unresolved: number;
    reviewing: number;
    mastered: number;
  };
  recommendedFocus: {
    subjectId: string;
    subjectCode: string;
    subjectTitle: string;
    workNumber: string;
    reason: string;
  } | null;
}

// Re-export Layer 8 Weakness Diagnosis Types (INT-007-C) & Exam History Types (INT-008-C)
export type {
  WeaknessStatus,
  ActionType,
  SuggestedActionPayload,
  SubjectDiagnosisDto,
  StudentWeaknessSummaryDto,
  WeaknessAnalysisResponseDto,
  ExamAttemptStatus,
  EvolutionState,
  SectionExamStats,
  ExamHistoryRecordDto,
  ExamHistoryKpiSummary,
  ExamHistoryResponseDto,
  ExamTimelinePoint,
  SectionDynamicSummary,
  ExamGrowthAnalyticsDto,
} from '../types/database-contracts';

import type {
  WeaknessAnalysisResponseDto,
  SubjectDiagnosisDto,
  ExamHistoryResponseDto,
  ExamGrowthAnalyticsDto,
} from '../types/database-contracts';

/**
 * Standard Demo Mock generator for Weakness Diagnosis in Demo Mode
 */
export function getDemoWeaknessAnalysis(): WeaknessAnalysisResponseDto {
  const nowIso = new Date().toISOString();
  return {
    summary: {
      totalSubjects: 4,
      evaluatedSubjects: 4,
      criticalCount: 1,
      moderateCount: 1,
      steadyCount: 1,
      masteryCount: 1,
      insufficientCount: 0,
      noDataCount: 0,
      primaryFocusSubject: {
        id: 'demo-sub-2',
        code: '17300-02',
        name: '應用軟體安裝及使用',
        status: 'CRITICAL_WEAKNESS',
        weaknessIndex: 68.0,
        suggestedAction: {
          version: '1.0',
          actionType: 'TARGETED_PRACTICE',
          targetSubjectCode: '17300-02',
          targetQuestionCount: 15,
          rationaleZh: '弱點指數達 68.0 分，存在未攻克錯題與近期錯誤，建議優先進行專項突破。',
          objectiveZh: '優先複習未掌握錯題 4 題，消除失分盲點。',
        },
      },
      overallDiagnosisZh: '檢測到 1 個重大弱點工作項目（首要關注：應用軟體安裝及使用），建議立即啟動專案錯題攻克。',
      lastAnalyzedAt: nowIso,
    },
    subjects: [
      {
        subjectId: 'demo-sub-2',
        subjectCode: '17300-02',
        subjectName: '應用軟體安裝及使用',
        masteryLevel: 0.32,
        weaknessIndex: 68.0,
        status: 'CRITICAL_WEAKNESS',
        sampleSize: 35,
        accuracyRate: 0.514,
        unresolvedCount: 6,
        reviewingCount: 3,
        masteredCount: 2,
        recentWrongCount: 4.5,
        dataWatermark: nowIso,
        calculatedAt: nowIso,
        isFresh: true,
        suggestedAction: {
          version: '1.0',
          actionType: 'TARGETED_PRACTICE',
          targetSubjectCode: '17300-02',
          targetQuestionCount: 15,
          rationaleZh: '弱點指數達 68.0 分，存在未攻克錯題與近期錯誤，建議優先進行專項突破。',
          objectiveZh: '優先複習未掌握錯題 4 題，消除失分盲點。',
        },
      },
      {
        subjectId: 'demo-sub-3',
        subjectCode: '17300-03',
        subjectName: '系統軟體安裝及使用',
        masteryLevel: 0.55,
        weaknessIndex: 45.0,
        status: 'MODERATE_WEAKNESS',
        sampleSize: 25,
        accuracyRate: 0.68,
        unresolvedCount: 3,
        reviewingCount: 2,
        masteredCount: 5,
        recentWrongCount: 2.0,
        dataWatermark: nowIso,
        calculatedAt: nowIso,
        isFresh: true,
        suggestedAction: {
          version: '1.0',
          actionType: 'TARGETED_PRACTICE',
          targetSubjectCode: '17300-03',
          targetQuestionCount: 10,
          rationaleZh: '弱點指數為 45.0 分，複習中題組需強化二連對記憶鞏固。',
          objectiveZh: '針對 5 題錯題進行二連對攻克演練。',
        },
      },
      {
        subjectId: 'demo-sub-1',
        subjectCode: '17300-01',
        subjectName: '作業準備',
        masteryLevel: 0.72,
        weaknessIndex: 28.0,
        status: 'STEADY_PROGRESS',
        sampleSize: 40,
        accuracyRate: 0.825,
        unresolvedCount: 1,
        reviewingCount: 1,
        masteredCount: 8,
        recentWrongCount: 0.5,
        dataWatermark: nowIso,
        calculatedAt: nowIso,
        isFresh: true,
        suggestedAction: {
          version: '1.0',
          actionType: 'GENERAL_REVIEW',
          targetSubjectCode: '17300-01',
          targetQuestionCount: 10,
          rationaleZh: '掌握度表現穩定，定期進行隨機抽樣複習以防止遺忘。',
          objectiveZh: '進行 10 題隨機抽題防止遺忘。',
        },
      },
      {
        subjectId: 'demo-sub-4',
        subjectCode: '17300-04',
        subjectName: '資訊及安全',
        masteryLevel: 0.88,
        weaknessIndex: 12.0,
        status: 'EXCELLENT_MASTERY',
        sampleSize: 30,
        accuracyRate: 0.933,
        unresolvedCount: 0,
        reviewingCount: 0,
        masteredCount: 10,
        recentWrongCount: 0.0,
        dataWatermark: nowIso,
        calculatedAt: nowIso,
        isFresh: true,
        suggestedAction: {
          version: '1.0',
          actionType: 'MOCK_EXAM_SPRINT',
          targetSubjectCode: '17300-04',
          targetQuestionCount: 20,
          rationaleZh: '本科掌握度極高，建議直接進入全真模擬考衝刺。',
          objectiveZh: '參與計時模擬考試檢驗實力。',
        },
      },
    ],
  };
}


export const studentApi = {
  getDashboard: async () => {
    return request<StudentDashboardResponse>('/student/dashboard', {
      method: 'GET',
    });
  },

  updateProfile: async (data: UpdateStudentProfileBody) => {
    return request<{
      id: string;
      email: string;
      displayName: string;
      avatarUrl?: string | null;
      avatarType?: string;
      avatarPresetId?: string | null;
    }>('/student/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }).then((res) => {
      if (res.success) invalidateUserSnapshotInFlight();
      return res;
    });
  },

  getAvatarPresets: async () => {
    return request<{ presets: AvatarPresetDto[] }>('/student/avatars/presets', {
      method: 'GET',
    });
  },

  uploadAvatar: async (file: File) => {
    if (isDemoMode || isProductionApiMissing || !API_BASE_URL) {
      return {
        success: false,
        error: { code: 'UNAVAILABLE', message: '目前環境不支援上傳實體頭像圖片' },
      } as ApiResponse<{ avatarUrl: string; avatarType: string; mime: string; bytes: number }>;
    }
    const csrfToken = await getCsrfToken();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 30_000) : null;
    try {
      const resp = await fetch(`${API_BASE_URL}/student/avatar`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: file,
        credentials: 'include',
        signal: ctrl?.signal,
      });
      const body = (await resp.json().catch(() => ({}))) as ApiResponse<{
        avatarUrl: string;
        avatarType: string;
        mime: string;
        bytes: number;
      }>;
      if (body.success) {
        invalidateUserSnapshotInFlight();
      }
      return body;
    } catch (err) {
      return {
        success: false,
        error: {
          code: err instanceof Error && err.name === 'AbortError' ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
          message: '頭像圖片上傳失敗，請檢查檔案大小或網路連線',
        },
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  recordStudyTime: async (data: {
    durationSeconds: number;
    moduleType?: 'THEORY' | 'PRACTICAL' | 'MOCK_EXAM' | 'AI_COACH';
    date?: string;
  }) => {
    return request<StudyTimeRecordResponse>('/student/study-time', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getStudyTime: async () => {
    return request<StudyTimeSummaryResponse>('/student/study-time', {
      method: 'GET',
    });
  },

  getProgressAnalytics: async () => {
    return request<StudentProgressAnalyticsResponse>('/student/progress-analytics', {
      method: 'GET',
    });
  },

  getWeaknessAnalysis: async (): Promise<ApiResponse<WeaknessAnalysisResponseDto>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: getDemoWeaknessAnalysis(),
      };
    }
    return request<WeaknessAnalysisResponseDto>('/student/weakness-analysis', {
      method: 'GET',
    });
  },

  getSubjectWeaknessAnalysis: async (subjectId: string): Promise<ApiResponse<SubjectDiagnosisDto>> => {
    if (isDemoMode) {
      const demo = getDemoWeaknessAnalysis();
      const found = demo.subjects.find((s) => s.subjectId === subjectId) || demo.subjects[0];
      return {
        success: true,
        data: found,
      };
    }
    return request<SubjectDiagnosisDto>(`/student/weakness-analysis/${subjectId}`, {
      method: 'GET',
    });
  },

  recalculateWeaknessAnalysis: async (data?: {
    subjectId?: string;
  }): Promise<ApiResponse<WeaknessAnalysisResponseDto | SubjectDiagnosisDto>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: getDemoWeaknessAnalysis(),
        message: '弱點診斷已完成重新分析（示範模式）',
      };
    }
    return request<WeaknessAnalysisResponseDto | SubjectDiagnosisDto>('/student/weakness-analysis/recalculate', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getExamHistory: async (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
  }): Promise<ApiResponse<ExamHistoryResponseDto>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: getDemoExamHistory(),
      };
    }
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.pageSize) searchParams.set('pageSize', String(params.pageSize));
    if (params?.status) searchParams.set('status', params.status);
    if (params?.sortBy) searchParams.set('sortBy', params.sortBy);
    if (params?.sortOrder) searchParams.set('sortOrder', params.sortOrder);

    const queryStr = searchParams.toString();
    const endpoint = queryStr ? `/student/exam-history?${queryStr}` : '/student/exam-history';

    return request<ExamHistoryResponseDto>(endpoint, {
      method: 'GET',
    });
  },

  getExamGrowthAnalytics: async (params?: {
    limit?: number;
  }): Promise<ApiResponse<ExamGrowthAnalyticsDto>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: getDemoExamGrowthAnalytics(),
      };
    }
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set('limit', String(params.limit));

    const queryStr = searchParams.toString();
    const endpoint = queryStr ? `/student/exam-growth-analytics?${queryStr}` : '/student/exam-growth-analytics';

    return request<ExamGrowthAnalyticsDto>(endpoint, {
      method: 'GET',
    });
  },

  getMyAssignments: async (): Promise<ApiResponse<{ assignments: ClassAssignmentItem[] }>> => {
    return request<{ assignments: ClassAssignmentItem[] }>('/student/my-assignments', {
      method: 'GET',
    });
  },

  getBookmarks: async (): Promise<
    ApiResponse<{
      bookmarks: Array<{
        id: string;
        questionId: string;
        note: string;
        createdAt: string;
        officialNumber: number | null;
        sectionCode: string | null;
        sectionTitle: string | null;
        questionText: string | null;
      }>;
    }>
  > => {
    return request('/student/bookmarks', { method: 'GET' });
  },

  upsertBookmark: async (
    questionId: string,
    note?: string | null
  ): Promise<
    ApiResponse<{
      bookmarked: boolean;
      bookmark: { id: string; questionId: string; note: string; createdAt: string };
    }>
  > => {
    return request(`/student/bookmarks/${encodeURIComponent(questionId)}`, {
      method: 'PUT',
      body: JSON.stringify(note !== undefined ? { note } : {}),
    });
  },

  removeBookmark: async (
    questionId: string
  ): Promise<ApiResponse<{ bookmarked: boolean; questionId: string }>> => {
    return request(`/student/bookmarks/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    });
  },
};

/**
 * Standard Demo Mock generator for Exam History in Demo Mode
 */
export function getDemoExamHistory(): ExamHistoryResponseDto {
  return {
    kpiSummary: {
      totalAttempts: 3,
      submittedAttempts: 3,
      passedAttempts: 3,
      bestScore: 82.5,
      latestScore: 82.5,
      averageScore: 73.33,
      averageDurationSeconds: 2450,
    },
    pagination: {
      currentPage: 1,
      pageSize: 10,
      totalRecords: 3,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
    records: [
      {
        attemptId: 'demo-att-003',
        paperTitle: '17300 網頁設計學科全真模擬試卷',
        status: 'SUBMITTED',
        score: 82.5,
        isPassed: true,
        correctCount: 66,
        wrongCount: 14,
        unansweredCount: 0,
        totalQuestions: 80,
        durationSeconds: 2340,
        startedAt: new Date(Date.now() - 86400000).toISOString(),
        submittedAt: new Date(Date.now() - 86400000 + 2340000).toISOString(),
        scoreDelta: 7.5,
        sectionBreakdown: [
          { sectionCode: '01', sectionTitle: '作業準備', totalQuestions: 31, correctCount: 29, scoreObtained: 36.25, accuracyRate: 0.935 },
          { sectionCode: '02', sectionTitle: '應用軟體安裝及使用', totalQuestions: 31, correctCount: 24, scoreObtained: 30.0, accuracyRate: 0.774 },
          { sectionCode: '03', sectionTitle: '系統軟體安裝及使用', totalQuestions: 9, correctCount: 6, scoreObtained: 7.5, accuracyRate: 0.667 },
          { sectionCode: '04', sectionTitle: '資訊及網路安全', totalQuestions: 9, correctCount: 7, scoreObtained: 8.75, accuracyRate: 0.778 },
        ],
      },
      {
        attemptId: 'demo-att-002',
        paperTitle: '17300 網頁設計學科全真模擬試卷',
        status: 'SUBMITTED',
        score: 75.0,
        isPassed: true,
        correctCount: 60,
        wrongCount: 20,
        unansweredCount: 0,
        totalQuestions: 80,
        durationSeconds: 2460,
        startedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        submittedAt: new Date(Date.now() - 86400000 * 3 + 2460000).toISOString(),
        scoreDelta: 12.5,
        sectionBreakdown: [
          { sectionCode: '01', sectionTitle: '作業準備', totalQuestions: 31, correctCount: 26, scoreObtained: 32.5, accuracyRate: 0.839 },
          { sectionCode: '02', sectionTitle: '應用軟體安裝及使用', totalQuestions: 31, correctCount: 21, scoreObtained: 26.25, accuracyRate: 0.677 },
          { sectionCode: '03', sectionTitle: '系統軟體安裝及使用', totalQuestions: 9, correctCount: 6, scoreObtained: 7.5, accuracyRate: 0.667 },
          { sectionCode: '04', sectionTitle: '資訊及網路安全', totalQuestions: 9, correctCount: 7, scoreObtained: 8.75, accuracyRate: 0.778 },
        ],
      },
      {
        attemptId: 'demo-att-001',
        paperTitle: '17300 網頁設計學科全真模擬試卷',
        status: 'SUBMITTED',
        score: 62.5,
        isPassed: true,
        correctCount: 50,
        wrongCount: 30,
        unansweredCount: 0,
        totalQuestions: 80,
        durationSeconds: 2550,
        startedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
        submittedAt: new Date(Date.now() - 86400000 * 7 + 2550000).toISOString(),
        scoreDelta: null,
        sectionBreakdown: [
          { sectionCode: '01', sectionTitle: '作業準備', totalQuestions: 31, correctCount: 22, scoreObtained: 27.5, accuracyRate: 0.710 },
          { sectionCode: '02', sectionTitle: '應用軟體安裝及使用', totalQuestions: 31, correctCount: 18, scoreObtained: 22.5, accuracyRate: 0.581 },
          { sectionCode: '03', sectionTitle: '系統軟體安裝及使用', totalQuestions: 9, correctCount: 5, scoreObtained: 6.25, accuracyRate: 0.556 },
          { sectionCode: '04', sectionTitle: '資訊及網路安全', totalQuestions: 9, correctCount: 5, scoreObtained: 6.25, accuracyRate: 0.556 },
        ],
      },
    ],
  };
}

/**
 * Standard Demo Mock generator for Exam Growth Analytics in Demo Mode
 */
export function getDemoExamGrowthAnalytics(): ExamGrowthAnalyticsDto {
  return {
    sampleCount: 3,
    hasSufficientData: true,
    evaluationMessage: '累計完成 3 次全真模考，成績相較基準進步 20.0 分，整體呈現上升趨勢。',
    overallTrend: 'UPWARD',
    scoreDeltaFromBaseline: 20.0,
    timeline: [
      {
        attemptOrder: 1,
        attemptId: 'demo-att-001',
        submittedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
        totalScore: 62.5,
        isPassed: true,
        sections: { '01': 0.710, '02': 0.581, '03': 0.556, '04': 0.556 },
      },
      {
        attemptOrder: 2,
        attemptId: 'demo-att-002',
        submittedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        totalScore: 75.0,
        isPassed: true,
        sections: { '01': 0.839, '02': 0.677, '03': 0.667, '04': 0.778 },
      },
      {
        attemptOrder: 3,
        attemptId: 'demo-att-003',
        submittedAt: new Date(Date.now() - 86400000).toISOString(),
        totalScore: 82.5,
        isPassed: true,
        sections: { '01': 0.935, '02': 0.774, '03': 0.667, '04': 0.778 },
      },
    ],
    sectionDynamics: [
      {
        sectionCode: '01',
        sectionTitle: '作業準備',
        baselineAccuracy: 0.710,
        latestAccuracy: 0.935,
        netChange: 0.225,
        evolutionState: 'IMPROVED',
        stateLabelZh: '大幅進步',
        currentWeaknessStatus: 'STEADY_PROGRESS',
        sampleSize: 31,
        suggestedAction: {
          actionType: 'GENERAL_REVIEW',
          targetSubjectCode: '17300-01',
          rationaleZh: '作業準備 掌握度提升良好（93.5%），請定期複習以鞏固成果。',
        },
      },
      {
        sectionCode: '02',
        sectionTitle: '應用軟體安裝及使用',
        baselineAccuracy: 0.581,
        latestAccuracy: 0.774,
        netChange: 0.193,
        evolutionState: 'IMPROVED',
        stateLabelZh: '大幅進步',
        currentWeaknessStatus: 'CRITICAL_WEAKNESS',
        sampleSize: 31,
        suggestedAction: {
          actionType: 'TARGETED_PRACTICE',
          targetSubjectCode: '17300-02',
          rationaleZh: '應用軟體已顯著進步，但仍有特定進階考題需多加複習。',
        },
      },
      {
        sectionCode: '03',
        sectionTitle: '系統軟體安裝及使用',
        baselineAccuracy: 0.556,
        latestAccuracy: 0.667,
        netChange: 0.111,
        evolutionState: 'IMPROVED',
        stateLabelZh: '大幅進步',
        currentWeaknessStatus: 'MODERATE_WEAKNESS',
        sampleSize: 9,
        suggestedAction: {
          actionType: 'TARGETED_PRACTICE',
          targetSubjectCode: '17300-03',
          rationaleZh: '系統軟體已脫離低分危險區，建議繼續攻克剩餘錯題。',
        },
      },
      {
        sectionCode: '04',
        sectionTitle: '資訊及網路安全',
        baselineAccuracy: 0.556,
        latestAccuracy: 0.778,
        netChange: 0.222,
        evolutionState: 'IMPROVED',
        stateLabelZh: '大幅進步',
        currentWeaknessStatus: 'EXCELLENT_MASTERY',
        sampleSize: 9,
        suggestedAction: {
          actionType: 'MOCK_EXAM_SPRINT',
          targetSubjectCode: '17300-04',
          rationaleZh: '資訊安全表現優良，建議繼續維持。',
        },
      },
    ],
    algorithmMeta: {
      evolutionCriteria: 'ACCURACY_TREND_V1',
      weaknessAlgorithmVersion: 'V2.2',
      note: '目前弱點狀態引用最新診斷快照，非歷史弱點時間序列（遵循 Option A 零 Schema 變更規格）。',
    },
  };
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  category: 'GENERAL' | 'EXAM_NEWS' | 'MAINTENANCE';
  targetRole: 'ALL' | 'STUDENT' | 'TEACHER';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isPinned: boolean;
  publishedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    displayName: string;
  };
}

export const announcementsApi = {
  list: async (params?: { includeAll?: boolean; status?: string; page?: number; limit?: number }) => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          announcements: [] as AnnouncementItem[],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      };
    }

    const search = new URLSearchParams();
    if (params?.includeAll) search.set('includeAll', 'true');
    if (params?.status) search.set('status', params.status);
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    const qs = search.toString();

    return request<{ announcements: AnnouncementItem[]; pagination: PaginationMeta }>(
      `/announcements${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  getGameConfigs: async () => {
    return request<{
      key?: string;
      configs: Record<
        string,
        {
          gameType: string;
          gameName: string;
          isEnabled: boolean;
          timeLimitSeconds: number;
          tolerancePercentage: number;
          scoreMultiplier: number;
          levelCount: number;
          questionCount: number;
          updatedAt: string;
        }
      > | null;
      list?: Array<{
        gameType: string;
        gameName: string;
        isEnabled: boolean;
        timeLimitSeconds: number;
        tolerancePercentage: number;
        scoreMultiplier: number;
        levelCount: number;
        questionCount: number;
        updatedAt: string;
      }>;
      updatedAt?: string | null;
    }>('/announcements/game-configs', { method: 'GET' });
  },

  recordGameSession: async (payload: {
    gameType: 'puzzle' | 'css' | 'bug-hunter' | 'quiz-rush' | 'web-builder';
    level: number;
    score: number;
    accuracyPct?: number | null;
    durationSeconds?: number;
    completed?: boolean;
  }) => {
    if (isDemoMode || isProductionApiMissing || !API_BASE_URL) {
      return { success: true, data: { skippedOffline: true } };
    }

    return request<{
      session?: { id: string; gameType: string; score: number; createdAt: string };
      skippedOffline?: boolean;
    }>('/announcements/game-configs/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  create: async (payload: {
    title: string;
    content: string;
    category?: 'GENERAL' | 'EXAM_NEWS' | 'MAINTENANCE';
    targetRole?: 'ALL' | 'STUDENT' | 'TEACHER';
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    isPinned?: boolean;
    scheduledAt?: string | null;
    expiresAt?: string | null;
  }) => {
    return request<{ announcement: AnnouncementItem }>('/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update: async (
    id: string,
    payload: Partial<{
      title: string;
      content: string;
      category: 'GENERAL' | 'EXAM_NEWS' | 'MAINTENANCE';
      targetRole: 'ALL' | 'STUDENT' | 'TEACHER';
      status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
      isPinned: boolean;
      scheduledAt: string | null;
      expiresAt: string | null;
    }>
  ) => {
    return request<{ announcement: AnnouncementItem }>(`/announcements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  remove: async (id: string) => {
    return request<{ id: string }>(`/announcements/${id}`, {
      method: 'DELETE',
    });
  },
};

// ==========================================
// CTK-EMAIL-01: User Notifications & Admin Email APIs
// (Backend-only; frontend NEVER accesses GAS URL or HMAC secrets)
// ==========================================

export type ServerNotificationCategory =
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'SECURITY_ALERT'
  | 'TEACHER_REVIEW'
  | 'SYSTEM_ANNOUNCEMENT'
  | 'EXAM_REMINDER'
  | 'PRACTICAL_REMINDER'
  | 'LEARNING_TASK';

export interface ServerNotificationItem {
  id: string;
  templateCode: string;
  category: ServerNotificationCategory;
  isMandatory: boolean;
  recipientMasked: string;
  subject: string;
  payloadJson: Record<string, unknown>;
  referenceType?: string | null;
  referenceId?: string | null;
  status: 'PENDING' | 'QUEUED' | 'SENDING' | 'SENT_TO_GAS' | 'FAILED' | 'SUPPRESSED' | 'DEAD_LETTER';
  suppressedReason?: string | null;
  sentAt?: string | null;
  readAt?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferenceSettings {
  emailAnnouncement: boolean;
  emailExamReminder: boolean;
  emailPracticalReminder: boolean;
  emailLearningTask: boolean;
  emailTeacherNotice: boolean;
  isGloballyMuted: boolean;
  updatedAt: string | null;
  mandatoryCategories: ServerNotificationCategory[];
}

export interface NotificationListResponse {
  notifications: ServerNotificationItem[];
  unreadCount: number;
  emailVerification: {
    isVerified: boolean;
    verifiedAt: string | null;
    emailMasked: string;
  };
  pagination: PaginationMeta;
}

const DEMO_PREFS_KEY = 'ctk_demo_email_prefs_v1';

export const notificationsApi = {
  list: async (params?: {
    page?: number;
    limit?: number;
    category?: ServerNotificationCategory;
    unreadOnly?: boolean;
  }): Promise<ApiResponse<NotificationListResponse>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          notifications: [],
          unreadCount: 0,
          emailVerification: {
            isVerified: true,
            verifiedAt: '2026-01-01T00:00:00.000Z',
            emailMasked: 'st***o@codetoknow.edu',
          },
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      };
    }

    const search = new URLSearchParams();
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.category) search.set('category', params.category);
    if (params?.unreadOnly) search.set('unreadOnly', 'true');
    const qs = search.toString();

    return request<NotificationListResponse>(`/notifications${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  markRead: async (id: string) => {
    if (isDemoMode) {
      return {
        success: true,
        data: { id, readAt: new Date().toISOString(), unreadCount: 0 },
      };
    }
    return request<{ id: string; readAt: string; unreadCount: number }>(
      `/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' }
    );
  },

  markAllRead: async () => {
    if (isDemoMode) {
      return {
        success: true,
        data: { updatedCount: 0, unreadCount: 0 },
      };
    }
    return request<{ updatedCount: number; unreadCount: number }>('/notifications/read-all', {
      method: 'POST',
    });
  },

  getPreferences: async (): Promise<ApiResponse<{ preferences: NotificationPreferenceSettings }>> => {
    if (isDemoMode) {
      let stored: Partial<NotificationPreferenceSettings> = {};
      try {
        stored = JSON.parse(localStorage.getItem(DEMO_PREFS_KEY) || '{}');
      } catch {
        stored = {};
      }
      return {
        success: true,
        data: {
          preferences: {
            emailAnnouncement: stored.emailAnnouncement ?? true,
            emailExamReminder: stored.emailExamReminder ?? true,
            emailPracticalReminder: stored.emailPracticalReminder ?? true,
            emailLearningTask: stored.emailLearningTask ?? true,
            emailTeacherNotice: stored.emailTeacherNotice ?? true,
            isGloballyMuted: stored.isGloballyMuted ?? false,
            updatedAt: stored.updatedAt ?? null,
            mandatoryCategories: [
              'EMAIL_VERIFICATION',
              'PASSWORD_RESET',
              'SECURITY_ALERT',
              'TEACHER_REVIEW',
            ],
          },
        },
      };
    }

    return request<{ preferences: NotificationPreferenceSettings }>('/notifications/preferences', {
      method: 'GET',
    });
  },

  updatePreferences: async (
    payload: Partial<
      Pick<
        NotificationPreferenceSettings,
        | 'emailAnnouncement'
        | 'emailExamReminder'
        | 'emailPracticalReminder'
        | 'emailLearningTask'
        | 'emailTeacherNotice'
        | 'isGloballyMuted'
      >
    >
  ): Promise<ApiResponse<{ preferences: NotificationPreferenceSettings; message: string }>> => {
    if (isDemoMode) {
      const current = await notificationsApi.getPreferences();
      const next: NotificationPreferenceSettings = {
        ...(current.data!.preferences),
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(DEMO_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return {
        success: true,
        data: { preferences: next, message: '【展示模式模擬】通知偏好設定已儲存' },
      };
    }

    return request<{ preferences: NotificationPreferenceSettings; message: string }>(
      '/notifications/preferences',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },
};

export interface AdminEmailHealthProbe {
  ok: boolean;
  httpStatus?: number;
  environment?: string;
  remainingDailyQuota?: number | null;
  mandatoryReserve?: number | null;
  latencyMs: number;
  errorCode?: string;
}

export interface AdminEmailStatusResponse {
  provider: string;
  gasConfigured: boolean;
  gmailOAuthConfigured?: boolean;
  quotaPolicy: {
    dailySoftLimit: number;
    mandatoryReserve: number;
    sentToday: number;
    failedToday: number;
    latestRemainingDailyQuota: number | null;
    quotaObservedAt: string | null;
  };
  queue: {
    queued: number;
    locked?: number;
    retrying: number;
    deadLetter: number;
  };
  gasHealth?: AdminEmailHealthProbe;
}

export interface AdminEmailLogItem {
  id: string;
  notificationId: string;
  queueId: string | null;
  jobId: string;
  provider: string;
  attemptNumber: number;
  status: string;
  gasExecutionId: string | null;
  httpStatus: number | null;
  remainingDailyQuota: number | null;
  latencyMs: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  notification?: {
    id: string;
    templateCode: string;
    category: ServerNotificationCategory;
    isMandatory: boolean;
    recipientMasked: string;
    subject: string;
    status: string;
  };
}

export interface AdminEmailLogsResponse {
  logs: AdminEmailLogItem[];
  pagination: PaginationMeta;
}

export interface AdminEmailTemplateItem {
  code: string;
  name: string;
  category: ServerNotificationCategory;
  isMandatory: boolean;
  subjectTemplate: string;
  previewText: string;
  version: number;
  isActive: boolean;
  persistedInDb: boolean;
}

export interface AdminProcessQueueResponse {
  processed: number;
  succeeded: number;
  deferredOrFailed: number;
  recoveredLocks?: number;
}

export const adminEmailApi = {
  getStatus: async (probeGas: boolean = false): Promise<ApiResponse<AdminEmailStatusResponse>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          provider: 'DISABLED',
          gasConfigured: false,
          gmailOAuthConfigured: false,
          quotaPolicy: {
            dailySoftLimit: 85,
            mandatoryReserve: 15,
            sentToday: 0,
            failedToday: 0,
            latestRemainingDailyQuota: null,
            quotaObservedAt: null,
          },
          queue: { queued: 0, locked: 0, retrying: 0, deadLetter: 0 },
        },
      };
    }
    return request<AdminEmailStatusResponse>(
      `/admin/email/status${probeGas ? '?probeGas=true' : ''}`,
      { method: 'GET' }
    );
  },

  getLogs: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<ApiResponse<AdminEmailLogsResponse>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: {
          logs: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        },
      };
    }
    const search = new URLSearchParams();
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.status) search.set('status', params.status);
    const qs = search.toString();
    return request<AdminEmailLogsResponse>(`/admin/email/logs${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  listTemplates: async (): Promise<ApiResponse<{ templates: AdminEmailTemplateItem[] }>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: { templates: [] },
      };
    }
    return request<{ templates: AdminEmailTemplateItem[] }>('/admin/email/templates', { method: 'GET' });
  },

  updateTemplate: async (
    code: string,
    payload: { name?: string; subjectTemplate?: string; previewText?: string; isActive?: boolean }
  ): Promise<ApiResponse<{ template: AdminEmailTemplateItem; message: string }>> => {
    if (isDemoMode) {
      return {
        success: false,
        error: { code: 'DEMO_MODE_READONLY', message: '展示模式下不修改郵件樣板設定' },
      };
    }
    return request<{ template: AdminEmailTemplateItem; message: string }>(
      `/admin/email/templates/${encodeURIComponent(code)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  testSend: async (payload: { recipientEmail: string; note?: string }) => {
    if (isDemoMode) {
      return {
        success: false,
        error: { code: 'DEMO_MODE_READONLY', message: '展示模式下停用真實測試信發送' },
      };
    }
    return request<{
      notificationId: string;
      jobId?: string;
      status: string;
      attemptStatus?: string;
      recipientMasked: string;
      suppressedReason?: string | null;
    }>('/admin/email/test-send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  retry: async (notificationId: string) => {
    if (isDemoMode) {
      return {
        success: false,
        error: { code: 'DEMO_MODE_READONLY', message: '展示模式下停用手動重試' },
      };
    }
    return request<{ notificationId: string; jobId?: string; status: string; attemptStatus?: string }>(
      `/admin/email/retry/${encodeURIComponent(notificationId)}`,
      { method: 'POST' }
    );
  },

  processQueue: async (limit: number = 10): Promise<ApiResponse<AdminProcessQueueResponse>> => {
    if (isDemoMode) {
      return {
        success: true,
        data: { processed: 0, succeeded: 0, deferredOrFailed: 0, recoveredLocks: 0 },
      };
    }
    return request<AdminProcessQueueResponse>('/admin/email/process-queue', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    });
  },
};

// =============================================================================
// CTK-RESOURCE-01 官方與教師教材資源庫 API
// =============================================================================

export interface ResourceAudioPairingItem {
  pairingKey: string;
  domain: string;
  subjectCode: string;
  subjectTitle: string;
  taskNumber: number | null;
  pdfFile: string | null;
  pdfVersionTag: string | null;
  audioFile: string | null;
  publishedAudioRel: string | null;
  audioVersionTag: string | null;
  status: 'CONFIRMED' | 'PROBABLE' | 'UNMATCHED' | 'MANUAL_REVIEW';
  manualReviewRequired: boolean;
  evidence: string;
  audioMeta?: {
    sourceSha256?: string;
    publishedSha256?: string;
    publishedDurationSec?: number | null;
    sourceDurationSec?: number | null;
    publishedBytes?: number;
  } | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
}

export interface CuratedResourceAsset {
  assetKey: string;
  category:
    | 'HANDOUT_PDF'
    | 'OFFICIAL_PDF'
    | 'THEORY_AUDIO'
    | 'PRACTICAL_AUDIO'
    | 'STARTER_ZIP'
    | 'OFFICIAL_7Z'
    | 'OTHER_CERT';
  title: string;
  description: string;
  taskNumber: number | null;
  subjectCode: string | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256: string;
  storageKey: string | null;
  originalRelPath: string;
  mimeMismatchDetected: boolean;
  mimeMismatchNote?: string | null;
  contentUrl: string;
  downloadUrl: string;
}

export interface ResourceEditionChangeItem {
  taskNumber: number;
  filePath: string;
  changeCategory: string;
  beforeSummary: string;
  afterSummary: string;
  reason: string;
  specRef?: string | null;
}

export interface ResourceCatalogResponse {
  generatedAt: string;
  directoryDiscovery: {
    requestedPath: string;
    actualPathOnDisk: string;
    b13AliasPresent: boolean;
    b13ExactDirPresent: boolean;
    b13ArchiveFileCount: number;
    b13ExtractedFileCount: number;
    b13ArchiveVsDiskDiffCount: number;
    threeDFolderFound: boolean;
    threeDFolderNote: string;
  };
  summary: {
    totalIndexedOriginalFiles: number;
    countsByScope: Record<string, number>;
    handoutPdfCount: number;
    officialPdfCount: number;
    audioPairingCount: number;
    confirmedPairingCount: number;
    manualReviewPairingCount: number;
  };
  taskGroups: Array<{
    taskNumber: number;
    taskCode: string;
    groupLabel: string;
    title: string;
    displayTitle: string;
    starterZipKey: string;
    starterFileCount: number;
    starterZipBytes: number;
    starterZipSha256: string;
  }>;
  handouts: CuratedResourceAsset[];
  officialPdfs: CuratedResourceAsset[];
  audioTracks: CuratedResourceAsset[];
  starterDownloads: CuratedResourceAsset[];
  starterFilesByTask: Record<number, CuratedResourceAsset[]>;
  audioPairings: ResourceAudioPairingItem[];
  editionChanges: ResourceEditionChangeItem[];
  adminManagedResources?: AdminManagedResourceItem[];
}

export interface ResourceAnnotationStroke {
  id: string;
  tool: 'pen' | 'highlighter' | 'text' | 'arrow';
  color: string;
  size: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
  x?: number;
  y?: number;
  createdAt?: string;
}

export interface ResourceAnnotationRecord {
  id: string;
  userId: string;
  assetKey: string;
  pageNumber: number;
  annotationsJson: ResourceAnnotationStroke[];
  personalNote: string | null;
  readingPage: number;
  bookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PracticalChecklistRecord {
  id: string;
  userId: string;
  taskNumber: number;
  itemKey: string;
  isChecked: boolean;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminManagedResourceItem {
  id: string;
  resourceKey: string;
  domain: 'THEORY' | 'PRACTICAL' | string;
  subjectCode: string | null;
  taskNumber: number | null;
  title: string;
  category:
    | 'OFFICIAL_PDF'
    | 'HANDOUT_PDF'
    | 'THEORY_AUDIO'
    | 'PRACTICAL_AUDIO'
    | 'STARTER_ZIP'
    | 'GUIDE_IMAGE'
    | 'CHECKLIST_ITEM'
    | string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  versionTag: string | null;
  isActive: boolean;
  storageKey: string | null;
  notes: string | null;
  updatedById?: string | null;
  createdAt?: string;
  updatedAt: string;
}

export interface PracticalCodeFileItem {
  path: string;
  extension: string;
  isCode: boolean;
  isOverriddenInTeaching: boolean;
  sizeBytes: number;
  sha256: string;
  content: string | null;
  previewUrl: string;
}

export interface PracticalCodeBundleResponse {
  taskNumber: number;
  groupLabel: string;
  title: string;
  edition: 'answer' | 'original' | 'teaching';
  entryPreviewUrl: string;
  fileCount: number;
  codeFileCount: number;
  editionChanges: ResourceEditionChangeItem[];
  files: PracticalCodeFileItem[];
}

export function resolveResourceUrl(apiRelativePath: string): string {
  if (!apiRelativePath) return '';
  if (apiRelativePath.startsWith('http://') || apiRelativePath.startsWith('https://')) {
    return apiRelativePath;
  }
  const base = (API_BASE_URL || '/api').replace(/\/+$/, '');
  if (apiRelativePath.startsWith('/api/')) {
    return `${base}${apiRelativePath.slice(4)}`;
  }
  return `${base}${apiRelativePath.startsWith('/') ? '' : '/'}${apiRelativePath}`;
}

export async function downloadResourceSafely(
  resourceUrl: string,
  fileName?: string
): Promise<{ ok: boolean; status?: number; message?: string }> {
  if (!resourceUrl) {
    return { ok: false, message: '找不到可下載的資源網址。' };
  }

  const triggerAnchorDownload = () => {
    if (typeof document === 'undefined') return;
    const anchor = document.createElement('a');
    anchor.href = resourceUrl;
    anchor.download = fileName || '';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  if (resourceUrl.startsWith('blob:') || resourceUrl.startsWith('data:')) {
    triggerAnchorDownload();
    return { ok: true };
  }

  try {
    const head = await fetch(resourceUrl, { method: 'HEAD', credentials: 'include' });
    if (!head.ok) {
      if (head.status === 401 || head.status === 403) {
        return {
          ok: false,
          status: head.status,
          message: `無法下載（HTTP ${head.status}）：此音訊資源需要授權或登入後存取。`,
        };
      }
      if (head.status === 404) {
        return {
          ok: false,
          status: 404,
          message: '找不到音訊檔案（HTTP 404），請確認教材音訊資產是否已同步至伺服器。',
        };
      }
      return {
        ok: false,
        status: head.status,
        message: `無法下載（伺服器回應 HTTP ${head.status}）。`,
      };
    }

    triggerAnchorDownload();
    return { ok: true, status: head.status };
  } catch {
    return {
      ok: false,
      message: '無法下載音訊檔案（請確認後端串流服務連線是否正常）。',
    };
  }
}

export const resourceApi = {
  getCatalog: async () => {
    return request<ResourceCatalogResponse>('/resources/catalog', { method: 'GET' });
  },

  getPracticalCode: async (taskNumber: number, edition: 'answer' | 'original' | 'teaching') => {
    return request<PracticalCodeBundleResponse>(
      `/resources/practicals/${taskNumber}/code?edition=${edition}`,
      { method: 'GET' }
    );
  },

  getPublicPracticalCode: async (taskNumber: number, edition: 'answer' | 'original' | 'teaching') => {
    return request<PracticalCodeBundleResponse>(
      `/resources/practicals/${taskNumber}/public-code?edition=${edition}`,
      { method: 'GET' }
    );
  },

  createSandboxPreview: async (payload: {
    entryFile?: string;
    files: Array<{ path: string; content: string; encoding?: 'utf8' | 'base64' }>;
  }) => {
    return request<{
      previewId: string;
      entryPath: string;
      entryUrl: string;
      expiresInSeconds: number;
    }>('/resources/sandbox-preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  reviewPairing: async (
    pairingKey: string,
    payload: {
      status: 'CONFIRMED' | 'PROBABLE' | 'UNMATCHED' | 'MANUAL_REVIEW';
      reviewNote?: string;
    }
  ) => {
    return request<ResourceAudioPairingItem>(
      `/resources/pairings/${encodeURIComponent(pairingKey)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  getState: async () => {
    return request<{
      annotations: ResourceAnnotationRecord[];
      checklists: PracticalChecklistRecord[];
    }>('/resources/state', { method: 'GET' });
  },

  saveAnnotation: async (payload: {
    assetKey: string;
    pageNumber: number;
    annotationsJson: ResourceAnnotationStroke[];
    personalNote?: string | null;
    readingPage: number;
    bookmarked: boolean;
  }) => {
    return request<ResourceAnnotationRecord>('/resources/annotations', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  clearAnnotation: async (assetKey: string, pageNumber?: number) => {
    const qs = typeof pageNumber === 'number' ? `?pageNumber=${pageNumber}` : '';
    return request<{ deletedCount: number; assetKey: string; pageNumber?: number | null }>(
      `/resources/annotations/${encodeURIComponent(assetKey)}${qs}`,
      { method: 'DELETE' }
    );
  },

  saveChecklistItem: async (payload: {
    taskNumber: number;
    itemKey: string;
    isChecked: boolean;
    note?: string | null;
  }) => {
    return request<PracticalChecklistRecord>('/resources/checklists', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  mergeGuestState: async (payload: {
    annotations: Array<{
      assetKey: string;
      pageNumber: number;
      annotationsJson: ResourceAnnotationStroke[];
      personalNote?: string | null;
      readingPage: number;
      bookmarked: boolean;
    }>;
    checklists: Array<{
      taskNumber: number;
      itemKey: string;
      isChecked: boolean;
      note?: string | null;
    }>;
  }) => {
    return request<{
      mergedAnnotations: number;
      skippedExistingAnnotations: number;
      mergedChecklists: number;
      skippedExistingChecklists: number;
    }>('/resources/merge-guest', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAdminResources: async () => {
    return request<AdminManagedResourceItem[]>('/resources/admin-items', {
      method: 'GET',
    });
  },

  createAdminResource: async (payload: {
    resourceKey: string;
    domain: 'THEORY' | 'PRACTICAL';
    subjectCode?: string | null;
    taskNumber?: number | null;
    title: string;
    category:
      | 'OFFICIAL_PDF'
      | 'HANDOUT_PDF'
      | 'THEORY_AUDIO'
      | 'PRACTICAL_AUDIO'
      | 'STARTER_ZIP'
      | 'GUIDE_IMAGE'
      | 'CHECKLIST_ITEM';
    fileName: string;
    mimeType?: string;
    fileSizeBytes?: number;
    versionTag?: string | null;
    isActive?: boolean;
    storageKey?: string | null;
    notes?: string | null;
  }) => {
    return request<AdminManagedResourceItem>('/resources/admin-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAdminResource: async (
    id: string,
    payload: {
      title?: string;
      subjectCode?: string | null;
      taskNumber?: number | null;
      versionTag?: string | null;
      isActive?: boolean;
      storageKey?: string | null;
      notes?: string | null;
    }
  ) => {
    return request<AdminManagedResourceItem>(
      `/resources/admin-items/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },
};

export interface PdfResourceRecord {
  id: string;
  resourceKey: string;
  title: string;
  domain: string;
  certificationCode: string | null;
  subjectCode: string | null;
  taskNumber: number | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256: string | null;
  versionNumber: number;
  versionTag: string | null;
  pageCount: number;
  hasTextLayer: boolean;
  isScanned: boolean;
  ocrStatus: string;
  visibility: string;
  storageType: string;
  linkCount?: number;
  contentUrl: string;
  downloadUrl: string;
}

export interface PdfLinkedQuestionDetail {
  questionKey: string;
  questionId: string | null;
  subjectCode: string;
  subjectName: string;
  officialSection: string;
  officialNumber: number;
  questionText: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  correctAnswer: string;
  sourceDoc: string;
  pdfPage: number | null;
  unverifiedCandidateOnly?: boolean;
  explanation?: {
    conceptTag?: string;
    examPoint?: string;
    correctAnalysis?: string;
    distractorAnalysis?: Array<{ optionKey: string; reason: string }>;
    practicalApplication?: string;
    memoryTip?: string;
    relatedConcepts?: string[];
  } | null;
}

export interface PdfQuestionLinkItem {
  id: string;
  pdfResourceId: string;
  questionId: string | null;
  questionKey: string;
  officialNumber: number | null;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  coordinateSystem: string;
  pdfVersion: number;
  textExcerpt: string | null;
  linkType: string;
  matchMethod: string;
  confidence: number;
  verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW' | 'UNMATCHED' | 'REJECTED' | string;
  sourceLabel: string | null;
  question: PdfLinkedQuestionDetail | null;
}

export interface ReverseQuestionPdfLinkItem {
  id: string;
  pdfResourceId: string;
  resourceKey: string;
  pdfTitle: string;
  fileName: string;
  pdfType: string;
  taskNumber: number | null;
  subjectCode: string | null;
  pdfVersion: number;
  versionTag: string | null;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  linkType: string;
  matchMethod: string;
  confidence: number;
  verificationStatus: string;
}

export const pdfIntelligenceApi = {
  listResources: async () => {
    return request<PdfResourceRecord[]>('/pdf-resources', { method: 'GET' });
  },

  getPdfQuestions: async (
    idOrKey: string,
    opts?: { page?: number; version?: number; status?: string }
  ) => {
    const qs = new URLSearchParams();
    if (opts?.page) qs.set('page', String(opts.page));
    if (opts?.version) qs.set('version', String(opts.version));
    if (opts?.status) qs.set('status', opts.status);
    const qStr = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ resource: PdfResourceRecord; links: PdfQuestionLinkItem[] }>(
      `/pdf-resources/${encodeURIComponent(idOrKey)}/questions${qStr}`,
      { method: 'GET' }
    );
  },

  getQuestionPdfLinks: async (questionIdOrKey: string) => {
    return request<{
      questionRef: string;
      questionKey: string;
      links: ReverseQuestionPdfLinkItem[];
    }>(`/questions/${encodeURIComponent(questionIdOrKey)}/pdf-links`, { method: 'GET' });
  },

  autoDetect: async (idOrKey: string, stage = true) => {
    return request<{
      pageCount: number;
      hasTextLayer: boolean;
      isScanned: boolean;
      ocrStatus: string;
      message?: string;
      detectedCount: number;
      persistedCount?: number;
      candidates: Array<{
        questionKey: string;
        officialNumber: number;
        pageNumber: number;
        confidence: number;
        textExcerpt: string;
      }>;
    }>(`/pdf-resources/${encodeURIComponent(idOrKey)}/auto-detect?stage=${stage ? 'true' : 'false'}`, {
      method: 'POST',
    });
  },

  batchConfirm: async (
    idOrKey: string,
    linkIds: string[],
    action: 'VERIFY' | 'REJECT' | 'NEEDS_REVIEW'
  ) => {
    return request<{ updatedCount: number; status: string }>(
      `/pdf-resources/${encodeURIComponent(idOrKey)}/batch-confirm`,
      {
        method: 'POST',
        body: JSON.stringify({ linkIds, action }),
      }
    );
  },

  bumpVersion: async (idOrKey: string, payload: { versionTag?: string; notes?: string }) => {
    return request<{ resource: PdfResourceRecord; migratedLinksForReviewCount: number }>(
      `/pdf-resources/${encodeURIComponent(idOrKey)}/bump-version`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  createLink: async (payload: {
    pdfResourceId: string;
    questionKey: string;
    questionId?: string | null;
    officialNumber?: number | null;
    pageNumber: number;
    x: number;
    y: number;
    width: number;
    height: number;
    textExcerpt?: string | null;
    linkType?: 'QUESTION_REGION' | 'EXPLANATION_REF' | 'PRACTICAL_SPEC';
    verificationStatus?: 'VERIFIED' | 'NEEDS_REVIEW';
    sourceLabel?: string | null;
  }) => {
    return request<PdfQuestionLinkItem>('/pdf-question-links', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateLink: async (id: string, payload: Partial<PdfQuestionLinkItem>) => {
    return request<PdfQuestionLinkItem>(`/pdf-question-links/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteLink: async (id: string) => {
    return request<{ deletedId: string; deleted: boolean }>(
      `/pdf-question-links/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  searchQuestions: async (q?: string, subjectCode?: string, limit = 30) => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (subjectCode && subjectCode !== 'ALL') qs.set('subjectCode', subjectCode);
    qs.set('limit', String(limit));
    return request<PdfLinkedQuestionDetail[]>(`/pdfs/search-questions?${qs.toString()}`, {
      method: 'GET',
    });
  },

  listBookmarks: async () => {
    return request<Array<{ id: string; assetKey: string; pageNumber: number; label: string | null }>>(
      '/pdfs/bookmarks',
      { method: 'GET' }
    );
  },

  upsertBookmark: async (assetKey: string, pageNumber: number, label?: string | null) => {
    return request('/pdfs/bookmarks', {
      method: 'PUT',
      body: JSON.stringify({ assetKey, pageNumber, label: label ?? null }),
    });
  },

  deleteBookmark: async (assetKey: string, pageNumber: number) => {
    return request(`/pdfs/bookmarks/${encodeURIComponent(assetKey)}/${pageNumber}`, {
      method: 'DELETE',
    });
  },

  listProgress: async () => {
    return request<
      Array<{
        assetKey: string;
        lastPage: number;
        totalPages: number;
        zoomScale: number;
        fitMode: string;
        lastOpenedAt: string;
      }>
    >('/pdfs/progress', { method: 'GET' });
  },

  upsertProgress: async (payload: {
    assetKey: string;
    lastPage: number;
    totalPages: number;
    zoomScale: number;
    fitMode: 'FIT_WIDTH' | 'FIT_PAGE' | 'CUSTOM';
  }) => {
    return request('/pdfs/progress', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  listUploads: async () => {
    return request<
      Array<{
        id: string;
        pdfResourceId: string;
        assetKey: string;
        originalFileName: string;
        fileSizeBytes: number;
        visibility: string;
        createdAt: string;
        contentUrl: string;
        downloadUrl: string;
        pdfResource: PdfResourceRecord;
      }>
    >('/pdfs/uploads', { method: 'GET' });
  },

  deleteUpload: async (idOrResourceId: string) => {
    return request<{ deletedId: string; deleted: boolean }>(
      `/pdfs/uploads/${encodeURIComponent(idOrResourceId)}`,
      { method: 'DELETE' }
    );
  },
};

export async function uploadUserPdfWithProgress(
  file: File,
  opts: {
    title?: string;
    domain?: 'USER_UPLOAD' | 'TEACHER' | 'PRACTICAL' | 'THEORY';
    visibility?: 'PRIVATE' | 'AUTHENTICATED' | 'PUBLIC';
    subjectCode?: string;
    taskNumber?: number;
  },
  onProgress?: (pct: number) => void
): Promise<{ success: boolean; data?: any; error?: { message: string } }> {
  const csrf = await getCsrfToken();
  const base = (API_BASE_URL || '/api').replace(/\/+$/, '');
  const qs = new URLSearchParams();
  qs.set('fileName', file.name);
  if (opts.title) qs.set('title', opts.title);
  if (opts.domain) qs.set('domain', opts.domain);
  if (opts.visibility) qs.set('visibility', opts.visibility);
  if (opts.subjectCode) qs.set('subjectCode', opts.subjectCode);
  if (opts.taskNumber) qs.set('taskNumber', String(opts.taskNumber));

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}/pdfs/upload?${qs.toString()}`, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/pdf');
    xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    if (csrf) xhr.setRequestHeader('x-csrf-token', csrf);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        resolve(parsed);
      } catch {
        resolve({ success: false, error: { message: `PDF 上傳失敗 (HTTP ${xhr.status})` } });
      }
    };

    xhr.onerror = () => {
      resolve({ success: false, error: { message: 'PDF 上傳過程發生網路錯誤' } });
    };

    xhr.send(file);
  });
}

export type AiAssistantRoleType =
  | 'RESOURCE_TUTOR'
  | 'QUESTION_EXPLAINER'
  | 'CODE_HELPER'
  | 'WRONG_COACH'
  | 'LEARNING_ANALYST'
  | 'GENERAL_ASSISTANT';

export interface AiRequestOptions {
  signal?: AbortSignal;
}

export interface AiServiceStatusResponse {
  mode: 'OFFLINE_RULES' | 'LOCAL_RAG_SOCRATIC' | 'OLLAMA_QWEN_RAG' | 'DISABLED' | string;
  provider: string;
  llmConnected: boolean;
  aiEnabled?: boolean;
  ollamaReachable?: boolean;
  qwenModelReady?: boolean;
  ollamaModel?: string;
  license?: string;
  langflowConfigured?: boolean;
  langflowConnected?: boolean;
  ragCorpusCount?: number;
  rateLimitPerMinute?: number;
  maxPromptLength?: number;
  supportsPersistence: boolean;
  disclaimerZh: string;
}

export interface AiHealthResponse {
  status: 'healthy' | 'degraded' | 'disabled' | string;
  aiEnabled?: boolean;
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  ollamaModel: string;
  license?: string;
  langflowConfigured?: boolean;
  langflowConnected?: boolean;
  ragCorpusCount: number;
  checkedAt?: string;
}

export interface AiModelItem {
  name: string;
  family?: string;
  license?: string;
  parameterSize?: string;
  ready?: boolean;
}

export interface AiModelsResponse {
  activeModel: string;
  availableModels: string[];
  models?: AiModelItem[];
  ollamaReachable: boolean;
}

export interface AiRagCitation {
  id: string;
  sourceType: 'THEORY_QUESTION' | 'PRACTICAL_RULE' | 'RESOURCE_CATALOG' | string;
  title: string;
  snippet: string;
  score: number;
  subjectCode?: string;
  taskNumber?: number;
  page?: number | string;
}

export interface AiAskResponse {
  mode: 'LOCAL_RAG_SOCRATIC' | 'OLLAMA_QWEN_RAG' | string;
  provider: string;
  model: string | null;
  llmConnected: boolean;
  hasCheatingIntent: boolean;
  scaffoldingStage: number;
  answer: string;
  citations: AiRagCitation[];
  snippetFindings?: string[];
  snippetSignals?: string[];
  disclaimerZh?: string;
  assistantRole?: AiAssistantRoleType;
  studentContext?: {
    authenticated: boolean;
    unresolvedWrongCount: number | null;
  };
}

export interface AiChatSessionSummary {
  id: string;
  contextType: 'THEORY_QUESTION' | 'PRACTICAL_STEP' | 'CODE_DEBUG' | string;
  contextId?: string | null;
  title: string;
  messageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatMessageItem {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM' | string;
  content: string;
  scaffoldingStage?: number | null;
  createdAt: string;
}

export const aiApi = {
  getStatus: async (options?: AiRequestOptions) => {
    return request<AiServiceStatusResponse>('/ai/status', {
      method: 'GET',
      signal: options?.signal,
    });
  },

  getHealth: async (options?: AiRequestOptions) => {
    return request<AiHealthResponse>('/ai/health', {
      method: 'GET',
      signal: options?.signal,
    });
  },

  getModels: async (options?: AiRequestOptions) => {
    return request<AiModelsResponse>('/ai/models', {
      method: 'GET',
      signal: options?.signal,
    });
  },

  ragSearch: async (query: string, limit = 5, options?: AiRequestOptions) => {
    const qs = new URLSearchParams({ q: query, limit: String(limit) });
    return request<{ corpusCount: number; results: AiRagCitation[] }>(`/ai/rag-search?${qs.toString()}`, {
      method: 'GET',
      signal: options?.signal,
    });
  },

  ask: async (
    payload: {
      prompt: string;
      assistantRole?: AiAssistantRoleType;
      stage?: 1 | 2 | 3 | 4;
      codeSnippet?: string;
      contextId?: string | null;
      signal?: AbortSignal;
    },
    options?: AiRequestOptions
  ) => {
    const { signal: payloadSignal, ...body } = payload;
    return request<AiAskResponse>('/ai/ask', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options?.signal ?? payloadSignal,
    });
  },

  chat: async (
    payload: {
      prompt?: string;
      message?: string;
      messages?: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
      sessionId?: string;
      assistantRole?: AiAssistantRoleType;
      stage?: 1 | 2 | 3 | 4;
      codeSnippet?: string;
      contextId?: string | null;
      signal?: AbortSignal;
    },
    options?: AiRequestOptions
  ) => {
    const { signal: payloadSignal, ...body } = payload;
    return request<AiAskResponse>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options?.signal ?? payloadSignal,
    });
  },

  explain: async (
    payload: {
      prompt: string;
      questionId?: string | null;
      subjectCode?: string;
      stage?: 1 | 2 | 3 | 4;
      contextId?: string | null;
      signal?: AbortSignal;
    },
    options?: AiRequestOptions
  ) => {
    const { signal: payloadSignal, ...body } = payload;
    return request<AiAskResponse>('/ai/explain', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options?.signal ?? payloadSignal,
    });
  },

  codeReview: async (
    payload: {
      prompt?: string;
      codeSnippet: string;
      taskNumber?: number;
      stage?: 1 | 2 | 3 | 4;
      contextId?: string | null;
      signal?: AbortSignal;
    },
    options?: AiRequestOptions
  ) => {
    const { signal: payloadSignal, ...body } = payload;
    return request<AiAskResponse>('/ai/code-review', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options?.signal ?? payloadSignal,
    });
  },

  studyAssistant: async (
    payload: {
      prompt: string;
      assistantRole?: AiAssistantRoleType;
      stage?: 1 | 2 | 3 | 4;
      codeSnippet?: string;
      contextId?: string | null;
      signal?: AbortSignal;
    },
    options?: AiRequestOptions
  ) => {
    const { signal: payloadSignal, ...body } = payload;
    return request<AiAskResponse>('/ai/study-assistant', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: options?.signal ?? payloadSignal,
    });
  },

  listSessions: async () => {
    return request<{ sessions: AiChatSessionSummary[] }>('/ai/sessions', { method: 'GET' });
  },

  createSession: async (payload: {
    contextType?: 'THEORY_QUESTION' | 'PRACTICAL_STEP' | 'CODE_DEBUG';
    contextId?: string | null;
    title?: string;
  }) => {
    return request<{ session: AiChatSessionSummary }>('/ai/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getSessionDetail: async (sessionId: string) => {
    return request<{
      session: AiChatSessionSummary & { messages: AiChatMessageItem[] };
    }>(`/ai/sessions/${encodeURIComponent(sessionId)}`, { method: 'GET' });
  },

  sendMessage: async (
    sessionId: string,
    payload: { prompt: string; codeSnippet?: string; stage?: 1 | 2 | 3 | 4 }
  ) => {
    return request<{
      mode: string;
      hasCheatingIntent: boolean;
      userMessage: AiChatMessageItem;
      assistantMessage: AiChatMessageItem;
    }>(`/ai/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

// ============================================================================
// CTK-EXAM-ANALYSIS-02 Teacher Question Bank & Exam Paper Builder API
// ============================================================================

export interface TeacherBankOptionItem {
  optionId: string;
  displayLabel: string;
  originalKey: string;
  text: string;
}

export interface TeacherBankQuestionItem {
  id: string;
  questionKey: string;
  officialNumber: number | null;
  officialSection: string;
  subjectCode: string;
  subjectTitle: string;
  chapter: string;
  categoryTag: string;
  officialCategoryTag: string | null;
  customCategory: string | null;
  questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | string;
  questionText: string;
  codeSnippet?: string | null;
  correctAnswer: string;
  explanation: string;
  explanationStatus: 'VERIFIED' | 'NEEDS_REVIEW' | 'MISSING' | 'DRAFT' | string;
  reviewReason?: string | null;
  officialSource: string;
  isExcluded: boolean;
  usedInPapersCount: number;
  sourceOrigin: string;
  options: TeacherBankOptionItem[];
}

export interface TeacherQuestionBankResponse {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  sortMode: string;
  optionSortMode: string;
  randomSeed: string;
  stats: {
    totalInBank: number;
    filteredCount: number;
    byType: { SINGLE_CHOICE: number; MULTIPLE_CHOICE: number; TRUE_FALSE: number };
    byExplanationStatus: { VERIFIED: number; NEEDS_REVIEW: number; MISSING: number };
    excludedCount: number;
    usedInPapersCount: number;
  };
  facets: {
    categories: string[];
    chapters: string[];
  };
  items: TeacherBankQuestionItem[];
}

export interface TeacherExamPaperSummary {
  id: string;
  title: string;
  description?: string | null;
  paperMode: string;
  drawStrategy: string;
  questionOrderMode: string;
  optionOrderMode: string;
  totalQuestions: number;
  pointsPerQuestion: number;
  passingScore: number;
  timeLimitMinutes: number;
  randomizeDraw: boolean;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  showCorrectAnswer: boolean;
  showExplanation: boolean;
  allowRetry: boolean;
  availableFrom?: string | null;
  availableUntil?: string | null;
  status: string;
  isEditable: boolean;
  creatorName: string;
  counts: { items: number; versions: number; assignments: number; attempts: number };
  latestVersion?: {
    id: string;
    versionNumber: number;
    versionLabel: string;
    versionType: string;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherExamPaperDetailResponse {
  paper: TeacherExamPaperSummary & { certification: { id: string; code: string; name: string } };
  summary: {
    totalItems: number;
    maxTotalScore: number;
    typeDistribution: Record<string, number>;
    sectionDistribution: Array<{ code: string; title: string; count: number }>;
  };
  items: Array<{
    itemId: string;
    displayOrder: number;
    points: number;
    questionId: string;
    officialNumber: number | null;
    questionType: string;
    difficulty: string;
    subjectCode: string;
    subjectTitle: string;
    chapter: string;
    categoryTag: string | null;
    questionText: string;
    correctAnswer: string;
    explanationStatus: string;
    options: Array<{ optionId: string; key: string; text: string; isCorrect: boolean }>;
  }>;
  versions: Array<{
    id: string;
    versionNumber: number;
    versionLabel: string;
    versionType: string;
    randomSeed: string;
    targetClass?: { id: string; name: string; joinCode: string } | null;
    questionCount: number;
    createdAt: string;
  }>;
  assignments: Array<{
    id: string;
    title: string;
    class: { id: string; name: string; joinCode: string };
    version?: { id: string; versionNumber: number; versionLabel: string } | null;
    deadline: string;
    passingScore: number;
  }>;
}

export interface TeacherPaperAnalyticsResponse {
  paperId: string;
  paperTitle: string;
  submittedCount: number;
  passedCount: number;
  passRatePct: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  questionErrorRates: Array<{
    questionId: string;
    questionText: string;
    totalAttempts: number;
    wrongCount: number;
    errorRatePct: number;
  }>;
  attempts: Array<{
    attemptId: string;
    studentName: string;
    studentEmail: string;
    score: number | null;
    isPassed: boolean | null;
    correctCount: number | null;
    wrongCount: number | null;
    durationSeconds: number | null;
    versionLabel: string | null;
    versionType: string | null;
    className: string | null;
    submittedAt: string | null;
  }>;
}

export interface TeacherAttachmentItem {
  id: string;
  resourceKey?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  examPaperId?: string | null;
  sha256?: string | null;
  createdAt: string;
}

export async function downloadAuthenticatedFile(
  apiRelativePath: string,
  fallbackFileName: string
): Promise<{ success: boolean; fileName?: string; error?: string }> {
  if (isDemoMode || !API_BASE_URL) {
    return { success: false, error: '目前處於靜態展示模式或無後端連線，請啟動後端 API 以匯出真實檔案' };
  }
  const dlController = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const dlTimer = dlController ? setTimeout(() => dlController.abort(), 60_000) : null;
  try {
    const cleanPath = apiRelativePath.startsWith('/') ? apiRelativePath : `/${apiRelativePath}`;
    const resp = await fetch(`${API_BASE_URL}${cleanPath}`, {
      method: 'GET',
      credentials: 'include',
      signal: dlController?.signal,
    });
    if (!resp.ok) {
      const ct = resp.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const errBody = await resp.json().catch(() => null);
        return { success: false, error: errBody?.error?.message || `匯出失敗 (HTTP ${resp.status})` };
      }
      return { success: false, error: `匯出失敗 (HTTP ${resp.status})` };
    }
    const blob = await resp.blob();
    const disp = resp.headers.get('content-disposition') || '';
    const utf8Match = disp.match(/filename\*=UTF-8''([^;]+)/i);
    const resolvedName = utf8Match ? decodeURIComponent(utf8Match[1]) : fallbackFileName;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resolvedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { success: true, fileName: resolvedName };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      success: false,
      error: isTimeout ? '檔案下載逾時，請稍後重試' : err instanceof Error ? err.message : '檔案下載連線失敗',
    };
  } finally {
    if (dlTimer) clearTimeout(dlTimer);
  }
}

export async function uploadTeacherAttachmentWithProgress(
  file: File,
  paperId?: string,
  onProgress?: (pct: number) => void
): Promise<ApiResponse<TeacherAttachmentItem>> {
  if (isDemoMode || !API_BASE_URL) {
    return {
      success: false,
      error: { code: 'DEMO_MODE_UNSUPPORTED', message: '靜態展示模式不提供檔案上傳儲存，請連接後端 API。' },
    };
  }
  const csrf = await getCsrfToken();
  const qs = paperId ? `?paperId=${encodeURIComponent(paperId)}` : '';
  const targetUrl = `${API_BASE_URL}/teacher/attachments${qs}`;

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', targetUrl, true);
    xhr.timeout = 60_000;
    xhr.withCredentials = true;
    xhr.setRequestHeader('x-csrf-token', csrf);
    xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.ontimeout = () => {
      resolve({
        success: false,
        error: { code: 'REQUEST_TIMEOUT', message: '檔案上傳逾時，請確認網路狀態後重試' },
      });
    };

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
          onProgress?.(100);
          resolve(parsed);
        } else {
          resolve({
            success: false,
            error: parsed.error || { code: `HTTP_${xhr.status}`, message: `上傳失敗 (HTTP ${xhr.status})` },
          });
        }
      } catch {
        resolve({
          success: false,
          error: { code: `HTTP_${xhr.status}`, message: `伺服器回應異常 (HTTP ${xhr.status})` },
        });
      }
    };

    xhr.onerror = () => {
      resolve({
        success: false,
        error: { code: 'NETWORK_ERROR', message: '檔案上傳網路連線失敗' },
      });
    };

    xhr.send(file);
  });
}

export const teacherExamApi = {
  getQuestionBank: async (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<TeacherQuestionBankResponse>(`/teacher/question-bank${suffix}`, {
      method: 'GET',
    });
  },

  batchOperateQuestions: async (payload: {
    action: 'EXCLUDE' | 'INCLUDE' | 'SET_CATEGORY' | 'SET_DIFFICULTY' | 'CHECK_EXPLANATION_STATUS';
    questionIds: string[];
    customCategory?: string | null;
    customDifficulty?: 'EASY' | 'MEDIUM' | 'HARD' | null;
  }) => {
    return request<{
      action: string;
      affectedCount: number;
      customCategory?: string | null;
      auditReport?: {
        totalQuestions: number;
        completeVerifiedCount: number;
        improvedCount: number;
        needsReviewCount: number;
        missingCount: number;
        duplicateOrTemplateCount: number;
        inconsistentAnswerCount: number;
        issues: Array<{ questionId: string; issueType: string; detail: string }>;
      };
    }>('/teacher/question-bank/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listExamPapers: async () => {
    return request<TeacherExamPaperSummary[]>('/teacher/exam-papers', { method: 'GET' });
  },

  createExamPaper: async (payload: {
    title: string;
    description?: string | null;
    certificationCode?: string;
    totalQuestions: number;
    pointsPerQuestion?: number;
    passingScore?: number;
    timeLimitMinutes?: number;
    drawStrategy?: 'STRATIFIED' | 'RANDOM' | 'MANUAL';
    questionOrderMode?: 'OFFICIAL_ORDER' | 'NUMBER_ASC' | 'NUMBER_DESC' | 'RANDOM' | 'CUSTOM';
    optionOrderMode?: 'ORIGINAL_ORDER' | 'RANDOM';
    typeRatio?: Record<string, number>;
    sectionRatio?: Record<string, number>;
    chapters?: string[];
    questionIds?: string[];
    randomizeDraw?: boolean;
    randomizeQuestions?: boolean;
    randomizeOptions?: boolean;
    showCorrectAnswer?: boolean;
    showExplanation?: boolean;
    allowRetry?: boolean;
    availableFrom?: string | null;
    availableUntil?: string | null;
    versionLabel?: string;
  }) => {
    return request<TeacherExamPaperDetailResponse>('/teacher/exam-papers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getExamPaperDetail: async (paperId: string) => {
    return request<TeacherExamPaperDetailResponse>(`/teacher/exam-papers/${paperId}`, {
      method: 'GET',
    });
  },

  updateExamPaper: async (paperId: string, payload: Record<string, any>) => {
    return request<TeacherExamPaperDetailResponse>(`/teacher/exam-papers/${paperId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  cloneExamPaper: async (paperId: string) => {
    return request<TeacherExamPaperDetailResponse>(`/teacher/exam-papers/${paperId}/clone`, {
      method: 'POST',
    });
  },

  createPaperVersion: async (
    paperId: string,
    payload: {
      versionType: 'FIXED_ORDER' | 'RANDOM_QUESTION_ORDER' | 'RANDOM_OPTION_ORDER' | 'CLASS_SCOPED';
      versionLabel: string;
      targetClassId?: string | null;
    }
  ) => {
    return request<any>(`/teacher/exam-papers/${paperId}/versions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  dispatchPaperToClasses: async (
    paperId: string,
    payload: {
      classIds: string[];
      versionId?: string | null;
      title?: string;
      deadline: string;
      passingScore?: number;
    }
  ) => {
    return request<any[]>(`/teacher/exam-papers/${paperId}/dispatch`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getPaperAnalytics: async (paperId: string) => {
    return request<TeacherPaperAnalyticsResponse>(`/teacher/exam-papers/${paperId}/analytics`, {
      method: 'GET',
    });
  },

  downloadExamExport: async (
    paperId: string,
    format: 'docx' | 'pdf',
    edition: 'student' | 'teacher',
    includeOfficialNumber: boolean = false
  ) => {
    return downloadAuthenticatedFile(
      `/teacher/exam-papers/${paperId}/export?format=${format}&edition=${edition}&includeOfficialNumber=${includeOfficialNumber ? 'true' : 'false'}`,
      `試卷_${edition}.${format}`
    );
  },

  downloadAnalyticsExport: async (paperId: string, format: 'xlsx' | 'csv' | 'pdf') => {
    return downloadAuthenticatedFile(
      `/teacher/exam-papers/${paperId}/analytics-export?format=${format}`,
      `成績分析報表.${format}`
    );
  },

  downloadQuestionBankExport: async (
    params: Record<string, string | number | undefined>,
    format: 'xlsx' | 'csv' | 'pdf'
  ) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v));
    });
    qs.set('format', format);
    return downloadAuthenticatedFile(`/teacher/question-bank/export?${qs.toString()}`, `題庫清單.${format}`);
  },

  listAttachments: async (paperId?: string) => {
    const qs = paperId ? `?paperId=${encodeURIComponent(paperId)}` : '';
    return request<TeacherAttachmentItem[]>(`/teacher/attachments${qs}`, { method: 'GET' });
  },

  downloadAttachment: async (id: string, fileName: string) => {
    return downloadAuthenticatedFile(`/teacher/attachments/${id}/download`, fileName);
  },

  deleteAttachment: async (id: string) => {
    return request<{ id: string; deleted: boolean }>(`/teacher/attachments/${id}`, { method: 'DELETE' });
  },
};

export const systemApi = {
  getStatus: async () => {
    return request<{ maintenanceMode: boolean; message: string }>('/system/status', { method: 'GET' });
  },
};

export type PublicStatsRange = 'day' | 'week' | 'month';

export interface PublicStatsTimelinePoint {
  key: string;
  label: string;
  visits: number;
  logins: number;
  learning: number;
  newMembers: number;
}

export interface PublicLearningBreakdown {
  theoryUnits: number;
  mockExams: number;
  practicalTasks: number;
  aiSessions: number;
  resourceViews: number;
}

export interface PublicUsageStats {
  range: PublicStatsRange;
  onlineUsersCount: number;
  onlineMembersCount?: number;
  uniqueVisitorsCount?: number;
  totalVisitsCount: number;
  registeredMembersCount: number;
  totalSuccessfulLoginsCount: number;
  uniqueLearningUsersCount?: number;
  totalLearningActionsCount: number;
  learningBreakdown: PublicLearningBreakdown;
  timeline: PublicStatsTimelinePoint[];
  windowMinutes: number;
  visitDedupeMinutes: number;
  updatedAt: string;
}

export const publicStatsApi = {
  getStats: async (range: PublicStatsRange = 'day') => {
    return request<PublicUsageStats>(`/public/stats?range=${encodeURIComponent(range)}`, {
      method: 'GET',
    });
  },

  recordVisit: async (visitorId: string, path: string = '/') => {
    return request<{ recorded: boolean; deduplicated?: boolean; ignoredReason?: string }>(
      '/public/stats/visit',
      {
        method: 'POST',
        body: JSON.stringify({ visitorId, path }),
      }
    );
  },

  sendHeartbeat: async (visitorId: string, path: string = '/') => {
    return request<{ recorded: boolean; throttled?: boolean; ignoredReason?: string }>(
      '/public/stats/heartbeat',
      {
        method: 'POST',
        body: JSON.stringify({ visitorId, path }),
      }
    );
  },
};
