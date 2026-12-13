/**
 * CODE TO KNOW — Authorized Staging -> Local Teacher Application Inspector & Safe Importer
 *
 * Usage:
 *   STAGING_ADMIN_SESSION_COOKIE="ctk_session=..." tsx scripts/sync-staging-teachers.ts --mode=inspect
 *   STAGING_ADMIN_SESSION_COOKIE="ctk_session=..." tsx scripts/sync-staging-teachers.ts --mode=import
 *
 * Security rules:
 * - Reads ONLY from https://code-to-know-staging-api.onrender.com/api (never Production).
 * - Writes ONLY to local development DB (validated by validateDevelopmentDatabaseUrl).
 * - Never prints credentials, session cookies, passwords, or DATABASE_URL.
 */
import dotenv from 'dotenv';
import { prisma } from '../src/config/database.js';
import {
  assertSafeStagingSourceApiUrl,
  importSanitizedStagingApplicationsToLocal,
  RawStagingTeacherApplication,
  sanitizeStagingTeacherRecord,
} from '../src/services/staging-sync.service.js';

dotenv.config();

async function main() {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='));
  const mode = modeArg ? modeArg.split('=')[1] : 'inspect';
  if (mode !== 'inspect' && mode !== 'import') {
    throw new Error('Invalid --mode. Use --mode=inspect or --mode=import.');
  }

  const baseApiUrl = assertSafeStagingSourceApiUrl(
    process.env.STAGING_API_BASE_URL || 'https://code-to-know-staging-api.onrender.com/api'
  );
  const sessionCookie = (process.env.STAGING_ADMIN_SESSION_COOKIE || '').trim();
  if (!sessionCookie) {
    console.error(
      '[STAGING SYNC] STAGING_ADMIN_SESSION_COOKIE is required to inspect/import authorized Staging teacher applications.'
    );
    process.exit(1);
  }

  const res = await fetch(`${baseApiUrl}/admin/teacher-applications?limit=100`, {
    method: 'GET',
    headers: {
      Cookie: sessionCookie,
      Accept: 'application/json',
    },
  });

  const payload = (await res.json()) as {
    success?: boolean;
    data?: { applications?: RawStagingTeacherApplication[] };
    error?: { code?: string; message?: string };
  };

  if (!res.ok || !payload.success) {
    console.error(
      `[STAGING SYNC] Authorized Staging API returned HTTP ${res.status}: ${payload.error?.code || 'UNKNOWN'}`
    );
    process.exit(1);
  }

  const rawApps = payload.data?.applications || [];
  if (mode === 'inspect') {
    const summary = rawApps
      .map((item) => sanitizeStagingTeacherRecord(item))
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .map((item) => ({
        stagingApplicationId: item.stagingApplicationId,
        status: item.status,
        schoolName: item.schoolName,
        subject: item.subject,
        createdAt: item.createdAt,
      }));
    console.log(JSON.stringify({ source: baseApiUrl, count: summary.length, applications: summary }, null, 2));
    return;
  }

  const result = await importSanitizedStagingApplicationsToLocal({
    sourceApiBaseUrl: baseApiUrl,
    records: rawApps,
  });
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((err) => {
    console.error('[STAGING SYNC] Failed:', err instanceof Error ? err.message : 'Unknown error');
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
