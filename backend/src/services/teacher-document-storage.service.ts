import crypto from 'node:crypto';
import path from 'node:path';
import { env } from '../config/env.js';
import { buildSupabaseStorageAuthHeaders } from '../utils/supabase-storage-auth.js';
import { AppError, BadRequestError } from '../utils/errors.js';

export const MAX_TEACHER_DOC_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TEACHER_DOCS_PER_APP = 3;
export const MAX_SIGNED_URL_TTL_SECONDS = 120;
export const CLOSED_CASE_RETENTION_DAYS = 30;
export const PRODUCTION_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';

export const ALLOWED_TEACHER_DOC_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedTeacherDocMime = (typeof ALLOWED_TEACHER_DOC_MIMES)[number];

const MIME_TO_EXTENSIONS: Record<AllowedTeacherDocMime, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const MIME_TO_CANONICAL_EXT: Record<AllowedTeacherDocMime, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Inspects file header Magic Bytes. Never trusts filename extensions or HTTP Content-Type alone.
 */
export function detectMimeFromMagicBytes(buffer: Buffer): AllowedTeacherDocMime | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export function sanitizeOriginalFileName(rawName: string | undefined, canonicalExt: string): string {
  const decoded = (() => {
    if (!rawName || typeof rawName !== 'string') return '';
    try {
      return decodeURIComponent(rawName);
    } catch {
      return rawName;
    }
  })();

  const baseName = path.basename(decoded.replace(/\\/g, '/'));
  const stripped = baseName
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped || stripped === '.' || stripped === '..') {
    return `document.${canonicalExt}`;
  }

  return stripped.slice(0, 180);
}

export interface ValidatedTeacherDocument {
  mimeType: AllowedTeacherDocMime;
  canonicalExtension: string;
  fileSizeBytes: number;
  sha256Hash: string;
  safeFileName: string;
}

/**
 * Validates raw document buffer against size limit, Magic Bytes, declared MIME,
 * and filename extension consistency, then computes its SHA-256 hash.
 */
export function validateTeacherDocumentBuffer(
  buffer: Buffer,
  declaredMimeRaw?: string,
  originalFileNameRaw?: string
): ValidatedTeacherDocument {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new BadRequestError('請上傳有效的證明文件檔案', 'EMPTY_FILE');
  }

  if (buffer.length > MAX_TEACHER_DOC_BYTES) {
    throw new BadRequestError(
      `單一證明文件不得超過 ${MAX_TEACHER_DOC_BYTES / (1024 * 1024)} MB`,
      'FILE_TOO_LARGE'
    );
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    throw new BadRequestError(
      '檔案內容驗證失敗（Magic Bytes 不符）：僅支援 PDF、JPEG、PNG 或 WebP 格式',
      'INVALID_FILE_SIGNATURE'
    );
  }

  const normalizedDeclared = (declaredMimeRaw || '')
    .split(';')[0]
    .trim()
    .toLowerCase()
    .replace('image/jpg', 'image/jpeg');

  if (
    normalizedDeclared &&
    normalizedDeclared !== 'application/octet-stream' &&
    normalizedDeclared !== detectedMime
  ) {
    throw new BadRequestError(
      '檔案 MIME 類型與實際檔案內容不符，請確認未誤改副檔名',
      'MIME_MISMATCH'
    );
  }

  const canonicalExtension = MIME_TO_CANONICAL_EXT[detectedMime];
  const safeFileName = sanitizeOriginalFileName(originalFileNameRaw, canonicalExtension);
  const ext = path.extname(safeFileName).toLowerCase();

  if (ext && !MIME_TO_EXTENSIONS[detectedMime].includes(ext)) {
    throw new BadRequestError(
      `檔案副檔名 (${ext}) 與實際內容格式 (${detectedMime}) 不符，禁止偽裝檔案類型`,
      'EXTENSION_MISMATCH'
    );
  }

  const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    mimeType: detectedMime,
    canonicalExtension,
    fileSizeBytes: buffer.length,
    sha256Hash,
    safeFileName,
  };
}

export interface SignedUrlResult {
  signedUrl: string;
  expiresInSeconds: number;
  expiresAt: string;
}

export interface TeacherDocumentStorageAdapter {
  readonly mode: 'supabase' | 'memory';
  isConfigured(): boolean;
  uploadObject(params: {
    bucket: string;
    storageKey: string;
    buffer: Buffer;
    contentType: AllowedTeacherDocMime;
  }): Promise<void>;
  createSignedUrl(params: {
    bucket: string;
    storageKey: string;
    expiresInSeconds: number;
  }): Promise<SignedUrlResult>;
  deleteObject(params: { bucket: string; storageKey: string }): Promise<void>;
}

function assertSafeStorageUrl(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== 'https:' && env.NODE_ENV === 'production') {
    throw new AppError(500, '儲存服務網址必須使用 HTTPS', 'STORAGE_INSECURE_URL');
  }
  if (parsed.hostname.toLowerCase().includes(PRODUCTION_SUPABASE_REF)) {
    throw new AppError(
      500,
      '安全防護：禁止存取 Production Supabase Storage (AUTH-03)',
      'STORAGE_PRODUCTION_BLOCKED'
    );
  }
  return baseUrl.replace(/\/+$/, '');
}

function encodeStoragePath(storageKey: string): string {
  return storageKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

/**
 * Supabase Private Storage REST adapter (uses server-side service role key only,
 * zero public access, signed URL TTL hard-capped at <= 120 seconds).
 */
export class SupabasePrivateStorageAdapter implements TeacherDocumentStorageAdapter {
  public readonly mode = 'supabase' as const;

  isConfigured(): boolean {
    return Boolean(env.SUPABASE_STORAGE_URL && env.SUPABASE_STORAGE_SERVICE_KEY);
  }

  private getCredentials(): { baseUrl: string; serviceKey: string } {
    if (!env.SUPABASE_STORAGE_URL || !env.SUPABASE_STORAGE_SERVICE_KEY) {
      throw new AppError(
        503,
        '私有證明文件儲存空間尚未於環境變數啟用（請管理員於 Render 設定 SUPABASE_STORAGE_URL 與 SUPABASE_STORAGE_SERVICE_KEY）',
        'STORAGE_NOT_CONFIGURED'
      );
    }
    return {
      baseUrl: assertSafeStorageUrl(env.SUPABASE_STORAGE_URL),
      serviceKey: env.SUPABASE_STORAGE_SERVICE_KEY,
    };
  }

  async uploadObject(params: {
    bucket: string;
    storageKey: string;
    buffer: Buffer;
    contentType: AllowedTeacherDocMime;
  }): Promise<void> {
    const { baseUrl, serviceKey } = this.getCredentials();
    const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodeStoragePath(params.storageKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...buildSupabaseStorageAuthHeaders(serviceKey),
        'Content-Type': params.contentType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        `證明文件儲存上傳失敗（HTTP ${response.status}），請稍後再試`,
        'STORAGE_UPLOAD_FAILED'
      );
    }
  }

  async createSignedUrl(params: {
    bucket: string;
    storageKey: string;
    expiresInSeconds: number;
  }): Promise<SignedUrlResult> {
    if (
      !Number.isInteger(params.expiresInSeconds) ||
      params.expiresInSeconds < 1 ||
      params.expiresInSeconds > MAX_SIGNED_URL_TTL_SECONDS
    ) {
      throw new BadRequestError(
        `Signed URL 有效時間必須介於 1 至 ${MAX_SIGNED_URL_TTL_SECONDS} 秒之間`,
        'INVALID_SIGNED_URL_TTL'
      );
    }

    const { baseUrl, serviceKey } = this.getCredentials();
    const url = `${baseUrl}/storage/v1/object/sign/${encodeURIComponent(params.bucket)}/${encodeStoragePath(params.storageKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...buildSupabaseStorageAuthHeaders(serviceKey),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: params.expiresInSeconds }),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        `無法產生限時檢視連結（HTTP ${response.status}）`,
        'STORAGE_SIGN_FAILED'
      );
    }

    const payload = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const relativeOrFull = payload.signedURL || payload.signedUrl;
    if (!relativeOrFull) {
      throw new AppError(502, '儲存服務未回傳有效的限時檢視連結', 'STORAGE_SIGN_EMPTY');
    }

    const signedUrl = relativeOrFull.startsWith('http')
      ? relativeOrFull
      : `${baseUrl}/storage/v1${relativeOrFull.startsWith('/') ? '' : '/'}${relativeOrFull}`;

    return {
      signedUrl,
      expiresInSeconds: params.expiresInSeconds,
      expiresAt: new Date(Date.now() + params.expiresInSeconds * 1000).toISOString(),
    };
  }

  async deleteObject(params: { bucket: string; storageKey: string }): Promise<void> {
    const { baseUrl, serviceKey } = this.getCredentials();
    const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodeStoragePath(params.storageKey)}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: buildSupabaseStorageAuthHeaders(serviceKey),
    });

    if (!response.ok && response.status !== 404) {
      throw new AppError(
        502,
        `清理過期證明文件失敗（HTTP ${response.status}）`,
        'STORAGE_DELETE_FAILED'
      );
    }
  }
}

/**
 * Deterministic in-memory adapter for offline tests and verification.
 */
export class InMemoryTeacherDocumentStorageAdapter implements TeacherDocumentStorageAdapter {
  public readonly mode = 'memory' as const;
  private objects = new Map<string, { buffer: Buffer; contentType: AllowedTeacherDocMime }>();

  isConfigured(): boolean {
    return true;
  }

  private fullKey(bucket: string, storageKey: string): string {
    return `${bucket}::${storageKey}`;
  }

  hasObject(bucket: string, storageKey: string): boolean {
    return this.objects.has(this.fullKey(bucket, storageKey));
  }

  clear(): void {
    this.objects.clear();
  }

  async uploadObject(params: {
    bucket: string;
    storageKey: string;
    buffer: Buffer;
    contentType: AllowedTeacherDocMime;
  }): Promise<void> {
    this.objects.set(this.fullKey(params.bucket, params.storageKey), {
      buffer: Buffer.from(params.buffer),
      contentType: params.contentType,
    });
  }

  async createSignedUrl(params: {
    bucket: string;
    storageKey: string;
    expiresInSeconds: number;
  }): Promise<SignedUrlResult> {
    if (
      !Number.isInteger(params.expiresInSeconds) ||
      params.expiresInSeconds < 1 ||
      params.expiresInSeconds > MAX_SIGNED_URL_TTL_SECONDS
    ) {
      throw new BadRequestError(
        `Signed URL 有效時間必須介於 1 至 ${MAX_SIGNED_URL_TTL_SECONDS} 秒之間`,
        'INVALID_SIGNED_URL_TTL'
      );
    }

    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + params.expiresInSeconds * 1000).toISOString();
    return {
      signedUrl: `https://staging-storage.local/storage/v1/object/sign/${encodeURIComponent(params.bucket)}/${encodeStoragePath(params.storageKey)}?token=${token}&expiresIn=${params.expiresInSeconds}`,
      expiresInSeconds: params.expiresInSeconds,
      expiresAt,
    };
  }

  async deleteObject(params: { bucket: string; storageKey: string }): Promise<void> {
    this.objects.delete(this.fullKey(params.bucket, params.storageKey));
  }
}

let activeStorageAdapter: TeacherDocumentStorageAdapter = new SupabasePrivateStorageAdapter();

export function getTeacherDocumentStorage(): TeacherDocumentStorageAdapter {
  return activeStorageAdapter;
}

export function setTeacherDocumentStorage(adapter: TeacherDocumentStorageAdapter): void {
  activeStorageAdapter = adapter;
}

export function resetTeacherDocumentStorage(): void {
  activeStorageAdapter = new SupabasePrivateStorageAdapter();
}
