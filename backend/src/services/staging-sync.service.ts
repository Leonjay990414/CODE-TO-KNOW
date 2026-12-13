import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma as defaultPrisma } from '../config/database.js';
import { validateDevelopmentDatabaseUrl } from '../config/db-validation.js';
import { logAuditEvent } from '../utils/audit.js';

export const APPROVED_STAGING_API_ORIGINS = [
  'https://code-to-know-staging-api.onrender.com',
] as const;

export interface RawStagingTeacherApplication {
  id?: string;
  userId?: string;
  schoolName?: string;
  subject?: string;
  reason?: string;
  proofUrl?: string | null;
  status?: string;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  user?: {
    id?: string;
    email?: string;
    displayName?: string;
    status?: string;
  } | null;
}

export interface SanitizedStagingTeacherApplication {
  stagingApplicationId: string;
  stagingUserId: string | null;
  applicantEmail: string;
  applicantDisplayName: string;
  schoolName: string;
  subject: string;
  reason: string;
  proofUrl: string | null;
  status: 'PENDING' | 'NEEDS_REVISION' | 'RESUBMITTED' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string | null;
}

const VALID_APP_STATUSES = new Set([
  'PENDING',
  'NEEDS_REVISION',
  'RESUBMITTED',
  'APPROVED',
  'REJECTED',
]);

/**
 * Ensures Staging sync NEVER reads from Production APIs or insecure HTTP remotes.
 */
export function assertSafeStagingSourceApiUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Staging API base URL is required.');
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:') {
    throw new Error('Staging sync source API must use HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'code-to-know-api.onrender.com' ||
    hostname === 'code-to-know-web.onrender.com' ||
    (hostname.includes('codetoknow.tw') && !hostname.includes('staging'))
  ) {
    throw new Error('Staging sync strictly refuses to read from Production endpoints.');
  }
  if (!APPROVED_STAGING_API_ORIGINS.includes(parsed.origin as (typeof APPROVED_STAGING_API_ORIGINS)[number])) {
    throw new Error(`Unapproved Staging API origin: ${parsed.origin}`);
  }
  return trimmed;
}

/**
 * Strips all credential, token, session, or unapproved fields before local persistence.
 */
export function sanitizeStagingTeacherRecord(
  raw: RawStagingTeacherApplication
): SanitizedStagingTeacherApplication | null {
  const email = (raw.user?.email || '').trim().toLowerCase();
  const id = (raw.id || '').trim();
  const schoolName = (raw.schoolName || '').trim();
  const subject = (raw.subject || '').trim();
  const reason = (raw.reason || '').trim();

  if (!id || !email || !email.includes('@') || !schoolName || !subject || !reason) {
    return null;
  }

  const rawStatus = (raw.status || 'PENDING').trim().toUpperCase();
  const status = (VALID_APP_STATUSES.has(rawStatus)
    ? rawStatus
    : 'PENDING') as SanitizedStagingTeacherApplication['status'];

  let safeProofUrl: string | null = null;
  if (typeof raw.proofUrl === 'string' && raw.proofUrl.trim()) {
    try {
      const parsed = new URL(raw.proofUrl.trim());
      if (parsed.protocol === 'https:') {
        safeProofUrl = parsed.toString().slice(0, 500);
      }
    } catch {
      safeProofUrl = null;
    }
  }

  return {
    stagingApplicationId: id.slice(0, 120),
    stagingUserId: typeof raw.userId === 'string' ? raw.userId.slice(0, 120) : null,
    applicantEmail: email.slice(0, 254),
    applicantDisplayName: (raw.user?.displayName || email.split('@')[0] || 'Staging Applicant')
      .trim()
      .slice(0, 120),
    schoolName: schoolName.slice(0, 100),
    subject: subject.slice(0, 100),
    reason: reason.slice(0, 1000),
    proofUrl: safeProofUrl,
    status,
    reviewNote: typeof raw.reviewNote === 'string' ? raw.reviewNote.trim().slice(0, 500) : null,
    reviewedAt: typeof raw.reviewedAt === 'string' ? raw.reviewedAt : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
  };
}

export interface StagingImportResult {
  sourceOrigin: string;
  importedAt: string;
  totalFetched: number;
  importedCount: number;
  skippedExistingCount: number;
  reusedLocalUserCount: number;
  createdPlaceholderUserCount: number;
}

/**
 * Explicitly imports sanitized Staging teacher applications into Local Development DB ONLY.
 * Guarantees:
 * 1. Validates target DATABASE_URL is local development (never Production or Staging).
 * 2. Never overwrites existing local users, passwords, roles, or teacher applications.
 * 3. Never imports Staging password hashes, sessions, CSRF tokens, or document secrets.
 * 4. Records import source, timestamp, and counts in TeacherApplicationReviewLog and AuditLog.
 */
export async function importSanitizedStagingApplicationsToLocal(params: {
  sourceApiBaseUrl: string;
  records: RawStagingTeacherApplication[];
  targetDatabaseUrl?: string;
  prismaClient?: typeof defaultPrisma;
}): Promise<StagingImportResult> {
  const safeOrigin = assertSafeStagingSourceApiUrl(params.sourceApiBaseUrl);
  const targetDbUrl = params.targetDatabaseUrl ?? process.env.DATABASE_URL;
  validateDevelopmentDatabaseUrl(targetDbUrl);

  const db = params.prismaClient ?? defaultPrisma;
  const importedAt = new Date();
  const importedAtIso = importedAt.toISOString();

  const sanitized = params.records
    .map((r) => sanitizeStagingTeacherRecord(r))
    .filter((r): r is SanitizedStagingTeacherApplication => r !== null);

  let importedCount = 0;
  let skippedExistingCount = 0;
  let reusedLocalUserCount = 0;
  let createdPlaceholderUserCount = 0;

  const studentRole = await db.role.upsert({
    where: { name: 'STUDENT' },
    update: {},
    create: { name: 'STUDENT', description: '學習者角色' },
  });

  for (const item of sanitized) {
    const existingSyncLog = await db.teacherApplicationReviewLog.findFirst({
      where: {
        action: 'IMPORTED_FROM_STAGING',
        note: { contains: item.stagingApplicationId },
      },
      select: { id: true },
    });

    if (existingSyncLog) {
      skippedExistingCount += 1;
      continue;
    }

    let localUser = await db.user.findUnique({
      where: { email: item.applicantEmail },
      select: { id: true },
    });

    if (localUser) {
      reusedLocalUserCount += 1;
      const existingMatchingApp = await db.teacherApplication.findFirst({
        where: {
          userId: localUser.id,
          schoolName: item.schoolName,
          subject: item.subject,
        },
        select: { id: true },
      });
      if (existingMatchingApp) {
        skippedExistingCount += 1;
        continue;
      }
    } else {
      // Locked non-reusable random password hash: local sandbox NEVER copies real Staging passwords.
      const randomLockedSecret = crypto.randomBytes(32).toString('hex');
      const lockedHash = await bcrypt.hash(randomLockedSecret, 10);
      localUser = await db.user.create({
        data: {
          email: item.applicantEmail,
          displayName: item.applicantDisplayName,
          passwordHash: lockedHash,
          status: 'ACTIVE',
          mustChangePassword: false,
          roles: {
            create: [{ roleId: studentRole.id }],
          },
        },
        select: { id: true },
      });
      createdPlaceholderUserCount += 1;
    }

    const createdApp = await db.teacherApplication.create({
      data: {
        userId: localUser.id,
        schoolName: item.schoolName,
        subject: item.subject,
        reason: item.reason,
        proofUrl: item.proofUrl,
        status: item.status,
        reviewNote: item.reviewNote
          ? `[Staging 匯入] ${item.reviewNote}`.slice(0, 500)
          : `[Staging 匯入紀錄] 來源申請 ID: ${item.stagingApplicationId}`,
        reviewedAt: item.reviewedAt ? new Date(item.reviewedAt) : null,
      },
      select: { id: true },
    });

    await db.teacherApplicationReviewLog.create({
      data: {
        applicationId: createdApp.id,
        actorUserId: null,
        actorRole: 'SYSTEM',
        action: 'IMPORTED_FROM_STAGING',
        previousStatus: null,
        nextStatus: item.status,
        note: `Imported from ${safeOrigin} (stagingAppId=${item.stagingApplicationId}, at=${importedAtIso})`,
        metadataJson: {
          importSource: 'STAGING_API',
          sourceOrigin: safeOrigin,
          stagingApplicationId: item.stagingApplicationId,
          importedAt: importedAtIso,
        },
      },
    });

    importedCount += 1;
  }

  await logAuditEvent(
    {
      userId: null,
      action: 'STAGING_TEACHER_APPS_IMPORTED',
      details: {
        sourceOrigin: safeOrigin,
        importedAt: importedAtIso,
        totalFetched: sanitized.length,
        importedCount,
        skippedExistingCount,
        reusedLocalUserCount,
        createdPlaceholderUserCount,
      },
    },
    db as any
  );

  return {
    sourceOrigin: safeOrigin,
    importedAt: importedAtIso,
    totalFetched: sanitized.length,
    importedCount,
    skippedExistingCount,
    reusedLocalUserCount,
    createdPlaceholderUserCount,
  };
}
