/**
 * CODE TO KNOW (碼上學) - Staging Private Learning Resources Uploader
 *
 * Hardened uploader for bundles under `tmp/ctk-storage-bundle/` targeting
 * Supabase STAGING private bucket `learning-resources` ONLY.
 *
 * Security & Integrity Guarantees:
 * - Strictly allows ONLY exact Staging Supabase hostnames
 *   (`jgtmtlrckujfkcyoheqy.supabase.co` / `jgtmtlrckujfkcyoheqy.storage.supabase.co`)
 *   over HTTPS and explicitly blocks Production project ref (`ypibmyfxfhsyfdwxprpi`).
 * - Defaults to `--dry-run`; never performs network mutations in dry-run mode.
 * - Verifies every local file SHA-256 against `backend/data/ctk-resource-manifest.json`
 *   (using `audioPairings[].audioMeta.publishedSha256` for transcoded MP3s).
 * - Checks remote object existence before upload, downloads & hashes remote bytes
 *   to verify SHA-256 (never trusting ETag), never sends `x-upsert: true`, and
 *   classifies remote mismatches as `CONFLICT` and unknown states as `BLOCKED`.
 * - Re-downloads & verifies SHA-256, byte size, and Object Key AFTER every upload;
 *   only marks `VERIFIED` if post-upload verification passes (`VERIFY_FAILED` otherwise).
 * - Persists TUS v1.0.0 resumable session state in `tmp/tus-resume-state/` (mode 0600,
 *   gitignored, never logged or exposed in reports) and resumes via TUS `HEAD` offset.
 * - Enforces Supabase Free plan 50 MiB object ceiling (`52,428,800` bytes).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSupabaseStorageAuthHeaders } from '../../backend/src/utils/supabase-storage-auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '../..');
export const DEFAULT_BUNDLE_DIR = path.join(REPO_ROOT, 'tmp', 'ctk-storage-bundle');
export const DEFAULT_MANIFEST_PATH = path.join(REPO_ROOT, 'backend', 'data', 'ctk-resource-manifest.json');
export const DEFAULT_TUS_STATE_DIR = path.join(REPO_ROOT, 'tmp', 'tus-resume-state');

export const PROD_REF = 'ypibmyfxfhsyfdwxprpi';
export const EXPECTED_STAGING_REF = 'jgtmtlrckujfkcyoheqy';
export const ALLOWED_STAGING_HOSTNAMES = new Set([
  `${EXPECTED_STAGING_REF}.supabase.co`,
  `${EXPECTED_STAGING_REF}.storage.supabase.co`,
]);
export const DEFAULT_BUCKET = 'learning-resources';

/** Supabase Free plan global per-object ceiling: 50 MiB (52,428,800 bytes). */
export const SUPABASE_FREE_MAX_OBJECT_BYTES = 50 * 1024 * 1024;
/** Supabase official recommendation: use TUS resumable upload above 6 MiB. */
export const SUPABASE_TUS_THRESHOLD_BYTES = 6 * 1024 * 1024;
export const TUS_CHUNK_SIZE_BYTES = 6 * 1024 * 1024;

export type FileSyncStatus =
  | 'DRY_RUN_READY'
  | 'VERIFIED'
  | 'VERIFY_FAILED'
  | 'SKIPPED_IDENTICAL'
  | 'SKIPPED_OVER_LIMIT'
  | 'CONFLICT'
  | 'BLOCKED'
  | 'FAILED';

export type UploadMethod = 'STANDARD_POST' | 'TUS_RESUMABLE' | 'NONE';

export interface FileReportEntry {
  objectKey: string;
  localSize: number;
  localSha256: string;
  remoteSha256: string | null;
  remoteSize: number | null;
  status: FileSyncStatus;
  errorCode: string | null;
  uploadMethod: UploadMethod;
}

export interface StorageSyncReport {
  timestamp: string;
  mode: 'DRY_RUN' | 'EXECUTE';
  projectRef: string;
  bucket: string;
  totalFiles: number;
  totalBytes: number;
  uploaded: number;
  verified: number;
  verifyFailed: number;
  skippedIdentical: number;
  skippedOverLimit: number;
  conflicts: number;
  failed: number;
  blocked: number;
  files: FileReportEntry[];
}

export interface BundleFile {
  abs: string;
  key: string;
  bytes: number;
}

export interface TusResumeState {
  projectRef: string;
  bucket: string;
  objectKey: string;
  localSha256: string;
  localSize: number;
  locationUrl: string;
  offset: number;
  updatedAt: string;
}

export interface SyncOptions {
  execute?: boolean;
  skipOver50Mb?: boolean;
  bundleDir?: string;
  manifestPath?: string;
  tusStateDir?: string;
  storageUrl?: string;
  serviceKey?: string;
  bucket?: string;
  reportPath?: string;
  maxRetries?: number;
  baseRetryDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export function guessMime(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.zip': 'application/zip',
    '.7z': 'application/x-7z-compressed',
    '.html': 'text/html',
    '.htm': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.txt': 'text/plain',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  };
  return map[ext] || 'application/octet-stream';
}

export function encodeStorageObjectPath(objectKey: string): string {
  return objectKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function assertStagingStorageUrl(storageUrl: string): string {
  const trimmed = storageUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('[SECURITY BLOCK] Missing SUPABASE_STORAGE_URL.');
  }
  if (trimmed.toLowerCase().includes(PROD_REF)) {
    throw new Error('[SECURITY BLOCK] Refusing to target Production Supabase project ref.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[SECURITY BLOCK] Invalid SUPABASE_STORAGE_URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('[SECURITY BLOCK] SUPABASE_STORAGE_URL must use HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_STAGING_HOSTNAMES.has(hostname)) {
    throw new Error('[SECURITY BLOCK] Storage hostname does not match allowed Staging Supabase domains.');
  }
  return `${parsed.protocol}//${hostname}`;
}

export function collectBundleFiles(dir: string, base: string): BundleFile[] {
  const results: BundleFile[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectBundleFiles(abs, base));
    } else if (entry.isFile()) {
      results.push({
        abs,
        key: path.relative(base, abs).replace(/\\/g, '/'),
        bytes: fs.statSync(abs).size,
      });
    }
  }
  return results.sort((a, b) => a.key.localeCompare(b.key));
}

export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex').toUpperCase()));
    stream.on('error', reject);
  });
}

export async function computeStreamSha256AndSize(
  body: ReadableStream<Uint8Array>
): Promise<{ sha256: string; size: number }> {
  const hash = crypto.createHash('sha256');
  const reader = body.getReader();
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      size += value.byteLength;
      hash.update(value);
    }
  }
  return { sha256: hash.digest('hex').toUpperCase(), size };
}

export interface ManifestChecksumEntry {
  sha256: string;
  sizeBytes: number | null;
}

export function loadManifestChecksums(manifestPath: string): Map<string, ManifestChecksumEntry> {
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    starterArchives?: Array<{ storageKey?: string; sha256?: string; bytes?: number }>;
    taskGroups?: Array<{ starterZipKey?: string; starterZipSha256?: string; starterZipBytes?: number }>;
    files?: Array<{ publishedRelPath?: string; sha256?: string; fileSizeBytes?: number }>;
    audioPairings?: Array<{
      publishedAudioRel?: string | null;
      publishedSha256?: string;
      audioMeta?: { publishedPath?: string; publishedSha256?: string; publishedBytes?: number };
    }>;
  };

  const map = new Map<string, ManifestChecksumEntry>();

  for (const arc of raw.starterArchives || []) {
    if (arc.storageKey && arc.sha256) {
      map.set(arc.storageKey, {
        sha256: arc.sha256.toUpperCase(),
        sizeBytes: typeof arc.bytes === 'number' ? arc.bytes : null,
      });
    }
  }
  for (const tg of raw.taskGroups || []) {
    if (tg.starterZipKey && tg.starterZipSha256) {
      map.set(tg.starterZipKey, {
        sha256: tg.starterZipSha256.toUpperCase(),
        sizeBytes: typeof tg.starterZipBytes === 'number' ? tg.starterZipBytes : null,
      });
    }
  }
  for (const f of raw.files || []) {
    if (f.publishedRelPath && f.sha256) {
      map.set(f.publishedRelPath, {
        sha256: f.sha256.toUpperCase(),
        sizeBytes: typeof f.fileSizeBytes === 'number' ? f.fileSizeBytes : null,
      });
    }
  }
  for (const p of raw.audioPairings || []) {
    const rel = p.audioMeta?.publishedPath || p.publishedAudioRel;
    const sha = p.audioMeta?.publishedSha256 || p.publishedSha256;
    if (rel && sha) {
      map.set(rel, {
        sha256: sha.toUpperCase(),
        sizeBytes: typeof p.audioMeta?.publishedBytes === 'number' ? p.audioMeta.publishedBytes : null,
      });
    }
  }

  return map;
}

async function getSafeSupabaseStorageErrorCode(resp: Response): Promise<string | null> {
  try {
    const payload = (await resp.clone().json()) as { code?: unknown };
    if (typeof payload.code !== 'string' || !/^[A-Za-z0-9_.-]{1,80}$/.test(payload.code)) {
      return null;
    }
    return payload.code.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  } catch {
    return null;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function isPermanentAuthStatus(status: number): boolean {
  return status === 401 || status === 403;
}

async function fetchWithRetry(
  url: string,
  initFactory: () => RequestInit,
  options: {
    fetchImpl: typeof fetch;
    maxRetries: number;
    baseRetryDelayMs: number;
    sleepImpl: (ms: number) => Promise<void>;
  }
): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      const resp = await options.fetchImpl(url, initFactory());
      if (isPermanentAuthStatus(resp.status)) {
        return resp;
      }
      if (!isRetryableStatus(resp.status) || attempt === options.maxRetries) {
        return resp;
      }
      const retryAfterHeader = resp.headers?.get?.('retry-after');
      const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec >= 0
          ? retryAfterSec * 1000
          : options.baseRetryDelayMs * Math.pow(2, attempt);
      await options.sleepImpl(delayMs);
    } catch (err) {
      lastError = err;
      if (attempt === options.maxRetries) break;
      await options.sleepImpl(options.baseRetryDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function getTusStateFilePath(tusStateDir: string, bucket: string, objectKey: string): string {
  const id = crypto
    .createHash('sha256')
    .update(`${EXPECTED_STAGING_REF}:${bucket}:${objectKey}`)
    .digest('hex');
  return path.join(tusStateDir, `${id}.json`);
}

function writeTusState(statePath: string, state: TusResumeState): void {
  const dir = path.dirname(statePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  try {
    fs.chmodSync(statePath, 0o600);
  } catch {
    // Best effort on Windows ACLs
  }
}

function readTusState(statePath: string): TusResumeState | null {
  if (!fs.existsSync(statePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(statePath, 'utf8')) as TusResumeState;
  } catch {
    return null;
  }
}

function removeTusState(statePath: string): void {
  try {
    if (fs.existsSync(statePath)) fs.unlinkSync(statePath);
  } catch {
    // Ignore cleanup errors
  }
}

export type RemoteObjectCheck =
  | { kind: 'NOT_FOUND' }
  | { kind: 'EXISTS_IDENTICAL'; remoteSha256: string; remoteSize: number }
  | { kind: 'EXISTS_DIFFERENT'; remoteSha256: string; remoteSize: number }
  | { kind: 'CHECK_FAILED'; errorCode: string };

export async function inspectRemoteObject(params: {
  storageUrl: string;
  serviceKey: string;
  bucket: string;
  objectKey: string;
  localSha256: string;
  fetchImpl: typeof fetch;
  maxRetries: number;
  baseRetryDelayMs: number;
  sleepImpl: (ms: number) => Promise<void>;
}): Promise<RemoteObjectCheck> {
  const encodedKey = encodeStorageObjectPath(params.objectKey);
  const endpoint = `${params.storageUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodedKey}`;
  const authHeaders = buildSupabaseStorageAuthHeaders(params.serviceKey);

  let headResp: Response;
  try {
    headResp = await fetchWithRetry(endpoint, () => ({ method: 'HEAD', headers: authHeaders }), params);
  } catch {
    return { kind: 'CHECK_FAILED', errorCode: 'REMOTE_HEAD_NETWORK_ERROR' };
  }

  if (headResp.status === 404) {
    return { kind: 'NOT_FOUND' };
  }
  if (isPermanentAuthStatus(headResp.status)) {
    return { kind: 'CHECK_FAILED', errorCode: `REMOTE_AUTH_${headResp.status}` };
  }
  if (headResp.status === 400) {
    try {
      const probeResp = await fetchWithRetry(endpoint, () => ({ method: 'GET', headers: authHeaders }), params);
      if (probeResp.status === 404) return { kind: 'NOT_FOUND' };
      if (probeResp.status === 400) {
        const txt = await probeResp.text().catch(() => '');
        if (txt.toLowerCase().includes('not_found') || txt.toLowerCase().includes('not found')) {
          return { kind: 'NOT_FOUND' };
        }
      }
      if (!probeResp.ok || !probeResp.body) {
        return { kind: 'CHECK_FAILED', errorCode: `REMOTE_CHECK_HTTP_${probeResp.status}` };
      }
      const { sha256: remoteSha256, size: remoteSize } = await computeStreamSha256AndSize(probeResp.body);
      return remoteSha256 === params.localSha256
        ? { kind: 'EXISTS_IDENTICAL', remoteSha256, remoteSize }
        : { kind: 'EXISTS_DIFFERENT', remoteSha256, remoteSize };
    } catch {
      return { kind: 'CHECK_FAILED', errorCode: 'REMOTE_GET_NETWORK_ERROR' };
    }
  }
  if (!headResp.ok) {
    return { kind: 'CHECK_FAILED', errorCode: `REMOTE_HEAD_HTTP_${headResp.status}` };
  }

  try {
    const getResp = await fetchWithRetry(endpoint, () => ({ method: 'GET', headers: authHeaders }), params);
    if (getResp.status === 404) return { kind: 'NOT_FOUND' };
    if (isPermanentAuthStatus(getResp.status)) {
      return { kind: 'CHECK_FAILED', errorCode: `REMOTE_AUTH_${getResp.status}` };
    }
    if (!getResp.ok || !getResp.body) {
      return { kind: 'CHECK_FAILED', errorCode: `REMOTE_GET_HTTP_${getResp.status}` };
    }
    const { sha256: remoteSha256, size: remoteSize } = await computeStreamSha256AndSize(getResp.body);
    return remoteSha256 === params.localSha256
      ? { kind: 'EXISTS_IDENTICAL', remoteSha256, remoteSize }
      : { kind: 'EXISTS_DIFFERENT', remoteSha256, remoteSize };
  } catch {
    return { kind: 'CHECK_FAILED', errorCode: 'REMOTE_HASH_DOWNLOAD_ERROR' };
  }
}

export async function verifyUploadedObject(params: {
  storageUrl: string;
  serviceKey: string;
  bucket: string;
  objectKey: string;
  expectedObjectKey: string;
  expectedSha256: string;
  expectedSize: number;
  fetchImpl: typeof fetch;
  maxRetries: number;
  baseRetryDelayMs: number;
  sleepImpl: (ms: number) => Promise<void>;
}): Promise<{ verified: boolean; remoteSha256: string | null; remoteSize: number | null; errorCode: string | null }> {
  if (params.objectKey !== params.expectedObjectKey) {
    return { verified: false, remoteSha256: null, remoteSize: null, errorCode: 'POST_UPLOAD_OBJECT_KEY_MISMATCH' };
  }

  const encodedKey = encodeStorageObjectPath(params.objectKey);
  const endpoint = `${params.storageUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodedKey}`;
  const authHeaders = buildSupabaseStorageAuthHeaders(params.serviceKey);

  try {
    const resp = await fetchWithRetry(endpoint, () => ({ method: 'GET', headers: authHeaders }), params);
    if (!resp.ok || !resp.body) {
      return {
        verified: false,
        remoteSha256: null,
        remoteSize: null,
        errorCode: `POST_UPLOAD_DOWNLOAD_HTTP_${resp.status}`,
      };
    }
    const { sha256: remoteSha256, size: remoteSize } = await computeStreamSha256AndSize(resp.body);
    if (remoteSize !== params.expectedSize) {
      return {
        verified: false,
        remoteSha256,
        remoteSize,
        errorCode: 'POST_UPLOAD_SIZE_MISMATCH',
      };
    }
    if (remoteSha256 !== params.expectedSha256) {
      return {
        verified: false,
        remoteSha256,
        remoteSize,
        errorCode: 'POST_UPLOAD_SHA256_MISMATCH',
      };
    }
    return { verified: true, remoteSha256, remoteSize, errorCode: null };
  } catch {
    return { verified: false, remoteSha256: null, remoteSize: null, errorCode: 'POST_UPLOAD_DOWNLOAD_ERROR' };
  }
}

async function uploadStandardPost(params: {
  storageUrl: string;
  serviceKey: string;
  bucket: string;
  objectKey: string;
  filePath: string;
  mimeType: string;
  fetchImpl: typeof fetch;
  maxRetries: number;
  baseRetryDelayMs: number;
  sleepImpl: (ms: number) => Promise<void>;
}): Promise<{ ok: boolean; status: number; errorCode: string | null }> {
  const encodedKey = encodeStorageObjectPath(params.objectKey);
  const endpoint = `${params.storageUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodedKey}`;
  const body = fs.readFileSync(params.filePath);

  try {
    const resp = await fetchWithRetry(
      endpoint,
      () => ({
        method: 'POST',
        headers: {
          ...buildSupabaseStorageAuthHeaders(params.serviceKey),
          'Content-Type': params.mimeType,
          'x-upsert': 'false',
        },
        body,
      }),
      params
    );
    if (resp.ok) return { ok: true, status: resp.status, errorCode: null };
    const storageErrorCode = await getSafeSupabaseStorageErrorCode(resp);
    return {
      ok: false,
      status: resp.status,
      errorCode: `UPLOAD_HTTP_${resp.status}${storageErrorCode ? `_SUPABASE_${storageErrorCode}` : ''}`,
    };
  } catch {
    return { ok: false, status: 0, errorCode: 'UPLOAD_NETWORK_ERROR' };
  }
}

async function uploadTusResumable(params: {
  storageUrl: string;
  serviceKey: string;
  bucket: string;
  objectKey: string;
  filePath: string;
  fileBytes: number;
  localSha256: string;
  mimeType: string;
  tusStateDir: string;
  fetchImpl: typeof fetch;
  maxRetries: number;
  baseRetryDelayMs: number;
  sleepImpl: (ms: number) => Promise<void>;
}): Promise<{ ok: boolean; blocked?: boolean; status: number; errorCode: string | null; statePath: string }> {
  const statePath = getTusStateFilePath(params.tusStateDir, params.bucket, params.objectKey);
  const existingState = readTusState(statePath);

  let locationUrl = '';
  let offset = 0;

  if (existingState) {
    if (existingState.projectRef !== EXPECTED_STAGING_REF) {
      return { ok: false, blocked: true, status: 0, errorCode: 'TUS_STATE_REF_MISMATCH', statePath };
    }
    if (existingState.objectKey !== params.objectKey) {
      return { ok: false, blocked: true, status: 0, errorCode: 'TUS_STATE_KEY_MISMATCH', statePath };
    }
    if (existingState.localSha256 !== params.localSha256 || existingState.localSize !== params.fileBytes) {
      return { ok: false, blocked: true, status: 0, errorCode: 'TUS_STATE_SHA_MISMATCH', statePath };
    }

    assertStagingStorageUrl(existingState.locationUrl);
    locationUrl = existingState.locationUrl;

    try {
      const headResp = await fetchWithRetry(
        locationUrl,
        () => ({
          method: 'HEAD',
          headers: {
            ...buildSupabaseStorageAuthHeaders(params.serviceKey),
            'Tus-Resumable': '1.0.0',
          },
        }),
        params
      );
      if (!headResp.ok) {
        return { ok: false, status: headResp.status, errorCode: `TUS_LOCATION_INVALID_HTTP_${headResp.status}`, statePath };
      }
      const serverOffsetHeader = headResp.headers.get('upload-offset');
      const serverOffset = serverOffsetHeader !== null ? Number(serverOffsetHeader) : NaN;
      if (!Number.isFinite(serverOffset) || serverOffset < 0 || serverOffset > params.fileBytes) {
        return { ok: false, status: headResp.status, errorCode: 'TUS_INVALID_SERVER_OFFSET', statePath };
      }
      offset = serverOffset;
    } catch {
      return { ok: false, status: 0, errorCode: 'TUS_HEAD_NETWORK_ERROR', statePath };
    }
  } else {
    const tusEndpoint = `${params.storageUrl}/storage/v1/upload/resumable`;
    const encodeMeta = (v: string) => Buffer.from(v, 'utf8').toString('base64');
    const uploadMetadata = [
      `bucketName ${encodeMeta(params.bucket)}`,
      `objectName ${encodeMeta(params.objectKey)}`,
      `contentType ${encodeMeta(params.mimeType)}`,
      `cacheControl ${encodeMeta('3600')}`,
    ].join(',');

    try {
      const createResp = await fetchWithRetry(
        tusEndpoint,
        () => ({
          method: 'POST',
          headers: {
            ...buildSupabaseStorageAuthHeaders(params.serviceKey),
            'Tus-Resumable': '1.0.0',
            'Upload-Length': String(params.fileBytes),
            'Upload-Metadata': uploadMetadata,
            'x-upsert': 'false',
          },
        }),
        params
      );
      if (!createResp.ok) {
        const storageErrorCode = await getSafeSupabaseStorageErrorCode(createResp);
        return {
          ok: false,
          status: createResp.status,
          errorCode: `TUS_CREATE_HTTP_${createResp.status}${storageErrorCode ? `_SUPABASE_${storageErrorCode}` : ''}`,
          statePath,
        };
      }
      const loc = createResp.headers.get('location');
      if (!loc) {
        return { ok: false, status: createResp.status, errorCode: 'TUS_MISSING_LOCATION', statePath };
      }
      locationUrl = loc.startsWith('http') ? loc : `${params.storageUrl}${loc.startsWith('/') ? '' : '/'}${loc}`;
      assertStagingStorageUrl(locationUrl);
      writeTusState(statePath, {
        projectRef: EXPECTED_STAGING_REF,
        bucket: params.bucket,
        objectKey: params.objectKey,
        localSha256: params.localSha256,
        localSize: params.fileBytes,
        locationUrl,
        offset: 0,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      return { ok: false, status: 0, errorCode: 'TUS_CREATE_NETWORK_ERROR', statePath };
    }
  }

  const fd = fs.openSync(params.filePath, 'r');
  try {
    while (offset < params.fileBytes) {
      const chunkLen = Math.min(TUS_CHUNK_SIZE_BYTES, params.fileBytes - offset);
      const buf = Buffer.allocUnsafe(chunkLen);
      const bytesRead = fs.readSync(fd, buf, 0, chunkLen, offset);
      const chunk = bytesRead === chunkLen ? buf : buf.subarray(0, bytesRead);

      try {
        const patchResp = await fetchWithRetry(
          locationUrl,
          () => ({
            method: 'PATCH',
            headers: {
              ...buildSupabaseStorageAuthHeaders(params.serviceKey),
              'Tus-Resumable': '1.0.0',
              'Upload-Offset': String(offset),
              'Content-Type': 'application/offset+octet-stream',
            },
            body: new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength),
          }),
          params
        );
        if (!patchResp.ok) {
          const storageErrorCode = await getSafeSupabaseStorageErrorCode(patchResp);
          return {
            ok: false,
            status: patchResp.status,
            errorCode: `TUS_PATCH_HTTP_${patchResp.status}${storageErrorCode ? `_SUPABASE_${storageErrorCode}` : ''}`,
            statePath,
          };
        }
        const nextOffsetHeader = patchResp.headers.get('upload-offset');
        const nextOffset = nextOffsetHeader ? Number(nextOffsetHeader) : offset + bytesRead;
        offset = Number.isFinite(nextOffset) && nextOffset > offset ? nextOffset : offset + bytesRead;
        writeTusState(statePath, {
          projectRef: EXPECTED_STAGING_REF,
          bucket: params.bucket,
          objectKey: params.objectKey,
          localSha256: params.localSha256,
          localSize: params.fileBytes,
          locationUrl,
          offset,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        return { ok: false, status: 0, errorCode: 'TUS_PATCH_NETWORK_ERROR', statePath };
      }
    }
    return { ok: true, status: 204, errorCode: null, statePath };
  } finally {
    fs.closeSync(fd);
  }
}

export async function runStorageSync(options: SyncOptions = {}): Promise<StorageSyncReport> {
  const execute = Boolean(options.execute);
  const skipOver50Mb = options.skipOver50Mb !== false;
  const bundleDir = options.bundleDir || DEFAULT_BUNDLE_DIR;
  const manifestPath = options.manifestPath || DEFAULT_MANIFEST_PATH;
  const tusStateDir = options.tusStateDir || DEFAULT_TUS_STATE_DIR;
  const bucket = (options.bucket || process.env.LEARNING_RESOURCES_BUCKET || DEFAULT_BUCKET).trim();
  const maxRetries = options.maxRetries ?? 3;
  const baseRetryDelayMs = options.baseRetryDelayMs ?? 500;
  const fetchImpl = options.fetchImpl || fetch;
  const sleepImpl = options.sleepImpl || ((ms: number) => new Promise((r) => setTimeout(r, ms)));

  if (!fs.existsSync(bundleDir)) {
    throw new Error(`Storage bundle directory not found: ${bundleDir}`);
  }
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Resource manifest not found: ${manifestPath}`);
  }

  let validatedStorageUrl = `https://${EXPECTED_STAGING_REF}.supabase.co`;
  let serviceKey = '';
  if (execute) {
    validatedStorageUrl = assertStagingStorageUrl(options.storageUrl ?? process.env.SUPABASE_STORAGE_URL ?? '');
    serviceKey = (options.serviceKey ?? process.env.SUPABASE_STORAGE_SERVICE_KEY ?? '').trim();
    if (!serviceKey) {
      throw new Error('[SECURITY BLOCK] Missing SUPABASE_STORAGE_SERVICE_KEY.');
    }
  } else if (options.storageUrl || process.env.SUPABASE_STORAGE_URL) {
    validatedStorageUrl = assertStagingStorageUrl(options.storageUrl ?? process.env.SUPABASE_STORAGE_URL ?? '');
  }

  const manifestMap = loadManifestChecksums(manifestPath);
  const files = collectBundleFiles(bundleDir, bundleDir);
  const reportFiles: FileReportEntry[] = [];

  let uploaded = 0;
  let verified = 0;
  let verifyFailed = 0;
  let skippedIdentical = 0;
  let skippedOverLimit = 0;
  let conflicts = 0;
  let failed = 0;
  let blocked = 0;

  for (const item of files) {
    const localSha256 = await computeFileSha256(item.abs);
    const manifestEntry = manifestMap.get(item.key);
    const uploadMethod: UploadMethod =
      item.bytes > SUPABASE_FREE_MAX_OBJECT_BYTES
        ? 'NONE'
        : item.bytes > SUPABASE_TUS_THRESHOLD_BYTES
          ? 'TUS_RESUMABLE'
          : 'STANDARD_POST';

    if (!manifestEntry) {
      blocked++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'BLOCKED',
        errorCode: 'MANIFEST_KEY_NOT_FOUND',
        uploadMethod: 'NONE',
      });
      continue;
    }

    if (manifestEntry.sha256 !== localSha256) {
      blocked++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'BLOCKED',
        errorCode: 'LOCAL_SHA256_MISMATCH',
        uploadMethod: 'NONE',
      });
      continue;
    }

    if (item.bytes > SUPABASE_FREE_MAX_OBJECT_BYTES && skipOver50Mb) {
      skippedOverLimit++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'SKIPPED_OVER_LIMIT',
        errorCode: 'OVER_50MB_FREE_LIMIT',
        uploadMethod: 'NONE',
      });
      continue;
    }

    if (!execute) {
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'DRY_RUN_READY',
        errorCode: null,
        uploadMethod,
      });
      continue;
    }

    // If a TUS resume state exists, continue TUS resume directly (without masking an incomplete TUS session as NOT_FOUND)
    const potentialTusStatePath =
      uploadMethod === 'TUS_RESUMABLE' ? getTusStateFilePath(tusStateDir, bucket, item.key) : null;
    const hasPendingTusResume = Boolean(potentialTusStatePath && fs.existsSync(potentialTusStatePath));

    if (!hasPendingTusResume) {
      const remoteCheck = await inspectRemoteObject({
        storageUrl: validatedStorageUrl,
        serviceKey,
        bucket,
        objectKey: item.key,
        localSha256,
        fetchImpl,
        maxRetries,
        baseRetryDelayMs,
        sleepImpl,
      });

      if (remoteCheck.kind === 'CHECK_FAILED') {
        blocked++;
        reportFiles.push({
          objectKey: item.key,
          localSize: item.bytes,
          localSha256,
          remoteSha256: null,
          remoteSize: null,
          status: 'BLOCKED',
          errorCode: remoteCheck.errorCode,
          uploadMethod: 'NONE',
        });
        continue;
      }

      if (remoteCheck.kind === 'EXISTS_IDENTICAL') {
        skippedIdentical++;
        reportFiles.push({
          objectKey: item.key,
          localSize: item.bytes,
          localSha256,
          remoteSha256: remoteCheck.remoteSha256,
          remoteSize: remoteCheck.remoteSize,
          status: 'SKIPPED_IDENTICAL',
          errorCode: null,
          uploadMethod: 'NONE',
        });
        continue;
      }

      if (remoteCheck.kind === 'EXISTS_DIFFERENT') {
        conflicts++;
        reportFiles.push({
          objectKey: item.key,
          localSize: item.bytes,
          localSha256,
          remoteSha256: remoteCheck.remoteSha256,
          remoteSize: remoteCheck.remoteSize,
          status: 'CONFLICT',
          errorCode: 'REMOTE_SHA256_CONFLICT',
          uploadMethod: 'NONE',
        });
        continue;
      }
    }

    const mimeType = guessMime(item.abs);
    let result: { ok: boolean; blocked?: boolean; status: number; errorCode: string | null; statePath?: string };
    if (uploadMethod === 'TUS_RESUMABLE') {
      result = await uploadTusResumable({
        storageUrl: validatedStorageUrl,
        serviceKey,
        bucket,
        objectKey: item.key,
        filePath: item.abs,
        fileBytes: item.bytes,
        localSha256,
        mimeType,
        tusStateDir,
        fetchImpl,
        maxRetries,
        baseRetryDelayMs,
        sleepImpl,
      });
    } else {
      result = await uploadStandardPost({
        storageUrl: validatedStorageUrl,
        serviceKey,
        bucket,
        objectKey: item.key,
        filePath: item.abs,
        mimeType,
        fetchImpl,
        maxRetries,
        baseRetryDelayMs,
        sleepImpl,
      });
    }

    if (result.blocked) {
      blocked++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'BLOCKED',
        errorCode: result.errorCode,
        uploadMethod,
      });
      continue;
    }

    if (result.ok) {
      const postVerify = await verifyUploadedObject({
        storageUrl: validatedStorageUrl,
        serviceKey,
        bucket,
        objectKey: item.key,
        expectedObjectKey: item.key,
        expectedSha256: manifestEntry.sha256,
        expectedSize: item.bytes,
        fetchImpl,
        maxRetries,
        baseRetryDelayMs,
        sleepImpl,
      });

      if (postVerify.verified) {
        if (result.statePath) removeTusState(result.statePath);
        uploaded++;
        verified++;
        reportFiles.push({
          objectKey: item.key,
          localSize: item.bytes,
          localSha256,
          remoteSha256: postVerify.remoteSha256,
          remoteSize: postVerify.remoteSize,
          status: 'VERIFIED',
          errorCode: null,
          uploadMethod,
        });
      } else {
        verifyFailed++;
        failed++;
        reportFiles.push({
          objectKey: item.key,
          localSize: item.bytes,
          localSha256,
          remoteSha256: postVerify.remoteSha256,
          remoteSize: postVerify.remoteSize,
          status: 'VERIFY_FAILED',
          errorCode: postVerify.errorCode,
          uploadMethod,
        });
      }
    } else if (result.status === 409) {
      conflicts++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'CONFLICT',
        errorCode: 'UPLOAD_409_ALREADY_EXISTS',
        uploadMethod,
      });
    } else {
      failed++;
      reportFiles.push({
        objectKey: item.key,
        localSize: item.bytes,
        localSha256,
        remoteSha256: null,
        remoteSize: null,
        status: 'FAILED',
        errorCode: result.errorCode,
        uploadMethod,
      });
    }
  }

  const report: StorageSyncReport = {
    timestamp: new Date().toISOString(),
    mode: execute ? 'EXECUTE' : 'DRY_RUN',
    projectRef: EXPECTED_STAGING_REF,
    bucket,
    totalFiles: files.length,
    totalBytes: files.reduce((s, f) => s + f.bytes, 0),
    uploaded,
    verified,
    verifyFailed,
    skippedIdentical,
    skippedOverLimit,
    conflicts,
    failed,
    blocked,
    files: reportFiles,
  };

  if (options.reportPath) {
    fs.mkdirSync(path.dirname(options.reportPath), { recursive: true });
    fs.writeFileSync(options.reportPath, JSON.stringify(report, null, 2), 'utf8');
  }

  return report;
}

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  const prefix = `${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

async function main() {
  const execute = process.argv.includes('--execute');
  const skipOver50Mb = process.argv.includes('--skip-over-50mb') ? true : true;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportPath =
    getArgValue('--report') || path.join(REPO_ROOT, 'tmp', `storage-sync-${execute ? 'execute' : 'dryrun'}-${stamp}.json`);

  const report = await runStorageSync({
    execute,
    skipOver50Mb,
    reportPath,
  });

  console.log(
    `[STORAGE SYNC] Mode=${report.mode} Ref=${report.projectRef} Bucket=${report.bucket} ` +
      `total=${report.totalFiles} (${(report.totalBytes / 1024 / 1024).toFixed(2)} MB) ` +
      `verified=${report.verified} verifyFailed=${report.verifyFailed} ` +
      `skippedIdentical=${report.skippedIdentical} skippedOverLimit=${report.skippedOverLimit} ` +
      `conflicts=${report.conflicts} blocked=${report.blocked} failed=${report.failed}`
  );
  console.log(`[STORAGE SYNC] JSON report written: ${path.relative(REPO_ROOT, reportPath)}`);

  if (report.failed > 0 || report.blocked > 0 || report.conflicts > 0 || report.verifyFailed > 0) {
    process.exit(1);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
