import crypto from 'node:crypto';
import { prisma } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidString(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

/**
 * Generates a deterministic UUID matching seed-theory-questions.ts.
 */
export function generateDeterministicQuestionUuid(seedString: string): string {
  const hash = crypto.createHash('sha256').update(seedString).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * Resolves a Question record by either its primary UUID or an official frontend key
 * (e.g. "q17300-01-001", "q90006-001") so frontend static catalogs and DB UUIDs interoperate cleanly.
 */
export async function findQuestionByIdOrKey(rawQuestionId: string) {
  const trimmed = rawQuestionId.trim();
  if (!trimmed) return null;

  if (isUuidString(trimmed)) {
    return prisma.question.findUnique({
      where: { id: trimmed },
      include: {
        subject: true,
        options: { orderBy: { displayOrder: 'asc' } },
      },
    });
  }

  // Try deterministic seeded UUID patterns used by theory seeders
  const candidateIds = [
    trimmed,
    generateDeterministicQuestionUuid(`QUESTION_17300_${trimmed}`),
    generateDeterministicQuestionUuid(`QUESTION_COMMON_${trimmed}`),
  ];

  const directMatch = await prisma.question.findFirst({
    where: { id: { in: candidateIds } },
    include: {
      subject: true,
      options: { orderBy: { displayOrder: 'asc' } },
    },
  });
  if (directMatch) return directMatch;

  // Fallback parse: q17300-01-024 -> sectionCode ending with -01, officialNumber = 24
  const officialMatch = trimmed.match(/^q?17300-(\d{2})-(\d+)$/i);
  if (officialMatch) {
    const [, secCode, numStr] = officialMatch;
    const officialNumber = parseInt(numStr, 10);
    if (Number.isFinite(officialNumber)) {
      return prisma.question.findFirst({
        where: {
          officialNumber,
          subject: { code: { endsWith: `-${secCode}` } },
        },
        include: {
          subject: true,
          options: { orderBy: { displayOrder: 'asc' } },
        },
      });
    }
  }

  return null;
}
