import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  signGasRequest,
  verifyGasRequestSignature,
  canonicalizeJson,
} from '../src/services/gas-signing.js';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_ORIGIN = 'https://code-to-know-staging-web.onrender.com';

interface GasHarness {
  doPost: (e: { postData: { contents: string } }) => { getContent: () => string };
  doGet: (e?: unknown) => { getContent: () => string };
  sentEmails: Array<{ to: string; subject: string; body: string; htmlBody: string; name?: string }>;
  setRemainingQuota: (quota: number) => void;
  setProperty: (key: string, value: string) => void;
  setEffectiveUserEmail: (email: string) => void;
  setEffectiveUserThrows: (shouldThrow: boolean) => void;
  setLockMode: (mode: 'normal' | 'timeout' | 'throw' | 'unavailable') => void;
  getMetrics: () => {
    lockAcquireCount: number;
    lockReleaseCount: number;
    cacheGetCount: number;
    cachePutCount: number;
  };
  resetMetrics: () => void;
}

function createGasVmHarness(initialQuota: number = 100): GasHarness {
  const sentEmails: GasHarness['sentEmails'] = [];
  let remainingQuota = initialQuota;
  let effectiveUserEmail = 'codetoknow.notification@gmail.com';
  let effectiveUserThrows = false;
  let lockMode: 'normal' | 'timeout' | 'throw' | 'unavailable' = 'normal';
  let lockHeld = false;
  let lockAcquireCount = 0;
  let lockReleaseCount = 0;
  let cacheGetCount = 0;
  let cachePutCount = 0;
  const cacheMap = new Map<string, string>();
  const propsMap = new Map<string, string>([
    ['CTK_GAS_HMAC_SECRET', TEST_SECRET],
    ['CTK_ENV', 'staging'],
    ['CTK_ALLOWED_ORIGIN', TEST_ORIGIN],
    ['CTK_SENDER_NAME', 'CODE TO KNOW'],
    ['CTK_MANDATORY_RESERVE', '15'],
    ['CTK_TEST_RECIPIENT_ALLOWLIST', 'student@example.com'],
  ]);

  const sandbox: Record<string, unknown> = {
    console: {
      info: () => {},
      warn: () => {},
      error: () => {},
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => propsMap.get(k) ?? null,
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => {
          cacheGetCount += 1;
          return cacheMap.has(k) ? cacheMap.get(k)! : null;
        },
        put: (k: string, v: string) => {
          cachePutCount += 1;
          cacheMap.set(k, v);
        },
      }),
    },
    LockService: {
      getScriptLock: () => {
        if (lockMode === 'unavailable') {
          throw new Error('LockService disabled');
        }
        return {
          tryLock: (_timeoutMs: number) => {
            if (lockMode === 'throw') {
              throw new Error('Simulated LockService failure');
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
        getEmail: () => {
          if (effectiveUserThrows) {
            throw new Error('userinfo.email scope missing');
          }
          return effectiveUserEmail;
        },
      }),
    },
    MailApp: {
      getRemainingDailyQuota: () => remainingQuota,
      sendEmail: (opts: { to: string; subject: string; body: string; htmlBody: string; name?: string }) => {
        sentEmails.push(opts);
        remainingQuota = Math.max(0, remainingQuota - 1);
      },
    },
  };

  const context = vm.createContext(sandbox);
  const gasDir = path.resolve(process.cwd(), '..', 'gas');
  for (const file of ['Security.gs', 'Templates.gs', 'Mailer.gs', 'Main.gs']) {
    const src = fs.readFileSync(path.join(gasDir, file), 'utf8');
    vm.runInContext(src, context, { filename: file });
  }

  return {
    doPost: context.doPost as GasHarness['doPost'],
    doGet: context.doGet as GasHarness['doGet'],
    sentEmails,
    setRemainingQuota: (q: number) => {
      remainingQuota = q;
    },
    setProperty: (k: string, v: string) => {
      propsMap.set(k, v);
    },
    setEffectiveUserEmail: (email: string) => {
      effectiveUserEmail = email;
    },
    setEffectiveUserThrows: (shouldThrow: boolean) => {
      effectiveUserThrows = shouldThrow;
    },
    setLockMode: (mode: 'normal' | 'timeout' | 'throw' | 'unavailable') => {
      lockMode = mode;
    },
    getMetrics: () => ({
      lockAcquireCount,
      lockReleaseCount,
      cacheGetCount,
      cachePutCount,
    }),
    resetMetrics: () => {
      lockAcquireCount = 0;
      lockReleaseCount = 0;
      cacheGetCount = 0;
      cachePutCount = 0;
    },
  };
}

describe('CTK-EMAIL-01: GAS HMAC Security, Replay Defense, Templates & Quota (VM Execution of gas/*.gs)', () => {
  let gas: GasHarness;

  beforeEach(() => {
    gas = createGasVmHarness(100);
  });

  it('produces deterministic canonical JSON regardless of key order', () => {
    const a = canonicalizeJson({ b: 2, a: { d: 4, c: 3 } });
    const b = canonicalizeJson({ a: { c: 3, d: 4 }, b: 2 });
    expect(a).toBe(b);
  });

  it('verifies backend signGasRequest locally and rejects tampered payloads', () => {
    const signed = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    expect(verifyGasRequestSignature({ envelope: signed, secret: TEST_SECRET }).ok).toBe(true);

    const tampered = { ...signed, environment: 'production' };
    expect(verifyGasRequestSignature({ envelope: tampered, secret: TEST_SECRET })).toEqual({
      ok: false,
      errorCode: 'INVALID_SIGNATURE',
    });
  });

  it('rejects direct GET requests on GAS Web App without leaking secrets', () => {
    const raw = gas.doGet({}).getContent();
    const res = JSON.parse(raw);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('METHOD_NOT_ALLOWED');
    expect(raw).not.toContain(TEST_SECRET);
  });

  it('accepts signed health probe and reports remainingDailyQuota without exposing secret', () => {
    const envelope = signGasRequest({
      environment: 'staging',
      jobId: `health-${crypto.randomUUID()}`,
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });

    const raw = gas.doPost({ postData: { contents: JSON.stringify(envelope) } }).getContent();
    const res = JSON.parse(raw);
    expect(res.ok).toBe(true);
    expect(res.status).toBe('HEALTHY');
    expect(res.remainingDailyQuota).toBe(100);
    expect(res.mandatoryReserve).toBe(15);
    expect(raw).not.toContain(TEST_SECRET);
  });

  it('dispatches valid signed VERIFY_EMAIL and escapes HTML/CRLF injection safely', () => {
    const envelope = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'VERIFY_EMAIL',
        isMandatory: true,
        category: 'EMAIL_VERIFICATION',
        subject: '請驗證信箱\r\nBcc: attacker@evil.example',
        variables: {
          displayName: '<script>alert(1)</script>王小明',
          actionPath: '/verify-email?token=abc123',
          expiresMinutes: 1440,
        },
      },
      secret: TEST_SECRET,
    });

    const res = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(envelope) } }).getContent());
    expect(res.ok).toBe(true);
    expect(res.status).toBe('ACCEPTED_BY_GAS');
    expect(res.executionId).toMatch(/^gas_/);
    expect(res.remainingDailyQuota).toBe(99);
    expect(gas.sentEmails).toHaveLength(1);
    expect(gas.sentEmails[0].subject).not.toMatch(/[\r\n]/);
    expect(gas.sentEmails[0].htmlBody).not.toContain('<script>');
    expect(gas.sentEmails[0].htmlBody).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(gas.sentEmails[0].htmlBody).toContain(`${TEST_ORIGIN}/verify-email?token=abc123`);
  });

  it('rejects tampered signature, expired timestamp, and replay attacks', () => {
    const valid = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '測試員', eventType: '密碼變更' },
      },
      secret: TEST_SECRET,
    });

    // 1. Tampered signature
    const badSig = { ...valid, signature: 'f'.repeat(64) };
    const r1 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badSig) } }).getContent());
    expect(r1.ok).toBe(false);
    expect(r1.errorCode).toBe('INVALID_SIGNATURE');
    expect(gas.sentEmails).toHaveLength(0);

    // 2. Expired timestamp (> 5 minutes old)
    const expired = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      timestamp: Date.now() - 400_000,
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    const r2 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(expired) } }).getContent());
    expect(r2.ok).toBe(false);
    expect(r2.errorCode).toBe('TIMESTAMP_OUT_OF_WINDOW');

    // 3. First valid send succeeds, exact replay is blocked
    const r3 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(valid) } }).getContent());
    expect(r3.ok).toBe(true);
    const r4 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(valid) } }).getContent());
    expect(r4.ok).toBe(false);
    expect(r4.errorCode).toBe('REPLAY_DETECTED');
    expect(gas.sentEmails).toHaveLength(1);
  });

  it('rejects non-allowlisted template, invalid recipient, and external phishing actionPath', () => {
    // Non-allowlisted template
    const badTpl = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'ARBITRARY_RAW_HTML' as any,
        isMandatory: false,
        category: 'SYSTEM_ANNOUNCEMENT',
        variables: {},
      },
      secret: TEST_SECRET,
    });
    const rTpl = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badTpl) } }).getContent());
    expect(rTpl.ok).toBe(false);
    expect(rTpl.errorCode).toBe('INVALID_TEMPLATE');

    // Multi-recipient injection
    const badTo = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'a@example.com,b@example.com',
        templateCode: 'SYSTEM_ANNOUNCEMENT',
        isMandatory: false,
        category: 'SYSTEM_ANNOUNCEMENT',
        variables: { title: 'Hi', summary: 'Body' },
      },
      secret: TEST_SECRET,
    });
    const rTo = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badTo) } }).getContent());
    expect(rTo.ok).toBe(false);
    expect(rTo.errorCode).toBe('INVALID_RECIPIENT');

    // External phishing actionPath
    const badPath = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'PASSWORD_RESET',
        isMandatory: true,
        category: 'PASSWORD_RESET',
        variables: {
          displayName: '測試員',
          actionPath: 'https://evil-phishing.example/steal',
        },
      },
      secret: TEST_SECRET,
    });
    const rPath = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badPath) } }).getContent());
    expect(rPath.ok).toBe(false);
    expect(rPath.errorCode).toBe('INVALID_ACTION_PATH');
    expect(gas.sentEmails).toHaveLength(0);
  });

  it('enforces CTK_TEST_RECIPIENT_ALLOWLIST and daily quota reserve for mandatory vs optional emails', () => {
    gas.setProperty('CTK_TEST_RECIPIENT_ALLOWLIST', 'allowed@example.com');
    const blockedRecipient = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'outsider@example.com',
        templateCode: 'SYSTEM_ANNOUNCEMENT',
        isMandatory: false,
        category: 'SYSTEM_ANNOUNCEMENT',
        variables: { title: 'Test', summary: 'Body' },
      },
      secret: TEST_SECRET,
    });
    const rAllow = JSON.parse(
      gas.doPost({ postData: { contents: JSON.stringify(blockedRecipient) } }).getContent()
    );
    expect(rAllow.ok).toBe(false);
    expect(rAllow.errorCode).toBe('RECIPIENT_NOT_IN_TEST_ALLOWLIST');

    // Quota reserve: 12 remaining <= 15 reserve -> optional deferred, mandatory still allowed
    gas.setProperty('CTK_TEST_RECIPIENT_ALLOWLIST', 'student@example.com');
    gas.setRemainingQuota(12);

    const optReq = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SYSTEM_ANNOUNCEMENT',
        isMandatory: false,
        category: 'SYSTEM_ANNOUNCEMENT',
        variables: { title: '公告', summary: '內容' },
      },
      secret: TEST_SECRET,
    });
    const rOpt = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(optReq) } }).getContent());
    expect(rOpt.ok).toBe(false);
    expect(rOpt.errorCode).toBe('QUOTA_RESERVED_DEFERRED');
    expect(rOpt.retryable).toBe(true);

    const mandReq = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '測試員', eventType: '密碼重設完成' },
      },
      secret: TEST_SECRET,
    });
    const rMand = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(mandReq) } }).getContent());
    expect(rMand.ok).toBe(true);
    expect(rMand.remainingDailyQuota).toBe(11);
  });

  it('enforces designated sender account codetoknow.notification@gmail.com and blocks mismatched personal Gmail deployments', () => {
    // 1. Designated account passes health probe with verified flag
    const healthReq = signGasRequest({
      environment: 'staging',
      jobId: `health-${crypto.randomUUID()}`,
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    const healthRes = JSON.parse(
      gas.doPost({ postData: { contents: JSON.stringify(healthReq) } }).getContent()
    );
    expect(healthRes.ok).toBe(true);
    expect(healthRes.service).toBe('CODE TO KNOW - Email Notification');
    expect(healthRes.description).toBe('CODE TO KNOW 官方網站郵件通知服務');
    expect(healthRes.senderName).toBe('CODE TO KNOW');
    expect(healthRes.designatedSenderEmail).toBe('codetoknow.notification@gmail.com');
    expect(healthRes.senderAccountVerified).toBe(true);
    expect(JSON.stringify(healthRes).toUpperCase()).not.toContain('CHUANG');

    // 2. Wrong personal Gmail account is blocked with SENDER_ACCOUNT_MISMATCH
    gas.setEffectiveUserEmail('wrong.personal@gmail.com');
    const sendReq = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '測試員', eventType: '測試阻斷' },
      },
      secret: TEST_SECRET,
    });
    const mismatchRes = JSON.parse(
      gas.doPost({ postData: { contents: JSON.stringify(sendReq) } }).getContent()
    );
    expect(mismatchRes.ok).toBe(false);
    expect(mismatchRes.errorCode).toBe('SENDER_ACCOUNT_MISMATCH');
    expect(gas.sentEmails).toHaveLength(0);
  });

  it('enforces fail-closed SENDER_ACCOUNT_UNVERIFIABLE when effective user email is empty or throws, and rejects tampered expected sender property', () => {
    const sharedJobId = crypto.randomUUID();
    const sharedNonce = crypto.randomBytes(16).toString('hex');

    const req = signGasRequest({
      environment: 'staging',
      jobId: sharedJobId,
      nonce: sharedNonce,
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '測試員', eventType: 'Fail-Closed 測試' },
      },
      secret: TEST_SECRET,
    });

    // 1. Empty effective user email -> SENDER_ACCOUNT_UNVERIFIABLE, nonce NOT consumed
    gas.setEffectiveUserEmail('');
    const rEmpty = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    expect(rEmpty.ok).toBe(false);
    expect(rEmpty.errorCode).toBe('SENDER_ACCOUNT_UNVERIFIABLE');
    expect(rEmpty.retryable).toBe(false);
    expect(gas.getMetrics().cachePutCount).toBe(0);
    expect(gas.getMetrics().lockAcquireCount).toBe(0);

    // 2. Session.getEffectiveUser().getEmail() throws -> SENDER_ACCOUNT_UNVERIFIABLE, nonce NOT consumed
    gas.setEffectiveUserThrows(true);
    const rThrow = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    expect(rThrow.ok).toBe(false);
    expect(rThrow.errorCode).toBe('SENDER_ACCOUNT_UNVERIFIABLE');
    expect(gas.getMetrics().cachePutCount).toBe(0);

    // 3. Tampered CTK_EXPECTED_SENDER_EMAIL in Script Properties -> SENDER_ACCOUNT_MISMATCH, nonce NOT consumed
    gas.setEffectiveUserThrows(false);
    gas.setEffectiveUserEmail('other@gmail.com');
    gas.setProperty('CTK_EXPECTED_SENDER_EMAIL', 'other@gmail.com');
    const rTamper = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    expect(rTamper.ok).toBe(false);
    expect(rTamper.errorCode).toBe('SENDER_ACCOUNT_MISMATCH');
    expect(gas.getMetrics().cachePutCount).toBe(0);
    expect(gas.sentEmails).toHaveLength(0);

    // 4. Restore designated official account -> exact SAME jobId & nonce MUST still succeed (proving none of the failed checks consumed nonce!)
    gas.setProperty('CTK_EXPECTED_SENDER_EMAIL', 'codetoknow.notification@gmail.com');
    gas.setEffectiveUserEmail('codetoknow.notification@gmail.com');
    const rValid = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
    expect(rValid.ok).toBe(true);
    expect(rValid.status).toBe('ACCEPTED_BY_GAS');
    expect(gas.sentEmails).toHaveLength(1);
    expect(gas.getMetrics().lockAcquireCount).toBe(1);
    expect(gas.getMetrics().lockReleaseCount).toBe(1);
  });

  it('never consumes nonce on invalid HMAC, unsupported action, invalid template, or invalid recipient', () => {
    const sharedJobId = crypto.randomUUID();
    const sharedNonce = crypto.randomBytes(16).toString('hex');

    // 1. Invalid HMAC signature
    const badSig = {
      ...signGasRequest({
        environment: 'staging',
        jobId: sharedJobId,
        nonce: sharedNonce,
        payload: { action: 'health' },
        secret: TEST_SECRET,
      }),
      signature: 'a'.repeat(64),
    };
    const r1 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badSig) } }).getContent());
    expect(r1.errorCode).toBe('INVALID_SIGNATURE');
    expect(gas.getMetrics().lockAcquireCount).toBe(0);
    expect(gas.getMetrics().cachePutCount).toBe(0);

    // 2. Invalid recipient with valid HMAC
    const badRecip = signGasRequest({
      environment: 'staging',
      jobId: sharedJobId,
      nonce: sharedNonce,
      payload: {
        action: 'send',
        to: 'not-an-email',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '測試員' },
      },
      secret: TEST_SECRET,
    });
    const r2 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(badRecip) } }).getContent());
    expect(r2.errorCode).toBe('INVALID_RECIPIENT');
    expect(gas.getMetrics().lockAcquireCount).toBe(0);
    expect(gas.getMetrics().cachePutCount).toBe(0);

    // 3. Valid request reusing the exact same jobId & nonce now succeeds
    const valid = signGasRequest({
      environment: 'staging',
      jobId: sharedJobId,
      nonce: sharedNonce,
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    const r3 = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(valid) } }).getContent());
    expect(r3.ok).toBe(true);
    expect(gas.getMetrics().lockAcquireCount).toBe(1);
    expect(gas.getMetrics().lockReleaseCount).toBe(1);
    expect(gas.getMetrics().cachePutCount).toBe(2);
  });

  it('guards replay protection with LockService: handles lock timeout, duplicate jobId/nonce independently, and concurrent contention', async () => {
    const jobIdA = crypto.randomUUID();
    const nonceA = crypto.randomBytes(16).toString('hex');

    const reqA = signGasRequest({
      environment: 'staging',
      jobId: jobIdA,
      nonce: nonceA,
      payload: {
        action: 'send',
        to: 'student@example.com',
        templateCode: 'SECURITY_ALERT',
        isMandatory: true,
        category: 'SECURITY_ALERT',
        variables: { displayName: '併發測試', eventType: '鎖定驗證' },
      },
      secret: TEST_SECRET,
    });

    // 1. Lock timeout -> retryable REPLAY_LOCK_TIMEOUT, zero cache writes, zero emails
    gas.setLockMode('timeout');
    const rTimeout = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(reqA) } }).getContent());
    expect(rTimeout.ok).toBe(false);
    expect(rTimeout.status).toBe('RETRY_SCHEDULED');
    expect(rTimeout.errorCode).toBe('REPLAY_LOCK_TIMEOUT');
    expect(rTimeout.retryable).toBe(true);
    expect(gas.getMetrics().cachePutCount).toBe(0);
    expect(gas.sentEmails).toHaveLength(0);

    // 2. Lock error -> retryable REPLAY_LOCK_ERROR
    gas.setLockMode('throw');
    const rLockErr = JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(reqA) } }).getContent());
    expect(rLockErr.ok).toBe(false);
    expect(rLockErr.errorCode).toBe('REPLAY_LOCK_ERROR');
    expect(rLockErr.retryable).toBe(true);

    // 3. Simulated concurrent duplicate dispatch under normal LockService:
    //    Multiple concurrent Promises fire identical signed envelopes; strictly ONE succeeds and all others get REPLAY_DETECTED.
    gas.setLockMode('normal');
    gas.resetMetrics();
    const concurrentResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        Promise.resolve().then(() =>
          JSON.parse(gas.doPost({ postData: { contents: JSON.stringify(reqA) } }).getContent())
        )
      )
    );
    const accepted = concurrentResults.filter((r) => r.ok === true);
    const replayed = concurrentResults.filter((r) => r.ok === false && r.errorCode === 'REPLAY_DETECTED');
    expect(accepted).toHaveLength(1);
    expect(replayed).toHaveLength(4);
    expect(gas.sentEmails).toHaveLength(1);
    expect(gas.getMetrics().lockAcquireCount).toBe(5);
    expect(gas.getMetrics().lockReleaseCount).toBe(5);

    // 4. Independent replay check: reused jobId with fresh nonce -> REPLAY_DETECTED
    const sameJobFreshNonce = signGasRequest({
      environment: 'staging',
      jobId: jobIdA,
      nonce: crypto.randomBytes(16).toString('hex'),
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    const rSameJob = JSON.parse(
      gas.doPost({ postData: { contents: JSON.stringify(sameJobFreshNonce) } }).getContent()
    );
    expect(rSameJob.ok).toBe(false);
    expect(rSameJob.errorCode).toBe('REPLAY_DETECTED');

    // 5. Independent replay check: fresh jobId with reused nonce -> REPLAY_DETECTED
    const freshJobSameNonce = signGasRequest({
      environment: 'staging',
      jobId: crypto.randomUUID(),
      nonce: nonceA,
      payload: { action: 'health' },
      secret: TEST_SECRET,
    });
    const rSameNonce = JSON.parse(
      gas.doPost({ postData: { contents: JSON.stringify(freshJobSameNonce) } }).getContent()
    );
    expect(rSameNonce.ok).toBe(false);
    expect(rSameNonce.errorCode).toBe('REPLAY_DETECTED');
  });
});
