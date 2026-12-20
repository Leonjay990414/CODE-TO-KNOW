import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import { hasAdminOverrideRole, OwnershipActor } from '../../utils/ownership.js';
import { logAuditEvent } from '../../utils/audit.js';
import { resourceService } from './resource.service.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_USER_PDF_BYTES = 25 * 1024 * 1024; // 25 MB ceiling
const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';
const PDF_UPLOAD_STORAGE_DIR = path.resolve(process.cwd(), 'storage/user-pdfs');

interface PdfMetadataInspection {
  pageCount: number;
  hasTextLayer: boolean;
  isScanned: boolean;
  ocrStatus: 'NOT_NEEDED' | 'NEEDS_OCR_OR_MANUAL';
}

const curatedPdfMetadataCache = new Map<string, PdfMetadataInspection>();

function findRepoRoot(): string {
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
  }
  return path.resolve(process.cwd());
}

const REPO_ROOT = findRepoRoot();

export interface UnifiedQuestionRecord {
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

interface TextLineBox {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AutoDetectCandidate {
  questionKey: string;
  questionId: string | null;
  officialNumber: number;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  textExcerpt: string;
  matchMethod: 'TEXT_LAYER_AUTO';
  confidence: number;
  verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW';
  sourceLabel: string;
}

let cachedJsonQuestions: Map<string, UnifiedQuestionRecord> | null = null;

function normalizeTextForMatch(raw: string): string {
  return String(raw || '')
    .replace(/[\s\u3000\r\n\t]+/g, '')
    .replace(/[（）()「」『』、，。．.：:;；？！?!\-_/\\]/g, '')
    .toLowerCase();
}

function diceSimilarity(aRaw: string, bRaw: string): number {
  const a = normalizeTextForMatch(aRaw);
  const b = normalizeTextForMatch(bRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 4 || b.length < 4) return a.includes(b) || b.includes(a) ? 0.85 : 0;

  // Substring fast-check when PDF line contains stem + options
  const stemPart = b.slice(0, Math.min(b.length, 28));
  if (stemPart.length >= 8 && a.includes(stemPart)) {
    return 0.96;
  }

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }
  let intersection = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const cnt = bigramsA.get(bg) || 0;
    if (cnt > 0) {
      intersection++;
      bigramsA.set(bg, cnt - 1);
    }
  }
  return (2 * intersection) / Math.max(1, a.length - 1 + (b.length - 1));
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Number(Math.max(0, Math.min(1, n)).toFixed(4));
}

function loadStaticUnifiedQuestions(): Map<string, UnifiedQuestionRecord> {
  if (cachedJsonQuestions) return cachedJsonQuestions;
  const map = new Map<string, UnifiedQuestionRecord>();

  // 1. Official 17300 deep explanations map
  const expByKey = new Map<string, UnifiedQuestionRecord['explanation']>();
  const officialExpPath = path.join(REPO_ROOT, 'backend', 'data', 'official-theory-explanations.json');
  if (fs.existsSync(officialExpPath)) {
    try {
      const expJson = JSON.parse(fs.readFileSync(officialExpPath, 'utf8')) as {
        items?: Array<Record<string, any>>;
      };
      for (const it of expJson.items || []) {
        if (!it.questionId) continue;
        expByKey.set(it.questionId, {
          conceptTag: it.conceptTag,
          examPoint: it.examPoint,
          correctAnalysis: it.correctAnalysis,
          distractorAnalysis: Array.isArray(it.distractorAnalysis) ? it.distractorAnalysis : [],
          practicalApplication: it.practicalApplication,
          memoryTip: it.memoryTip,
          relatedConcepts: Array.isArray(it.relatedConcepts) ? it.relatedConcepts : [],
        });
      }
    } catch {
      // ignore optional enrichment error
    }
  }

  // 2. Common explanations map
  const commonExpPath = path.join(REPO_ROOT, 'frontend', 'src', 'data', 'commonTheoryExplanations.json');
  if (fs.existsSync(commonExpPath)) {
    try {
      const cExpJson = JSON.parse(fs.readFileSync(commonExpPath, 'utf8')) as {
        items?: Array<Record<string, any>>;
      };
      for (const it of cExpJson.items || []) {
        if (!it.questionId) continue;
        expByKey.set(it.questionId, {
          conceptTag: it.conceptTag,
          examPoint: it.examPoint,
          correctAnalysis: it.correctAnalysis,
          distractorAnalysis: Array.isArray(it.distractorAnalysis) ? it.distractorAnalysis : [],
          practicalApplication: it.practicalApplication,
          memoryTip: it.memoryTip,
          relatedConcepts: Array.isArray(it.relatedConcepts) ? it.relatedConcepts : [],
        });
      }
    } catch {
      // ignore optional enrichment error
    }
  }

  // 3. Official 17300 605 bank
  const officialBankPath = path.join(REPO_ROOT, 'frontend', 'src', 'data', 'officialTheoryQuestionBank.json');
  if (fs.existsSync(officialBankPath)) {
    try {
      const ob = JSON.parse(fs.readFileSync(officialBankPath, 'utf8')) as {
        questions?: Array<Record<string, any>>;
      };
      for (const q of ob.questions || []) {
        map.set(q.id, {
          questionKey: q.id,
          questionId: null,
          subjectCode: '17300',
          subjectName: q.sectionName || '17300 網頁設計丙級',
          officialSection: String(q.officialSection || '01').padStart(2, '0'),
          officialNumber: Number(q.questionNumber),
          questionText: String(q.question || ''),
          options: q.options || { A: '', B: '', C: '', D: '' },
          correctAnswer: String(q.correctAnswer || ''),
          sourceDoc: '173003A17.pdf',
          pdfPage: typeof q.officialPage === 'number' ? q.officialPage : null,
          explanation: expByKey.get(q.id) || null,
        });
      }
    } catch {
      // ignore fallback read issue
    }
  }

  // 4. Common 519 bank (90006, 90007, 90008, 90009, 90011)
  const commonBankPath = path.join(REPO_ROOT, 'frontend', 'src', 'data', 'commonTheoryQuestionBank.json');
  if (fs.existsSync(commonBankPath)) {
    try {
      const cb = JSON.parse(fs.readFileSync(commonBankPath, 'utf8')) as {
        questions?: Array<Record<string, any>>;
      };
      for (const q of cb.questions || []) {
        map.set(q.id, {
          questionKey: q.id,
          questionId: null,
          subjectCode: String(q.subjectCode || ''),
          subjectName: String(q.subjectName || q.sectionName || ''),
          officialSection: String(q.officialSection || '01').padStart(2, '0'),
          officialNumber: Number(q.questionNumber),
          questionText: String(q.question || ''),
          options: q.options || { A: '', B: '', C: '', D: '' },
          correctAnswer: String(q.correctAnswer || ''),
          sourceDoc: String(q.sourceDoc || ''),
          pdfPage: typeof q.pdfPage === 'number' ? q.pdfPage : null,
          explanation: expByKey.get(q.id) || null,
        });
      }
    } catch {
      // ignore fallback read issue
    }
  }

  cachedJsonQuestions = map;
  return map;
}

async function loadPdfJsLib() {
  const candidates = [
    path.join(REPO_ROOT, 'frontend', 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs'),
    path.join(REPO_ROOT, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      return await import(pathToFileURL(cand).href);
    }
  }
  return null;
}

function isAllowedSignedStorageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host.includes(PROD_SUPABASE_REF)) return false;
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
      return false;
    }
    if (env.SUPABASE_STORAGE_URL) {
      const configuredHost = new URL(env.SUPABASE_STORAGE_URL).hostname.toLowerCase();
      return host === configuredHost || host === `${configuredHost.split('.')[0]}.storage.supabase.co`;
    }
    return false;
  } catch {
    return false;
  }
}

async function inspectPdfBufferMetadata(
  buffer: Buffer,
  cacheKey?: string
): Promise<PdfMetadataInspection | null> {
  if (cacheKey && curatedPdfMetadataCache.has(cacheKey)) {
    return curatedPdfMetadataCache.get(cacheKey)!;
  }
  if (!buffer || buffer.byteLength < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return null;
  }
  try {
    const pdfjs = await loadPdfJsLib();
    if (!pdfjs) return null;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), verbosity: 0 }).promise;
    const pageCount = doc.numPages;
    let chars = 0;
    const maxScanPages = Math.min(pageCount, 5);
    for (let p = 1; p <= maxScanPages; p++) {
      const pg = await doc.getPage(p);
      const tc = await pg.getTextContent();
      chars += tc.items.map((it: any) => it.str || '').join('').trim().length;
    }
    const hasTextLayer = chars > 20;
    const isScanned = !hasTextLayer;
    const result: PdfMetadataInspection = {
      pageCount,
      hasTextLayer,
      isScanned,
      ocrStatus: isScanned ? 'NEEDS_OCR_OR_MANUAL' : 'NOT_NEEDED',
    };
    if (cacheKey) {
      curatedPdfMetadataCache.set(cacheKey, result);
    }
    return result;
  } catch {
    return null;
  }
}

async function inspectLocalCuratedPdfMetadata(asset: {
  originalRelPath?: string | null;
  storageKey?: string | null;
  sha256?: string | null;
}): Promise<PdfMetadataInspection | null> {
  const cacheKey = asset.sha256 ? asset.sha256.trim().toUpperCase() : undefined;
  if (cacheKey && curatedPdfMetadataCache.has(cacheKey)) {
    return curatedPdfMetadataCache.get(cacheKey)!;
  }

  const candidatePaths: string[] = [];
  if (asset.storageKey) {
    const bundleRoot = path.resolve(REPO_ROOT, 'tmp', 'ctk-storage-bundle');
    const bundleAbs = path.resolve(bundleRoot, asset.storageKey);
    if (bundleAbs.startsWith(bundleRoot + path.sep)) {
      candidatePaths.push(bundleAbs);
    }
  }
  if (asset.originalRelPath) {
    const origAbs = path.resolve(REPO_ROOT, asset.originalRelPath);
    if (origAbs.startsWith(REPO_ROOT + path.sep)) {
      candidatePaths.push(origAbs);
    }
  }

  for (const absPath of candidatePaths) {
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      try {
        const buf = fs.readFileSync(absPath);
        const inspected = await inspectPdfBufferMetadata(buf, cacheKey);
        if (inspected) return inspected;
      } catch {
        // continue to next candidate
      }
    }
  }
  return null;
}

async function resolvePdfBinaryForInspection(resource: {
  resourceKey: string;
  storageType: string;
  storageKey: string | null;
}): Promise<Buffer | null> {
  if (resource.storageType === 'UPLOAD_LOCAL' && resource.storageKey) {
    const abs = path.resolve(PDF_UPLOAD_STORAGE_DIR, resource.storageKey);
    if (abs.startsWith(PDF_UPLOAD_STORAGE_DIR + path.sep) && fs.existsSync(abs)) {
      return fs.readFileSync(abs);
    }
  }
  try {
    const resolved = await resourceService.resolveAssetForStream(
      resource.resourceKey,
      undefined,
      'VIEW_PDF'
    );
    if (resolved.localAbsPath && fs.existsSync(resolved.localAbsPath)) {
      return fs.readFileSync(resolved.localAbsPath);
    }
    if (resolved.signedUrl) {
      if (!isAllowedSignedStorageUrl(resolved.signedUrl)) {
        throw new ForbiddenError('禁止存取非 Staging 或 Production 儲存桶 PDF', 'PRODUCTION_STORAGE_BLOCKED');
      }
      const resp = await fetch(resolved.signedUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(15_000),
      });
      if (resp.ok) {
        const declaredLen = Number(resp.headers.get('content-length') || '0');
        if (!declaredLen || declaredLen <= MAX_USER_PDF_BYTES) {
          const arrBuf = await resp.arrayBuffer();
          const buf = Buffer.from(arrBuf);
          if (buf.byteLength > 0 && buf.byteLength <= MAX_USER_PDF_BYTES && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
            return buf;
          }
        }
      }
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    // Fallback check bundle directly
  }
  if (resource.storageKey) {
    const bundleRoot = path.resolve(REPO_ROOT, 'tmp', 'ctk-storage-bundle');
    const bundleAbs = path.resolve(bundleRoot, resource.storageKey);
    if (bundleAbs.startsWith(bundleRoot + path.sep) && fs.existsSync(bundleAbs)) {
      return fs.readFileSync(bundleAbs);
    }
  }
  return null;
}

function groupPageItemsIntoLines(
  items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }>,
  vp: { convertToViewportPoint: (x: number, y: number) => [number, number]; width: number; height: number }
): TextLineBox[] {
  const mapped: Array<{ str: string; x: number; y: number; w: number; h: number }> = [];
  for (const it of items) {
    const txt = it.str ?? '';
    if (!txt.trim() || !Array.isArray(it.transform) || it.transform.length < 6) continue;
    const rawX = it.transform[4];
    const rawY = it.transform[5];
    const fontH = Math.max(8, Math.abs(it.height || it.transform[3] || 12));
    const [vx, vyBaseline] = vp.convertToViewportPoint(rawX, rawY);
    const [vxEnd] = vp.convertToViewportPoint(rawX + (it.width || 0), rawY);
    const wNorm = Math.max(0.005, Math.abs(vxEnd - vx) / Math.max(1, vp.width));
    const hNorm = Math.max(0.01, fontH / Math.max(1, vp.height));
    const xNorm = clamp01(Math.min(vx, vxEnd) / Math.max(1, vp.width));
    const yNorm = clamp01((vyBaseline - fontH) / Math.max(1, vp.height));
    mapped.push({ str: txt, x: xNorm, y: yNorm, w: wNorm, h: hNorm });
  }

  // Sort top-to-bottom, then left-to-right
  mapped.sort((a, b) => (Math.abs(a.y - b.y) < 0.006 ? a.x - b.x : a.y - b.y));

  const lines: TextLineBox[] = [];
  for (const item of mapped) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - item.y) < 0.007) {
      const rightEdge = Math.max(last.x + last.width, item.x + item.w);
      last.x = Math.min(last.x, item.x);
      last.width = clamp01(rightEdge - last.x);
      last.height = Math.max(last.height, item.h);
      last.text = `${last.text} ${item.str}`.replace(/\s+/g, ' ').trim();
    } else {
      lines.push({
        text: item.str.trim(),
        x: item.x,
        y: item.y,
        width: item.w,
        height: item.h,
      });
    }
  }
  return lines;
}

export class PdfIntelligenceService {
  /**
   * Synchronizes all curated PDFs from ctk-resource-manifest.json into Prisma PdfResource
   * without duplicating existing rows or touching user uploads.
   */
  async ensureCuratedPdfResourcesSynced(): Promise<void> {
    const catalog = await resourceService.getCatalog(false);
    const curatedPdfs = [...catalog.officialPdfs, ...catalog.handouts];
    for (const asset of curatedPdfs) {
      const subCodeMatch = (asset.subjectCode || asset.fileName).match(
        /^(90006|90007|90008|90009|90011|17300|11900)/
      );
      const inferredSubject =
        asset.subjectCode ||
        (asset.taskNumber ? `17300-10430${asset.taskNumber}` : subCodeMatch ? subCodeMatch[1] : null);

      const domain =
        asset.category === 'HANDOUT_PDF'
          ? 'HANDOUT'
          : asset.storageKey?.startsWith('pdfs/theory/')
            ? 'THEORY'
            : 'OFFICIAL';

      const certCode = asset.fileName.startsWith('11900') ? '11900' : '17300';
      const existing = await prisma.pdfResource.findUnique({
        where: { resourceKey: asset.assetKey },
        select: { id: true, domain: true, subjectCode: true, pageCount: true },
      });
      if (existing) {
        const needsMetadataBackfill = !existing.pageCount || existing.pageCount <= 0;
        const inspected = needsMetadataBackfill ? await inspectLocalCuratedPdfMetadata(asset) : null;
        if (
          existing.domain !== domain ||
          existing.subjectCode !== inferredSubject ||
          (inspected && inspected.pageCount > 0)
        ) {
          await prisma.pdfResource.update({
            where: { id: existing.id },
            data: {
              domain,
              subjectCode: inferredSubject,
              certificationCode: certCode,
              ...(inspected && inspected.pageCount > 0
                ? {
                    pageCount: inspected.pageCount,
                    hasTextLayer: inspected.hasTextLayer,
                    isScanned: inspected.isScanned,
                    ocrStatus: inspected.ocrStatus,
                  }
                : {}),
            },
          });
        }
        continue;
      }

      const inspected = await inspectLocalCuratedPdfMetadata(asset);
      await prisma.pdfResource.create({
        data: {
          resourceKey: asset.assetKey,
          title: asset.title,
          domain,
          certificationCode: certCode,
          subjectCode: inferredSubject,
          taskNumber: asset.taskNumber ?? null,
          fileName: asset.fileName,
          mimeType: 'application/pdf',
          fileSizeBytes: asset.fileSizeBytes,
          sha256: asset.sha256 || null,
          versionNumber: 1,
          versionTag: asset.fileName.replace(/\.pdf$/i, ''),
          pageCount: inspected?.pageCount ?? 0,
          hasTextLayer: inspected?.hasTextLayer ?? false,
          isScanned: inspected?.isScanned ?? false,
          ocrStatus: inspected?.ocrStatus ?? 'NOT_NEEDED',
          visibility: 'PUBLIC',
          storageType: 'BUNDLE',
          storageKey: asset.storageKey,
          isActive: true,
        },
      });
    }
  }

  private assertCanReadResource(
    resource: { visibility: string; ownerUserId: string | null },
    actor: OwnershipActor | null
  ) {
    if (resource.visibility === 'PUBLIC') return;
    if (!actor) {
      throw new UnauthorizedError('請先登入後檢視此受保護 PDF 文件', 'UNAUTHENTICATED');
    }
    if (resource.visibility === 'AUTHENTICATED') return;
    if (resource.ownerUserId === actor.id || hasAdminOverrideRole(actor.roles)) return;
    throw new ForbiddenError('您無權檢視此私人 PDF 文件', 'FORBIDDEN_PDF_ACCESS');
  }

  async resolveResourceByIdOrKey(idOrKey: string) {
    await this.ensureCuratedPdfResourcesSynced();
    const row =
      (await prisma.pdfResource.findUnique({ where: { id: idOrKey } })) ||
      (await prisma.pdfResource.findUnique({ where: { resourceKey: idOrKey } }));
    if (!row || !row.isActive) {
      throw new NotFoundError(`找不到指定的 PDF 資源 (${idOrKey})`, 'PDF_RESOURCE_NOT_FOUND');
    }
    return row;
  }

  async listPdfResources(actor: OwnershipActor | null) {
    await this.ensureCuratedPdfResourcesSynced();
    const where: any = { isActive: true };
    if (!actor) {
      where.visibility = 'PUBLIC';
    } else if (!hasAdminOverrideRole(actor.roles)) {
      where.OR = [
        { visibility: { in: ['PUBLIC', 'AUTHENTICATED'] } },
        { ownerUserId: actor.id },
      ];
    }

    const resources = await prisma.pdfResource.findMany({
      where,
      include: {
        _count: { select: { questionLinks: true } },
      },
      orderBy: [{ domain: 'asc' }, { taskNumber: 'asc' }, { fileName: 'asc' }],
    });

    return resources.map((r) => ({
      ...r,
      linkCount: r._count.questionLinks,
      contentUrl:
        r.storageType === 'UPLOAD_LOCAL'
          ? `/api/pdfs/uploads/${encodeURIComponent(r.id)}/content`
          : `/api/resources/assets/${encodeURIComponent(r.resourceKey)}/content`,
      downloadUrl:
        r.storageType === 'UPLOAD_LOCAL'
          ? `/api/pdfs/uploads/${encodeURIComponent(r.id)}/content?download=1`
          : `/api/resources/assets/${encodeURIComponent(r.resourceKey)}/content?download=1`,
    }));
  }

  /**
   * Enriches questionKey or questionId with unified DB + JSON bank details
   */
  async resolveQuestionDetailsMap(
    refs: Array<{ questionKey: string; questionId?: string | null }>
  ): Promise<Map<string, UnifiedQuestionRecord>> {
    const out = new Map<string, UnifiedQuestionRecord>();
    const staticMap = loadStaticUnifiedQuestions();

    const dbQuestionIds = Array.from(
      new Set(refs.map((r) => r.questionId).filter((id): id is string => Boolean(id)))
    );
    const questionKeys = Array.from(new Set(refs.map((r) => r.questionKey)));

    const [dbQuestions, dbExplanations] = await Promise.all([
      dbQuestionIds.length > 0
        ? prisma.question.findMany({
            where: { id: { in: dbQuestionIds } },
            include: {
              options: { orderBy: { key: 'asc' } },
              subject: { select: { code: true, title: true } },
            },
          })
        : Promise.resolve([]),
      questionKeys.length > 0
        ? prisma.questionExplanationRecord.findMany({
            where: { questionKey: { in: questionKeys } },
          })
        : Promise.resolve([]),
    ]);

    const dbQById = new Map(dbQuestions.map((q) => [q.id, q]));
    const dbExpByKey = new Map(dbExplanations.map((e) => [e.questionKey, e]));

    for (const ref of refs) {
      const staticQ = staticMap.get(ref.questionKey);
      const dbQ = ref.questionId ? dbQById.get(ref.questionId) : undefined;
      const dbExp = dbExpByKey.get(ref.questionKey);

      if (staticQ || dbQ) {
        const opts: Record<'A' | 'B' | 'C' | 'D', string> = staticQ?.options
          ? { ...staticQ.options }
          : { A: '', B: '', C: '', D: '' };
        if (dbQ && dbQ.options.length > 0) {
          for (const o of dbQ.options) {
            const k = o.key as 'A' | 'B' | 'C' | 'D';
            if (k === 'A' || k === 'B' || k === 'C' || k === 'D') {
              opts[k] = o.text;
            }
          }
        }

        const exp = dbExp
          ? {
              conceptTag: dbExp.conceptTag,
              examPoint: dbExp.examPoint,
              correctAnalysis: dbExp.correctAnalysis,
              distractorAnalysis: Array.isArray(dbExp.distractorAnalysisJson)
                ? (dbExp.distractorAnalysisJson as Array<{ optionKey: string; reason: string }>)
                : [],
              practicalApplication: dbExp.practicalApplication,
              memoryTip: dbExp.memoryTip,
              relatedConcepts: Array.isArray(dbExp.relatedConceptsJson)
                ? (dbExp.relatedConceptsJson as string[])
                : [],
            }
          : staticQ?.explanation || null;

        out.set(ref.questionKey, {
          questionKey: ref.questionKey,
          questionId: dbQ?.id || ref.questionId || staticQ?.questionId || null,
          subjectCode: dbQ?.subject?.code || staticQ?.subjectCode || '',
          subjectName: dbQ?.subject?.title || staticQ?.subjectName || '',
          officialSection: staticQ?.officialSection || '01',
          officialNumber: dbQ?.officialNumber ?? staticQ?.officialNumber ?? 0,
          questionText: dbQ?.questionText || staticQ?.questionText || '',
          options: opts,
          correctAnswer: dbQ?.correctAnswer || staticQ?.correctAnswer || '',
          sourceDoc: staticQ?.sourceDoc || '',
          pdfPage: staticQ?.pdfPage ?? null,
          explanation: exp,
        });
      }
    }

    return out;
  }

  async getQuestionsForPdfResource(
    idOrKey: string,
    actor: OwnershipActor | null,
    filter: { page?: number; version?: number; status?: string }
  ) {
    const resource = await this.resolveResourceByIdOrKey(idOrKey);
    this.assertCanReadResource(resource, actor);

    const isPrivileged = Boolean(actor && (actor.roles.includes('TEACHER') || hasAdminOverrideRole(actor.roles)));
    const targetVersion = filter.version ?? resource.versionNumber;

    const where: any = {
      pdfResourceId: resource.id,
      pdfVersion: targetVersion,
    };
    if (filter.page) where.pageNumber = filter.page;

    if (filter.status && filter.status !== 'ALL') {
      where.verificationStatus = filter.status;
    } else if (!isPrivileged) {
      // Regular students/guests see VERIFIED & staged NEEDS_REVIEW (explicitly badged in UI) but never REJECTED
      where.verificationStatus = { in: ['VERIFIED', 'NEEDS_REVIEW'] };
    }

    const links = await prisma.pdfQuestionLink.findMany({
      where,
      orderBy: [{ pageNumber: 'asc' }, { y: 'asc' }, { x: 'asc' }],
    });

    const detailsMap = await this.resolveQuestionDetailsMap(
      links.map((l) => ({ questionKey: l.questionKey, questionId: l.questionId }))
    );

    return {
      resource: {
        id: resource.id,
        resourceKey: resource.resourceKey,
        title: resource.title,
        fileName: resource.fileName,
        domain: resource.domain,
        subjectCode: resource.subjectCode,
        taskNumber: resource.taskNumber,
        versionNumber: resource.versionNumber,
        versionTag: resource.versionTag,
        pageCount: resource.pageCount,
        hasTextLayer: resource.hasTextLayer,
        isScanned: resource.isScanned,
        ocrStatus: resource.ocrStatus,
      },
      links: links.map((l) => ({
        ...l,
        question:
          l.verificationStatus === 'VERIFIED'
            ? detailsMap.get(l.questionKey) || null
            : detailsMap.get(l.questionKey)
              ? {
                  ...detailsMap.get(l.questionKey)!,
                  // Never assert unverified answer as authoritative for students
                  unverifiedCandidateOnly: true,
                }
              : null,
      })),
    };
  }

  async getPdfLinksForQuestion(questionIdOrKey: string, actor: OwnershipActor | null) {
    await this.ensureCuratedPdfResourcesSynced();

    // Support lookup by either PostgreSQL Question.id UUID OR canonical key (e.g. q17300-01-001 / q90006-01-001)
    let resolvedKey = questionIdOrKey;
    const byId = await prisma.question.findUnique({
      where: { id: questionIdOrKey },
      select: { id: true, officialNumber: true, subject: { select: { code: true } } },
    });
    if (byId && byId.officialNumber) {
      const secMatch = byId.subject?.code?.match(/^17300-(\d{2})$/);
      if (secMatch) {
        resolvedKey = `q17300-${secMatch[1]}-${String(byId.officialNumber).padStart(3, '0')}`;
      }
    }

    const links = await prisma.pdfQuestionLink.findMany({
      where: {
        OR: [{ questionId: questionIdOrKey }, { questionKey: resolvedKey }, { questionKey: questionIdOrKey }],
        verificationStatus: { not: 'REJECTED' },
      },
      include: { pdfResource: true },
      orderBy: [{ verificationStatus: 'asc' }, { confidence: 'desc' }, { pageNumber: 'asc' }],
    });

    const visibleLinks = links.filter((l) => {
      if (!l.pdfResource?.isActive) return false;
      if (l.pdfResource.visibility === 'PUBLIC') return true;
      if (!actor) return false;
      if (l.pdfResource.visibility === 'AUTHENTICATED') return true;
      return l.pdfResource.ownerUserId === actor.id || hasAdminOverrideRole(actor.roles);
    });

    return {
      questionRef: questionIdOrKey,
      questionKey: resolvedKey,
      links: visibleLinks.map((l) => ({
        id: l.id,
        pdfResourceId: l.pdfResourceId,
        resourceKey: l.pdfResource.resourceKey,
        pdfTitle: l.pdfResource.title,
        fileName: l.pdfResource.fileName,
        pdfType: l.pdfResource.domain,
        taskNumber: l.pdfResource.taskNumber,
        subjectCode: l.pdfResource.subjectCode,
        pdfVersion: l.pdfVersion,
        versionTag: l.pdfResource.versionTag,
        pageNumber: l.pageNumber,
        x: l.x,
        y: l.y,
        width: l.width,
        height: l.height,
        coordinateSystem: l.coordinateSystem,
        linkType: l.linkType,
        matchMethod: l.matchMethod,
        confidence: l.confidence,
        verificationStatus: l.verificationStatus,
        sourceLabel: l.sourceLabel,
      })),
    };
  }

  async getPdfQuestionLinkById(id: string, actor: OwnershipActor | null) {
    const link = await prisma.pdfQuestionLink.findUnique({
      where: { id },
      include: { pdfResource: true },
    });
    if (!link) {
      throw new NotFoundError('找不到指定的 PDF 題目定位紀錄', 'PDF_QUESTION_LINK_NOT_FOUND');
    }
    this.assertCanReadResource(link.pdfResource, actor);
    const details = await this.resolveQuestionDetailsMap([
      { questionKey: link.questionKey, questionId: link.questionId },
    ]);
    return { ...link, question: details.get(link.questionKey) || null };
  }

  async createPdfQuestionLink(
    input: {
      pdfResourceId: string;
      questionId?: string | null;
      questionKey: string;
      officialNumber?: number | null;
      pageNumber: number;
      x: number;
      y: number;
      width: number;
      height: number;
      coordinateSystem?: string;
      pdfVersion?: number;
      textExcerpt?: string | null;
      linkType?: string;
      matchMethod?: string;
      confidence?: number;
      verificationStatus?: string;
      sourceLabel?: string | null;
    },
    actor: OwnershipActor,
    ipAddress?: string,
    userAgent?: string
  ) {
    const resource = await this.resolveResourceByIdOrKey(input.pdfResourceId);
    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (resource.visibility === 'PRIVATE' && resource.ownerUserId !== actor.id && !isAdmin) {
      throw new ForbiddenError('無權編輯他人私人 PDF 的題目定位', 'FORBIDDEN_PDF_LINK_EDIT');
    }

    const staticQ = loadStaticUnifiedQuestions().get(input.questionKey);
    let resolvedQuestionId = input.questionId || null;
    if (!resolvedQuestionId && staticQ) {
      const dbMatch = await prisma.question.findFirst({
        where: {
          officialNumber: staticQ.officialNumber,
          subject: { code: `17300-${staticQ.officialSection}` },
        },
        select: { id: true },
      });
      if (dbMatch) resolvedQuestionId = dbMatch.id;
    }

    const link = await prisma.pdfQuestionLink.create({
      data: {
        pdfResourceId: resource.id,
        questionId: resolvedQuestionId,
        questionKey: input.questionKey,
        officialNumber: input.officialNumber ?? staticQ?.officialNumber ?? null,
        pageNumber: input.pageNumber,
        x: clamp01(input.x),
        y: clamp01(input.y),
        width: clamp01(Math.max(0.01, input.width)),
        height: clamp01(Math.max(0.01, input.height)),
        coordinateSystem: input.coordinateSystem || 'NORMALIZED_TOP_LEFT_V1',
        pdfVersion: input.pdfVersion ?? resource.versionNumber,
        textExcerpt: input.textExcerpt ?? staticQ?.questionText?.slice(0, 180) ?? null,
        linkType: input.linkType || 'QUESTION_REGION',
        matchMethod: input.matchMethod || 'MANUAL',
        confidence: input.confidence ?? 1.0,
        verificationStatus: input.verificationStatus || 'VERIFIED',
        sourceLabel: input.sourceLabel || resource.fileName,
        createdById: actor.id,
        updatedById: actor.id,
      },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'PDF_QUESTION_LINK_CREATED',
      ipAddress: ipAddress || null,
      userAgent: userAgent?.slice(0, 200) || null,
      details: {
        linkId: link.id,
        pdfResourceId: resource.id,
        resourceKey: resource.resourceKey,
        questionKey: link.questionKey,
        pageNumber: link.pageNumber,
      },
    });

    return link;
  }

  async updatePdfQuestionLink(
    id: string,
    input: Record<string, any>,
    actor: OwnershipActor,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.pdfQuestionLink.findUnique({
      where: { id },
      include: { pdfResource: true },
    });
    if (!existing) {
      throw new NotFoundError('找不到要更新的 PDF 題目定位', 'PDF_QUESTION_LINK_NOT_FOUND');
    }
    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (existing.pdfResource.visibility === 'PRIVATE' && existing.pdfResource.ownerUserId !== actor.id && !isAdmin) {
      throw new ForbiddenError('無權修改他人私人 PDF 的題目定位', 'FORBIDDEN_PDF_LINK_EDIT');
    }

    const updated = await prisma.pdfQuestionLink.update({
      where: { id },
      data: {
        ...(input.questionId !== undefined ? { questionId: input.questionId } : {}),
        ...(input.questionKey !== undefined ? { questionKey: input.questionKey } : {}),
        ...(input.officialNumber !== undefined ? { officialNumber: input.officialNumber } : {}),
        ...(input.pageNumber !== undefined ? { pageNumber: input.pageNumber } : {}),
        ...(input.x !== undefined ? { x: clamp01(input.x) } : {}),
        ...(input.y !== undefined ? { y: clamp01(input.y) } : {}),
        ...(input.width !== undefined ? { width: clamp01(Math.max(0.01, input.width)) } : {}),
        ...(input.height !== undefined ? { height: clamp01(Math.max(0.01, input.height)) } : {}),
        ...(input.textExcerpt !== undefined ? { textExcerpt: input.textExcerpt } : {}),
        ...(input.linkType !== undefined ? { linkType: input.linkType } : {}),
        ...(input.verificationStatus !== undefined ? { verificationStatus: input.verificationStatus } : {}),
        ...(input.sourceLabel !== undefined ? { sourceLabel: input.sourceLabel } : {}),
        updatedById: actor.id,
      },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'PDF_QUESTION_LINK_UPDATED',
      ipAddress: ipAddress || null,
      userAgent: userAgent?.slice(0, 200) || null,
      details: { linkId: id, verificationStatus: updated.verificationStatus },
    });

    return updated;
  }

  async deletePdfQuestionLink(
    id: string,
    actor: OwnershipActor,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.pdfQuestionLink.findUnique({
      where: { id },
      include: { pdfResource: true },
    });
    if (!existing) {
      throw new NotFoundError('找不到要刪除的 PDF 題目定位', 'PDF_QUESTION_LINK_NOT_FOUND');
    }
    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (existing.pdfResource.visibility === 'PRIVATE' && existing.pdfResource.ownerUserId !== actor.id && !isAdmin) {
      throw new ForbiddenError('無權刪除他人私人 PDF 的題目定位', 'FORBIDDEN_PDF_LINK_DELETE');
    }

    await prisma.pdfQuestionLink.delete({ where: { id } });

    await logAuditEvent({
      userId: actor.id,
      action: 'PDF_QUESTION_LINK_DELETED',
      ipAddress: ipAddress || null,
      userAgent: userAgent?.slice(0, 200) || null,
      details: { linkId: id, pdfResourceId: existing.pdfResourceId, questionKey: existing.questionKey },
    });

    return { deletedId: id, deleted: true };
  }

  /**
   * Deterministic PDF.js TextLayer detector:
   * - Extracts text coordinates from each page of a PDF
   * - Never fabricates answers or marks unconfirmed matches VERIFIED automatically
   * - Detects scanned PDFs cleanly (hasTextLayer = false, isScanned = true, ocrStatus = NEEDS_OCR_OR_MANUAL)
   */
  async autoDetectLinksForPdfResource(
    idOrKey: string,
    actor: OwnershipActor,
    options?: { persistAsNeedsReview?: boolean; verifyDeterministicHighConfidence?: boolean }
  ) {
    const resource = await this.resolveResourceByIdOrKey(idOrKey);
    const pdfBuffer = await resolvePdfBinaryForInspection(resource);
    if (!pdfBuffer) {
      throw new NotFoundError('找不到 PDF 實體檔案，無法進行文字層掃描', 'PDF_BINARY_NOT_FOUND');
    }

    const pdfjs = await loadPdfJsLib();
    if (!pdfjs) {
      throw new BadRequestError('伺服器目前環境未提供 PDF.js 文字解析函式庫', 'PDFJS_UNAVAILABLE');
    }

    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBuffer), verbosity: 0 }).promise;
    const staticQuestions = Array.from(loadStaticUnifiedQuestions().values());

    // Infer subject scope safely from filename / metadata
    const subMatch = (resource.subjectCode || resource.fileName).match(/(17300|90006|90007|90008|90009|90011)/);
    const inferredSubject = subMatch ? subMatch[1] : null;
    const candidatePool = inferredSubject
      ? staticQuestions.filter((q) => q.subjectCode === inferredSubject)
      : staticQuestions;

    let totalChars = 0;
    let currentSection = '01';
    const candidates: AutoDetectCandidate[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const lines = groupPageItemsIntoLines(tc.items as any[], vp);
      const pageRawText = lines.map((l) => l.text).join(' ');
      totalChars += pageRawText.trim().length;

      // Collect section & question anchor blocks per page
      const qBlocks: Array<{
        section: string;
        num: number;
        startY: number;
        endY: number;
        x: number;
        maxX: number;
        lines: string[];
      }> = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const secMatch = line.text.match(/工作項目\s*(\d{2})/);
        if (secMatch) {
          currentSection = secMatch[1];
        }

        const qMatch = line.text.match(/^(\d{1,3})\s*\.\s*\([1-4]\)\s*(.*)$/);
        if (qMatch) {
          const num = Number(qMatch[1]);
          const qText = qMatch[2] || '';
          // Close previous block bottom boundary
          if (qBlocks.length > 0) {
            const prev = qBlocks[qBlocks.length - 1];
            prev.endY = Math.max(prev.startY + 0.03, Math.min(0.96, line.y - 0.004));
          }
          qBlocks.push({
            section: currentSection,
            num,
            startY: clamp01(line.y - 0.003),
            endY: clamp01(Math.min(0.96, line.y + 0.065)),
            x: clamp01(Math.max(0.03, line.x - 0.01)),
            maxX: clamp01(Math.min(0.95, Math.max(line.x + line.width, 0.88))),
            lines: [qText],
          });
        } else if (qBlocks.length > 0 && qBlocks[qBlocks.length - 1].lines.length < 4) {
          // Stop appending if line looks like footer page number
          if (!/^第\s*\d+\s*頁/.test(line.text) && !/^\d+\s*$/.test(line.text)) {
            const cur = qBlocks[qBlocks.length - 1];
            cur.lines.push(line.text);
            cur.endY = clamp01(Math.min(0.96, Math.max(cur.endY, line.y + line.height + 0.004)));
            cur.maxX = clamp01(Math.min(0.95, Math.max(cur.maxX, line.x + line.width)));
          }
        }
      }

      for (const blk of qBlocks) {
        const joinedBlockText = blk.lines.join(' ').replace(/\s+/g, ' ').trim();
        const scopedPool = candidatePool.filter(
          (q) =>
            q.officialNumber === blk.num &&
            (inferredSubject !== '17300' || q.officialSection === blk.section)
        );
        if (scopedPool.length === 0) continue;

        let bestQ: UnifiedQuestionRecord | null = null;
        let bestScore = 0;
        for (const cand of scopedPool) {
          const score = diceSimilarity(joinedBlockText, cand.questionText);
          if (score > bestScore) {
            bestScore = score;
            bestQ = cand;
          }
        }
        if (!bestQ || bestScore < 0.45) {
          // Low-confidence matches must NOT auto-attach misleading answers
          continue;
        }

        const isDeterministicVerified =
          Boolean(options?.verifyDeterministicHighConfidence) &&
          bestScore >= 0.85 &&
          (bestQ.pdfPage === null || bestQ.pdfPage === pageNum);

        candidates.push({
          questionKey: bestQ.questionKey,
          questionId: null,
          officialNumber: blk.num,
          pageNumber: pageNum,
          x: blk.x,
          y: blk.startY,
          width: clamp01(Math.max(0.25, blk.maxX - blk.x)),
          height: clamp01(Math.max(0.035, blk.endY - blk.startY)),
          textExcerpt: joinedBlockText.slice(0, 180),
          matchMethod: 'TEXT_LAYER_AUTO',
          confidence: Number(bestScore.toFixed(3)),
          verificationStatus: isDeterministicVerified ? 'VERIFIED' : 'NEEDS_REVIEW',
          sourceLabel: resource.fileName,
        });
      }
    }

    const hasTextLayer = totalChars > 20;
    const isScanned = !hasTextLayer;
    await prisma.pdfResource.update({
      where: { id: resource.id },
      data: {
        pageCount: doc.numPages,
        hasTextLayer,
        isScanned,
        ocrStatus: isScanned ? 'NEEDS_OCR_OR_MANUAL' : 'NOT_NEEDED',
      },
    });

    if (isScanned) {
      return {
        resourceId: resource.id,
        resourceKey: resource.resourceKey,
        pageCount: doc.numPages,
        hasTextLayer: false,
        isScanned: true,
        ocrStatus: 'NEEDS_OCR_OR_MANUAL',
        message: '此 PDF 為掃描影像型（無內嵌文字層）；本環境未啟用自動 OCR 推測，請教師使用手動框選工具建立精確定位。',
        detectedCount: 0,
        candidates: [],
      };
    }

    // Attach PG question UUIDs when present
    const dbQuestions = await prisma.question.findMany({
      select: { id: true, officialNumber: true, subject: { select: { code: true } } },
    });
    const pgIdByKey = new Map<string, string>();
    for (const dq of dbQuestions) {
      const m = dq.subject?.code?.match(/^17300-(\d{2})$/);
      if (m && dq.officialNumber) {
        pgIdByKey.set(`q17300-${m[1]}-${String(dq.officialNumber).padStart(3, '0')}`, dq.id);
      }
    }

    let persistedCount = 0;
    const validActorRow =
      actor.id && actor.id !== 'system-seeder'
        ? await prisma.user.findUnique({ where: { id: actor.id }, select: { id: true } })
        : null;
    const safeActorId = validActorRow?.id || null;

    if (options?.persistAsNeedsReview !== false && candidates.length > 0) {
      for (const c of candidates) {
        const pgId = pgIdByKey.get(c.questionKey) || null;
        c.questionId = pgId;
        const existing = await prisma.pdfQuestionLink.findFirst({
          where: {
            pdfResourceId: resource.id,
            questionKey: c.questionKey,
            pageNumber: c.pageNumber,
            pdfVersion: resource.versionNumber,
          },
        });
        if (!existing) {
          await prisma.pdfQuestionLink.create({
            data: {
              pdfResourceId: resource.id,
              questionId: pgId,
              questionKey: c.questionKey,
              officialNumber: c.officialNumber,
              pageNumber: c.pageNumber,
              x: c.x,
              y: c.y,
              width: c.width,
              height: c.height,
              coordinateSystem: 'NORMALIZED_TOP_LEFT_V1',
              pdfVersion: resource.versionNumber,
              textExcerpt: c.textExcerpt,
              linkType: 'QUESTION_REGION',
              matchMethod: 'TEXT_LAYER_AUTO',
              confidence: c.confidence,
              verificationStatus: c.verificationStatus,
              sourceLabel: c.sourceLabel,
              createdById: safeActorId,
              updatedById: safeActorId,
            },
          });
          persistedCount++;
        }
      }
    }

    return {
      resourceId: resource.id,
      resourceKey: resource.resourceKey,
      pageCount: doc.numPages,
      hasTextLayer: true,
      isScanned: false,
      ocrStatus: 'NOT_NEEDED',
      detectedCount: candidates.length,
      persistedCount,
      candidates,
    };
  }

  async batchConfirmLinks(
    idOrKey: string,
    linkIds: string[],
    action: 'VERIFY' | 'REJECT' | 'NEEDS_REVIEW',
    actor: OwnershipActor
  ) {
    const resource = await this.resolveResourceByIdOrKey(idOrKey);
    const nextStatus = action === 'VERIFY' ? 'VERIFIED' : action === 'REJECT' ? 'REJECTED' : 'NEEDS_REVIEW';
    const result = await prisma.pdfQuestionLink.updateMany({
      where: {
        id: { in: linkIds },
        pdfResourceId: resource.id,
      },
      data: {
        verificationStatus: nextStatus,
        updatedById: actor.id,
      },
    });
    await logAuditEvent({
      userId: actor.id,
      action: 'PDF_QUESTION_LINKS_BATCH_REVIEWED',
      details: { pdfResourceId: resource.id, action, updatedCount: result.count },
    });
    return { updatedCount: result.count, status: nextStatus };
  }

  /**
   * Version governance: increments PDF version and clones previous links as NEEDS_REVIEW
   * for the new version while keeping previous version records intact (never blindly marks shifted boxes VERIFIED).
   */
  async bumpPdfVersion(
    idOrKey: string,
    input: { versionTag?: string; notes?: string },
    actor: OwnershipActor
  ) {
    const resource = await this.resolveResourceByIdOrKey(idOrKey);
    const prevVersion = resource.versionNumber;
    const nextVersion = prevVersion + 1;

    const updated = await prisma.$transaction(async (tx) => {
      const nextRes = await tx.pdfResource.update({
        where: { id: resource.id },
        data: {
          versionNumber: nextVersion,
          versionTag: input.versionTag || `v${nextVersion}`,
        },
      });

      const oldLinks = await tx.pdfQuestionLink.findMany({
        where: { pdfResourceId: resource.id, pdfVersion: prevVersion, verificationStatus: { not: 'REJECTED' } },
      });

      for (const oldLink of oldLinks) {
        await tx.pdfQuestionLink.create({
          data: {
            pdfResourceId: resource.id,
            questionId: oldLink.questionId,
            questionKey: oldLink.questionKey,
            officialNumber: oldLink.officialNumber,
            pageNumber: oldLink.pageNumber,
            x: oldLink.x,
            y: oldLink.y,
            width: oldLink.width,
            height: oldLink.height,
            coordinateSystem: oldLink.coordinateSystem,
            pdfVersion: nextVersion,
            textExcerpt: oldLink.textExcerpt,
            linkType: oldLink.linkType,
            matchMethod: oldLink.matchMethod,
            confidence: Math.min(0.75, oldLink.confidence),
            verificationStatus: 'NEEDS_REVIEW',
            sourceLabel: nextRes.versionTag,
            createdById: actor.id,
            updatedById: actor.id,
          },
        });
      }
      return { resource: nextRes, migratedLinksForReviewCount: oldLinks.length };
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'PDF_RESOURCE_VERSION_BUMPED',
      details: {
        pdfResourceId: resource.id,
        previousVersion: prevVersion,
        newVersion: nextVersion,
        notes: input.notes || null,
      },
    });

    return updated;
  }

  searchQuestionsForLinking(query: { q?: string; subjectCode?: string; limit: number }) {
    const all = Array.from(loadStaticUnifiedQuestions().values());
    const qLower = (query.q || '').trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (query.subjectCode && query.subjectCode !== 'ALL' && item.subjectCode !== query.subjectCode) {
        return false;
      }
      if (!qLower) return true;
      return (
        item.questionKey.toLowerCase().includes(qLower) ||
        String(item.officialNumber).includes(qLower) ||
        item.questionText.toLowerCase().includes(qLower)
      );
    });
    return filtered.slice(0, query.limit);
  }

  // Bookmarks & Reading Progress (User isolated)
  async listBookmarks(userId: string) {
    return prisma.pdfBookmark.findMany({
      where: { userId },
      orderBy: [{ assetKey: 'asc' }, { pageNumber: 'asc' }],
    });
  }

  async upsertBookmark(userId: string, input: { assetKey: string; pageNumber: number; label?: string | null }) {
    const res = await prisma.pdfResource.findUnique({ where: { resourceKey: input.assetKey }, select: { id: true } });
    return prisma.pdfBookmark.upsert({
      where: {
        userId_assetKey_pageNumber: { userId, assetKey: input.assetKey, pageNumber: input.pageNumber },
      },
      update: { label: input.label ?? null, pdfResourceId: res?.id ?? null },
      create: {
        userId,
        pdfResourceId: res?.id ?? null,
        assetKey: input.assetKey,
        pageNumber: input.pageNumber,
        label: input.label ?? null,
      },
    });
  }

  async deleteBookmark(userId: string, assetKey: string, pageNumber: number) {
    const del = await prisma.pdfBookmark.deleteMany({
      where: { userId, assetKey, pageNumber },
    });
    return { deletedCount: del.count };
  }

  async listReadingProgress(userId: string) {
    return prisma.pdfReadingProgress.findMany({
      where: { userId },
      orderBy: { lastOpenedAt: 'desc' },
    });
  }

  async upsertReadingProgress(
    userId: string,
    input: { assetKey: string; lastPage: number; totalPages: number; zoomScale: number; fitMode: string }
  ) {
    const res = await prisma.pdfResource.findUnique({ where: { resourceKey: input.assetKey }, select: { id: true } });
    return prisma.pdfReadingProgress.upsert({
      where: { userId_assetKey: { userId, assetKey: input.assetKey } },
      update: {
        pdfResourceId: res?.id ?? null,
        lastPage: input.lastPage,
        totalPages: input.totalPages,
        zoomScale: input.zoomScale,
        fitMode: input.fitMode,
        lastOpenedAt: new Date(),
      },
      create: {
        userId,
        pdfResourceId: res?.id ?? null,
        assetKey: input.assetKey,
        lastPage: input.lastPage,
        totalPages: input.totalPages,
        zoomScale: input.zoomScale,
        fitMode: input.fitMode,
        lastOpenedAt: new Date(),
      },
    });
  }

  // Private User / Teacher / Admin PDF Uploads
  async uploadUserPdf(
    buffer: Buffer,
    rawFileName: string,
    meta: { title?: string; domain: string; visibility: string; subjectCode?: string; taskNumber?: number },
    actor: OwnershipActor,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (!buffer || buffer.byteLength <= 0 || buffer.byteLength > MAX_USER_PDF_BYTES) {
      throw new BadRequestError('PDF 檔案大小必須介於 1 byte 至 25 MB 之間', 'INVALID_PDF_SIZE');
    }
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new BadRequestError('無效的 PDF 檔案檔頭（僅接受真實 %PDF- 文件）', 'INVALID_PDF_MAGIC_BYTES');
    }

    const baseName = path.basename(rawFileName || 'document.pdf').replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, '_');
    const safeName = baseName.toLowerCase().endsWith('.pdf') ? baseName : `${baseName}.pdf`;
    const isPrivileged = actor.roles.includes('TEACHER') || hasAdminOverrideRole(actor.roles);
    const effectiveVisibility =
      meta.visibility === 'PUBLIC' && !isPrivileged ? 'PRIVATE' : meta.visibility;

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();
    const id = crypto.randomUUID();
    const resourceKey = `user-pdf-${id}`;
    const userDir = path.join(PDF_UPLOAD_STORAGE_DIR, actor.id);
    await fsp.mkdir(userDir, { recursive: true });
    const relStoragePath = `${actor.id}/${id}.pdf`;
    const absStoragePath = path.resolve(PDF_UPLOAD_STORAGE_DIR, relStoragePath);
    if (!absStoragePath.startsWith(PDF_UPLOAD_STORAGE_DIR + path.sep)) {
      throw new BadRequestError('不合法的儲存路徑', 'INVALID_STORAGE_PATH');
    }
    await fsp.writeFile(absStoragePath, buffer);

    // Inspect page count & text layer immediately if PDF.js available
    let pageCount = 0;
    let hasTextLayer = false;
    let isScanned = false;
    let ocrStatus = 'NOT_NEEDED';
    try {
      const pdfjs = await loadPdfJsLib();
      if (pdfjs) {
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), verbosity: 0 }).promise;
        pageCount = doc.numPages;
        let chars = 0;
        const maxScanPages = Math.min(doc.numPages, 5);
        for (let p = 1; p <= maxScanPages; p++) {
          const pg = await doc.getPage(p);
          const tc = await pg.getTextContent();
          chars += tc.items.map((it: any) => it.str || '').join('').trim().length;
        }
        hasTextLayer = chars > 20;
        isScanned = !hasTextLayer;
        ocrStatus = isScanned ? 'NEEDS_OCR_OR_MANUAL' : 'NOT_NEEDED';
      }
    } catch {
      // keep zero page metadata fallback if malformed PDF minor parse issue
    }

    const created = await prisma.$transaction(async (tx) => {
      const pdfResource = await tx.pdfResource.create({
        data: {
          resourceKey,
          title: (meta.title || safeName.replace(/\.pdf$/i, '')).slice(0, 180),
          domain: meta.domain,
          subjectCode: meta.subjectCode || null,
          taskNumber: meta.taskNumber ?? null,
          fileName: safeName,
          mimeType: 'application/pdf',
          fileSizeBytes: buffer.byteLength,
          sha256,
          versionNumber: 1,
          versionTag: 'v1',
          pageCount,
          hasTextLayer,
          isScanned,
          ocrStatus,
          visibility: effectiveVisibility,
          storageType: 'UPLOAD_LOCAL',
          storageKey: relStoragePath,
          ownerUserId: actor.id,
          isActive: true,
        },
      });

      const uploadRecord = await tx.pdfUploadRecord.create({
        data: {
          userId: actor.id,
          pdfResourceId: pdfResource.id,
          assetKey: resourceKey,
          originalFileName: safeName,
          mimeType: 'application/pdf',
          fileSizeBytes: buffer.byteLength,
          sha256,
          storagePath: relStoragePath,
          visibility: effectiveVisibility,
        },
      });

      return { pdfResource, uploadRecord };
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'USER_PDF_UPLOADED',
      ipAddress: ipAddress || null,
      userAgent: userAgent?.slice(0, 200) || null,
      details: {
        pdfResourceId: created.pdfResource.id,
        fileName: safeName,
        sizeBytes: buffer.byteLength,
        visibility: effectiveVisibility,
        isScanned,
      },
    });

    return {
      ...created.uploadRecord,
      resource: created.pdfResource,
      contentUrl: `/api/pdfs/uploads/${created.pdfResource.id}/content`,
      downloadUrl: `/api/pdfs/uploads/${created.pdfResource.id}/content?download=1`,
    };
  }

  async listUserUploads(actor: OwnershipActor) {
    const isAdmin = hasAdminOverrideRole(actor.roles);
    const records = await prisma.pdfUploadRecord.findMany({
      where: {
        isDeleted: false,
        ...(isAdmin ? {} : { userId: actor.id }),
      },
      include: { pdfResource: true },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r) => ({
      ...r,
      contentUrl: `/api/pdfs/uploads/${r.pdfResourceId}/content`,
      downloadUrl: `/api/pdfs/uploads/${r.pdfResourceId}/content?download=1`,
    }));
  }

  async resolveUserPdfDownload(idOrUploadId: string, actor: OwnershipActor | null) {
    const resource = await prisma.pdfResource.findFirst({
      where: {
        OR: [{ id: idOrUploadId }, { resourceKey: idOrUploadId }],
        isActive: true,
      },
      include: { uploadRecords: { where: { isDeleted: false }, take: 1 } },
    });
    if (!resource) {
      throw new NotFoundError('找不到指定的 PDF 檔案', 'PDF_UPLOAD_NOT_FOUND');
    }
    this.assertCanReadResource(resource, actor);

    const rel = resource.storageKey;
    if (!rel || resource.storageType !== 'UPLOAD_LOCAL') {
      throw new NotFoundError('找不到此上傳 PDF 的實體儲存路徑', 'PDF_UPLOAD_PATH_MISSING');
    }
    const absPath = path.resolve(PDF_UPLOAD_STORAGE_DIR, rel);
    if (!absPath.startsWith(PDF_UPLOAD_STORAGE_DIR + path.sep) || !fs.existsSync(absPath)) {
      throw new NotFoundError('實體 PDF 檔案不存在', 'PDF_UPLOAD_FILE_MISSING');
    }
    return {
      absPath,
      fileName: resource.fileName,
      sizeBytes: fs.statSync(absPath).size,
      mimeType: 'application/pdf',
    };
  }

  async deleteUserPdf(idOrUploadId: string, actor: OwnershipActor, ipAddress?: string, userAgent?: string) {
    const record = await prisma.pdfUploadRecord.findFirst({
      where: {
        OR: [{ id: idOrUploadId }, { pdfResourceId: idOrUploadId }],
        isDeleted: false,
      },
    });
    if (!record) {
      throw new NotFoundError('找不到可刪除的 PDF 上傳紀錄', 'PDF_UPLOAD_NOT_FOUND');
    }
    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (record.userId !== actor.id && !isAdmin) {
      throw new ForbiddenError('無權刪除他人上傳的 PDF', 'FORBIDDEN_PDF_DELETE');
    }

    await prisma.$transaction([
      prisma.pdfUploadRecord.update({
        where: { id: record.id },
        data: { isDeleted: true },
      }),
      prisma.pdfResource.update({
        where: { id: record.pdfResourceId },
        data: { isActive: false },
      }),
    ]);

    const absPath = path.resolve(PDF_UPLOAD_STORAGE_DIR, record.storagePath);
    if (absPath.startsWith(PDF_UPLOAD_STORAGE_DIR + path.sep) && fs.existsSync(absPath)) {
      await fsp.unlink(absPath).catch(() => {});
    }

    await logAuditEvent({
      userId: actor.id,
      action: 'USER_PDF_DELETED',
      ipAddress: ipAddress || null,
      userAgent: userAgent?.slice(0, 200) || null,
      details: { uploadId: record.id, pdfResourceId: record.pdfResourceId },
    });

    return { deletedId: record.id, pdfResourceId: record.pdfResourceId, deleted: true };
  }
}

export const pdfIntelligenceService = new PdfIntelligenceService();
