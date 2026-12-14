import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { registerSchema, changePasswordSchema } from '../src/modules/auth/auth.schema.js';
import { detectAvatarMagicType, avatarService } from '../src/modules/students/avatar.service.js';
import {
  assertNoSensitiveSyncFields,
  assertSafeSyncPeer,
  BidirectionalSyncService,
} from '../src/modules/sync/bidirectional-sync.service.js';
import { needsPasswordRehash, verifyPassword } from '../src/utils/password.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { hashToken } from '../src/utils/tokens.js';

describe('CTK Membership Upgrade, Avatar Security & Bidirectional Sync Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces >=9 chars with uppercase, lowercase, digits, optional symbols, and any valid email domain', () => {
    expect(
      registerSchema.safeParse({
        email: 'learner@school.edu.tw',
        password: 'ValidPass9!',
        displayName: '李小明',
        gender: 'MALE',
        birthday: '2004-05-12',
      }).success
    ).toBe(true);

    // Supports flexible real names (2 chars, 5+ chars, indigenous/romanized)
    expect(
      registerSchema.safeParse({
        email: 'user@outlook.com',
        password: 'ValidPass9!',
        displayName: '林白',
      }).success
    ).toBe(true);

    // Rejects 8 chars even with mixed case + digit
    expect(
      registerSchema.safeParse({
        email: 'user@gmail.com',
        password: 'Abcdef12',
        displayName: '王大明',
      }).success
    ).toBe(false);

    // Rejects missing uppercase
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'OldPass123',
        newPassword: 'lowercase99',
      }).success
    ).toBe(false);
  });

  it('detects legacy bcrypt hashes for progressive Argon2id migration', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    const legacyHash = bcrypt.hashSync('LegacyMember2026!', 10);
    expect(needsPasswordRehash(legacyHash)).toBe(true);
    expect(await verifyPassword('LegacyMember2026!', legacyHash)).toBe(true);
  });

  it('validates avatar MIME + Magic Bytes and blocks disguised SVG/executable payloads', async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    expect(detectAvatarMagicType(validPng)).toEqual({ mime: 'image/png', ext: 'png' });

    const spoofedSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8');
    expect(detectAvatarMagicType(spoofedSvg)).toBeNull();
    await expect(
      avatarService.saveUploadedAvatar({
        userId: 'user-1',
        declaredMime: 'image/png',
        fileBuffer: spoofedSvg,
      })
    ).rejects.toThrow();

    const oversized = Buffer.concat([validPng, Buffer.alloc(2 * 1024 * 1024 + 32)]);
    await expect(
      avatarService.saveUploadedAvatar({
        userId: 'user-1',
        declaredMime: 'image/png',
        fileBuffer: oversized,
      })
    ).rejects.toThrow();
  });

  it('serves avatar presets and protects sensitive profile & sync endpoints with CSRF and RBAC', async () => {
    const app = createApp();
    const presetsRes = await request(app).get('/api/student/avatars/presets');
    expect(presetsRes.status).toBe(200);
    expect(presetsRes.body.data.presets.length).toBeGreaterThanOrEqual(4);

    // Unauthenticated sensitive profile update blocked
    const unauthRes = await request(app)
      .patch('/api/auth/profile/sensitive')
      .set('x-skip-csrf', 'true')
      .send({ displayName: 'New Name', verificationCode: '123456' });
    expect(unauthRes.status).toBe(401);

    // Non-admin rejected from /api/sync/status with 403 RBAC
    vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
      id: 'sess-student-1',
      userId: 'user-student-1',
      tokenHash: hashToken('tok-student-1'),
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      user: {
        id: 'user-student-1',
        email: 'student@example.edu',
        displayName: 'Student One',
        status: 'ACTIVE',
        deletedAt: null,
        mustChangePassword: false,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    } as any);

    const syncForbiddenRes = await request(app)
      .get('/api/sync/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-student-1`]);
    expect(syncForbiddenRes.status).toBe(403);

    // Mutating /api/auth/change-email/confirm blocked without CSRF
    const csrfBlockedRes = await request(app)
      .post('/api/auth/change-email/confirm')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-student-1`, `${CSRF_COOKIE_NAME}=good-csrf`])
      .set(CSRF_HEADER_NAME, 'wrong-csrf')
      .send({ newEmail: 'new@example.edu', oldEmailCode: '111111', newEmailCode: '222222' });
    expect(csrfBlockedRes.status).toBe(403);
  });

  it('blocks sensitive credential fields and production peer writes in BidirectionalSyncService', async () => {
    assertSafeSyncPeer('staging', true);
    expect(() => assertSafeSyncPeer('production', false)).toThrow();
    expect(() =>
      assertNoSensitiveSyncFields({
        id: 'u-1',
        passwordHash: '$2a$12$secret',
      })
    ).toThrow();
    expect(() =>
      assertNoSensitiveSyncFields({
        id: 'u-1',
        nested: { sessionToken: 'abc' },
      })
    ).toThrow();

    const syncSvc = new BidirectionalSyncService();
    vi.spyOn((prisma as any).syncInboxReceipt, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-sync-1',
      email: 'sync@example.edu',
      displayName: '本地原名',
      gender: 'UNDISCLOSED',
      birthday: null,
      avatarUrl: null,
      avatarType: 'PRESET',
      avatarPresetId: 'preset-scholar',
      status: 'ACTIVE',
      emailVerifiedAt: null,
      deletedAt: null,
      syncVersion: 3, // Local moved ahead to v3
    } as any);
    vi.spyOn((prisma as any).syncWatermark, 'upsert').mockResolvedValue({});
    vi.spyOn((prisma as any).syncAuditLog, 'create').mockResolvedValue({});

    const dryRunRes = await syncSvc.processInboundBatch({
      peerEnv: 'staging',
      mode: 'DRY_RUN',
      events: [
        {
          eventId: 'evt_conflict_1',
          sourceEnv: 'staging',
          entityType: 'USER_PROFILE',
          entityId: 'user-sync-1',
          opType: 'UPSERT',
          baseVersion: 1, // Stale base version -> MUST conflict instead of overwrite!
          newVersion: 2,
          payload: { id: 'user-sync-1', displayName: '遠端名稱' },
          createdAt: new Date().toISOString(),
        },
        {
          eventId: 'evt_sec_block_1',
          sourceEnv: 'staging',
          entityType: 'USER_PROFILE',
          entityId: 'user-sync-2',
          opType: 'UPSERT',
          baseVersion: 1,
          newVersion: 2,
          payload: { id: 'user-sync-2', passwordHash: 'leaked' },
          createdAt: new Date().toISOString(),
        },
      ],
    });

    expect(dryRunRes.mode).toBe('DRY_RUN');
    expect(dryRunRes.summary.conflictsDetected).toBe(1);
    expect(dryRunRes.summary.failedCount).toBe(1);
    expect(dryRunRes.diffs[0].action).toBe('WOULD_CONFLICT');
    expect(dryRunRes.diffs[0].conflictFields).toContain('displayName');
    expect(dryRunRes.diffs[1].action).toBe('BLOCKED_SECURITY');
  });
});
