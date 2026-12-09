/**
 * CODE TO KNOW (碼上學) - 共同科目與資訊相關職類共用工作項目題庫 Seed 管線工具
 *
 * 涵蓋官方五大共同／共用科目（共 519 題）：
 * - 90006 職業安全衛生共同科目（99 題）
 * - 90007 工作倫理與職業道德共同科目（100 題）
 * - 90008 環境保護共同科目（100 題）
 * - 90009 節能減碳共同科目（100 題）
 * - 90011 資訊相關職類共用工作項目（120 題：01～06 工作項目）
 *
 * 嚴格遵守安全規範：
 * - 決定性 UUID，支援重複執行 100% 冪等，絕不覆蓋或刪除既有 17300 題庫與使用者紀錄
 * - 支援 --dry-run / --execute / --use-database-url，並透過 validateSeedDatabaseUrl 防護 Production
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import pg from 'pg';
import { validateSeedDatabaseUrl } from '../src/config/db-validation.js';
import { loadSupabaseCaCertificate, stripSslQueryParamsForPg } from '../src/config/supabase-ca.js';
import { generateDeterministicUuid } from './seed-theory-questions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CommonOptionSchema = z.object({
  A: z.string().min(1),
  B: z.string().min(1),
  C: z.string().min(1),
  D: z.string().min(1),
});

const CommonRawQuestionSchema = z.object({
  id: z.string().min(1),
  subjectCode: z.enum(['90006', '90007', '90008', '90009', '90011']),
  subjectName: z.string().min(1),
  officialSection: z.string().min(1),
  sectionName: z.string().min(1),
  questionNumber: z.number().int().positive(),
  question: z.string().min(1),
  options: CommonOptionSchema,
  correctAnswer: z.enum(['A', 'B', 'C', 'D']),
  pdfPage: z.number().int().positive().optional(),
  sourceDoc: z.string().min(1),
  hasImageOptions: z.boolean().optional(),
  hasImageRef: z.boolean().optional(),
  isVerified: z.boolean().optional(),
});

const CommonSubjectMetaSchema = z.object({
  code: z.enum(['90006', '90007', '90008', '90009', '90011']),
  title: z.string().min(1),
  sourceDoc: z.string().min(1),
  version: z.string().min(1),
  count: z.number().int().nonnegative(),
});

const CommonBankSchema = z.object({
  generatedAt: z.string().optional(),
  totalQuestions: z.number().int().positive(),
  subjects: z.array(CommonSubjectMetaSchema).min(1),
  questions: z.array(CommonRawQuestionSchema).min(1),
});

export interface CommonSeedSummary {
  totalQuestions: number;
  certificationsCount: number;
  subjectsCount: number;
  optionsCount: number;
  explanationsCount: number;
  subjectCounts: Record<string, number>;
  isDryRun: boolean;
  databaseWritesExecuted: number;
}

export function resolveCommonBankPaths(): { questionBankPath: string; explanationsPath?: string } {
  const candidateBankPaths = [
    path.resolve(__dirname, '../data/common-theory-question-bank.json'),
    path.resolve(__dirname, '../../frontend/src/data/commonTheoryQuestionBank.json'),
  ];
  const questionBankPath = candidateBankPaths.find((p) => fs.existsSync(p));
  if (!questionBankPath) {
    throw new Error('[COMMON SEED ERROR] Cannot find common-theory-question-bank.json or frontend commonTheoryQuestionBank.json');
  }

  const candidateExpPaths = [
    path.resolve(__dirname, '../data/common-theory-explanations.json'),
    path.resolve(__dirname, '../../frontend/src/data/commonTheoryExplanations.json'),
  ];
  const explanationsPath = candidateExpPaths.find((p) => fs.existsSync(p));
  return { questionBankPath, explanationsPath };
}

export function loadAndValidateCommonQuestionBank(customBankPath?: string) {
  const resolved = resolveCommonBankPaths();
  const bankPath = customBankPath || resolved.questionBankPath;
  const raw = JSON.parse(fs.readFileSync(bankPath, 'utf8'));
  const parsed = CommonBankSchema.parse(raw);

  const deepExpById = new Map<string, any>();
  if (resolved.explanationsPath && fs.existsSync(resolved.explanationsPath)) {
    const expRaw = JSON.parse(fs.readFileSync(resolved.explanationsPath, 'utf8')) as { items?: any[] };
    for (const item of expRaw.items || []) {
      if (item?.questionId) {
        deepExpById.set(item.questionId, item);
      }
    }
  }

  const certMap = new Map<
    string,
    { id: string; code: string; name: string; level: string; category: string; officialVersion: string; status: string }
  >();
  for (const s of parsed.subjects) {
    certMap.set(s.code, {
      id: generateDeterministicUuid(`CERTIFICATION_${s.code}`),
      code: s.code,
      name: s.title,
      level: 'COMMON',
      category: 'COMMON_SUBJECT',
      officialVersion: `${s.version} (${s.sourceDoc})`,
      status: 'ACTIVE',
    });
  }

  const subjectMap = new Map<
    string,
    { id: string; certificationId: string; code: string; title: string; displayOrder: number }
  >();
  let subjectOrderCounter = 1;

  for (const q of parsed.questions) {
    const secCode = q.officialSection.padStart(2, '0');
    const subCode = `${q.subjectCode}-${secCode}`;
    if (!subjectMap.has(subCode)) {
      const cert = certMap.get(q.subjectCode);
      if (!cert) {
        throw new Error(`[COMMON SEED ERROR] Missing Certification metadata for subjectCode ${q.subjectCode}`);
      }
      subjectMap.set(subCode, {
        id: generateDeterministicUuid(`SUBJECT_${subCode}`),
        certificationId: cert.id,
        code: subCode,
        title: q.subjectCode === '90011'
          ? `工作項目 ${secCode}：${q.sectionName}`
          : `${q.subjectCode} ${q.sectionName}`,
        displayOrder: q.subjectCode === '90011' ? Number(secCode) || subjectOrderCounter++ : subjectOrderCounter++,
      });
    }
  }

  const subjectCounts: Record<string, number> = {};
  const mappedPayloads = parsed.questions.map((q) => {
    const secCode = q.officialSection.padStart(2, '0');
    const subCode = `${q.subjectCode}-${secCode}`;
    const subject = subjectMap.get(subCode)!;
    const cert = certMap.get(q.subjectCode)!;
    subjectCounts[q.subjectCode] = (subjectCounts[q.subjectCode] || 0) + 1;

    const deepExp = deepExpById.get(q.id) || null;
    const expStatus =
      q.hasImageRef || q.hasImageOptions || q.isVerified === false
        ? 'NEEDS_REVIEW'
        : deepExp?.status || 'VERIFIED';

    const formattedExplanation = deepExp
      ? [
          `正確答案：(${q.correctAnswer}) ${q.options[q.correctAnswer]}`,
          `核心觀念：${deepExp.conceptTag || q.sectionName}`,
          `考點說明：${deepExp.examPoint || `${q.subjectName} — ${q.sectionName}`}`,
          `解題說明：${deepExp.correctAnalysis || ''}`,
          Array.isArray(deepExp.distractorAnalysis) && deepExp.distractorAnalysis.length > 0
            ? `其他選項說明：${deepExp.distractorAnalysis
                .map((d: any) => `(${d.key}) ${d.text}：${d.reason}`)
                .join('；')}`
            : '',
          deepExp.memoryTip ? `複習重點：${deepExp.memoryTip}` : '',
          `官方來源：${deepExp.officialSource || `${q.sourceDoc} 第 ${q.pdfPage ?? 1} 頁 #${q.questionNumber}`}`,
        ]
          .filter(Boolean)
          .join('\n')
      : `${q.subjectName}（${q.sourceDoc} 第 ${q.pdfPage ?? 1} 頁 #${q.questionNumber}）標準答案 (${q.correctAnswer}) ${q.options[q.correctAnswer]}`;

    const questionId = generateDeterministicUuid(`QUESTION_COMMON_${q.id}`);
    const optionKeys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

    return {
      questionKey: q.id,
      question: {
        id: questionId,
        subjectId: subject.id,
        officialNumber: q.questionNumber,
        questionText: q.question,
        codeSnippet: null as string | null,
        questionType: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        correctAnswer: q.correctAnswer,
        explanation: formattedExplanation,
        chapter: subject.title,
        categoryTag: deepExp?.conceptTag || q.sectionName,
        explanationStatus: expStatus,
        sourceName: `勞動部技能檢定中心 ${q.subjectName} (${q.sourceDoc})`,
        sourceVersion: cert.officialVersion,
        status: 'ACTIVE',
      },
      deepExplanation: deepExp,
      officialSection: secCode,
      officialPage: q.pdfPage ?? 1,
      sourceDoc: q.sourceDoc,
      options: optionKeys.map((k, idx) => ({
        id: generateDeterministicUuid(`OPTION_COMMON_${q.id}_${k}`),
        questionId,
        key: k,
        text: q.options[k],
        displayOrder: idx + 1,
      })),
    };
  });

  return {
    parsed,
    certifications: Array.from(certMap.values()),
    subjects: Array.from(subjectMap.values()),
    mappedPayloads,
    subjectCounts,
  };
}

export async function runCommonSeedPipeline(options: {
  jsonPath?: string;
  dryRun?: boolean;
  useDatabaseUrl?: boolean;
} = {}): Promise<CommonSeedSummary> {
  const isDryRun = options.dryRun ?? true;
  const useDatabaseUrl = options.useDatabaseUrl ?? process.env.SEED_USE_DATABASE_URL === 'true';
  const { certifications, subjects, mappedPayloads, subjectCounts } = loadAndValidateCommonQuestionBank(options.jsonPath);

  const totalOptions = mappedPayloads.reduce((acc, p) => acc + p.options.length, 0);
  const totalExps = mappedPayloads.filter((p) => Boolean(p.deepExplanation)).length;

  console.log('=============================================================================');
  console.log('  CODE TO KNOW (碼上學) - 共同／共用科目 519 題庫 Seed 管線');
  console.log(`  執行模式：${isDryRun ? 'DRY-RUN (0 writes)' : 'EXECUTE (Upsert)'}`);
  console.log(`  科目數：${certifications.length} 科，題組單元：${subjects.length} 組，題數：${mappedPayloads.length} 題`);
  console.log('=============================================================================');

  if (isDryRun) {
    return {
      totalQuestions: mappedPayloads.length,
      certificationsCount: certifications.length,
      subjectsCount: subjects.length,
      optionsCount: totalOptions,
      explanationsCount: totalExps,
      subjectCounts,
      isDryRun: true,
      databaseWritesExecuted: 0,
    };
  }

  let client: pg.Client;
  let expectedDbName: string;

  if (useDatabaseUrl) {
    const target = validateSeedDatabaseUrl(process.env.DATABASE_URL);
    expectedDbName = target.dbName;
    const sslConfig = target.isSupabaseStaging
      ? { rejectUnauthorized: true, ca: loadSupabaseCaCertificate() }
      : target.isRenderStaging
        ? { rejectUnauthorized: true }
        : undefined;
    client = new pg.Client({
      connectionString: sslConfig ? stripSslQueryParamsForPg(target.connectionString) : target.connectionString,
      ...(sslConfig ? { ssl: sslConfig } : {}),
    });
  } else {
    throw new Error('[COMMON SEED ERROR] Execute mode requires --use-database-url with an explicit non-production DATABASE_URL.');
  }

  await client.connect();
  try {
    const checkRes = await client.query('SELECT current_database();');
    const currentDb = String(checkRes.rows[0]?.current_database || '');
    if (currentDb.toLowerCase() !== expectedDbName.toLowerCase()) {
      throw new Error(`[ISOLATION ERROR] Expected database '${expectedDbName}', got '${currentDb}'`);
    }

    await client.query('BEGIN');

    for (const cert of certifications) {
      await client.query(
        `INSERT INTO "Certification" (id, code, name, level, category, "officialVersion", status, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           level = EXCLUDED.level,
           category = EXCLUDED.category,
           "officialVersion" = EXCLUDED."officialVersion",
           "updatedAt" = NOW();`,
        [cert.id, cert.code, cert.name, cert.level, cert.category, cert.officialVersion, cert.status],
      );
    }

    // Look up actual Certification IDs in case code already existed under a prior UUID
    const certIdByCode = new Map<string, string>();
    const certRows = await client.query('SELECT id, code FROM "Certification" WHERE code = ANY($1)', [
      certifications.map((c) => c.code),
    ]);
    for (const r of certRows.rows) {
      certIdByCode.set(r.code, r.id);
    }

    const subjectIdByCode = new Map<string, string>();
    for (const sub of subjects) {
      const certCode = sub.code.split('-')[0];
      const realCertId = certIdByCode.get(certCode) || sub.certificationId;
      await client.query(
        `INSERT INTO "Subject" (id, "certificationId", code, title, "examType", "displayOrder", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, 'THEORY', $5, NOW(), NOW())
         ON CONFLICT ("certificationId", code) DO UPDATE SET
           title = EXCLUDED.title,
           "displayOrder" = EXCLUDED."displayOrder",
           "updatedAt" = NOW();`,
        [sub.id, realCertId, sub.code, sub.title, sub.displayOrder],
      );
      const subRow = await client.query(
        'SELECT id FROM "Subject" WHERE "certificationId" = $1 AND code = $2',
        [realCertId, sub.code],
      );
      subjectIdByCode.set(sub.code, subRow.rows[0].id);
    }

    let qWrites = 0;
    let optWrites = 0;
    let expWrites = 0;

    for (const item of mappedPayloads) {
      const q = item.question;
      const subCode = subjects.find((s) => s.id === q.subjectId)?.code;
      const realSubjectId = (subCode ? subjectIdByCode.get(subCode) : undefined) || q.subjectId;

      await client.query(
        `INSERT INTO "Question" (id, "subjectId", "officialNumber", "questionText", "codeSnippet", "questionType", difficulty, "correctAnswer", explanation, chapter, "categoryTag", "explanationStatus", "sourceName", "sourceVersion", status, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
         ON CONFLICT (id) DO UPDATE SET
           "subjectId" = EXCLUDED."subjectId",
           "questionText" = EXCLUDED."questionText",
           "correctAnswer" = EXCLUDED."correctAnswer",
           explanation = EXCLUDED.explanation,
           chapter = EXCLUDED.chapter,
           "categoryTag" = EXCLUDED."categoryTag",
           "explanationStatus" = EXCLUDED."explanationStatus",
           "sourceName" = EXCLUDED."sourceName",
           "sourceVersion" = EXCLUDED."sourceVersion",
           "updatedAt" = NOW();`,
        [
          q.id,
          realSubjectId,
          q.officialNumber,
          q.questionText,
          q.codeSnippet,
          q.questionType,
          q.difficulty,
          q.correctAnswer,
          q.explanation,
          q.chapter,
          q.categoryTag,
          q.explanationStatus,
          q.sourceName,
          q.sourceVersion,
          q.status,
        ],
      );
      qWrites++;

      for (const opt of item.options) {
        await client.query(
          `INSERT INTO "QuestionOption" (id, "questionId", key, text, "displayOrder")
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT ("questionId", key) DO UPDATE SET text = EXCLUDED.text, "displayOrder" = EXCLUDED."displayOrder";`,
          [opt.id, q.id, opt.key, opt.text, opt.displayOrder],
        );
        optWrites++;
      }

      if (item.deepExplanation) {
        const expId = generateDeterministicUuid(`EXP_COMMON_${item.questionKey}`);
        const d = item.deepExplanation;
        await client.query(
          `INSERT INTO "QuestionExplanationRecord"
            (id, "questionKey", "officialNumber", "officialSection", "conceptTag", "examPoint", "correctAnalysis", "distractorAnalysisJson", "practicalApplication", "memoryTip", "relatedConceptsJson", "officialSource", status, "reviewReason", source, version, "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11::jsonb, $12, $13, $14, $15, 2, NOW(), NOW())
           ON CONFLICT ("questionKey") DO UPDATE SET
            "conceptTag" = EXCLUDED."conceptTag",
            "examPoint" = EXCLUDED."examPoint",
            "correctAnalysis" = EXCLUDED."correctAnalysis",
            "distractorAnalysisJson" = EXCLUDED."distractorAnalysisJson",
            "practicalApplication" = EXCLUDED."practicalApplication",
            "memoryTip" = EXCLUDED."memoryTip",
            "relatedConceptsJson" = EXCLUDED."relatedConceptsJson",
            "officialSource" = EXCLUDED."officialSource",
            status = EXCLUDED.status,
            "reviewReason" = EXCLUDED."reviewReason",
            "updatedAt" = NOW();`,
          [
            expId,
            item.questionKey,
            d.officialNumber ?? q.officialNumber,
            d.officialSection ?? item.officialSection,
            d.conceptTag || q.categoryTag,
            d.examPoint || q.chapter,
            d.correctAnalysis || q.explanation,
            JSON.stringify(d.distractorAnalysis || []),
            d.practicalApplication || `${q.sourceName} 實務規範應用`,
            d.memoryTip || `熟記（${q.correctAnswer}）核心判斷準則`,
            JSON.stringify(d.relatedConcepts || []),
            d.officialSource || `${item.sourceDoc} 第 ${item.officialPage} 頁 #${q.officialNumber}`,
            q.explanationStatus,
            d.reviewReason ?? null,
            d.source || 'CURATED_KNOWLEDGE_BASE',
          ],
        );
        expWrites++;
      }
    }

    await client.query('COMMIT');
    console.log(`COMMIT 成功：Certification=${certifications.length}, Subject=${subjects.length}, Question=${qWrites}, Option=${optWrites}, Explanation=${expWrites}`);

    return {
      totalQuestions: qWrites,
      certificationsCount: certifications.length,
      subjectsCount: subjects.length,
      optionsCount: optWrites,
      explanationsCount: expWrites,
      subjectCounts,
      isDryRun: false,
      databaseWritesExecuted: certifications.length + subjects.length + qWrites + optWrites + expWrites,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed-common-questions.ts')) {
  const isExecute = process.argv.includes('--execute');
  const dryRun = !isExecute || process.argv.includes('--dry-run');
  const useDatabaseUrl = process.argv.includes('--use-database-url');
  runCommonSeedPipeline({ dryRun, useDatabaseUrl })
    .then((summary) => {
      console.log(JSON.stringify(summary));
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
