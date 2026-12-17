import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { AppError, BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB strict cap
export const AVATAR_ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const PRODUCTION_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';
const AVATAR_KEY_REGEX = /^([a-zA-Z0-9_-]{1,64})--([0-9a-f-]{36})\.(png|jpg|webp)$/i;

export interface AvatarPresetDefinition {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  glyph: string;
}

export const SYSTEM_AVATAR_PRESETS: AvatarPresetDefinition[] = [
  { id: 'preset-scholar', label: '學院藍調', bg: '#526B7B', fg: '#F5F2EA', accent: '#BDA77E', glyph: '學' },
  { id: 'preset-coder', label: '程式極簡', bg: '#26343D', fg: '#F5F2EA', accent: '#8FA9B8', glyph: '</>' },
  { id: 'preset-mentor', label: '人文鼠尾草', bg: '#5A7D6C', fg: '#F5F2EA', accent: '#E8DCD8', glyph: '知' },
  { id: 'preset-explorer', label: '晨曦米金', bg: '#BDA77E', fg: '#26343D', accent: '#526B7B', glyph: '探' },
  { id: 'preset-craftsman', label: '霧藍工藝', bg: '#8FA9B8', fg: '#1E293B', accent: '#F5F2EA', glyph: '工' },
  { id: 'preset-minimal', label: '溫潤陶土', bg: '#9B6B5E', fg: '#F5F2EA', accent: '#D9E2EA', glyph: '行' },
];

export function isValidAvatarPresetId(id: string | null | undefined): id is string {
  if (!id) return false;
  return SYSTEM_AVATAR_PRESETS.some((p) => p.id === id);
}

export function detectAvatarMagicType(buffer: Buffer): { mime: string; ext: string } | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) return null;

  // Reject executable / HTML / SVG payloads disguised as images
  const headText = buffer.subarray(0, Math.min(256, buffer.length)).toString('utf8').toLowerCase();
  if (
    headText.includes('<svg') ||
    headText.includes('<html') ||
    headText.includes('<script') ||
    headText.startsWith('mz') || // Windows PE executable
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) || // ELF
    headText.startsWith('#!')
  ) {
    return null;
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
    return { mime: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }

  // WEBP: "RIFF" + 4 bytes + "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }

  return null;
}

export interface AvatarStorageAdapter {
  readonly driverName: 'SUPABASE_STORAGE' | 'LOCAL_DISK' | 'IN_MEMORY';
  putObject(params: { bucket: string; key: string; buffer: Buffer; mimeType: string }): Promise<void>;
  getObject(params: { bucket: string; key: string }): Promise<Buffer | null>;
  deleteObject(params: { bucket: string; key: string }): Promise<void>;
}

function getAvatarStorageRoot(): string {
  return path.resolve(process.cwd(), 'storage', 'avatars');
}

function sanitizeAvatarUserSegment(userId: string): string {
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safe || safe.length > 64) {
    throw new ForbiddenError('無效的使用者識別碼');
  }
  return safe;
}

export function parseAvatarKeyParts(avatarKey: string): {
  userSeg: string;
  fileId: string;
  ext: 'png' | 'jpg' | 'webp';
  mime: string;
  objectKey: string;
} {
  if (!avatarKey || avatarKey.includes('..') || avatarKey.includes('/') || avatarKey.includes('\\')) {
    throw new BadRequestError('無效的頭像檔案識別碼');
  }
  const m = avatarKey.match(AVATAR_KEY_REGEX);
  if (!m) {
    throw new BadRequestError('無效的頭像檔案識別碼');
  }
  const [, userSeg, fileId, rawExt] = m;
  const ext = rawExt.toLowerCase() as 'png' | 'jpg' | 'webp';
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return {
    userSeg,
    fileId,
    ext,
    mime,
    objectKey: `${userSeg}/${fileId}.${ext}`,
  };
}

function assertSafeAvatarStorageUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw createStorageUnavailableError('SUPABASE_STORAGE_URL 格式無效');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AppError(503, 'SUPABASE_STORAGE_URL 通訊協定不受支援', 'STORAGE_UNAVAILABLE');
  }
  if (parsed.hostname.includes(PRODUCTION_SUPABASE_REF) || rawUrl.includes(PRODUCTION_SUPABASE_REF)) {
    throw new ForbiddenError('嚴禁頭像儲存元件連線至 Production Supabase 儲存體');
  }
  return parsed.origin;
}

function createStorageUnavailableError(message: string): AppError {
  return new AppError(503, message, 'STORAGE_UNAVAILABLE');
}

export class SupabaseAvatarStorageAdapter implements AvatarStorageAdapter {
  public readonly driverName = 'SUPABASE_STORAGE' as const;
  private readonly baseUrl: string;
  private readonly serviceKey: string;

  constructor(baseUrl: string, serviceKey: string) {
    this.baseUrl = assertSafeAvatarStorageUrl(baseUrl);
    this.serviceKey = serviceKey;
  }

  private encodeObjectPath(objectKey: string): string {
    return objectKey
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
  }

  async putObject(params: { bucket: string; key: string; buffer: Buffer; mimeType: string }): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${this.encodeObjectPath(params.key)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        'Content-Type': params.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw createStorageUnavailableError(`頭像雲端儲存失敗 (HTTP ${response.status})${text ? `: ${text.slice(0, 120)}` : ''}`);
    }
  }

  async getObject(params: { bucket: string; key: string }): Promise<Buffer | null> {
    const endpoint = `${this.baseUrl}/storage/v1/object/authenticated/${encodeURIComponent(params.bucket)}/${this.encodeObjectPath(params.key)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 404 || response.status === 400) {
      return null;
    }
    if (!response.ok) {
      throw createStorageUnavailableError(`無法自雲端讀取頭像檔案 (HTTP ${response.status})`);
    }
    const arr = await response.arrayBuffer();
    return Buffer.from(arr);
  }

  async deleteObject(params: { bucket: string; key: string }): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${this.encodeObjectPath(params.key)}`;
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok && response.status !== 404) {
      throw createStorageUnavailableError(`無法刪除雲端頭像物件 (HTTP ${response.status})`);
    }
  }
}

export class LocalDiskAvatarStorageAdapter implements AvatarStorageAdapter {
  public readonly driverName = 'LOCAL_DISK' as const;

  private resolveSafeLocalPath(objectKey: string): string {
    const root = getAvatarStorageRoot();
    const parts = objectKey.split('/');
    if (parts.length !== 2) {
      throw new ForbiddenError('無效的本機頭像路徑');
    }
    const absPath = path.resolve(root, parts[0], parts[1]);
    if (!absPath.startsWith(`${root}${path.sep}`)) {
      throw new ForbiddenError('禁止存取路徑外檔案');
    }
    return absPath;
  }

  async putObject(params: { bucket: string; key: string; buffer: Buffer }): Promise<void> {
    const absPath = this.resolveSafeLocalPath(params.key);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, params.buffer);
  }

  async getObject(params: { bucket: string; key: string }): Promise<Buffer | null> {
    const absPath = this.resolveSafeLocalPath(params.key);
    try {
      return await fs.readFile(absPath);
    } catch {
      return null;
    }
  }

  async deleteObject(params: { bucket: string; key: string }): Promise<void> {
    const absPath = this.resolveSafeLocalPath(params.key);
    try {
      await fs.unlink(absPath);
    } catch {
      // ignore missing file
    }
  }
}

export class InMemoryAvatarStorageAdapter implements AvatarStorageAdapter {
  public readonly driverName = 'IN_MEMORY' as const;
  private readonly store = new Map<string, { buffer: Buffer; mimeType: string }>();

  private compound(bucket: string, key: string): string {
    return `${bucket}::${key}`;
  }

  async putObject(params: { bucket: string; key: string; buffer: Buffer; mimeType: string }): Promise<void> {
    this.store.set(this.compound(params.bucket, params.key), {
      buffer: Buffer.from(params.buffer),
      mimeType: params.mimeType,
    });
  }

  async getObject(params: { bucket: string; key: string }): Promise<Buffer | null> {
    const item = this.store.get(this.compound(params.bucket, params.key));
    return item ? Buffer.from(item.buffer) : null;
  }

  async deleteObject(params: { bucket: string; key: string }): Promise<void> {
    this.store.delete(this.compound(params.bucket, params.key));
  }

  clear(): void {
    this.store.clear();
  }

  listKeys(): string[] {
    return Array.from(this.store.keys());
  }
}

function resolveDefaultAvatarAdapter(): AvatarStorageAdapter {
  const storageUrl = env.SUPABASE_STORAGE_URL?.trim();
  const serviceKey = env.SUPABASE_STORAGE_SERVICE_KEY?.trim();
  if (storageUrl && serviceKey) {
    return new SupabaseAvatarStorageAdapter(storageUrl, serviceKey);
  }
  return new LocalDiskAvatarStorageAdapter();
}

export class AvatarService {
  private adapterOverride: AvatarStorageAdapter | null = null;

  setAdapterForTesting(adapter: AvatarStorageAdapter | null): void {
    this.adapterOverride = adapter;
  }

  getActiveAdapter(): AvatarStorageAdapter {
    return this.adapterOverride ?? resolveDefaultAvatarAdapter();
  }

  getBucketName(): string {
    return env.AVATAR_STORAGE_BUCKET || 'user-avatars';
  }

  getPresets(): AvatarPresetDefinition[] {
    return SYSTEM_AVATAR_PRESETS;
  }

  async saveUploadedAvatar(params: {
    userId: string;
    declaredMime: string;
    fileBuffer: Buffer;
  }): Promise<{ avatarKey: string; avatarUrl: string; mime: string; bytes: number; storageDriver: string }> {
    if (!params.fileBuffer || params.fileBuffer.length === 0) {
      throw new BadRequestError('請選擇有效的頭像圖片檔案', 'AVATAR_EMPTY');
    }
    if (params.fileBuffer.length > AVATAR_MAX_BYTES) {
      throw new BadRequestError('頭像圖片大小不得超過 2 MB', 'AVATAR_TOO_LARGE');
    }

    const mimeNormalized = params.declaredMime.split(';')[0].trim().toLowerCase();
    if (!AVATAR_ALLOWED_MIMES.has(mimeNormalized)) {
      throw new BadRequestError('僅支援 PNG、JPG 或 WEBP 圖片格式', 'AVATAR_UNSUPPORTED_MIME');
    }

    const detected = detectAvatarMagicType(params.fileBuffer);
    if (!detected || detected.mime !== mimeNormalized) {
      throw new BadRequestError('圖片檔案內容驗證失敗，請確認未經偽裝或損毀', 'AVATAR_MAGIC_BYTES_MISMATCH');
    }

    const safeUserSeg = sanitizeAvatarUserSegment(params.userId);
    const fileId = crypto.randomUUID();
    const avatarKey = `${safeUserSeg}--${fileId}.${detected.ext}`;
    const objectKey = `${safeUserSeg}/${fileId}.${detected.ext}`;
    const adapter = this.getActiveAdapter();

    await adapter.putObject({
      bucket: this.getBucketName(),
      key: objectKey,
      buffer: params.fileBuffer,
      mimeType: detected.mime,
    });

    return {
      avatarKey,
      avatarUrl: `/api/student/avatar/file/${encodeURIComponent(avatarKey)}`,
      mime: detected.mime,
      bytes: params.fileBuffer.length,
      storageDriver: adapter.driverName,
    };
  }

  async readAvatarFile(avatarKey: string): Promise<{ buffer: Buffer; mime: string }> {
    const parsed = parseAvatarKeyParts(avatarKey);
    const adapter = this.getActiveAdapter();
    const bucket = this.getBucketName();

    const primary = await adapter.getObject({ bucket, key: parsed.objectKey });
    if (primary) {
      return { buffer: primary, mime: parsed.mime };
    }

    // Legacy local disk fallback only when reading migrated files in non-memory mode
    if (adapter.driverName === 'SUPABASE_STORAGE' && !this.adapterOverride) {
      const localFallback = new LocalDiskAvatarStorageAdapter();
      const legacyBuf = await localFallback.getObject({ bucket, key: parsed.objectKey });
      if (legacyBuf) {
        return { buffer: legacyBuf, mime: parsed.mime };
      }
    }

    throw new NotFoundError('找不到指定的頭像檔案');
  }

  async deletePreviousUserAvatar(userId: string, previousAvatarUrl?: string | null): Promise<boolean> {
    if (!previousAvatarUrl) return false;
    const match = previousAvatarUrl.match(/^\/api\/student\/avatar\/file\/([^?#]+)/);
    if (!match) return false;

    const rawKey = decodeURIComponent(match[1]);
    let parsed: ReturnType<typeof parseAvatarKeyParts>;
    try {
      parsed = parseAvatarKeyParts(rawKey);
    } catch {
      return false;
    }

    const safeUserSeg = sanitizeAvatarUserSegment(userId);
    if (parsed.userSeg !== safeUserSeg) {
      // Security guarantee: strictly refuse cross-user deletion even if URL was tampered
      return false;
    }

    const adapter = this.getActiveAdapter();
    await adapter.deleteObject({
      bucket: this.getBucketName(),
      key: parsed.objectKey,
    });
    return true;
  }
}

export const avatarService = new AvatarService();
