/**
 * CODE TO KNOW — Unified Storage Provider Contracts
 *
 * Scoped strictly to curated PDF/MP3 learning assets (`THEORY_AUDIO`,
 * `PRACTICAL_AUDIO`, `HANDOUT_PDF`, `OFFICIAL_PDF`). ZIP, 7z, starter kits,
 * GIFs, HTML materials, and user-uploaded private files are intentionally excluded.
 */

export type StorageProviderName = 'supabase' | 'gcs';

export type BackupEligibleAssetCategory =
  | 'THEORY_AUDIO'
  | 'PRACTICAL_AUDIO'
  | 'HANDOUT_PDF'
  | 'OFFICIAL_PDF';

export const ALLOWED_BACKUP_ASSET_CATEGORIES: ReadonlySet<string> = new Set<BackupEligibleAssetCategory>([
  'THEORY_AUDIO',
  'PRACTICAL_AUDIO',
  'HANDOUT_PDF',
  'OFFICIAL_PDF',
]);

export type StorageErrorCode =
  | 'UNCONFIGURED'
  | 'NOT_FOUND'
  | 'AUTH_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'RANGE_NOT_SATISFIABLE'
  | 'HASH_MISMATCH'
  | 'VERSION_MISMATCH'
  | 'CONFLICT'
  | 'PRODUCTION_BLOCKED'
  | 'UNKNOWN_ERROR';

export interface StorageObjectMetadata {
  objectKey: string;
  size: number;
  contentType: string;
  sha256?: string | null;
  etag?: string | null;
  updatedAt?: string | null;
}

export interface StorageReadOptions {
  method?: 'GET' | 'HEAD';
  rangeHeader?: string | null;
  expectedSha256?: string | null;
  timeoutMs?: number;
}

export interface StorageReadSuccess {
  ok: true;
  provider: StorageProviderName;
  status: 200 | 206;
  contentType: string;
  contentLength: number;
  contentRange?: string | null;
  acceptRanges: 'bytes';
  etag?: string | null;
  sha256?: string | null;
  body?: Uint8Array;
}

export interface StorageFailure {
  ok: false;
  provider: StorageProviderName;
  code: StorageErrorCode;
  status?: number;
  message: string;
}

export type StorageReadResult = StorageReadSuccess | StorageFailure;

export type StorageMetadataResult =
  | { ok: true; provider: StorageProviderName; metadata: StorageObjectMetadata }
  | StorageFailure;

export type StorageUploadResult =
  | { ok: true; provider: StorageProviderName; objectKey: string; size: number; sha256: string }
  | StorageFailure;

export interface StorageProvider {
  readonly name: StorageProviderName;
  isConfigured(): boolean;
  exists(objectKey: string): Promise<boolean | StorageFailure>;
  getMetadata(objectKey: string): Promise<StorageMetadataResult>;
  read(objectKey: string, options?: StorageReadOptions): Promise<StorageReadResult>;
  upload(params: {
    objectKey: string;
    content: Uint8Array;
    contentType: string;
    sha256: string;
    allowOverwrite?: false;
  }): Promise<StorageUploadResult>;
}

export type StorageHealthState = 'healthy' | 'degraded' | 'unavailable' | 'unconfigured';

export interface StorageHealthSummary {
  primaryProvider: StorageProviderName;
  backupProvider: StorageProviderName;
  primaryStatus: StorageHealthState;
  backupStatus: StorageHealthState;
  lastSuccessfulCheck: string | null;
  lastReplicationAt: string | null;
  totalAssets: number;
  verifiedAssets: number;
  missingAssets: number;
  mismatchedAssets: number;
  failedAssets: number;
}

export function isBackupEligibleAssetKey(objectKey: string, category?: string): boolean {
  const normalized = objectKey.trim().replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return false;
  const lower = normalized.toLowerCase();

  // Never substitute raw .m4a for transcoded .mp3, and exclude archives/HTML/GIF/user uploads
  if (
    lower.endsWith('.zip') ||
    lower.endsWith('.7z') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.html') ||
    lower.endsWith('.htm') ||
    lower.endsWith('.m4a') ||
    lower.startsWith('archives/') ||
    lower.startsWith('starter-kits/') ||
    lower.startsWith('user-uploads/') ||
    lower.startsWith('teacher-verification-docs/')
  ) {
    return false;
  }

  if (category && !ALLOWED_BACKUP_ASSET_CATEGORIES.has(category)) {
    return false;
  }

  return lower.endsWith('.pdf') || lower.endsWith('.mp3');
}

export function expectedMimeForObjectKey(objectKey: string): string {
  const lower = objectKey.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  return 'application/octet-stream';
}

export function classifyHttpStatus(status: number): StorageErrorCode {
  if (status === 401 || status === 403) return 'AUTH_ERROR';
  if (status === 404) return 'NOT_FOUND';
  if (status === 416) return 'RANGE_NOT_SATISFIABLE';
  if (status >= 500) return 'SERVICE_UNAVAILABLE';
  return 'UNKNOWN_ERROR';
}

export function isFallbackEligibleError(code: StorageErrorCode): boolean {
  return (
    code === 'NOT_FOUND' ||
    code === 'SERVICE_UNAVAILABLE' ||
    code === 'TIMEOUT' ||
    code === 'NETWORK_ERROR'
  );
}
