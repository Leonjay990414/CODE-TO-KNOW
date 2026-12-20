import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import {
  buildSupabaseStorageAuthHeaders,
  classifySupabaseStorageKey,
  SupabaseStorageAuthConfigError,
} from '../../utils/supabase-storage-auth.js';
import {
  isBackupEligibleAssetKey,
  StorageProvider,
} from '../../services/storage/storage-provider.types.js';
import { GoogleCloudStorageProvider } from '../../services/storage/gcs-storage.provider.js';
import { AppError, BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';

export interface ManifestFileEntry {
  sourceScope: string;
  originalRelPath: string;
  originalFileName: string;
  extension: string;
  mimeType: string;
  mimeMismatchDetected: boolean;
  mimeMismatchNote?: string | null;
  fileSizeBytes: number;
  sha256: string;
  taskGroup: string;
  taskNumber: number | null;
  purpose: string;
  websiteTargetPage?: string | null;
  needsTranscode: boolean;
  publishedRelPath?: string | null;
  verificationStatus: string;
}

export interface AudioPairingRecord {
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

export interface EditionChangeRecord {
  taskNumber: number;
  filePath: string;
  changeCategory: string;
  beforeSummary: string;
  afterSummary: string;
  reason: string;
  specRef?: string | null;
}

export interface ResourceManifest {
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
  audioPairings: AudioPairingRecord[];
  editionChanges: EditionChangeRecord[];
  starterArchives: Array<{
    assetKey?: string;
    title?: string;
    taskNumber?: number;
    taskCode?: string;
    groupLabel?: string;
    storageKey: string;
    bytes: number;
    sha256: string | null;
    fileCount: number;
  }>;
  files: ManifestFileEntry[];
}

export interface CuratedDownloadableAsset {
  assetKey: string;
  category: 'HANDOUT_PDF' | 'OFFICIAL_PDF' | 'THEORY_AUDIO' | 'PRACTICAL_AUDIO' | 'STARTER_ZIP' | 'OFFICIAL_7Z' | 'OTHER_CERT';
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

function findProjectRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(MODULE_DIR, '../../../../..'),
    path.resolve(MODULE_DIR, '../../../..'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(path.join(cand, 'backend', 'data', 'ctk-resource-manifest.json'))) {
      return cand;
    }
    if (fs.existsSync(path.join(cand, 'data', 'ctk-resource-manifest.json'))) {
      return path.resolve(cand, '..');
    }
  }
  return path.resolve(process.cwd());
}

const PROJECT_ROOT = findProjectRoot();
const MANIFEST_PATH = fs.existsSync(path.join(PROJECT_ROOT, 'backend', 'data', 'ctk-resource-manifest.json'))
  ? path.join(PROJECT_ROOT, 'backend', 'data', 'ctk-resource-manifest.json')
  : path.join(process.cwd(), 'data', 'ctk-resource-manifest.json');
const PRACTICAL_REF_ROOT = fs.existsSync(path.join(PROJECT_ROOT, 'backend', 'data', 'practical-ref'))
  ? path.join(PROJECT_ROOT, 'backend', 'data', 'practical-ref')
  : path.join(process.cwd(), 'data', 'practical-ref');
const STORAGE_BUNDLE_ROOT = path.join(PROJECT_ROOT, 'tmp', 'ctk-storage-bundle');

let cachedManifest: ResourceManifest | null = null;

function loadManifest(): ResourceManifest {
  if (!cachedManifest) {
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    cachedManifest = JSON.parse(raw) as ResourceManifest;
  }
  return cachedManifest;
}

export function clearManifestCacheForTests() {
  cachedManifest = null;
}

/**
 * Inspect actual header Magic Bytes so files with mislabeled extensions (like M4A saved as .mp3)
 * are always served with an accurate Content-Type.
 */
export function detectActualMimeType(absFilePath: string): string {
  const ext = path.extname(absFilePath).toLowerCase();
  const extMap: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.bmp': 'image/bmp',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.mp4': 'video/mp4',
    '.wmv': 'video/x-ms-wmv',
    '.zip': 'application/zip',
    '.7z': 'application/x-7z-compressed',
  };

  try {
    const fd = fs.openSync(absFilePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead >= 4) {
      if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
      if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') {
        return 'audio/wav';
      }
      if (bytesRead >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
        return ext === '.mp4' ? 'video/mp4' : 'audio/mp4';
      }
      if (buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
        return 'audio/mpeg';
      }
      if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
      if (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a') {
        return 'image/gif';
      }
    }
  } catch {
    // Fallback to extension lookup below
  }

  return extMap[ext] || 'application/octet-stream';
}

function makeAssetKey(rawKey: string): string {
  // Stable ASCII URL-safe key derived deterministically from manifest storageKey or SHA prefix
  return rawKey
    .replace(/[^a-zA-Z0-9._:-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function buildCuratedAssetMap(manifest: ResourceManifest): Map<string, CuratedDownloadableAsset> {
  const map = new Map<string, CuratedDownloadableAsset>();

  // 1. Official 7z archive + 5 task starter zips
  for (const arc of manifest.starterArchives) {
    const key = arc.assetKey
      ? makeAssetKey(arc.assetKey)
      : `starter-task-${arc.taskNumber}`;
    const isFull7z = key.includes('b13-archive-7z');
    const fileName = isFull7z
      ? '173003B13.7z'
      : `task-${arc.taskNumber}-${arc.taskCode}.zip`;
    map.set(key, {
      assetKey: key,
      category: isFull7z ? 'OFFICIAL_7Z' : 'STARTER_ZIP',
      title: arc.title || `${arc.groupLabel}（${arc.taskCode}）官方原始試作素材包`,
      description: isFull7z
        ? '勞動部 173003B13 檢定試作檔案完整原始壓縮包（含 5 題組素材與參考流程 PDF，共 95 檔）'
        : `收錄 ${arc.groupLabel} 原始未拆解檢定素材共 ${arc.fileCount} 檔`,
      taskNumber: arc.taskNumber ?? null,
      subjectCode: arc.taskCode ?? '17300',
      fileName,
      mimeType: isFull7z ? 'application/x-7z-compressed' : 'application/zip',
      fileSizeBytes: arc.bytes,
      sha256: arc.sha256 || '',
      storageKey: arc.storageKey,
      originalRelPath: isFull7z
        ? '173003B13.7z'
        : `173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)/素材/${arc.taskCode}`,
      mimeMismatchDetected: false,
      mimeMismatchNote: null,
      contentUrl: `/api/resources/assets/${encodeURIComponent(key)}/content`,
      downloadUrl: `/api/resources/assets/${encodeURIComponent(key)}/content?download=1`,
    });
  }

  // 2. All PDFs & Transcoded Web Audio tracks from manifest.files
  for (const f of manifest.files) {
    if (!f.publishedRelPath) continue;
    if (
      f.sourceScope !== 'ROOT_OFFICIAL_PDF' &&
      f.sourceScope !== 'ROOT_THEORY_AUDIO' &&
      f.sourceScope !== 'PRACTICAL_HANDOUT' &&
      !f.publishedRelPath.startsWith('pdfs/') &&
      !f.publishedRelPath.startsWith('audio/')
    ) {
      continue;
    }

    const key = makeAssetKey(f.publishedRelPath);
    if (map.has(key)) continue;

    let category: CuratedDownloadableAsset['category'] = 'OFFICIAL_PDF';
    let title = f.purpose;
    let fileSizeBytes = f.fileSizeBytes;
    let mimeType = f.mimeType;

    const subjectMatch = f.originalRelPath.match(/(90006|90007|90008|90009|90011|17300|11900)/);
    let subjectCode = subjectMatch ? subjectMatch[1] : null;
    if (f.taskNumber) {
      subjectCode = `17300-10430${f.taskNumber}`;
    }

    // If audio track was transcoded, pull exact published web MP3 size/duration metadata
    const pairingMatch = manifest.audioPairings.find(
      (p) => p.publishedAudioRel === f.publishedRelPath
    );
    if (f.publishedRelPath.startsWith('pdfs/handouts/')) {
      category = 'HANDOUT_PDF';
      title = `${f.taskGroup}｜${f.originalFileName}`;
    } else if (f.publishedRelPath.startsWith('audio/theory/')) {
      category = 'THEORY_AUDIO';
      title = `${subjectCode ? `${subjectCode} ` : ''}共同科目有聲朗讀 (${f.originalFileName} 轉標準 MP3)`;
      mimeType = 'audio/mpeg';
      if (pairingMatch?.audioMeta?.publishedBytes) {
        fileSizeBytes = pairingMatch.audioMeta.publishedBytes;
      }
    } else if (f.publishedRelPath.startsWith('audio/practical/')) {
      category = 'PRACTICAL_AUDIO';
      title = `${f.taskGroup} 背景音樂素材 (${f.originalFileName})`;
      mimeType = 'audio/mpeg';
      if (pairingMatch?.audioMeta?.publishedBytes) {
        fileSizeBytes = pairingMatch.audioMeta.publishedBytes;
      }
    } else if (f.publishedRelPath.includes('119003B16')) {
      category = 'OTHER_CERT';
    }

    map.set(key, {
      assetKey: key,
      category,
      title,
      description: f.purpose,
      taskNumber: f.taskNumber,
      subjectCode,
      fileName: path.posix.basename(f.publishedRelPath),
      mimeType,
      fileSizeBytes,
      sha256: pairingMatch?.audioMeta?.publishedSha256 || f.sha256,
      storageKey: f.publishedRelPath,
      originalRelPath: f.originalRelPath,
      mimeMismatchDetected: f.mimeMismatchDetected,
      mimeMismatchNote: f.mimeMismatchNote ?? null,
      contentUrl: `/api/resources/assets/${encodeURIComponent(key)}/content`,
      downloadUrl: `/api/resources/assets/${encodeURIComponent(key)}/content?download=1`,
    });
  }

  // 3. Also guarantee starter unpacked individual files are downloadable via manifest
  for (const f of manifest.files) {
    if (f.sourceScope !== '173003B13' || !f.publishedRelPath) continue;
    if (f.publishedRelPath.startsWith('pdfs/') || f.publishedRelPath.startsWith('audio/')) continue;
    const key = makeAssetKey(f.publishedRelPath);
    if (map.has(key)) continue;
    map.set(key, {
      assetKey: key,
      category: 'STARTER_ZIP',
      title: `${f.taskGroup} 素材：${f.originalFileName}`,
      description: f.purpose,
      taskNumber: f.taskNumber,
      subjectCode: f.taskNumber ? `17300-10430${f.taskNumber}` : '17300',
      fileName: f.originalFileName,
      mimeType: f.mimeType,
      fileSizeBytes: f.fileSizeBytes,
      sha256: f.sha256,
      storageKey: f.publishedRelPath,
      originalRelPath: f.originalRelPath,
      mimeMismatchDetected: f.mimeMismatchDetected,
      mimeMismatchNote: f.mimeMismatchNote ?? null,
      contentUrl: `/api/resources/assets/${encodeURIComponent(key)}/content`,
      downloadUrl: `/api/resources/assets/${encodeURIComponent(key)}/content?download=1`,
    });
  }

  // 4. Ensure paired audio tracks (especially practical web MP3s) from audioPairings are registered
  for (const pairing of manifest.audioPairings) {
    if (!pairing.publishedAudioRel) continue;
    const key = makeAssetKey(pairing.publishedAudioRel);
    if (map.has(key)) continue;
    const meta = pairing.audioMeta as
      | (AudioPairingRecord['audioMeta'] & { sourcePath?: string; publishedBytes?: number })
      | null
      | undefined;
    map.set(key, {
      assetKey: key,
      category: pairing.domain === 'THEORY' ? 'THEORY_AUDIO' : 'PRACTICAL_AUDIO',
      title: `${pairing.subjectTitle}（${pairing.audioFile || '配對音訊'}）`,
      description: pairing.evidence,
      taskNumber: pairing.taskNumber ?? null,
      subjectCode: pairing.subjectCode || null,
      fileName: path.posix.basename(pairing.publishedAudioRel),
      mimeType: 'audio/mpeg',
      fileSizeBytes: meta?.publishedBytes ?? 0,
      sha256: meta?.publishedSha256 ?? '',
      storageKey: pairing.publishedAudioRel,
      originalRelPath: meta?.sourcePath || pairing.audioFile || '',
      mimeMismatchDetected: false,
      mimeMismatchNote: null,
      contentUrl: `/api/resources/assets/${encodeURIComponent(key)}/content`,
      downloadUrl: `/api/resources/assets/${encodeURIComponent(key)}/content?download=1`,
    });
  }

  return map;
}

function collectFilesRecursive(dir: string, baseDir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursive(abs, baseDir));
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, abs).replace(/\\/g, '/'));
    }
  }
  return out;
}

export class ResourceService {
  async getCatalog(includeFiles = false) {
    const manifest = loadManifest();
    const assetMap = buildCuratedAssetMap(manifest);
    const curatedAssets = Array.from(assetMap.values());

    // Merge DB pairing status overrides gracefully (falls back cleanly if DB isn't seeded/migrated)
    let pairings = [...manifest.audioPairings];
    try {
      const dbPairings = await prisma.resourceAudioPairing.findMany();
      if (dbPairings && dbPairings.length > 0) {
        const dbByKey = new Map(dbPairings.map((p) => [p.pairingKey, p]));
        pairings = pairings.map((item) => {
          const override = dbByKey.get(item.pairingKey);
          if (!override) return item;
          return {
            ...item,
            status: override.status as AudioPairingRecord['status'],
            manualReviewRequired: override.status !== 'CONFIRMED' && override.status !== 'UNMATCHED',
            reviewedAt: override.reviewedAt ? override.reviewedAt.toISOString() : null,
            reviewNote: override.reviewNote ?? null,
          };
        });
      }
    } catch {
      // Offline/local fallback to verified manifest when DB isn't running or table not created
    }

    let adminManagedResources: Array<{
      id: string;
      resourceKey: string;
      domain: string;
      subjectCode: string | null;
      taskNumber: number | null;
      title: string;
      category: string;
      fileName: string;
      mimeType: string;
      fileSizeBytes: number;
      versionTag: string | null;
      isActive: boolean;
      storageKey: string | null;
      notes: string | null;
      updatedAt: string;
    }> = [];
    try {
      const dbManaged = await prisma.adminManagedResource.findMany({
        where: { isActive: true },
        orderBy: [{ updatedAt: 'desc' }],
      });
      adminManagedResources = dbManaged.map((item) => ({
        id: item.id,
        resourceKey: item.resourceKey,
        domain: item.domain,
        subjectCode: item.subjectCode,
        taskNumber: item.taskNumber,
        title: item.title,
        category: item.category,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileSizeBytes: item.fileSizeBytes,
        versionTag: item.versionTag,
        isActive: item.isActive,
        storageKey: item.storageKey,
        notes: item.notes,
        updatedAt: item.updatedAt.toISOString(),
      }));
    } catch {
      // Offline/local fallback when DB is unavailable
    }

    const countsByScope = manifest.files.reduce<Record<string, number>>((acc, f) => {
      acc[f.sourceScope] = (acc[f.sourceScope] || 0) + 1;
      return acc;
    }, {});

    return {
      generatedAt: manifest.generatedAt,
      directoryDiscovery: manifest.directoryDiscovery,
      summary: {
        totalIndexedOriginalFiles: manifest.files.length,
        countsByScope,
        handoutPdfCount: curatedAssets.filter((a) => a.category === 'HANDOUT_PDF').length,
        officialPdfCount: curatedAssets.filter((a) => a.category === 'OFFICIAL_PDF' || a.category === 'OTHER_CERT').length,
        audioPairingCount: pairings.length,
        confirmedPairingCount: pairings.filter((p) => p.status === 'CONFIRMED').length,
        manualReviewPairingCount: pairings.filter((p) => p.manualReviewRequired).length,
      },
      taskGroups: manifest.taskGroups,
      handouts: curatedAssets.filter((a) => a.category === 'HANDOUT_PDF'),
      officialPdfs: curatedAssets.filter((a) => a.category === 'OFFICIAL_PDF' || a.category === 'OTHER_CERT'),
      audioTracks: curatedAssets.filter((a) => a.category === 'THEORY_AUDIO' || a.category === 'PRACTICAL_AUDIO'),
      starterDownloads: curatedAssets.filter(
        (a) => a.category === 'OFFICIAL_7Z' || (a.category === 'STARTER_ZIP' && a.fileName.endsWith('.zip'))
      ),
      starterFilesByTask: {
        1: curatedAssets.filter((a) => a.taskNumber === 1 && a.storageKey?.startsWith('starter-kits/unpacked/')),
        2: curatedAssets.filter((a) => a.taskNumber === 2 && a.storageKey?.startsWith('starter-kits/unpacked/')),
        3: curatedAssets.filter((a) => a.taskNumber === 3 && a.storageKey?.startsWith('starter-kits/unpacked/')),
        4: curatedAssets.filter((a) => a.taskNumber === 4 && a.storageKey?.startsWith('starter-kits/unpacked/')),
        5: curatedAssets.filter((a) => a.taskNumber === 5 && a.storageKey?.startsWith('starter-kits/unpacked/')),
      },
      audioPairings: pairings,
      editionChanges: manifest.editionChanges,
      adminManagedResources,
      ...(includeFiles
        ? {
            files: manifest.files.map((f) => ({
              ...f,
              // Never expose host OS absolute paths
              originalRelPath: f.originalRelPath,
            })),
          }
        : {}),
    };
  }

  getPracticalCodeBundle(taskNumber: number, edition: 'answer' | 'original' | 'teaching') {
    const manifest = loadManifest();
    const resolvedEdition: 'original' | 'teaching' = edition === 'teaching' ? 'teaching' : 'original';
    const origDir = path.join(PRACTICAL_REF_ROOT, 'original', `set${taskNumber}`);
    const teachDir = path.join(PRACTICAL_REF_ROOT, 'teaching', `set${taskNumber}`);
    if (!fs.existsSync(origDir)) {
      throw new NotFoundError(`找不到題組 ${taskNumber} 參考程式目錄`, 'PRACTICAL_REF_NOT_FOUND');
    }

    const origRelFiles = collectFilesRecursive(origDir, origDir);
    const teachRelFiles = resolvedEdition === 'teaching' ? collectFilesRecursive(teachDir, teachDir) : [];
    const mergedRelSet = Array.from(new Set([...origRelFiles, ...teachRelFiles])).sort();

    const textExts = new Set(['.html', '.htm', '.css', '.js', '.txt']);
    const files: Array<{
      path: string;
      extension: string;
      isCode: boolean;
      isOverriddenInTeaching: boolean;
      sizeBytes: number;
      sha256: string;
      content: string | null;
      previewUrl: string;
    }> = [];

    for (const rel of mergedRelSet) {
      const teachCandidate = resolvedEdition === 'teaching' ? path.join(teachDir, rel) : null;
      const useTeach = Boolean(teachCandidate && fs.existsSync(teachCandidate));
      const absPath = useTeach ? teachCandidate! : path.join(origDir, rel);
      const ext = path.extname(rel).toLowerCase();
      const isCode = textExts.has(ext);
      const buf = fs.readFileSync(absPath);
      files.push({
        path: rel,
        extension: ext,
        isCode,
        isOverriddenInTeaching: useTeach,
        sizeBytes: buf.byteLength,
        sha256: crypto.createHash('sha256').update(buf).digest('hex').toUpperCase(),
        content: isCode ? buf.toString('utf8') : null,
        previewUrl: `/api/resources/preview/${edition}/${taskNumber}/${rel
          .split('/')
          .map((s) => encodeURIComponent(s))
          .join('/')}`,
      });
    }

    const changes = manifest.editionChanges.filter((c) => c.taskNumber === taskNumber);
    const groupInfo = manifest.taskGroups.find((g) => g.taskNumber === taskNumber);

    return {
      taskNumber,
      groupLabel: groupInfo?.groupLabel || `題組${taskNumber}`,
      title: groupInfo?.title || '',
      edition,
      entryPreviewUrl: `/api/resources/preview/${edition}/${taskNumber}/index.html`,
      fileCount: files.length,
      codeFileCount: files.filter((f) => f.isCode).length,
      editionChanges: changes,
      files,
    };
  }

  resolvePreviewEntryFile(edition: 'answer' | 'original' | 'teaching', taskNumber: number): string {
    for (const candidate of ['index.html', 'index.htm']) {
      try {
        this.resolvePreviewFile(edition, taskNumber, candidate);
        return candidate;
      } catch {
        // try next candidate
      }
    }
    return 'index.html';
  }

  private sandboxPreviewCache = new Map<
    string,
    {
      entryPath: string;
      expiresAt: number;
      files: Map<string, { buffer: Buffer; mimeType: string }>;
    }
  >();

  private getSandboxMimeType(relPath: string): string {
    const ext = path.posix.extname(relPath).toLowerCase();
    const map: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.htm': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.md': 'text/markdown; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.bmp': 'image/bmp',
      '.ico': 'image/x-icon',
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.wav': 'audio/wav',
      '.pdf': 'application/pdf',
    };
    return map[ext] || 'application/octet-stream';
  }

  registerSandboxPreview(
    rawFiles: Array<{ path: string; content: string; encoding?: 'utf8' | 'base64' }>,
    preferredEntry?: string
  ): { previewId: string; entryPath: string; entryUrl: string; expiresInSeconds: number } {
    const now = Date.now();
    for (const [key, item] of this.sandboxPreviewCache.entries()) {
      if (item.expiresAt <= now) {
        this.sandboxPreviewCache.delete(key);
      }
    }

    const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
    const filesMap = new Map<string, { buffer: Buffer; mimeType: string }>();
    const pathsList: string[] = [];
    let totalBytes = 0;

    for (const item of rawFiles) {
      const normalized = path.posix.normalize((item.path || '').replace(/\\/g, '/')).replace(/^\/+/, '');
      if (
        !normalized ||
        normalized === '.' ||
        normalized.startsWith('..') ||
        normalized.includes('/..') ||
        normalized.includes('\0')
      ) {
        throw new BadRequestError('不合法的沙盒檔案相對路徑', 'INVALID_SANDBOX_PATH');
      }

      let buffer: Buffer;
      const str = item.content || '';
      if (item.encoding === 'base64') {
        buffer = Buffer.from(str, 'base64');
      } else if (/^data:[^;]+;base64,/i.test(str)) {
        const comma = str.indexOf(',');
        buffer = Buffer.from(str.slice(comma + 1), 'base64');
      } else {
        buffer = Buffer.from(str, 'utf8');
      }

      totalBytes += buffer.byteLength;
      if (totalBytes > MAX_TOTAL_BYTES) {
        throw new BadRequestError('沙盒預覽總容量不得超過 5 MB', 'SANDBOX_PREVIEW_TOO_LARGE');
      }

      filesMap.set(normalized.toLowerCase(), {
        buffer,
        mimeType: this.getSandboxMimeType(normalized),
      });
      pathsList.push(normalized);
    }

    const isHtml = (p: string) => {
      const lower = p.toLowerCase();
      return lower.endsWith('.html') || lower.endsWith('.htm');
    };
    const prefNorm = preferredEntry
      ? path.posix.normalize(preferredEntry.replace(/\\/g, '/')).replace(/^\/+/, '')
      : undefined;

    let entryPath =
      (prefNorm && isHtml(prefNorm) && filesMap.has(prefNorm.toLowerCase()) ? prefNorm : null) ||
      pathsList.find((p) => p.toLowerCase() === 'index.html') ||
      pathsList.find((p) => p.toLowerCase() === 'index.htm') ||
      pathsList
        .filter((p) => /(?:^|\/)index\.html?$/i.test(p))
        .sort((a, b) => a.length - b.length)[0] ||
      pathsList.find((p) => isHtml(p)) ||
      pathsList[0];

    if (!entryPath) {
      throw new BadRequestError('沙盒專案中找不到可預覽的檔案', 'SANDBOX_EMPTY');
    }

    if (this.sandboxPreviewCache.size >= 80) {
      const oldestKey = this.sandboxPreviewCache.keys().next().value;
      if (oldestKey) this.sandboxPreviewCache.delete(oldestKey);
    }

    const previewId = crypto.randomBytes(16).toString('hex');
    const ttlSeconds = 1800;
    this.sandboxPreviewCache.set(previewId, {
      entryPath,
      expiresAt: now + ttlSeconds * 1000,
      files: filesMap,
    });

    const encodedEntry = entryPath
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');

    return {
      previewId,
      entryPath,
      entryUrl: `/api/resources/sandbox-preview/${previewId}/${encodedEntry}`,
      expiresInSeconds: ttlSeconds,
    };
  }

  resolveSandboxPreviewEntry(previewId: string): string {
    const entry = this.sandboxPreviewCache.get(previewId);
    if (!entry || entry.expiresAt <= Date.now()) {
      this.sandboxPreviewCache.delete(previewId);
      throw new NotFoundError('沙盒預覽已逾期或不存在，請重新點擊「開啟完整頁面」', 'SANDBOX_PREVIEW_EXPIRED');
    }
    return entry.entryPath;
  }

  resolveSandboxPreviewFile(
    previewId: string,
    rawSubPath?: string
  ): { buffer: Buffer; mimeType: string; relPath: string } {
    const snapshot = this.sandboxPreviewCache.get(previewId);
    if (!snapshot || snapshot.expiresAt <= Date.now()) {
      this.sandboxPreviewCache.delete(previewId);
      throw new NotFoundError('沙盒預覽已逾期或不存在，請重新點擊「開啟完整頁面」', 'SANDBOX_PREVIEW_EXPIRED');
    }

    const normalized = path.posix
      .normalize((rawSubPath || snapshot.entryPath).replace(/\\/g, '/'))
      .replace(/^\/+/, '');
    if (
      normalized.includes('..') ||
      normalized.includes('\0')
    ) {
      throw new BadRequestError('不合法的預覽路徑', 'INVALID_SANDBOX_PATH');
    }

    const target = normalized === '' || normalized === '.' ? snapshot.entryPath : normalized;
    const hit =
      snapshot.files.get(target.toLowerCase()) ||
      snapshot.files.get(`${target}/index.html`.toLowerCase()) ||
      snapshot.files.get(`${target}/index.htm`.toLowerCase());
    if (!hit) {
      throw new NotFoundError(`沙盒預覽檔案不存在：${target}`, 'SANDBOX_PREVIEW_FILE_NOT_FOUND');
    }

    return {
      buffer: hit.buffer,
      mimeType: hit.mimeType,
      relPath: target,
    };
  }

  resolvePreviewFile(edition: 'answer' | 'original' | 'teaching', taskNumber: number, rawSubPath: string) {
    const normalized = path.posix
      .normalize((rawSubPath || 'index.html').replace(/\\/g, '/'))
      .replace(/^\/+/, '');
    if (
      normalized.includes('..') ||
      normalized.includes('\0') ||
      normalized.toLowerCase().endsWith('.psd') ||
      normalized.toLowerCase().endsWith('.db')
    ) {
      throw new BadRequestError('不合法的預覽路徑', 'INVALID_PREVIEW_PATH');
    }

    const relPath = normalized === '' || normalized === '.' ? 'index.html' : normalized;
    const origBase = path.resolve(PRACTICAL_REF_ROOT, 'original', `set${taskNumber}`);
    const teachBase = path.resolve(PRACTICAL_REF_ROOT, 'teaching', `set${taskNumber}`);

    let chosenPath: string | null = null;
    if (edition === 'teaching') {
      const candidate = path.resolve(teachBase, relPath);
      if (!candidate.startsWith(teachBase + path.sep) && candidate !== teachBase) {
        throw new BadRequestError('路徑超出允許範圍', 'PATH_TRAVERSAL_BLOCKED');
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        chosenPath = candidate;
      }
    }

    if (!chosenPath) {
      const candidate = path.resolve(origBase, relPath);
      if (!candidate.startsWith(origBase + path.sep) && candidate !== origBase) {
        throw new BadRequestError('路徑超出允許範圍', 'PATH_TRAVERSAL_BLOCKED');
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        chosenPath = candidate;
      }
    }

    if (!chosenPath) {
      throw new NotFoundError(`預覽檔案不存在：${relPath}`, 'PREVIEW_FILE_NOT_FOUND');
    }

    return {
      absPath: chosenPath,
      mimeType: detectActualMimeType(chosenPath),
      fileSizeBytes: fs.statSync(chosenPath).size,
      relPath,
    };
  }

  private gcsBackupOverride: StorageProvider | null = null;

  setGcsBackupProviderForTesting(provider: StorageProvider | null): void {
    this.gcsBackupOverride = provider;
  }

  private getConfiguredGcsBackupProvider(): StorageProvider | null {
    if (this.gcsBackupOverride) {
      return this.gcsBackupOverride;
    }
    if (
      !env.GCS_BACKUP_ENABLED ||
      !env.GCS_READ_FALLBACK_ENABLED ||
      !env.GCS_PROJECT_ID ||
      !env.GCS_BUCKET
    ) {
      return null;
    }
    return new GoogleCloudStorageProvider({
      enabled: true,
      projectId: env.GCS_PROJECT_ID,
      bucket: env.GCS_BUCKET,
    });
  }

  async tryReadGcsBackup(
    storageKey: string | null | undefined,
    category: string | undefined,
    expectedSha256: string | null | undefined,
    fallbackReason: string
  ): Promise<{ body: Uint8Array; contentType: string; sha256: string | null } | null> {
    if (!storageKey || !env.GCS_READ_FALLBACK_ENABLED) {
      return null;
    }
    if (!isBackupEligibleAssetKey(storageKey, category)) {
      return null;
    }
    const backup = this.getConfiguredGcsBackupProvider();
    if (!backup || !backup.isConfigured()) {
      return null;
    }

    const startedAt = Date.now();
    const res = await backup.read(storageKey, {
      method: 'GET',
      expectedSha256: expectedSha256 || undefined,
    });
    const latencyMs = Date.now() - startedAt;

    if (!res.ok || !res.body) {
      console.warn(
        `[RESOURCE STORAGE] provider=gcs fallback_result=failed reason=${fallbackReason} key=${storageKey} errorCode=${res.ok ? 'EMPTY_BODY' : res.code} latencyMs=${latencyMs}`
      );
      return null;
    }

    console.info(
      `[RESOURCE STORAGE] provider=gcs fallback_result=ok reason=${fallbackReason} key=${storageKey} bytes=${res.contentLength} latencyMs=${latencyMs}`
    );
    return {
      body: res.body,
      contentType: res.contentType,
      sha256: res.sha256 ?? null,
    };
  }

  private async signRemoteStorageObject(storageKey: string): Promise<
    | { ok: true; signedUrl: string }
    | {
        ok: false;
        reason:
          | 'NOT_CONFIGURED'
          | 'RESOURCE_STORAGE_OBJECT_MISSING'
          | 'RESOURCE_STORAGE_AUTH_ERROR'
          | 'RESOURCE_STORAGE_UNREACHABLE';
        status?: number;
      }
  > {
    if (!env.SUPABASE_STORAGE_URL || !env.SUPABASE_STORAGE_SERVICE_KEY || !storageKey) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }

    const storageUrl = env.SUPABASE_STORAGE_URL
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/storage\/v1$/i, '');
    if (storageUrl.includes(PROD_SUPABASE_REF)) {
      throw new ForbiddenError('禁止存取 Production 儲存桶資源', 'PRODUCTION_STORAGE_BLOCKED');
    }

    const bucket = env.LEARNING_RESOURCES_BUCKET || 'learning-resources';
    const encodedKey = storageKey
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    const signEndpoint = `${storageUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedKey}`;

    try {
      const authHeaders = buildSupabaseStorageAuthHeaders(env.SUPABASE_STORAGE_SERVICE_KEY, {
        authorizationJwt: env.SUPABASE_STORAGE_AUTHORIZATION_JWT,
        expectedProjectRef: storageUrl.includes('jgtmtlrckujfkcyoheqy')
          ? 'jgtmtlrckujfkcyoheqy'
          : undefined,
        strict: true,
      });

      const signResp = await fetch(signEndpoint, {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresIn: 180 }),
        signal: AbortSignal.timeout(10_000),
      });

      if (signResp.ok) {
        const signData = (await signResp.json()) as { signedURL?: string; signedUrl?: string };
        const rawSigned = signData.signedURL || signData.signedUrl;
        if (rawSigned) {
          const fullSignedUrl = rawSigned.startsWith('http')
            ? rawSigned
            : `${storageUrl}/storage/v1${rawSigned.startsWith('/') ? '' : '/'}${rawSigned}`;
          return { ok: true, signedUrl: fullSignedUrl };
        }
      }

      let remoteErrTag = '';
      let remoteStatusCode = '';
      let remoteMessage = '';
      try {
        const errJson = (await signResp.json()) as { error?: unknown; statusCode?: unknown; message?: unknown };
        remoteStatusCode =
          typeof errJson?.statusCode === 'string' || typeof errJson?.statusCode === 'number'
            ? String(errJson.statusCode)
            : '';
        remoteMessage = typeof errJson?.message === 'string' ? errJson.message : '';
        const parts = [errJson?.statusCode, errJson?.error, errJson?.message]
          .filter((v) => typeof v === 'string' || typeof v === 'number')
          .map((v) => String(v).slice(0, 80));
        if (parts.length > 0) {
          remoteErrTag = ` detail=${parts.join(':')}`;
        }
      } catch {
        // Ignore non-JSON error body
      }

      const keyKind = classifySupabaseStorageKey(env.SUPABASE_STORAGE_SERVICE_KEY);
      console.warn(
        `[RESOURCE STORAGE] Remote object sign unavailable (bucket=${bucket}, key=${storageKey}, status=${signResp.status}, keyKind=${keyKind}${remoteErrTag})`
      );

      // Supabase Storage returns HTTP 400 with body statusCode="403" / "Invalid Compact JWS"
      // when auth fails — NEVER misclassify that as RESOURCE_STORAGE_OBJECT_MISSING.
      const isAuthFailure =
        signResp.status === 401 ||
        signResp.status === 403 ||
        remoteStatusCode === '401' ||
        remoteStatusCode === '403' ||
        /Invalid Compact JWS|Unauthorized|Invalid API key|InvalidJWT|required property 'authorization'/i.test(
          `${remoteErrTag} ${remoteMessage}`
        );

      const reason = isAuthFailure
        ? 'RESOURCE_STORAGE_AUTH_ERROR'
        : signResp.status === 400 || signResp.status === 404
          ? 'RESOURCE_STORAGE_OBJECT_MISSING'
          : 'RESOURCE_STORAGE_UNREACHABLE';
      return { ok: false, reason, status: signResp.status };
    } catch (err) {
      if (err instanceof SupabaseStorageAuthConfigError) {
        const keyKind = classifySupabaseStorageKey(env.SUPABASE_STORAGE_SERVICE_KEY);
        console.warn(
          `[RESOURCE STORAGE] Invalid Storage auth config (bucket=${bucket}, keyKind=${keyKind}, code=${err.code})`
        );
        return { ok: false, reason: 'RESOURCE_STORAGE_AUTH_ERROR', status: 403 };
      }
      console.warn(
        `[RESOURCE STORAGE] Remote object sign request failed for key=${storageKey}: ${
          err instanceof Error ? err.message : 'unknown error'
        }`
      );
      return { ok: false, reason: 'RESOURCE_STORAGE_UNREACHABLE' };
    }
  }

  async resolveAssetForStream(
    assetKey: string,
    userId: string | undefined,
    action: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    asset: CuratedDownloadableAsset;
    localAbsPath: string | null;
    signedUrl: string | null;
  }> {
    const normalizedKey = makeAssetKey(assetKey);
    if (
      !userId &&
      (normalizedKey.startsWith('starter-') || normalizedKey.includes('.7z') || normalizedKey.includes('.zip'))
    ) {
      throw new UnauthorizedError('請先登入再下載檢定素材壓縮包', 'UNAUTHENTICATED');
    }

    const manifest = loadManifest();
    const assetMap = buildCuratedAssetMap(manifest);
    const asset = assetMap.get(normalizedKey) || assetMap.get(assetKey);

    if (!asset) {
      throw new NotFoundError(`找不到指定的教材資源 (${assetKey})`, 'RESOURCE_ASSET_NOT_FOUND');
    }

    // Preserve strict authentication requirement for ZIP/7z starter archives while allowing
    // guests and authenticated students to read public educational PDFs and play curated audio.
    const requiresAuth = asset.category === 'STARTER_ZIP' || asset.category === 'OFFICIAL_7Z';
    if (requiresAuth && !userId) {
      throw new UnauthorizedError('請先登入再下載檢定素材壓縮包', 'UNAUTHENTICATED');
    }

    // Best-effort audit logging when DB is available
    try {
      if (typeof (prisma as any).resourceAccessLog?.create === 'function') {
        await prisma.resourceAccessLog.create({
          data: {
            userId: userId ?? null,
            assetKey: asset.assetKey,
            action,
            ipAddress: ipAddress || null,
            userAgent: userAgent ? userAgent.slice(0, 200) : null,
          },
        });
      }
    } catch {
      // Non-fatal in offline mode or before DB migration
    }

    // 1. Prioritize Cloud Storage (Supabase Private Storage) whenever Storage is configured
    let remoteStorageFailure: Exclude<
      Awaited<ReturnType<ResourceService['signRemoteStorageObject']>>,
      { ok: true; signedUrl: string }
    > | null = null;
    if (asset.storageKey) {
      const signed = await this.signRemoteStorageObject(asset.storageKey);
      if (signed.ok) {
        return { asset, localAbsPath: null, signedUrl: signed.signedUrl };
      }
      if (signed.reason !== 'NOT_CONFIGURED') {
        remoteStorageFailure = signed;
      }
    }

    // 2. Explicit Local Fallback (only when enabled AND not overriding a configured Cloud Storage failure with mismatched versions)
    const verifyFileShaMatch = (absPath: string, expectedSha?: string | null): boolean => {
      if (!expectedSha) return false;
      const actual = crypto
        .createHash('sha256')
        .update(fs.readFileSync(absPath))
        .digest('hex')
        .toUpperCase();
      return actual === expectedSha.trim().toUpperCase();
    };

    if (env.RESOURCE_LOCAL_FALLBACK !== false) {
      if (asset.storageKey) {
        const bundleAbs = path.resolve(STORAGE_BUNDLE_ROOT, asset.storageKey);
        if (
          bundleAbs.startsWith(STORAGE_BUNDLE_ROOT + path.sep) &&
          fs.existsSync(bundleAbs) &&
          fs.statSync(bundleAbs).isFile() &&
          (!remoteStorageFailure || verifyFileShaMatch(bundleAbs, asset.sha256))
        ) {
          return { asset, localAbsPath: bundleAbs, signedUrl: null };
        }
      }

      if (asset.originalRelPath && !asset.storageKey?.endsWith('-web.mp3') && !asset.storageKey?.endsWith('.zip')) {
        const origAbs = path.resolve(PROJECT_ROOT, asset.originalRelPath);
        if (
          origAbs.startsWith(PROJECT_ROOT + path.sep) &&
          fs.existsSync(origAbs) &&
          fs.statSync(origAbs).isFile() &&
          (!remoteStorageFailure || verifyFileShaMatch(origAbs, asset.sha256))
        ) {
          return { asset, localAbsPath: origAbs, signedUrl: null };
        }
      }

      // Never downgrade transcoded web MP3s to raw M4A/source files when Cloud Storage is configured
      if (!remoteStorageFailure && asset.category === 'PRACTICAL_AUDIO' && asset.taskNumber) {
        const taskRelFallback: Record<number, string> = {
          3: path.join('original', 'set3', 'others', 'park.mp3'),
          4: path.join('original', 'set4', 'music', '0401.mp3'),
          5: path.join('original', 'set5', 'music', '0501.mp3'),
        };
        const relFallback = taskRelFallback[asset.taskNumber];
        if (relFallback) {
          const refAbs = path.resolve(PRACTICAL_REF_ROOT, relFallback);
          if (refAbs.startsWith(PRACTICAL_REF_ROOT + path.sep) && fs.existsSync(refAbs) && fs.statSync(refAbs).isFile()) {
            return {
              asset: {
                ...asset,
                mimeType: detectActualMimeType(refAbs),
                fileSizeBytes: fs.statSync(refAbs).size,
              },
              localAbsPath: refAbs,
              signedUrl: null,
            };
          }
        }
      }
    }

    if (
      remoteStorageFailure?.reason === 'RESOURCE_STORAGE_OBJECT_MISSING' ||
      remoteStorageFailure?.reason === 'RESOURCE_STORAGE_UNREACHABLE'
    ) {
      const backupBuffer = await this.tryReadGcsBackup(
        asset.storageKey,
        asset.category,
        asset.sha256,
        remoteStorageFailure.reason
      );
      if (backupBuffer) {
        return {
          asset,
          localAbsPath: null,
          signedUrl: null,
          backupBuffer: backupBuffer.body,
          backupProvider: 'gcs',
          backupContentType: backupBuffer.contentType,
        } as any;
      }
      if (remoteStorageFailure.reason === 'RESOURCE_STORAGE_OBJECT_MISSING') {
        throw new NotFoundError(
          '雲端儲存桶（learning-resources）尚未同步此資源檔案，請確認教材音訊資產已上傳',
          'RESOURCE_STORAGE_OBJECT_MISSING'
        );
      }
      throw new AppError(
        503,
        '雲端儲存服務暫時無法連線，請稍後再試',
        'RESOURCE_STORAGE_UNREACHABLE'
      );
    }
    if (remoteStorageFailure?.reason === 'RESOURCE_STORAGE_AUTH_ERROR') {
      throw new ForbiddenError(
        '雲端儲存桶存取金鑰授權無效，請檢查 Staging Storage Service Key 設定',
        'RESOURCE_STORAGE_AUTH_ERROR'
      );
    }

    throw new NotFoundError('資源實體檔案尚未同步至目前環境之儲存庫', 'RESOURCE_BINARY_UNAVAILABLE');
  }

  async reviewPairing(
    pairingKey: string,
    reviewerId: string,
    status: AudioPairingRecord['status'],
    reviewNote?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const manifest = loadManifest();
    const target = manifest.audioPairings.find((p) => p.pairingKey === pairingKey);
    if (!target) {
      throw new NotFoundError(`找不到音訊配對紀錄 (${pairingKey})`, 'PAIRING_NOT_FOUND');
    }

    const reviewedAt = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.resourceAudioPairing.upsert({
        where: { pairingKey },
        update: {
          status,
          manualReviewRequired: status !== 'CONFIRMED' && status !== 'UNMATCHED',
          reviewedById: reviewerId,
          reviewedAt,
          reviewNote: reviewNote ?? null,
        },
        create: {
          pairingKey: target.pairingKey,
          domain: target.domain,
          subjectCode: target.subjectCode,
          subjectTitle: target.subjectTitle,
          taskNumber: target.taskNumber,
          pdfFile: target.pdfFile,
          pdfVersionTag: target.pdfVersionTag,
          audioFile: target.audioFile,
          publishedAudioRel: target.publishedAudioRel,
          audioVersionTag: target.audioVersionTag,
          status,
          manualReviewRequired: status !== 'CONFIRMED' && status !== 'UNMATCHED',
          evidence: target.evidence,
          audioDurationSec: target.audioMeta?.publishedDurationSec ?? target.audioMeta?.sourceDurationSec ?? null,
          sourceSha256: target.audioMeta?.sourceSha256 ?? null,
          publishedSha256: target.audioMeta?.publishedSha256 ?? null,
          reviewedById: reviewerId,
          reviewedAt,
          reviewNote: reviewNote ?? null,
        },
      });

      await logAuditEvent(
        {
          userId: reviewerId,
          action: 'RESOURCE_PAIRING_REVIEWED',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
          details: {
            pairingKey,
            pairingRecordId: row.id,
            newStatus: status,
            reviewNote: reviewNote ?? null,
          },
        },
        tx
      );

      await tx.resourceAccessLog.create({
        data: {
          userId: reviewerId,
          assetKey: `pairing:${pairingKey}`,
          action: 'REVIEW_PAIRING',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
        },
      });

      return row;
    });

    return updated;
  }
}

export const resourceService = new ResourceService();
