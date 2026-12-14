import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB strict cap
export const AVATAR_ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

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

function getAvatarStorageRoot(): string {
  return path.resolve(process.cwd(), 'storage', 'avatars');
}

export class AvatarService {
  getPresets(): AvatarPresetDefinition[] {
    return SYSTEM_AVATAR_PRESETS;
  }

  async saveUploadedAvatar(params: {
    userId: string;
    declaredMime: string;
    fileBuffer: Buffer;
  }): Promise<{ avatarKey: string; avatarUrl: string; mime: string; bytes: number }> {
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

    const safeUserSeg = params.userId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeUserSeg) {
      throw new ForbiddenError('無效的使用者識別碼');
    }

    const fileId = crypto.randomUUID();
    const avatarKey = `${safeUserSeg}--${fileId}.${detected.ext}`;
    const userDir = path.join(getAvatarStorageRoot(), safeUserSeg);
    await fs.mkdir(userDir, { recursive: true });
    const absPath = path.join(userDir, `${fileId}.${detected.ext}`);
    await fs.writeFile(absPath, params.fileBuffer);

    return {
      avatarKey,
      avatarUrl: `/api/student/avatar/file/${encodeURIComponent(avatarKey)}`,
      mime: detected.mime,
      bytes: params.fileBuffer.length,
    };
  }

  async readAvatarFile(avatarKey: string): Promise<{ buffer: Buffer; mime: string }> {
    const m = avatarKey.match(/^([a-zA-Z0-9_-]+)--([0-9a-f-]{36})\.(png|jpg|webp)$/i);
    if (!m) {
      throw new BadRequestError('無效的頭像檔案識別碼');
    }
    const [, userSeg, fileId, ext] = m;
    const absPath = path.resolve(getAvatarStorageRoot(), userSeg, `${fileId}.${ext.toLowerCase()}`);
    const root = getAvatarStorageRoot();
    if (!absPath.startsWith(`${root}${path.sep}`)) {
      throw new ForbiddenError('禁止存取路徑外檔案');
    }
    try {
      const buffer = await fs.readFile(absPath);
      const mime = ext.toLowerCase() === 'png' ? 'image/png' : ext.toLowerCase() === 'webp' ? 'image/webp' : 'image/jpeg';
      return { buffer, mime };
    } catch {
      throw new NotFoundError('找不到指定的頭像檔案');
    }
  }
}

export const avatarService = new AvatarService();
