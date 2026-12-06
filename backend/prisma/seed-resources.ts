/**
 * CODE TO KNOW (碼上學) - CTK-RESOURCE-01 教材資源與共同科目 519 題庫冪等 Seed 工具
 *
 * 1. 從 backend/data/ctk-resource-manifest.json 匯入教材索引、音訊配對稽核與版本變更紀錄
 * 2. 從 frontend/src/data/commonTheoryQuestionBank.json 匯入共同科目 90006~90011 共 519 題
 *    （絕不重複匯入已存在的 17300 605 題）
 * 3. 全程使用確定性 UUID，支援 --dry-run（預設，0 寫入）與 --execute
 * 4. 嚴格執行 Staging DB 安全檢核，禁止連接 Production Supabase
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import pg from 'pg';
import { validateSeedDatabaseUrl } from '../src/config/db-validation.js';
import { loadSupabaseCaCertificate, stripSslQueryParamsForPg } from '../src/config/supabase-ca.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ManifestFileSchema = z.object({
  sourceScope: z.string().min(1),
  originalRelPath: z.string().min(1),
  originalFileName: z.string().min(1),
  extension: z.string(),
  mimeType: z.string().min(1),
  mimeMismatchDetected: z.boolean(),
  mimeMismatchNote: z.string().nullable().optional(),
  fileSizeBytes: z.number().int().nonnegative(),
  sha256: z.string().min(32),
  taskGroup: z.string().min(1),
  taskNumber: z.number().int().nullable().optional(),
  purpose: z.string().min(1),
  websiteTargetPage: z.string().nullable().optional(),
  needsTranscode: z.boolean(),
  publishedRelPath: z.string().nullable().optional(),
  verificationStatus: z.string().min(1),
});

const PairingSchema = z.object({
  pairingKey: z.string().min(1),
  domain: z.string().min(1),
  subjectCode: z.string().min(1),
  subjectTitle: z.string().min(1),
  taskNumber: z.number().int().nullable().optional(),
  pdfFile: z.string().nullable().optional(),
  pdfVersionTag: z.string().nullable().optional(),
  audioFile: z.string().nullable().optional(),
  publishedAudioRel: z.string().nullable().optional(),
  audioVersionTag: z.string().nullable().optional(),
  status: z.enum(['CONFIRMED', 'PROBABLE', 'UNMATCHED', 'MANUAL_REVIEW']),
  manualReviewRequired: z.boolean(),
  evidence: z.string().min(1),
  audioMeta: z
    .object({
      sourceSha256: z.string().optional(),
      publishedSha256: z.string().optional(),
      publishedDurationSec: z.number().nullable().optional(),
      sourceDurationSec: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
});

const EditionChangeSchema = z.object({
  taskNumber: z.number().int().min(1).max(5),
  filePath: z.string().min(1),
  changeCategory: z.string().min(1),
  beforeSummary: z.string().min(1),
  afterSummary: z.string().min(1),
  reason: z.string().min(1),
  specRef: z.string().nullable().optional(),
});

const StarterArchiveSchema = z.object({
  assetKey: z.string().optional(),
  title: z.string().optional(),
  taskNumber: z.number().int().optional(),
  taskCode: z.string().optional(),
  groupLabel: z.string().optional(),
  storageKey: z.string().min(1),
  bytes: z.number().int().nonnegative(),
  sha256: z.string().nullable().optional(),
  fileCount: z.number().int().nonnegative(),
});

const ResourceManifestSchema = z.object({
  generatedAt: z.string(),
  taskGroups: z.array(z.unknown()),
  audioPairings: z.array(PairingSchema),
  editionChanges: z.array(EditionChangeSchema),
  starterArchives: z.array(StarterArchiveSchema),
  files: z.array(ManifestFileSchema),
});

const CommonQuestionSchema = z.object({
  id: z.string().min(1),
  subjectCode: z.enum(['90006', '90007', '90008', '90009', '90011']),
  subjectName: z.string().min(1),
  officialSection: z.string().min(1),
  sectionName: z.string().min(1),
  questionNumber: z.number().int().positive(),
  question: z.string().min(1),
  options: z.object({
    A: z.string().min(1),
    B: z.string().min(1),
    C: z.string().min(1),
    D: z.string().min(1),
  }),
  correctAnswer: z.enum(['A', 'B', 'C', 'D']),
  pdfPage: z.number().int().positive(),
  sourceDoc: z.string().min(1),
  hasImageOptions: z.boolean().optional(),
  hasImageRef: z.boolean().optional(),
  isVerified: z.boolean().optional(),
});

const CommonBankSchema = z.object({
  generatedAt: z.string(),
  totalQuestions: z.number().int().positive(),
  subjects: z.array(
    z.object({
      code: z.enum(['90006', '90007', '90008', '90009', '90011']),
      title: z.string().min(1),
      sourceDoc: z.string().min(1),
      version: z.string().min(1),
      count: z.number().int().positive(),
    })
  ),
  questions: z.array(CommonQuestionSchema),
});

export function deterministicUuid(seed: string): string {
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function mapResourceScope(sourceScope: string, publishedRelPath?: string | null): string {
  if (publishedRelPath?.startsWith('pdfs/handouts/')) return 'PRACTICAL_HANDOUT';
  if (sourceScope === 'PRACTICAL_ANSWER') return 'PRACTICAL_REFERENCE';
  if (sourceScope === 'ARCHIVE' || sourceScope === '173003B13') {
    return publishedRelPath?.startsWith('pdfs/') ? 'OFFICIAL_EXAM_PDF' : 'PRACTICAL_STARTER';
  }
  if (sourceScope === 'ROOT_THEORY_AUDIO') return 'AUDIO_TRACK';
  if (sourceScope === 'ROOT_OFFICIAL_PDF') {
    if (publishedRelPath?.includes('119003B16')) return 'OTHER_CERT';
    if (publishedRelPath?.includes('173003B12')) return 'OFFICIAL_EXAM_PDF';
    return 'THEORY_BANK';
  }
  return 'OFFICIAL_EXAM_PDF';
}

export interface ResourceSeedSummary {
  isDryRun: boolean;
  manifestFileCount: number;
  starterArchiveCount: number;
  assetCount: number;
  pairingCount: number;
  editionChangeCount: number;
  commonSubjectCount: number;
  commonQuestionCount: number;
  commonOptionCount: number;
  validationErrors: string[];
}

export async function runResourceSeedPipeline(options?: {
  dryRun?: boolean;
  useDatabaseUrl?: boolean;
  manifestPath?: string;
  commonBankPath?: string;
}): Promise<ResourceSeedSummary> {
  const isDryRun = options?.dryRun ?? true;
  const manifestPath =
    options?.manifestPath || path.resolve(__dirname, '../data/ctk-resource-manifest.json');
  const commonBankPath =
    options?.commonBankPath ||
    path.resolve(__dirname, '../../frontend/src/data/commonTheoryQuestionBank.json');

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`[RESOURCE SEED] Manifest not found: ${manifestPath}`);
  }
  if (!fs.existsSync(commonBankPath)) {
    throw new Error(`[RESOURCE SEED] Common bank JSON not found: ${commonBankPath}`);
  }

  const manifestParsed = ResourceManifestSchema.safeParse(
    JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  );
  if (!manifestParsed.success) {
    throw new Error(
      `[RESOURCE SEED] Manifest validation failed: ${manifestParsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join('.')}:${i.message}`)
        .join('; ')}`
    );
  }

  const commonParsed = CommonBankSchema.safeParse(
    JSON.parse(fs.readFileSync(commonBankPath, 'utf8'))
  );
  if (!commonParsed.success) {
    throw new Error(
      `[RESOURCE SEED] Common bank validation failed: ${commonParsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join('.')}:${i.message}`)
        .join('; ')}`
    );
  }

  const manifest = manifestParsed.data;
  const commonBank = commonParsed.data;
  const bucketName = process.env.LEARNING_RESOURCES_BUCKET?.trim() || 'learning-resources';
  const validationErrors: string[] = [];

  // Deduplicate assets by assetKey
  const assetRecords: Array<{
    id: string;
    assetKey: string;
    scope: string;
    taskNumber: number | null;
    subjectCode: string | null;
    title: string;
    description: string | null;
    originalRelPath: string;
    originalFileName: string;
    extension: string;
    mimeType: string;
    mimeMismatchDetected: boolean;
    mimeMismatchNote: string | null;
    fileSizeBytes: number;
    sha256: string;
    storageBucket: string | null;
    storageKey: string | null;
    websiteTargetPage: string | null;
    versionTag: string | null;
    verificationStatus: string;
    isTeacherEdition: boolean;
  }> = [];

  for (const f of manifest.files) {
    const assetKey = `file:${f.originalRelPath}`;
    const subjectMatch = f.originalRelPath.match(/\b(90006|90007|90008|90009|90011|17300|11900)\b/);
    assetRecords.push({
      id: deterministicUuid(`CTK_ASSET_${assetKey}`),
      assetKey,
      scope: mapResourceScope(f.sourceScope, f.publishedRelPath),
      taskNumber: f.taskNumber ?? null,
      subjectCode: subjectMatch ? subjectMatch[1] : null,
      title: `${f.taskGroup} — ${f.originalFileName}`,
      description: f.purpose,
      originalRelPath: f.originalRelPath,
      originalFileName: f.originalFileName,
      extension: f.extension,
      mimeType: f.mimeType,
      mimeMismatchDetected: f.mimeMismatchDetected,
      mimeMismatchNote: f.mimeMismatchNote ?? null,
      fileSizeBytes: f.fileSizeBytes,
      sha256: f.sha256,
      storageBucket: f.publishedRelPath ? bucketName : null,
      storageKey: f.publishedRelPath ?? null,
      websiteTargetPage: f.websiteTargetPage ?? null,
      versionTag: null,
      verificationStatus: f.verificationStatus,
      isTeacherEdition: f.sourceScope === 'PRACTICAL_ANSWER',
    });
  }

  for (const arc of manifest.starterArchives) {
    if (!arc.taskNumber || !arc.storageKey || !arc.sha256) continue;
    const assetKey = `starter:zip:task-${arc.taskNumber}`;
    assetRecords.push({
      id: deterministicUuid(`CTK_ASSET_${assetKey}`),
      assetKey,
      scope: 'PRACTICAL_STARTER',
      taskNumber: arc.taskNumber,
      subjectCode: arc.taskCode ?? null,
      title: `${arc.groupLabel ?? `題組${arc.taskNumber}`} 官方試作素材壓縮包 (.zip)`,
      description: `整理自 173003B13/${arc.taskCode} 共 ${arc.fileCount} 個原始試作檔案`,
      originalRelPath: `173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)/素材/${arc.taskCode}`,
      originalFileName: `task-${arc.taskNumber}-${arc.taskCode}.zip`,
      extension: '.zip',
      mimeType: 'application/zip',
      mimeMismatchDetected: false,
      mimeMismatchNote: null,
      fileSizeBytes: arc.bytes,
      sha256: arc.sha256,
      storageBucket: bucketName,
      storageKey: arc.storageKey,
      websiteTargetPage: `#student/practical/resources?task=${arc.taskNumber}`,
      versionTag: '173003B13',
      verificationStatus: 'VERIFIED',
      isTeacherEdition: false,
    });
  }

  // Common theory question mapping (IDs strictly distinct from 17300)
  const commonCertId = deterministicUuid('CERTIFICATION_COMMON_SUBJECTS');
  const commonSubjectMap = new Map<string, { id: string; code: string; title: string; displayOrder: number }>();
  commonBank.subjects.forEach((s, idx) => {
    commonSubjectMap.set(s.code, {
      id: deterministicUuid(`SUBJECT_COMMON_${s.code}`),
      code: `COMMON_${s.code}`,
      title: s.title,
      displayOrder: 100 + idx,
    });
  });

  const seenQIds = new Set<string>();
  for (const q of commonBank.questions) {
    if (seenQIds.has(q.id)) {
      validationErrors.push(`Duplicate common question id: ${q.id}`);
    }
    seenQIds.add(q.id);
  }
  if (validationErrors.length > 0) {
    throw new Error(`[RESOURCE SEED] Validation errors: ${validationErrors.join('; ')}`);
  }

  const summary: ResourceSeedSummary = {
    isDryRun,
    manifestFileCount: manifest.files.length,
    starterArchiveCount: manifest.starterArchives.length,
    assetCount: assetRecords.length,
    pairingCount: manifest.audioPairings.length,
    editionChangeCount: manifest.editionChanges.length,
    commonSubjectCount: commonBank.subjects.length,
    commonQuestionCount: commonBank.questions.length,
    commonOptionCount: commonBank.questions.length * 4,
    validationErrors,
  };

  console.log('=============================================================================');
  console.log(' CODE TO KNOW (碼上學) - CTK-RESOURCE-01 資源與共同科目 Seed 摘要');
  console.log('=============================================================================');
  console.log(` 執行模式: ${isDryRun ? 'DRY-RUN (0 DB 寫入)' : 'EXECUTE'}`);
  console.log(` 資源資產: ${summary.assetCount} 筆 | 音訊配對: ${summary.pairingCount} 筆 | 修正紀錄: ${summary.editionChangeCount} 筆`);
  console.log(` 共同科目: ${summary.commonSubjectCount} 科 | 共同題庫: ${summary.commonQuestionCount} 題 (${summary.commonOptionCount} 選項)`);

  if (isDryRun) {
    console.log(' [DRY-RUN] 資料驗證完全通過，未寫入資料庫。');
    return summary;
  }

  const rawDbUrl = options?.useDatabaseUrl
    ? process.env.DATABASE_URL
    : process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  const dbCheck = validateSeedDatabaseUrl(rawDbUrl);
  const caCert = loadSupabaseCaCertificate();
  const sslConfig =
    process.env.NODE_ENV === 'production' || dbCheck.safeUrl.includes('supabase.co')
      ? caCert
        ? { ca: caCert, rejectUnauthorized: true }
        : { rejectUnauthorized: false }
      : false;

  const client = new pg.Client({
    connectionString: stripSslQueryParamsForPg(dbCheck.safeUrl),
    ssl: sslConfig,
  });

  await client.connect();
  try {
    await client.query('BEGIN');

    for (const a of assetRecords) {
      await client.query(
        `INSERT INTO "LearningResourceAsset" (
          id, "assetKey", scope, "taskNumber", "subjectCode", title, description,
          "originalRelPath", "originalFileName", extension, "mimeType",
          "mimeMismatchDetected", "mimeMismatchNote", "fileSizeBytes", sha256,
          "storageBucket", "storageKey", "websiteTargetPage", "versionTag",
          "verificationStatus", "isTeacherEdition", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3::"LearningResourceScope", $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, NOW(), NOW()
        )
        ON CONFLICT ("assetKey") DO UPDATE SET
          scope = EXCLUDED.scope,
          "taskNumber" = EXCLUDED."taskNumber",
          "subjectCode" = EXCLUDED."subjectCode",
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          "mimeType" = EXCLUDED."mimeType",
          "mimeMismatchDetected" = EXCLUDED."mimeMismatchDetected",
          "mimeMismatchNote" = EXCLUDED."mimeMismatchNote",
          "fileSizeBytes" = EXCLUDED."fileSizeBytes",
          sha256 = EXCLUDED.sha256,
          "storageBucket" = EXCLUDED."storageBucket",
          "storageKey" = EXCLUDED."storageKey",
          "websiteTargetPage" = EXCLUDED."websiteTargetPage",
          "verificationStatus" = EXCLUDED."verificationStatus",
          "updatedAt" = NOW();`,
        [
          a.id,
          a.assetKey,
          a.scope,
          a.taskNumber,
          a.subjectCode,
          a.title,
          a.description,
          a.originalRelPath,
          a.originalFileName,
          a.extension,
          a.mimeType,
          a.mimeMismatchDetected,
          a.mimeMismatchNote,
          a.fileSizeBytes,
          a.sha256,
          a.storageBucket,
          a.storageKey,
          a.websiteTargetPage,
          a.versionTag,
          a.verificationStatus,
          a.isTeacherEdition,
        ]
      );
    }

    for (const p of manifest.audioPairings) {
      const pairingId = deterministicUuid(`CTK_PAIRING_${p.pairingKey}`);
      const dur = p.audioMeta?.publishedDurationSec ?? p.audioMeta?.sourceDurationSec ?? null;
      await client.query(
        `INSERT INTO "ResourceAudioPairing" (
          id, "pairingKey", domain, "subjectCode", "subjectTitle", "taskNumber",
          "pdfFile", "pdfVersionTag", "audioFile", "publishedAudioRel", "audioVersionTag",
          status, "manualReviewRequired", evidence, "audioDurationSec", "sourceSha256",
          "publishedSha256", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12::"ResourcePairingStatus", $13, $14, $15, $16, $17, NOW(), NOW()
        )
        ON CONFLICT ("pairingKey") DO UPDATE SET
          "publishedAudioRel" = EXCLUDED."publishedAudioRel",
          "audioDurationSec" = EXCLUDED."audioDurationSec",
          "sourceSha256" = EXCLUDED."sourceSha256",
          "publishedSha256" = EXCLUDED."publishedSha256",
          evidence = EXCLUDED.evidence,
          "updatedAt" = NOW();`,
        [
          pairingId,
          p.pairingKey,
          p.domain,
          p.subjectCode,
          p.subjectTitle,
          p.taskNumber ?? null,
          p.pdfFile ?? null,
          p.pdfVersionTag ?? null,
          p.audioFile ?? null,
          p.publishedAudioRel ?? null,
          p.audioVersionTag ?? null,
          p.status,
          p.manualReviewRequired,
          p.evidence,
          dur,
          p.audioMeta?.sourceSha256 ?? null,
          p.audioMeta?.publishedSha256 ?? null,
        ]
      );
    }

    for (const c of manifest.editionChanges) {
      const changeKey = `task-${c.taskNumber}:${c.filePath}`;
      await client.query(
        `INSERT INTO "PracticalEditionChange" (
          id, "changeKey", "taskNumber", "filePath", "changeCategory",
          "beforeSummary", "afterSummary", reason, "specRef", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW()
        )
        ON CONFLICT ("changeKey") DO UPDATE SET
          "changeCategory" = EXCLUDED."changeCategory",
          "beforeSummary" = EXCLUDED."beforeSummary",
          "afterSummary" = EXCLUDED."afterSummary",
          reason = EXCLUDED.reason,
          "specRef" = EXCLUDED."specRef",
          "updatedAt" = NOW();`,
        [
          deterministicUuid(`CTK_CHANGE_${changeKey}`),
          changeKey,
          c.taskNumber,
          c.filePath,
          c.changeCategory,
          c.beforeSummary,
          c.afterSummary,
          c.reason,
          c.specRef ?? null,
        ]
      );
    }

    // Seed Common Theory Certification + 5 Subjects + 519 Questions (never duplicate 17300)
    await client.query(
      `INSERT INTO "Certification" (id, code, name, level, category, "officialVersion", status, "createdAt", "updatedAt")
       VALUES ($1, 'COMMON-90006-90011', '技術士技能檢定共同科目官方題庫', 'ALL_LEVELS', 'COMMON_SUBJECTS', 'V115 共同科目與資訊共用題庫 (519題)', 'ACTIVE', NOW(), NOW())
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, "officialVersion" = EXCLUDED."officialVersion", "updatedAt" = NOW();`,
      [commonCertId]
    );

    for (const sub of commonSubjectMap.values()) {
      await client.query(
        `INSERT INTO "Subject" (id, "certificationId", code, title, "examType", "displayOrder", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, 'THEORY', $5, NOW(), NOW())
         ON CONFLICT ("certificationId", code) DO UPDATE SET title = EXCLUDED.title, "displayOrder" = EXCLUDED."displayOrder", "updatedAt" = NOW();`,
        [sub.id, commonCertId, sub.code, sub.title, sub.displayOrder]
      );
    }

    for (const q of commonBank.questions) {
      const sub = commonSubjectMap.get(q.subjectCode)!;
      const qId = deterministicUuid(`QUESTION_COMMON_${q.id}`);
      const explanationNote = [
        `出處：${q.sourceDoc} 第 ${q.pdfPage} 頁（官方題號 #${q.questionNumber}）`,
        q.hasImageOptions ? '提醒：此題選項於官方 PDF 含圖形排版，建議搭配原 PDF 檢視。' : '',
        q.hasImageRef ? '提醒：此題題幹參考官方 PDF 圖例。' : '',
      ]
        .filter(Boolean)
        .join('；');

      await client.query(
        `INSERT INTO "Question" (id, "subjectId", "officialNumber", "questionText", "codeSnippet", "questionType", difficulty, "correctAnswer", explanation, "sourceName", "sourceVersion", status, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, NULL, 'SINGLE_CHOICE', 'MEDIUM', $5, $6, $7, $8, 'ACTIVE', NOW(), NOW())
         ON CONFLICT (id) DO UPDATE SET "questionText" = EXCLUDED."questionText", explanation = EXCLUDED.explanation, "updatedAt" = NOW();`,
        [
          qId,
          sub.id,
          q.questionNumber,
          q.question,
          q.correctAnswer,
          explanationNote,
          `勞動部技能檢定共同科目 ${q.sourceDoc} (p.${q.pdfPage})`,
          q.sourceDoc,
        ]
      );

      const keys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        await client.query(
          `INSERT INTO "QuestionOption" (id, "questionId", key, text, "displayOrder")
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT ("questionId", key) DO UPDATE SET text = EXCLUDED.text;`,
          [deterministicUuid(`OPTION_COMMON_${q.id}_${key}`), qId, key, q.options[key], i + 1]
        );
      }
    }

    await client.query('COMMIT');
    console.log(' [EXECUTE] CTK-RESOURCE-01 DB Seed 交易提交成功。');
    return summary;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed-resources.ts')) {
  const isExecute = process.argv.includes('--execute');
  const dryRun = !isExecute || process.argv.includes('--dry-run');
  const useDatabaseUrl = process.argv.includes('--use-database-url');
  runResourceSeedPipeline({ dryRun, useDatabaseUrl })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
