import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { DESIGNATED_OFFICIAL_EMAIL_FROM, env } from '../src/config/env.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { detectActualMimeType, resourceService } from '../src/modules/resources/resource.service.js';
import { pdfIntelligenceService } from '../src/modules/resources/pdf-intelligence.service.js';
import { hashOtpChallenge } from '../src/modules/auth/verification-code.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'backend', 'data', 'ctk-resource-manifest.json');

const app = createApp();

function mockAuthenticatedUser(roleName: 'STUDENT' | 'TEACHER' | 'PLATFORM_ADMIN' = 'STUDENT', userId = 'u-pillar-1', email = 'pillar@example.com') {
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    user: {
      id: userId,
      email,
      displayName: '整合測試會員',
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  vi.spyOn(prisma.session, 'update').mockResolvedValue({ id: `sess-${userId}` } as any);
  return { userId, email };
}

describe('CTK Four-Pillars Deep Integration (Google OAuth, Email OTP, Audio, PDF)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prisma.resourceAccessLog, 'create').mockResolvedValue({ id: 'log-pillar-1' } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-pillar-1' } as any);
  });

  describe('Pillar 1 & 2: Pre-Migration Resilience + Protected OTP Verification + Designated Gmail', () => {
    it('degrades gracefully on /api/auth/me and /api/auth/identities when user_identities table is not yet migrated (P2021)', async () => {
      const { userId, email } = mockAuthenticatedUser('STUDENT', 'u-pre-mig-1', 'premig@example.com');
      const p2021Error = Object.assign(new Error('The table public.UserIdentity does not exist'), { code: 'P2021' });
      const fallbackUser = {
        id: userId,
        email,
        passwordHash: '$2a$12$existinghash',
        displayName: '既有會員',
        gender: 'UNDISCLOSED',
        birthday: null,
        avatarUrl: null,
        avatarType: 'PRESET',
        avatarPresetId: 'preset-scholar',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
        roles: [{ role: { name: 'STUDENT' } }],
        profile: { nickname: '既有會員' },
        teacherApplications: [],
        createdAt: new Date(),
      };

      const findUniqueSpy = vi
        .spyOn(prisma.user, 'findUnique')
        .mockRejectedValueOnce(p2021Error)
        .mockResolvedValueOnce(fallbackUser as any)
        .mockRejectedValueOnce(p2021Error)
        .mockResolvedValueOnce(fallbackUser as any);

      const rMe = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`]);
      expect(rMe.status).toBe(200);
      expect(rMe.body.data.user.email).toBe(email);
      expect(rMe.body.data.user.authProviders).toEqual(['EMAIL']);
      expect(rMe.body.data.user.googleLinked).toBe(false);

      const rIds = await request(app)
        .get('/api/auth/identities')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`]);
      expect(rIds.status).toBe(200);
      expect(rIds.body.data.googleLinked).toBe(false);
      expect(rIds.body.data.hasLocalPassword).toBe(true);
      expect(rIds.body.data.identities).toEqual([]);
      expect(findUniqueSpy).toHaveBeenCalledTimes(4);
    });

    it('blocks unauthenticated OTP verification for protected purposes and locks targetEmail to authenticated user', async () => {
      const rUnauth = await request(app)
        .post('/api/auth/verification-codes/verify')
        .set('x-skip-csrf', 'true')
        .send({
          purpose: 'GOOGLE_LINK',
          email: 'victim@example.com',
          code: '123456',
        });
      expect(rUnauth.status).toBe(401);
      expect(rUnauth.body.error.code).toBe('UNAUTHENTICATED');

      const { userId, email } = mockAuthenticatedUser('STUDENT', 'u-otp-owner', 'owner@example.com');
      const code = '654321';
      const codeHash = hashOtpChallenge(email, 'GOOGLE_LINK', code);
      const findFirstSpy = vi
        .spyOn((prisma as any).verificationChallenge, 'findFirst')
        .mockResolvedValue({
          id: 'ch-google-link-1',
          userId,
          purpose: 'GOOGLE_LINK',
          targetEmail: email,
          codeHash,
          expiresAt: new Date(Date.now() + 10 * 60_000),
          attempts: 0,
          maxAttempts: 5,
          usedAt: null,
        });

      const rAuthed = await request(app)
        .post('/api/auth/verification-codes/verify')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`, `${CSRF_COOKIE_NAME}=csrf-otp`])
        .set(CSRF_HEADER_NAME, 'csrf-otp')
        .send({
          purpose: 'GOOGLE_LINK',
          email: 'spoofed-other@example.com',
          code,
        });
      expect(rAuthed.status).toBe(200);
      expect(rAuthed.body.data.verified).toBe(true);
      expect(findFirstSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            targetEmail: email,
            purpose: 'GOOGLE_LINK',
            userId,
          }),
        })
      );
      expect(DESIGNATED_OFFICIAL_EMAIL_FROM).toBe('codetoknow.notification@gmail.com');
    });
  });

  describe('Pillar 3: Audio Integrity, Magic-Byte MIME, HEAD & Range 206/416 Streaming', () => {
    it('verifies all 3 practical audio files across repo copies and serves HEAD 200, Range 206 & 416 with accurate audio/mp4 MIME', async () => {
      const sets = [
        { task: 3, previewRel: 'others/park.mp3', b13Rel: '17300-104303/park.mp3', pubRel: '104303/answer/others/park.mp3' },
        { task: 4, previewRel: 'music/0401.mp3', b13Rel: '17300-104304/0401.mp3', pubRel: '104304/answer/music/0401.mp3' },
        { task: 5, previewRel: 'music/0501.mp3', b13Rel: '17300-104305/0501.mp3', pubRel: '104305/answer/music/0501.mp3' },
      ];

      for (const s of sets) {
        const refPath = path.join(REPO_ROOT, 'backend', 'data', 'practical-ref', 'original', `set${s.task}`, s.previewRel);
        const b13Path = path.join(
          REPO_ROOT,
          '173003B13',
          '17300網頁設計丙級檢定用檔案-(應檢人參考用)',
          '素材',
          s.b13Rel
        );
        const pubPath = path.join(REPO_ROOT, 'frontend', 'public', 'practical', s.pubRel);

        expect(fs.existsSync(refPath)).toBe(true);
        expect(fs.existsSync(b13Path)).toBe(true);
        expect(fs.existsSync(pubPath)).toBe(true);

        const hashOf = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
        const refHash = hashOf(refPath);
        expect(hashOf(b13Path)).toBe(refHash);
        expect(hashOf(pubPath)).toBe(refHash);

        // Actual bytes are ISO-MP4/AAC despite .mp3 extension
        expect(detectActualMimeType(refPath)).toBe('audio/mp4');

        const url = `/api/resources/preview/teaching/${s.task}/${s.previewRel}`;
        const rHead = await request(app).head(url);
        expect(rHead.status).toBe(200);
        expect(rHead.headers['content-type']).toBe('audio/mp4');
        expect(rHead.headers['accept-ranges']).toBe('bytes');
        expect(Number(rHead.headers['content-length'])).toBe(fs.statSync(refPath).size);

        const rRange = await request(app).get(url).set('Range', 'bytes=0-1023');
        expect(rRange.status).toBe(206);
        expect(rRange.headers['content-type']).toBe('audio/mp4');
        expect(rRange.headers['content-range']).toBe(`bytes 0-1023/${fs.statSync(refPath).size}`);
        expect(rRange.headers['content-length']).toBe('1024');

        const rInvalidRange = await request(app).get(url).set('Range', 'bytes=99999999-');
        expect(rInvalidRange.status).toBe(416);
      }
    });
  });

  describe('Pillar 4: PDF Integrity, Real Preview/Download/Range/HEAD, pageCount Backfill & Signed-URL Inspection', () => {
    it('verifies all 10 repo-bundled official PDFs match manifest SHA-256, open in PDF.js, and stream inline + attachment download', async () => {
      const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as {
        files: Array<{ originalRelPath: string; publishedRelPath?: string; sha256: string; fileSizeBytes: number }>;
      };
      const pdfjsPath = path.join(REPO_ROOT, 'frontend', 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs');
      const pdfjs = await import(pathToFileURL(pdfjsPath).href);

      const repoPdfs = manifest.files.filter(
        (f) => f.publishedRelPath?.startsWith('pdfs/') && fs.existsSync(path.join(REPO_ROOT, f.originalRelPath))
      );
      expect(repoPdfs.length).toBeGreaterThanOrEqual(10);

      for (const entry of repoPdfs) {
        const abs = path.join(REPO_ROOT, entry.originalRelPath);
        const buf = fs.readFileSync(abs);
        expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
        const actualSha = crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
        expect(actualSha).toBe(entry.sha256.toUpperCase());
        expect(detectActualMimeType(abs)).toBe('application/pdf');

        const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
        expect(doc.numPages).toBeGreaterThanOrEqual(2);
        const p1 = await doc.getPage(1);
        const tc = await p1.getTextContent();
        const p1Text = tc.items.map((it: any) => it.str || '').join('').trim();
        expect(p1Text.length).toBeGreaterThan(20);
      }

      // Stream & download an official PDF end-to-end through Express
      const rInline = await request(app)
        .get('/api/resources/assets/pdfs-theory-900060a10.pdf/content')
        .buffer(true);
      expect(rInline.status).toBe(200);
      expect(rInline.headers['content-type']).toBe('application/pdf');
      expect(rInline.headers['content-disposition']).toBe("inline; filename*=UTF-8''900060A10.pdf");
      expect(rInline.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect((rInline.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

      const rDownload = await request(app)
        .get('/api/resources/assets/pdfs-theory-900060a10.pdf/content?download=1')
        .buffer(true);
      expect(rDownload.status).toBe(200);
      expect(rDownload.headers['content-disposition']).toBe("attachment; filename*=UTF-8''900060A10.pdf");
      const downloadedSha = crypto.createHash('sha256').update(rDownload.body as Buffer).digest('hex').toUpperCase();
      const expected90006Sha = manifest.files.find((f) => f.originalRelPath === '900060A10.pdf')!.sha256.toUpperCase();
      expect(downloadedSha).toBe(expected90006Sha);

      // Re-open downloaded bytes in PDF.js to verify non-corrupted download
      const downloadedDoc = await pdfjs.getDocument({ data: new Uint8Array(rDownload.body as Buffer), verbosity: 0 }).promise;
      expect(downloadedDoc.numPages).toBe(8);
    }, 20_000);

    it('backfills real non-zero pageCount and hasTextLayer in ensureCuratedPdfResourcesSynced for existing pageCount=0 records', async () => {
      const updates: Array<{ id: string; data: any }> = [];
      vi.spyOn(prisma.resourceAudioPairing, 'findMany').mockResolvedValue([]);
      vi.spyOn(prisma.adminManagedResource, 'findMany').mockResolvedValue([]);
      vi.spyOn(prisma.pdfResource, 'findUnique').mockImplementation(async (args: any) => {
        if (args.where.resourceKey === 'pdfs-theory-900060a10.pdf') {
          return { id: 'pdf-row-90006', domain: 'THEORY', subjectCode: '90006', pageCount: 0 } as any;
        }
        return { id: `existing-${args.where.resourceKey}`, domain: 'OFFICIAL', subjectCode: '17300', pageCount: 5 } as any;
      });
      vi.spyOn(prisma.pdfResource, 'update').mockImplementation(async (args: any) => {
        updates.push({ id: args.where.id, data: args.data });
        return { id: args.where.id, ...args.data } as any;
      });

      await pdfIntelligenceService.ensureCuratedPdfResourcesSynced();

      const backfilled = updates.find((u) => u.id === 'pdf-row-90006');
      expect(backfilled).toBeTruthy();
      expect(backfilled!.data.pageCount).toBe(8);
      expect(backfilled!.data.hasTextLayer).toBe(true);
      expect(backfilled!.data.isScanned).toBe(false);
      expect(backfilled!.data.ocrStatus).toBe('NOT_NEEDED');
    });

    it('supports HEAD, RFC 9110 suffix Range 206, 416, CORP cross-origin, and Content-Disposition exposure on /api/pdfs/uploads/:id/content', async () => {
      const { userId } = mockAuthenticatedUser('STUDENT', 'u-upload-range', 'upload@example.com');
      const realPdfPath = path.join(REPO_ROOT, '900060A10.pdf');
      const totalSize = fs.statSync(realPdfPath).size;

      vi.spyOn(pdfIntelligenceService, 'resolveUserPdfDownload').mockResolvedValue({
        absPath: realPdfPath,
        fileName: '900060A10.pdf',
        sizeBytes: totalSize,
        mimeType: 'application/pdf',
      });

      const rHead = await request(app)
        .head('/api/pdfs/uploads/pdf-up-1/content')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`]);
      expect(rHead.status).toBe(200);
      expect(rHead.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(rHead.headers['access-control-expose-headers']).toContain('Content-Disposition');
      expect(Number(rHead.headers['content-length'])).toBe(totalSize);

      const rSuffix = await request(app)
        .get('/api/pdfs/uploads/pdf-up-1/content')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`])
        .set('Range', 'bytes=-32');
      expect(rSuffix.status).toBe(206);
      expect(rSuffix.headers['content-range']).toBe(`bytes ${totalSize - 32}-${totalSize - 1}/${totalSize}`);
      expect(rSuffix.headers['content-length']).toBe('32');

      const rBadRange = await request(app)
        .get('/api/pdfs/uploads/pdf-up-1/content')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-tok`])
        .set('Range', 'bytes=999999999-');
      expect(rBadRange.status).toBe(416);
      expect(rBadRange.headers['content-range']).toBe(`bytes */${totalSize}`);
      expect(userId).toBe('u-upload-range');
    });

    it('fetches signed Staging Storage PDFs in autoDetectLinksForPdfResource and blocks Production Supabase URLs', async () => {
      const origUrl = env.SUPABASE_STORAGE_URL;
      const origFetch = globalThis.fetch;
      env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';

      const samplePdfBytes = fs.readFileSync(path.join(REPO_ROOT, '900060A10.pdf'));
      vi.spyOn(pdfIntelligenceService, 'ensureCuratedPdfResourcesSynced').mockResolvedValue(undefined);
      vi.spyOn(prisma.pdfResource, 'findUnique').mockResolvedValue({
        id: 'pdf-signed-1',
        resourceKey: 'pdfs-theory-900060a10.pdf',
        title: '90006 職業安全衛生',
        fileName: '900060A10.pdf',
        subjectCode: '90006',
        versionNumber: 1,
        storageType: 'BUNDLE',
        storageKey: 'pdfs/theory/900060A10.pdf',
        isActive: true,
        visibility: 'PUBLIC',
        ownerUserId: null,
      } as any);
      vi.spyOn(prisma.pdfResource, 'update').mockResolvedValue({ id: 'pdf-signed-1' } as any);
      vi.spyOn(prisma.question, 'findMany').mockResolvedValue([]);
      vi.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);

      // 1. Valid Staging signed URL succeeds
      vi.spyOn(resourceService, 'resolveAssetForStream').mockResolvedValueOnce({
        asset: { assetKey: 'pdfs-theory-900060a10.pdf' } as any,
        localAbsPath: null,
        signedUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/learning-resources/pdfs/theory/900060A10.pdf?token=ok',
      });
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(new Uint8Array(samplePdfBytes), {
          status: 200,
          headers: { 'content-type': 'application/pdf', 'content-length': String(samplePdfBytes.byteLength) },
        })
      );

      try {
        const res = await pdfIntelligenceService.autoDetectLinksForPdfResource(
          'pdfs-theory-900060a10.pdf',
          { id: 'teacher-1', roles: ['TEACHER'] },
          { persistAsNeedsReview: false }
        );
        expect(res.pageCount).toBe(8);
        expect(res.hasTextLayer).toBe(true);
        expect(res.isScanned).toBe(false);
        expect(fetchSpy).toHaveBeenCalledTimes(1);

        // 2. Production Supabase signed URL MUST be blocked (never fetched)
        vi.spyOn(resourceService, 'resolveAssetForStream').mockResolvedValueOnce({
          asset: { assetKey: 'pdfs-handouts-task-1-part-1.pdf' } as any,
          localAbsPath: null,
          signedUrl: 'https://ypibmyfxfhsyfdwxprpi.supabase.co/storage/v1/object/sign/learning-resources/pdfs/handouts/task-1-part-1.pdf?token=bad',
        });
        const prodFetchSpy = vi.spyOn(globalThis, 'fetch');
        await expect(
          pdfIntelligenceService.autoDetectLinksForPdfResource(
            'pdfs-handouts-task-1-part-1.pdf',
            { id: 'teacher-1', roles: ['TEACHER'] },
            { persistAsNeedsReview: false }
          )
        ).rejects.toThrow();
        expect(prodFetchSpy).not.toHaveBeenCalled();
      } finally {
        env.SUPABASE_STORAGE_URL = origUrl;
        globalThis.fetch = origFetch;
      }
    });
  });
});
