import { describe, it, expect, vi } from 'vitest';
import {
  assertSafeStagingSourceApiUrl,
  sanitizeStagingTeacherRecord,
  importSanitizedStagingApplicationsToLocal,
} from '../src/services/staging-sync.service.js';

describe('Sanitized Staging -> Local Teacher Sync Safeguards', () => {
  it('allows only approved HTTPS Staging API origins and blocks Production', () => {
    expect(
      assertSafeStagingSourceApiUrl('https://code-to-know-staging-api.onrender.com/api/')
    ).toBe('https://code-to-know-staging-api.onrender.com/api');

    expect(() =>
      assertSafeStagingSourceApiUrl('https://code-to-know-api.onrender.com/api')
    ).toThrow(/Production/);

    expect(() =>
      assertSafeStagingSourceApiUrl('http://code-to-know-staging-api.onrender.com/api')
    ).toThrow(/HTTPS/);
  });

  it('sanitizes teacher application payloads and strips unapproved fields or insecure URLs', () => {
    const clean = sanitizeStagingTeacherRecord({
      id: 'app-staging-1',
      userId: 'usr-staging-1',
      schoolName: '國立示範高中',
      subject: '網頁設計',
      reason: '申請成為平台教師並管理班級作業',
      proofUrl: 'http://insecure.example.com/doc',
      status: 'PENDING',
      user: {
        email: 'Teacher.Candidate@Example.COM',
        displayName: '示範教師',
      },
    });

    expect(clean).not.toBeNull();
    expect(clean?.applicantEmail).toBe('teacher.candidate@example.com');
    expect(clean?.proofUrl).toBeNull();
    expect(clean?.status).toBe('PENDING');
  });

  it('never imports into non-local databases and preserves existing local users/applications', async () => {
    await expect(
      importSanitizedStagingApplicationsToLocal({
        sourceApiBaseUrl: 'https://code-to-know-staging-api.onrender.com/api',
        records: [],
        targetDatabaseUrl:
          'postgresql://app_runtime.ypibmyfxfhsyfdwxprpi:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres',
      })
    ).rejects.toThrow();

    const mockPrisma = {
      role: { upsert: vi.fn().mockResolvedValue({ id: 'role-student' }) },
      teacherApplicationReviewLog: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'log-1' }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: 'existing-local-user-1' }),
        create: vi.fn(),
      },
      teacherApplication: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'created-local-app-1' }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    } as any;

    const result = await importSanitizedStagingApplicationsToLocal({
      sourceApiBaseUrl: 'https://code-to-know-staging-api.onrender.com/api',
      targetDatabaseUrl: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know',
      prismaClient: mockPrisma,
      records: [
        {
          id: 'stg-app-999',
          userId: 'stg-user-999',
          schoolName: '雲端高中',
          subject: '程式設計',
          reason: '進行 Staging 同步驗證教學申請',
          status: 'PENDING',
          user: { email: 'existing-local@example.com', displayName: 'Local Teacher' },
        },
      ],
    });

    expect(mockPrisma.user.create).not.toHaveBeenCalled();
    expect(result.reusedLocalUserCount).toBe(1);
    expect(result.createdPlaceholderUserCount).toBe(0);
    expect(result.importedCount).toBe(1);
  });
});
