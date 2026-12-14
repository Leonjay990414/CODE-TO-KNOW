import http from 'node:http';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    verificationChallenge: {
      findFirst: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    securityEvent: {
      create: vi.fn(),
    },
  },
}));

vi.mock('../src/config/database.js', () => ({
  prisma: prismaMock,
  resolveProductionSslConfig: vi.fn(),
}));

import { Prisma } from '@prisma/client';
import { errorHandler } from '../src/middleware/error-handler.js';
import { resolveSafeCookieDomain, resolveEffectiveCookieSameSite, env } from '../src/config/env.js';
import { standaloneEmailServiceClient } from '../src/services/email-service-client.js';
import { verificationCodeService } from '../src/modules/auth/verification-code.service.js';
import { avatarService } from '../src/modules/students/avatar.service.js';
import { sandboxPreviewRateLimiter } from '../src/middleware/rate-limiter.js';

describe('Auth, Email Service URL, Cross-Site Cookie & Schema Drift Hardening', () => {
  const originalEmailUrl = env.EMAIL_SERVICE_URL;
  const originalEmailKey = env.EMAIL_SERVICE_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.verificationChallenge.findFirst.mockResolvedValue(null);
    prismaMock.verificationChallenge.count.mockResolvedValue(0);
    prismaMock.verificationChallenge.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.verificationChallenge.create.mockResolvedValue({ id: 'chal-http-e2e-1' });
    prismaMock.securityEvent.create.mockResolvedValue({ id: 'sec-1' });
  });

  afterEach(() => {
    (env as any).EMAIL_SERVICE_URL = originalEmailUrl;
    (env as any).EMAIL_SERVICE_API_KEY = originalEmailKey;
    vi.restoreAllMocks();
  });

  it('normalizes localhost/loopback COOKIE_DOMAIN to host-only undefined while preserving real domains', () => {
    expect(resolveSafeCookieDomain(undefined)).toBeUndefined();
    expect(resolveSafeCookieDomain('')).toBeUndefined();
    expect(resolveSafeCookieDomain('localhost')).toBeUndefined();
    expect(resolveSafeCookieDomain('.localhost')).toBeUndefined();
    expect(resolveSafeCookieDomain('127.0.0.1')).toBeUndefined();
    expect(resolveSafeCookieDomain('::1')).toBeUndefined();
    expect(resolveSafeCookieDomain('.codetoknow.edu')).toBe('.codetoknow.edu');
  });

  it('auto-selects SameSite=none in production HTTPS cross-site deployments when unset', () => {
    expect(resolveEffectiveCookieSameSite(undefined, 'development', 'http://localhost:3000')).toBe('lax');
    expect(resolveEffectiveCookieSameSite(undefined, 'test', 'http://localhost:3000')).toBe('lax');
    expect(
      resolveEffectiveCookieSameSite(
        undefined,
        'production',
        'https://code-to-know-staging-web.onrender.com'
      )
    ).toBe('none');
    expect(
      resolveEffectiveCookieSameSite(
        'strict',
        'production',
        'https://code-to-know-staging-web.onrender.com'
      )
    ).toBe('strict');
  });

  it('maps Prisma P2021/P2022 schema mismatch errors safely to 503 DB_SCHEMA_MIGRATION_PENDING without schema leaks', () => {
    const err = new Prisma.PrismaClientKnownRequestError(
      'The table public.VerificationChallenge does not exist',
      { code: 'P2021', clientVersion: '7.10.1' }
    );
    const jsonSpy = vi.fn();
    const res = {
      status: vi.fn().mockReturnValue({ json: jsonSpy }),
    } as any;

    errorHandler(err, { method: 'POST', path: '/api/auth/verification-codes/issue' } as any, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(503);
    const body = jsonSpy.mock.calls[0][0];
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('DB_SCHEMA_MIGRATION_PENDING');
    expect(JSON.stringify(body)).not.toContain('VerificationChallenge');
    expect(JSON.stringify(body)).not.toContain('public.');
  });

  it('resolves /api suffix cleanly whether EMAIL_SERVICE_URL omits or includes /api', () => {
    (env as any).EMAIL_SERVICE_URL = 'https://code-to-know-email-service-staging-api.onrender.com/';
    expect(standaloneEmailServiceClient.getApiBaseUrl()).toBe(
      'https://code-to-know-email-service-staging-api.onrender.com/api'
    );

    (env as any).EMAIL_SERVICE_URL = 'https://code-to-know-email-service-staging-api.onrender.com/api/';
    expect(standaloneEmailServiceClient.getApiBaseUrl()).toBe(
      'https://code-to-know-email-service-staging-api.onrender.com/api'
    );
  });

  it('connects StandaloneEmailServiceClient + VerificationCodeService cleanly over HTTP even when EMAIL_SERVICE_URL omits /api', async () => {
    const capturedDispatches: any[] = [];
    const mockServer = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { status: 'healthy' } }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/email/dispatch') {
        let raw = '';
        req.on('data', (chunk) => {
          raw += chunk;
        });
        req.on('end', () => {
          const payload = JSON.parse(raw);
          capturedDispatches.push({
            apiKey: req.headers['x-service-api-key'],
            payload,
          });
          res.writeHead(202, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: {
                log: {
                  status: 'ACCEPTED_BY_GAS',
                  gasExecutionId: 'gas-exec-test-123',
                  remainingDailyQuota: 99,
                },
              },
            })
          );
        });
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    });

    await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
    const addr = mockServer.address() as { port: number };

    try {
      // Bare origin WITHOUT trailing /api
      (env as any).EMAIL_SERVICE_URL = `http://127.0.0.1:${addr.port}`;
      (env as any).EMAIL_SERVICE_API_KEY = 'unit-test-service-api-key-123456';

      const health = await standaloneEmailServiceClient.checkHealth();
      expect(health).toEqual({ ok: true, status: 'ok' });

      const issueResult = await verificationCodeService.issueChallenge({
        targetEmail: 'student.e2e@codetoknow.edu',
        displayName: 'Test Student',
        purpose: 'REGISTER',
        bypassCooldownInTest: true,
      });

      expect(issueResult.dispatched).toBe(true);
      expect(issueResult.dispatchStatus).toBe('ACCEPTED_BY_GAS');
      expect(issueResult.deliveryStage).toBe('API_ACCEPTED');
      expect(issueResult.testOnlyRawCode).toMatch(/^\d{6}$/);

      expect(capturedDispatches).toHaveLength(1);
      expect(capturedDispatches[0].apiKey).toBe('unit-test-service-api-key-123456');
      expect(capturedDispatches[0].payload.templateCode).toBe('VERIFICATION_CODE');
      expect(capturedDispatches[0].payload.variables.verificationCode).toBe(
        issueResult.testOnlyRawCode
      );
    } finally {
      await new Promise<void>((resolve) => mockServer.close(() => resolve()));
    }
  });

  it('enforces sandboxPreviewRateLimiter and strict avatar path-separator boundary', async () => {
    expect(typeof sandboxPreviewRateLimiter).toBe('function');
    const fsSync = await import('node:fs');
    const pathMod = await import('node:path');
    const routesSrc = fsSync.readFileSync(
      pathMod.resolve(__dirname, '../src/modules/resources/resource.routes.ts'),
      'utf-8'
    );
    expect(routesSrc).toContain('sandboxPreviewRateLimiter');

    await expect(avatarService.readAvatarFile('../../etc/passwd')).rejects.toThrow();
    await expect(avatarService.readAvatarFile('user1--00000000-0000-0000-0000-000000000000.svg')).rejects.toThrow();
  });
});
