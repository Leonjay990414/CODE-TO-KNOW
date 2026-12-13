import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { signGasRequest } from '../src/services/gas-signing.js';
import { GasEmailProvider } from '../src/services/gas-email.provider.js';
import {
  resolveConfiguredEmailProvider,
  DisabledEmailProvider,
} from '../src/services/email.provider.js';
import {
  PersistentEmailService,
  buildAttemptJobId,
  persistentEmailService,
} from '../src/services/persistent-email.service.js';
import { EmailService, emailService } from '../src/services/email.service.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { prisma } from '../src/config/database.js';

const TEST_SECRET = '9f8e7d6c5b4a32109f8e7d6c5b4a32109f8e7d6c5b4a32109f8e7d6c5b4a3210';
const WRONG_SECRET = '1111111111111111111111111111111111111111111111111111111111111111';
const STAGING_ORIGIN = 'https://code-to-know-staging-web.onrender.com';
const ALLOWLIST_EMAIL = 'staging.tester@example.com';

type CacheMode =
  | 'normal_putAll'
  | 'normal_put_only'
  | 'null_service'
  | 'null_cache'
  | 'throw_on_get'
  | 'throw_on_put'
  | 'partial_write_drop_nonce'
  | 'partial_write_drop_job';

type LockMode = 'normal' | 'undefined_service' | 'null_lock' | 'timeout' | 'throw';

interface HardeningGasHarness {
  doPost: (e: { postData: { contents: string } }) => { getContent: () => string };
  sentEmails: Array<{ to: string; subject: string; body: string; htmlBody: string; name?: string }>;
  setProperty: (key: string, value: string | null) => void;
  setCacheMode: (mode: CacheMode) => void;
  setLockMode: (mode: LockMode) => void;
  setMailAppMode: (mode: 'normal' | 'transient_throw' | 'quota_throw') => void;
  setRemainingQuota: (quota: number) => void;
  getMetrics: () => {
    lockAcquireCount: number;
    lockReleaseCount: number;
    cacheReadCount: number;
    cacheWriteCount: number;
    putAllCount: number;
    cacheSize: number;
  };
  resetMetrics: () => void;
  createFetchAdapter: () => typeof fetch;
}

function createHardeningGasHarness(initialQuota: number = 100): HardeningGasHarness {
  const sentEmails: HardeningGasHarness['sentEmails'] = [];
  let remainingQuota = initialQuota;
  let cacheMode: CacheMode = 'normal_putAll';
  let lockMode: LockMode = 'normal';
  let mailAppMode: 'normal' | 'transient_throw' | 'quota_throw' = 'normal';
  let lockHeld = false;
  let lockAcquireCount = 0;
  let lockReleaseCount = 0;
  let cacheReadCount = 0;
  let cacheWriteCount = 0;
  let putAllCount = 0;

  const cacheMap = new Map<string, string>();
  const propsMap = new Map<string, string>([
    ['CTK_GAS_HMAC_SECRET', TEST_SECRET],
    ['CTK_ENV', 'staging'],
    ['CTK_ALLOWED_ORIGIN', STAGING_ORIGIN],
    ['CTK_SENDER_NAME', 'CODE TO KNOW'],
    ['CTK_EXPECTED_SENDER_EMAIL', 'codetoknow.notification@gmail.com'],
    ['CTK_MANDATORY_RESERVE', '15'],
    ['CTK_TEST_RECIPIENT_ALLOWLIST', ALLOWLIST_EMAIL],
  ]);

  const sandbox: Record<string, unknown> = {
    console: {
      info: () => {},
      warn: () => {},
      error: () => {},
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => (propsMap.has(k) ? propsMap.get(k)! : null),
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text: string) => ({
        _text: text,
        setMimeType() {
          return this;
        },
        getContent() {
          return this._text;
        },
      }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_alg: string, input: string) => {
        const buf = crypto.createHash('sha256').update(input, 'utf8').digest();
        return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
      },
      computeHmacSha256Signature: (message: string, secret: string) => {
        const buf = crypto.createHmac('sha256', secret).update(message, 'utf8').digest();
        return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
      },
      getUuid: () => crypto.randomUUID(),
    },
    Session: {
      getEffectiveUser: () => ({
        getEmail: () => 'codetoknow.notification@gmail.com',
      }),
    },
    MailApp: {
      getRemainingDailyQuota: () => remainingQuota,
      sendEmail: (opts: { to: string; subject: string; body: string; htmlBody: string; name?: string }) => {
        if (mailAppMode === 'transient_throw') {
          throw new Error('Service invoked too fast / temporary backend failure');
        }
        if (mailAppMode === 'quota_throw') {
          throw new Error('Service invoked too many times for one day: email.');
        }
        sentEmails.push(opts);
        remainingQuota = Math.max(0, remainingQuota - 1);
      },
    },
  };

  Object.defineProperty(sandbox, 'LockService', {
    configurable: true,
    enumerable: true,
    get() {
      if (lockMode === 'undefined_service') return undefined;
      return {
        getScriptLock: () => {
          if (lockMode === 'null_lock') return null;
          return {
            tryLock: () => {
              if (lockMode === 'throw') {
                throw new Error('Simulated LockService crash');
              }
              if (lockMode === 'timeout' || lockHeld) {
                return false;
              }
              lockHeld = true;
              lockAcquireCount += 1;
              return true;
            },
            releaseLock: () => {
              if (lockHeld) {
                lockHeld = false;
                lockReleaseCount += 1;
              }
            },
          };
        },
      };
    },
  });

  Object.defineProperty(sandbox, 'CacheService', {
    configurable: true,
    enumerable: true,
    get() {
      if (cacheMode === 'null_service') return null;
      return {
        getScriptCache: () => {
          if (cacheMode === 'null_cache') return null;
          const baseCache: Record<string, unknown> = {
            get: (k: string) => {
              cacheReadCount += 1;
              if (cacheMode === 'throw_on_get') {
                throw new Error('Simulated ScriptCache.get failure');
              }
              return cacheMap.has(k) ? cacheMap.get(k)! : null;
            },
            getAll: (keys: string[]) => {
              cacheReadCount += 1;
              if (cacheMode === 'throw_on_get') {
                throw new Error('Simulated ScriptCache.getAll failure');
              }
              const out: Record<string, string> = {};
              for (const k of keys) {
                if (cacheMap.has(k)) out[k] = cacheMap.get(k)!;
              }
              return out;
            },
            put: (k: string, v: string) => {
              cacheWriteCount += 1;
              if (cacheMode === 'throw_on_put') {
                throw new Error('Simulated ScriptCache.put failure');
              }
              if (cacheMode === 'partial_write_drop_nonce' && k.startsWith('ctk_replay_nonce:')) {
                return;
              }
              if (cacheMode === 'partial_write_drop_job' && k.startsWith('ctk_replay_job:')) {
                return;
              }
              cacheMap.set(k, v);
            },
          };

          if (cacheMode !== 'normal_put_only') {
            baseCache.putAll = (entries: Record<string, string>) => {
              putAllCount += 1;
              cacheWriteCount += 1;
              if (cacheMode === 'throw_on_put') {
                throw new Error('Simulated ScriptCache.putAll failure');
              }
              for (const [k, v] of Object.entries(entries)) {
                if (cacheMode === 'partial_write_drop_nonce' && k.startsWith('ctk_replay_nonce:')) {
                  continue;
                }
                if (cacheMode === 'partial_write_drop_job' && k.startsWith('ctk_replay_job:')) {
                  continue;
                }
                cacheMap.set(k, v);
              }
            };
          }

          return baseCache;
        },
      };
    },
  });

  const context = vm.createContext(sandbox);
  const gasDir = path.resolve(process.cwd(), '..', 'gas');
  for (const file of ['Security.gs', 'Templates.gs', 'Mailer.gs', 'Main.gs']) {
    const src = fs.readFileSync(path.join(gasDir, file), 'utf8');
    vm.runInContext(src, context, { filename: file });
  }

  const doPost = context.doPost as HardeningGasHarness['doPost'];

  return {
    doPost,
    sentEmails,
    setProperty: (k: string, v: string | null) => {
      if (v === null) propsMap.delete(k);
      else propsMap.set(k, v);
    },
    setCacheMode: (mode) => {
      cacheMode = mode;
    },
    setLockMode: (mode) => {
      lockMode = mode;
    },
    setMailAppMode: (mode) => {
      mailAppMode = mode;
    },
    setRemainingQuota: (q) => {
      remainingQuota = q;
    },
    getMetrics: () => ({
      lockAcquireCount,
      lockReleaseCount,
      cacheReadCount,
      cacheWriteCount,
      putAllCount,
      cacheSize: cacheMap.size,
    }),
    resetMetrics: () => {
      lockAcquireCount = 0;
      lockReleaseCount = 0;
      cacheReadCount = 0;
      cacheWriteCount = 0;
      putAllCount = 0;
    },
    createFetchAdapter: () =>
      (async (_url: string | URL | Request, init?: RequestInit) => {
        const body = typeof init?.body === 'string' ? init.body : '';
        const text = doPost({ postData: { contents: body } }).getContent();
        return new Response(text, {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as typeof fetch,
  };
}

function createInMemoryQueuePrisma() {
  const notifications = new Map<string, any>();
  const queues = new Map<string, any>();
  const deliveryLogs: any[] = [];

  const mockPrisma: any = {
    emailTemplate: {
      findUnique: vi.fn(async () => null),
    },
    notificationPreference: {
      findUnique: vi.fn(async () => null),
    },
    emailNotification: {
      findUnique: vi.fn(async ({ where }: any) => {
        for (const item of notifications.values()) {
          if (where.dedupeKey && item.dedupeKey === where.dedupeKey) {
            return { ...item, queueItem: [...queues.values()].find((q) => q.notificationId === item.id) ?? null };
          }
          if (where.id && item.id === where.id) {
            return { ...item, queueItem: [...queues.values()].find((q) => q.notificationId === item.id) ?? null };
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = `notif-${notifications.size + 1}`;
        const { queueItem, ...rest } = data;
        const rec = { id, ...rest, createdAt: new Date(), updatedAt: new Date() };
        notifications.set(id, rec);
        let qRec = null;
        if (queueItem?.create) {
          const qId = `queue-${queues.size + 1}`;
          qRec = { id: qId, notificationId: id, ...queueItem.create };
          queues.set(qId, qRec);
        }
        return { ...rec, queueItem: qRec };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const updated = { ...notifications.get(where.id), ...data };
        notifications.set(where.id, updated);
        return updated;
      }),
    },
    emailQueue: {
      update: vi.fn(async ({ where, data }: any) => {
        const updated = { ...queues.get(where.id), ...data };
        queues.set(where.id, updated);
        return updated;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        if (where?.status === 'LOCKED') return [];
        return [...queues.values()]
          .filter((q) => ['QUEUED', 'RETRYING'].includes(q.status) && q.nextRetryAt <= where.nextRetryAt.lte)
          .map((q) => ({ ...q, notification: notifications.get(q.notificationId) }));
      }),
    },
    emailDeliveryLog: {
      create: vi.fn(async ({ data }: any) => {
        deliveryLogs.push(data);
        return data;
      }),
      count: vi.fn(async () => 0),
      findFirst: vi.fn(async () => null),
    },
    auditLog: {
      create: vi.fn(async () => ({})),
    },
  };

  return { mockPrisma, notifications, queues, deliveryLogs };
}

describe('CTK-EMAIL-01 BATCH 01 & 02: Final Security Hardening & Cross-Stack GAS VM Integration', () => {
  let gas: HardeningGasHarness;

  beforeEach(() => {
    vi.restoreAllMocks();
    gas = createHardeningGasHarness(100);
  });

  function buildSignedSend(overrides?: {
    environment?: string;
    jobId?: string;
    nonce?: string;
    secret?: string;
    to?: string;
    templateCode?: 'VERIFY_EMAIL' | 'PASSWORD_RESET' | 'SECURITY_ALERT' | 'SYSTEM_ANNOUNCEMENT';
    variables?: Record<string, string | number | boolean>;
  }) {
    const templateCode = overrides?.templateCode ?? 'SECURITY_ALERT';
    return signGasRequest({
      environment: overrides?.environment ?? 'staging',
      jobId: overrides?.jobId ?? crypto.randomUUID(),
      nonce: overrides?.nonce,
      secret: overrides?.secret ?? TEST_SECRET,
      payload: {
        action: 'send',
        to: overrides?.to ?? ALLOWLIST_EMAIL,
        templateCode,
        isMandatory: templateCode !== 'SYSTEM_ANNOUNCEMENT',
        category: templateCode === 'SYSTEM_ANNOUNCEMENT' ? 'SYSTEM_ANNOUNCEMENT' : 'SECURITY_ALERT',
        variables: overrides?.variables ?? { displayName: '測試同學', eventType: '安全稽核驗證' },
      },
    });
  }

  // 1. CacheService null / exception / partial-write Fail-Closed
  it('fails closed without sending email when CacheService is null, throws, or experiences partial write', () => {
    const cases: Array<{ mode: CacheMode; expectedCode: string }> = [
      { mode: 'null_service', expectedCode: 'REPLAY_CACHE_UNAVAILABLE' },
      { mode: 'null_cache', expectedCode: 'REPLAY_CACHE_UNAVAILABLE' },
      { mode: 'throw_on_get', expectedCode: 'REPLAY_CACHE_ERROR' },
      { mode: 'throw_on_put', expectedCode: 'REPLAY_CACHE_ERROR' },
      { mode: 'partial_write_drop_nonce', expectedCode: 'REPLAY_CACHE_WRITE_FAILED' },
      { mode: 'partial_write_drop_job', expectedCode: 'REPLAY_CACHE_WRITE_FAILED' },
    ];

    for (const tc of cases) {
      const localGas = createHardeningGasHarness(100);
      localGas.setCacheMode(tc.mode);
      const envReq = buildSignedSend();
      const res = JSON.parse(localGas.doPost({ postData: { contents: JSON.stringify(envReq) } }).getContent());

      expect(res.ok).toBe(false);
      expect(res.status).toBe('RETRY_SCHEDULED');
      expect(res.errorCode).toBe(tc.expectedCode);
      expect(res.retryable).toBe(true);
      expect(localGas.sentEmails).toHaveLength(0);
      // Lock MUST always be released even on cache failures
      expect(localGas.getMetrics().lockAcquireCount).toBe(1);
      expect(localGas.getMetrics().lockReleaseCount).toBe(1);
    }
  });

  // 2. LockService absent / null / timeout / throw Fail-Closed
  it('fails closed when LockService is missing, returns null, times out, or throws', () => {
    const cases: Array<{ mode: LockMode; expectedCode: string }> = [
      { mode: 'undefined_service', expectedCode: 'REPLAY_LOCK_UNAVAILABLE' },
      { mode: 'null_lock', expectedCode: 'REPLAY_LOCK_UNAVAILABLE' },
      { mode: 'timeout', expectedCode: 'REPLAY_LOCK_TIMEOUT' },
      { mode: 'throw', expectedCode: 'REPLAY_LOCK_ERROR' },
    ];

    for (const tc of cases) {
      const localGas = createHardeningGasHarness(100);
      localGas.setLockMode(tc.mode);
      const envReq = buildSignedSend();
      const res = JSON.parse(localGas.doPost({ postData: { contents: JSON.stringify(envReq) } }).getContent());

      expect(res.ok).toBe(false);
      expect(res.status).toBe('RETRY_SCHEDULED');
      expect(res.errorCode).toBe(tc.expectedCode);
      expect(res.retryable).toBe(true);
      expect(localGas.sentEmails).toHaveLength(0);
      expect(localGas.getMetrics().cacheWriteCount).toBe(0);
    }
  });

  // 3. Duplicate jobId / duplicate nonce independently rejected
  it('rejects duplicate jobId (fresh nonce) and duplicate nonce (fresh jobId) with REPLAY_DETECTED', () => {
    const jobId = crypto.randomUUID();
    const nonce = crypto.randomBytes(16).toString('hex');

    const first = buildSignedSend({ jobId, nonce });
    const r1 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(first) } }).getContent());
    expect(r1.ok).toBe(true);
    expect(gas.getMetrics().putAllCount).toBe(1);

    const dupJob = buildSignedSend({ jobId, nonce: crypto.randomBytes(16).toString('hex') });
    const r2 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(dupJob) } }).getContent());
    expect(r2.ok).toBe(false);
    expect(r2.status).toBe('FAILED');
    expect(r2.errorCode).toBe('REPLAY_DETECTED');
    expect(r2.retryable).toBe(false);

    const dupNonce = buildSignedSend({ jobId: crypto.randomUUID(), nonce });
    const r3 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(dupNonce) } }).getContent());
    expect(r3.ok).toBe(false);
    expect(r3.status).toBe('FAILED');
    expect(r3.errorCode).toBe('REPLAY_DETECTED');
    expect(r3.retryable).toBe(false);

    expect(gas.sentEmails).toHaveLength(1);
  });

  // 4. Five or more concurrent replay bursts (6 groups x 6 concurrent calls = 36 total)
  it('blocks 6 independent concurrent replay bursts so strictly 1 email dispatches per unique request', async () => {
    const burstCount = 6;
    const concurrencyPerBurst = 6;

    for (let b = 0; b < burstCount; b++) {
      const req = buildSignedSend({
        jobId: `burst-${b}-${crypto.randomUUID()}`,
        nonce: crypto.randomBytes(16).toString('hex'),
      });
      const raw = JSON.stringify(req);

      const results = await Promise.all(
        Array.from({ length: concurrencyPerBurst }, () =>
          Promise.resolve().then(() => JSON.parse(gas.doPost({ postData: { contents: raw } }).getContent()))
        )
      );

      const accepted = results.filter((r) => r.ok === true);
      const replayed = results.filter((r) => r.ok === false && r.errorCode === 'REPLAY_DETECTED' && r.retryable === false);
      expect(accepted).toHaveLength(1);
      expect(replayed).toHaveLength(concurrencyPerBurst - 1);
    }

    expect(gas.sentEmails).toHaveLength(burstCount);
    expect(gas.getMetrics().lockAcquireCount).toBe(burstCount * concurrencyPerBurst);
    expect(gas.getMetrics().lockReleaseCount).toBe(burstCount * concurrencyPerBurst);
  });

  // 5. Staging empty allowlist Fail-Closed (GAS + Backend PersistentEmailService + Admin Test Send)
  it('enforces fail-closed STAGING_ALLOWLIST_REQUIRED on both GAS and Backend when Staging allowlist is empty', async () => {
    // 5a. GAS empty allowlist in staging
    gas.setProperty('CTK_TEST_RECIPIENT_ALLOWLIST', '');
    const req = buildSignedSend();
    const gasRes = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    expect(gasRes.ok).toBe(false);
    expect(gasRes.status).toBe('FAILED');
    expect(gasRes.errorCode).toBe('STAGING_ALLOWLIST_REQUIRED');
    expect(gasRes.retryable).toBe(false);
    expect(gas.sentEmails).toHaveLength(0);
    expect(gas.getMetrics().cacheWriteCount).toBe(0);

    // 5b. Backend PersistentEmailService empty allowlist in staging
    const store = createInMemoryQueuePrisma();
    const fetchSpy = vi.fn();
    const provider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/staging-test/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });
    const svc = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider,
      emailEnvironment: 'staging',
      testRecipientAllowlist: '',
    });

    const backendRes = await svc.enqueueAndDispatch({
      userId: 'u-staging',
      recipientEmail: ALLOWLIST_EMAIL,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: { displayName: '測試同學', eventType: '測試' },
      dedupeKey: 'staging:empty-allowlist:1',
    });
    expect(backendRes.status).toBe('SUPPRESSED');
    expect(backendRes.suppressedReason).toBe('STAGING_ALLOWLIST_REQUIRED');
    expect(fetchSpy).not.toHaveBeenCalled();

    // 5c. Admin test-send also fails closed when Staging allowlist is empty
    await expect(
      svc.sendAdminTestEmail({
        adminId: 'admin-1',
        adminEmail: 'admin@codetoknow.edu',
        recipientEmail: 'admin@codetoknow.edu',
      })
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'STAGING_ALLOWLIST_REQUIRED',
    });
  });

  // 6. Staging explicitly blocks Production origins (before Replay Cache)
  it('blocks Production origins in Staging GAS before writing Replay Cache', () => {
    const prodOrigins = [
      'https://code-to-know-web.onrender.com',
      'https://code-to-know-api.onrender.com',
      'https://codetoknow.tw',
      'https://www.codetoknow.tw',
    ];

    for (const prodOrigin of prodOrigins) {
      const localGas = createHardeningGasHarness(100);
      localGas.setProperty('CTK_ALLOWED_ORIGIN', prodOrigin);
      const req = buildSignedSend();
      const res = JSON.parse(localGas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());

      expect(res.ok).toBe(false);
      expect(res.status).toBe('FAILED');
      expect(res.errorCode).toBe('PRODUCTION_ORIGIN_BLOCKED_IN_STAGING');
      expect(res.retryable).toBe(false);
      expect(localGas.sentEmails).toHaveLength(0);
      expect(localGas.getMetrics().cacheWriteCount).toBe(0);
    }
  });

  // 7. Missing or invalid CTK_ENV Fail-Closed
  it('fails closed with INVALID_CTK_ENV when CTK_ENV is missing, empty, or invalid', () => {
    for (const invalidEnv of [null, '', 'dev', 'prod', 'local']) {
      const localGas = createHardeningGasHarness(100);
      localGas.setProperty('CTK_ENV', invalidEnv);
      const req = buildSignedSend({ environment: invalidEnv || 'staging' });
      const res = JSON.parse(localGas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());

      expect(res.ok).toBe(false);
      expect(res.status).toBe('FAILED');
      expect(res.errorCode).toBe('INVALID_CTK_ENV');
      expect(res.retryable).toBe(false);
      expect(localGas.sentEmails).toHaveLength(0);
      expect(localGas.getMetrics().cacheWriteCount).toBe(0);
    }
  });

  // 8. Missing or invalid GAS_ENVIRONMENT never derives from NODE_ENV
  it('rejects missing/invalid GAS_ENVIRONMENT and never infers email environment from NODE_ENV', () => {
    expect(
      () =>
        new GasEmailProvider({
          webhookUrl: 'https://script.google.com/macros/s/fake/exec',
          hmacSecret: TEST_SECRET,
          environment: '',
        })
    ).toThrow(/GAS_ENVIRONMENT/);

    expect(
      () =>
        new GasEmailProvider({
          webhookUrl: 'https://script.google.com/macros/s/fake/exec',
          hmacSecret: TEST_SECRET,
          environment: 'invalid_env',
        })
    ).toThrow(/GAS_ENVIRONMENT/);

    // resolveConfiguredEmailProvider MUST fail closed to DisabledEmailProvider when GAS_ENVIRONMENT is missing
    const resolvedMissing = resolveConfiguredEmailProvider({
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'gas',
      GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
      GAS_HMAC_SECRET: TEST_SECRET,
      GAS_ENVIRONMENT: undefined,
    });
    expect(resolvedMissing).toBeInstanceOf(DisabledEmailProvider);

    // Staging DB context MUST reject non-staging GAS_ENVIRONMENT
    const resolvedMismatch = resolveConfiguredEmailProvider({
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'gas',
      STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
      GAS_ENVIRONMENT: 'production',
      GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
      GAS_HMAC_SECRET: TEST_SECRET,
    });
    expect(resolvedMismatch).toBeInstanceOf(DisabledEmailProvider);

    // Explicit GAS_ENVIRONMENT=staging resolves GasEmailProvider
    const resolvedValid = resolveConfiguredEmailProvider({
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'gas',
      STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
      GAS_ENVIRONMENT: 'staging',
      GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
      GAS_HMAC_SECRET: TEST_SECRET,
    });
    expect(resolvedValid).toBeInstanceOf(GasEmailProvider);
    expect((resolvedValid as GasEmailProvider).getEnvironment()).toBe('staging');
  });

  // 9. HMAC mismatch + actionPath validated BEFORE Replay Cache write
  it('rejects HMAC mismatch and invalid actionPath BEFORE writing to Replay Cache', () => {
    const sharedJobId = crypto.randomUUID();
    const sharedNonce = crypto.randomBytes(16).toString('hex');

    // 9a. Wrong HMAC secret -> REJECTED_SIGNATURE, 0 cache writes
    const badHmac = buildSignedSend({
      jobId: sharedJobId,
      nonce: sharedNonce,
      secret: WRONG_SECRET,
    });
    const rBadHmac = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badHmac) } }).getContent());
    expect(rBadHmac.ok).toBe(false);
    expect(rBadHmac.status).toBe('REJECTED_SIGNATURE');
    expect(rBadHmac.errorCode).toBe('INVALID_SIGNATURE');
    expect(rBadHmac.retryable).toBe(false);
    expect(gas.getMetrics().cacheWriteCount).toBe(0);

    // 9b. Invalid external actionPath -> INVALID_ACTION_PATH, 0 cache writes, 0 lock acquisitions
    const badPath = buildSignedSend({
      jobId: sharedJobId,
      nonce: sharedNonce,
      templateCode: 'VERIFY_EMAIL',
      variables: { displayName: '測試員', actionPath: 'https://phishing.evil/verify?t=1' },
    });
    const rBadPath = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badPath) } }).getContent());
    expect(rBadPath.ok).toBe(false);
    expect(rBadPath.status).toBe('FAILED');
    expect(rBadPath.errorCode).toBe('INVALID_ACTION_PATH');
    expect(rBadPath.retryable).toBe(false);
    expect(gas.getMetrics().lockAcquireCount).toBe(0);
    expect(gas.getMetrics().cacheWriteCount).toBe(0);

    // 9c. Missing actionPath for PASSWORD_RESET -> INVALID_ACTION_PATH, 0 cache writes
    const missingPath = buildSignedSend({
      jobId: sharedJobId,
      nonce: sharedNonce,
      templateCode: 'PASSWORD_RESET',
      variables: { displayName: '測試員' },
    });
    const rMissing = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(missingPath) } }).getContent());
    expect(rMissing.ok).toBe(false);
    expect(rMissing.errorCode).toBe('INVALID_ACTION_PATH');
    expect(gas.getMetrics().cacheWriteCount).toBe(0);

    // 9d. Valid request reusing the unconsumed jobId & nonce now succeeds
    const valid = buildSignedSend({
      jobId: sharedJobId,
      nonce: sharedNonce,
      templateCode: 'VERIFY_EMAIL',
      variables: { displayName: '測試員', actionPath: '/#verify-email?token=good123' },
    });
    const rValid = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(valid) } }).getContent());
    expect(rValid.ok).toBe(true);
    expect(gas.sentEmails).toHaveLength(1);
  });

  // 10. Backend legitimate backoff retry uses distinct attemptJobId while exact request replay stays blocked
  it('uses distinct attemptJobId on legitimate Backend backoff retries while blocking exact attempt replay against real GAS VM', async () => {
    const store = createInMemoryQueuePrisma();
    const capturedBodies: string[] = [];
    const baseAdapter = gas.createFetchAdapter();

    const capturingFetch: typeof fetch = async (url, init) => {
      if (typeof init?.body === 'string') {
        capturedBodies.push(init.body);
      }
      return baseAdapter(url, init);
    };

    const provider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/staging-vm/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: capturingFetch,
    });

    const svc = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider,
      emailEnvironment: 'staging',
      testRecipientAllowlist: ALLOWLIST_EMAIL,
    });

    // Attempt 1: GAS records replay entry for <jobId>:a1, then MailApp throws transient error
    gas.setMailAppMode('transient_throw');
    const firstRes = await svc.enqueueAndDispatch({
      userId: 'u-retry-1',
      recipientEmail: ALLOWLIST_EMAIL,
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      persistedPayload: { title: '重試通知', summary: '第一次嘗試暫時失敗' },
      dedupeKey: 'retry:attempt-jobid:1',
    });

    expect(firstRes.status).toBe('QUEUED');
    expect(firstRes.attemptStatus).toBe('RETRY_SCHEDULED');
    expect(firstRes.jobId).toBeTruthy();
    expect(firstRes.attemptJobId).toBe(buildAttemptJobId(firstRes.jobId!, 1));
    expect(gas.sentEmails).toHaveLength(0);
    expect(capturedBodies).toHaveLength(1);

    // Replaying exact attempt 1 HTTP request MUST still be blocked by Replay Protection!
    const replayAttempt1 = JSON.parse(
      gas.doPost({ postData: { contents: capturedBodies[0] } }).getContent()
    );
    expect(replayAttempt1.ok).toBe(false);
    expect(replayAttempt1.errorCode).toBe('REPLAY_DETECTED');
    expect(replayAttempt1.retryable).toBe(false);

    // Attempt 2: MailApp recovers, queue item becomes due, legitimate backoff retry uses <jobId>:a2 + fresh nonce
    gas.setMailAppMode('normal');
    const qRecord = [...store.queues.values()][0];
    qRecord.nextRetryAt = new Date(Date.now() - 1000);

    const sweep = await svc.processDueQueue(10);
    expect(sweep.processed).toBe(1);
    expect(sweep.succeeded).toBe(1);
    expect(gas.sentEmails).toHaveLength(1);
    expect(capturedBodies).toHaveLength(2);

    const env1 = JSON.parse(capturedBodies[0]);
    const env2 = JSON.parse(capturedBodies[1]);
    expect(env1.jobId).toBe(buildAttemptJobId(firstRes.jobId!, 1));
    expect(env2.jobId).toBe(buildAttemptJobId(firstRes.jobId!, 2));
    expect(env1.jobId).not.toBe(env2.jobId);
    expect(env1.nonce).not.toBe(env2.nonce);
    expect(store.deliveryLogs).toHaveLength(2);
    expect(store.deliveryLogs[0].jobId).toBe(env1.jobId);
    expect(store.deliveryLogs[1].jobId).toBe(env2.jobId);
    expect(store.deliveryLogs[1].status).toBe('ACCEPTED_BY_GAS');
  });

  // 11. Legacy emailService downgrade path blocked in BOTH auth.service.ts AND EmailService
  it('blocks legacy emailService downgrade in auth.service.ts and blocks GasEmailProvider inside legacy EmailService', async () => {
    // 11a. authService.requestPasswordReset when persistentEmailService.notifySafely returns null MUST NOT call legacy emailService
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-no-fallback',
      email: 'outside@example.com',
      displayName: '測試用戶',
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: null,
    } as any);
    vi.spyOn(prisma.passwordResetToken, 'updateMany').mockResolvedValue({ count: 0 } as any);
    vi.spyOn(prisma.passwordResetToken, 'create').mockResolvedValue({ id: 'prt-fb-1' } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-fb-1' } as any);
    vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue(null);
    const legacyResetSpy = vi.spyOn(emailService, 'sendPasswordResetEmail');
    const legacyVerifySpy = vi.spyOn(emailService, 'sendVerificationEmail');

    const resetRes = await authService.requestPasswordReset('outside@example.com');
    expect(resetRes.success).toBe(true);
    expect(legacyResetSpy).not.toHaveBeenCalled();

    // 11b. authService.resendVerificationEmail when notifySafely returns null MUST NOT call legacy emailService
    vi.spyOn(prisma.emailVerificationToken, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) =>
      cb({
        emailVerificationToken: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          create: vi.fn().mockResolvedValue({ id: 'ev-1' }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      })
    );
    const resendRes = await authService.resendVerificationEmail('user-no-fallback');
    expect(resendRes.success).toBe(true);
    expect(legacyVerifySpy).not.toHaveBeenCalled();

    // 11c. Direct invocation of legacy EmailService wired to GasEmailProvider MUST fail closed (0 HTTP calls)
    const fetchSpy = vi.fn();
    const gasProvider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/staging-vm/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });
    const legacySvc = new EmailService(gasProvider);
    const vRes = await legacySvc.sendVerificationEmail('outside@example.com', 'raw-token');
    expect(vRes.success).toBe(false);
    expect(vRes.status).toBe('DISABLED');
    expect(vRes.error).toContain('LEGACY_EMAIL_SERVICE_BLOCKED');

    const pRes = await legacySvc.sendPasswordResetEmail('outside@example.com', 'raw-token');
    expect(pRes.success).toBe(false);
    expect(pRes.status).toBe('DISABLED');
    expect(pRes.error).toContain('LEGACY_EMAIL_SERVICE_BLOCKED');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // 12. Full Backend GasEmailProvider <-> GAS VM cross-stack signing & error classification parity
  it('completes end-to-end Backend GasEmailProvider <-> GAS VM signed health, send, and consistent error classification', async () => {
    const provider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/staging-vm/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: gas.createFetchAdapter(),
    });

    // Signed health probe
    const health = await provider.checkHealth();
    expect(health.ok).toBe(true);
    expect(health.environment).toBe('staging');
    expect(health.remainingDailyQuota).toBe(100);
    expect(health.mandatoryReserve).toBe(15);

    // Valid signed send across Backend -> GAS VM
    const okSend = await provider.sendTemplate({
      jobId: `${crypto.randomUUID()}:a1`,
      to: ALLOWLIST_EMAIL,
      templateCode: 'VERIFY_EMAIL',
      isMandatory: true,
      category: 'EMAIL_VERIFICATION',
      variables: {
        displayName: '跨端整合學員',
        actionPath: '/#verify-email?token=cross-stack-tok',
        expiresMinutes: 1440,
      },
    });
    expect(okSend.ok).toBe(true);
    expect(okSend.status).toBe('ACCEPTED_BY_GAS');
    expect(okSend.retryable).toBe(false);
    expect(okSend.remainingDailyQuota).toBe(99);
    expect(gas.sentEmails).toHaveLength(1);

    // Consistent non-retryable classification for Staging allowlist rejection
    const rejectedAllowlist = await provider.sendTemplate({
      jobId: `${crypto.randomUUID()}:a1`,
      to: 'not-allowlisted@example.com',
      templateCode: 'SECURITY_ALERT',
      isMandatory: true,
      category: 'SECURITY_ALERT',
      variables: { displayName: '非白名單' },
    });
    expect(rejectedAllowlist.ok).toBe(false);
    expect(rejectedAllowlist.status).toBe('FAILED');
    expect(rejectedAllowlist.errorCode).toBe('RECIPIENT_NOT_IN_TEST_ALLOWLIST');
    expect(rejectedAllowlist.retryable).toBe(false);

    // Consistent retryable classification for CacheService error
    gas.setCacheMode('throw_on_put');
    const cacheErrRes = await provider.sendTemplate({
      jobId: `${crypto.randomUUID()}:a1`,
      to: ALLOWLIST_EMAIL,
      templateCode: 'SECURITY_ALERT',
      isMandatory: true,
      category: 'SECURITY_ALERT',
      variables: { displayName: '快取異常' },
    });
    expect(cacheErrRes.ok).toBe(false);
    expect(cacheErrRes.status).toBe('RETRY_SCHEDULED');
    expect(cacheErrRes.errorCode).toBe('REPLAY_CACHE_ERROR');
    expect(cacheErrRes.retryable).toBe(true);

    // Consistent non-retryable signature rejection when HMAC secret mismatches
    gas.setCacheMode('normal_putAll');
    const badProvider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/staging-vm/exec',
      hmacSecret: WRONG_SECRET,
      environment: 'staging',
      fetchImpl: gas.createFetchAdapter(),
    });
    const sigReject = await badProvider.sendTemplate({
      jobId: `${crypto.randomUUID()}:a1`,
      to: ALLOWLIST_EMAIL,
      templateCode: 'SECURITY_ALERT',
      isMandatory: true,
      category: 'SECURITY_ALERT',
      variables: { displayName: '錯簽章' },
    });
    expect(sigReject.ok).toBe(false);
    expect(sigReject.status).toBe('REJECTED_SIGNATURE');
    expect(sigReject.errorCode).toBe('INVALID_SIGNATURE');
    expect(sigReject.retryable).toBe(false);
  });

  // 14. Designated EMAIL_FROM, GMAIL_SENDER_NAME, GAS_EXPECTED_SENDER_EMAIL & Staging allowlist Fail-Closed guards
  it('enforces designated EMAIL_FROM, GMAIL_SENDER_NAME, GAS_EXPECTED_SENDER_EMAIL, and non-empty Staging allowlist fail-closed', () => {
    // Mismatched EMAIL_FROM -> DisabledEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gas',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'noreply@codetoknow.edu',
        GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
        GAS_HMAC_SECRET: TEST_SECRET,
      })
    ).toBeInstanceOf(DisabledEmailProvider);

    // Mismatched GAS_EXPECTED_SENDER_EMAIL -> DisabledEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gas',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'codetoknow.notification@gmail.com',
        GAS_EXPECTED_SENDER_EMAIL: 'wrong@example.com',
        GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
        GAS_HMAC_SECRET: TEST_SECRET,
      })
    ).toBeInstanceOf(DisabledEmailProvider);

    // Brand leakage / wrong GMAIL_SENDER_NAME -> DisabledEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gas',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'codetoknow.notification@gmail.com',
        GMAIL_SENDER_NAME: 'CHUANG',
        GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
        GAS_HMAC_SECRET: TEST_SECRET,
      })
    ).toBeInstanceOf(DisabledEmailProvider);

    // Empty EMAIL_TEST_RECIPIENT_ALLOWLIST explicitly provided in staging -> DisabledEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gas',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'codetoknow.notification@gmail.com',
        GMAIL_SENDER_NAME: 'CODE TO KNOW',
        EMAIL_TEST_RECIPIENT_ALLOWLIST: '',
        GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
        GAS_HMAC_SECRET: TEST_SECRET,
      })
    ).toBeInstanceOf(DisabledEmailProvider);

    // Wrong GMAIL_SENDER_EMAIL under gmail_oauth -> DisabledEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gmail_oauth',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'codetoknow.notification@gmail.com',
        GMAIL_SENDER_EMAIL: 'noreply@codetoknow.edu',
        GMAIL_SENDER_NAME: 'CODE TO KNOW',
        GMAIL_OAUTH_CLIENT_ID: 'cid',
        GMAIL_OAUTH_CLIENT_SECRET: 'csec',
        GMAIL_OAUTH_REFRESH_TOKEN: '1//ref',
      })
    ).toBeInstanceOf(DisabledEmailProvider);

    // Properly aligned Staging GAS config resolves GasEmailProvider
    expect(
      resolveConfiguredEmailProvider({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'gas',
        GAS_ENVIRONMENT: 'staging',
        EMAIL_FROM: 'codetoknow.notification@gmail.com',
        GAS_EXPECTED_SENDER_EMAIL: 'codetoknow.notification@gmail.com',
        GMAIL_SENDER_NAME: 'CODE TO KNOW',
        EMAIL_TEST_RECIPIENT_ALLOWLIST: ALLOWLIST_EMAIL,
        GAS_WEBHOOK_URL: 'https://script.google.com/macros/s/fake/exec',
        GAS_HMAC_SECRET: TEST_SECRET,
      })
    ).toBeInstanceOf(GasEmailProvider);

    const envExample = fs.readFileSync(path.resolve(__dirname, '..', '.env.example'), 'utf8');
    expect(envExample).toContain('EMAIL_FROM="codetoknow.notification@gmail.com"');
    expect(envExample).toContain('GMAIL_SENDER_NAME="CODE TO KNOW"');
    expect(envExample).toContain('GAS_EXPECTED_SENDER_EMAIL="codetoknow.notification@gmail.com"');
    expect(envExample.toUpperCase()).not.toContain('CHUANG');
  });
});
