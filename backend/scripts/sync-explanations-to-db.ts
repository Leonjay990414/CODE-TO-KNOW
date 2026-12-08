/**
 * Local PostgreSQL 605 Theory Explanation Synchronizer
 * Strictly targets localhost / 127.0.0.1 databases (NEVER Staging / Production).
 * Updates Question.explanation, chapter, categoryTag, explanationStatus
 * AND upserts all 605 QuestionExplanationRecord rows idempotently.
 */
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../src/config/database.js';
import {
  generateDeterministicUuid,
  loadAndValidateQuestionBank,
} from '../prisma/seed-theory-questions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const dbUrl = process.env.DATABASE_URL || '';
  let parsedHost = '';
  try {
    parsedHost = new URL(dbUrl).hostname;
  } catch {
    throw new Error('DATABASE_URL is missing or invalid.');
  }

  if (!['localhost', '127.0.0.1', '::1'].includes(parsedHost)) {
    throw new Error(`[SAFETY ABORT] sync-explanations-to-db only runs against local PG (${parsedHost} rejected).`);
  }

  const jsonPath = path.resolve(__dirname, '../../frontend/src/data/officialTheoryQuestionBank.json');
  const { mappedPayloads } = loadAndValidateQuestionBank(jsonPath);

  let updatedQuestions = 0;
  let upsertedExplanations = 0;

  await prisma.$transaction(async (tx) => {
    for (const item of mappedPayloads) {
      const q = item.question;
      await tx.question.updateMany({
        where: {
          subjectId: q.subjectId,
          officialNumber: q.officialNumber,
        },
        data: {
          explanation: q.explanation,
          chapter: q.chapter,
          categoryTag: q.categoryTag,
          explanationStatus: q.explanationStatus,
        },
      });
      updatedQuestions++;

      if (item.deepExplanation) {
        const d = item.deepExplanation;
        await tx.questionExplanationRecord.upsert({
          where: { questionKey: item.questionKey },
          update: {
            officialNumber: d.officialNumber ?? q.officialNumber,
            officialSection: d.officialSection ?? '01',
            conceptTag: d.conceptTag,
            examPoint: d.examPoint,
            correctAnalysis: d.correctAnalysis,
            distractorAnalysisJson: d.distractorAnalysis || [],
            practicalApplication: d.practicalApplication,
            memoryTip: d.memoryTip,
            relatedConceptsJson: d.relatedConcepts || [],
            officialSource: d.officialSource || q.sourceName,
            status: d.status || 'VERIFIED',
            reviewReason: d.reviewReason ?? null,
            source: d.source || 'CURATED_KNOWLEDGE_BASE',
          },
          create: {
            id: generateDeterministicUuid(`EXP_17300_${item.questionKey}`),
            questionKey: item.questionKey,
            officialNumber: d.officialNumber ?? q.officialNumber,
            officialSection: d.officialSection ?? '01',
            conceptTag: d.conceptTag,
            examPoint: d.examPoint,
            correctAnalysis: d.correctAnalysis,
            distractorAnalysisJson: d.distractorAnalysis || [],
            practicalApplication: d.practicalApplication,
            memoryTip: d.memoryTip,
            relatedConceptsJson: d.relatedConcepts || [],
            officialSource: d.officialSource || q.sourceName,
            status: d.status || 'VERIFIED',
            reviewReason: d.reviewReason ?? null,
            source: d.source || 'CURATED_KNOWLEDGE_BASE',
            version: 2,
          },
        });
        upsertedExplanations++;
      }
    }
  });

  const placeholderRemaining = await prisma.question.count({
    where: { explanation: { contains: '依據勞動部技能檢定 17300 網頁設計丙級官方標準解答' } },
  });
  const totalExpRecs = await prisma.questionExplanationRecord.count();

  console.log(
    JSON.stringify({
      updatedQuestions,
      upsertedExplanations,
      placeholderRemaining,
      totalExpRecs,
    })
  );

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
