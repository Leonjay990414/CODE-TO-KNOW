import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import path from 'node:path';
import tls from 'node:tls';
import { createRequire } from 'node:module';
import { resolveProductionSslConfig, createDatabasePool } from '../src/config/database.js';
import { stripSslQueryParamsForPg } from '../src/config/supabase-ca.js';

const require = createRequire(import.meta.url);
const ConnectionParameters = require('pg/lib/connection-parameters');

describe('PostgreSQL TLS CA Configuration & Safety (W-02)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('[TLS-01] PASS: 正式環境具有有效官方 CA 時，產生正確 SSL 設定並驗證 X509 Subject', () => {
    const sslConfig = resolveProductionSslConfig();

    expect(sslConfig).toBeDefined();
    expect(sslConfig).toHaveProperty('rejectUnauthorized', true);
    expect(sslConfig).toHaveProperty('ca');
    expect(typeof (sslConfig as any).ca).toBe('string');
    expect((sslConfig as any).ca).toContain('-----BEGIN CERTIFICATE-----');

    // 解析 X509 憑證，驗證 Subject 與 Issuer 包含 Supabase Root 2021 CA
    const x509 = new crypto.X509Certificate((sslConfig as any).ca);
    expect(x509.subject).toContain('CN=Supabase Root 2021 CA');
    expect(x509.issuer).toContain('O=Supabase Inc');
    expect(x509.ca).toBe(true);
  });

  it('[TLS-02] PASS: rejectUnauthorized 必須為 true，杜絕中間人攻擊', () => {
    const sslConfig = resolveProductionSslConfig();
    expect((sslConfig as any).rejectUnauthorized).toBe(true);
  });

  it('[TLS-03] PASS: 不得自訂 checkServerIdentity 回傳 undefined 略過主機名驗證', () => {
    const sslConfig = resolveProductionSslConfig();
    // 依據 RFC 6125，checkServerIdentity 不應被覆蓋為回傳 undefined 的 dummy 函式
    expect((sslConfig as any).checkServerIdentity).toBeUndefined();
  });

  it('[TLS-04] BLOCK: 正式環境指定不存在之 CA 路徑時立即拋出明確錯誤', () => {
    process.env.SUPABASE_CA_CERT_PATH = 'non_existent_certs/fake_ca.crt';

    expect(() => resolveProductionSslConfig()).toThrowError(
      /\[DATABASE SSL CONFIG ERROR\] Production CA certificate not found/
    );
  });

  it('[TLS-05] PASS: 開發/測試環境不被強制套用正式 CA 設定', () => {
    process.env.NODE_ENV = 'test';
    const pool = createDatabasePool();
    // In test / dev mode, pool.options.ssl should be undefined or not forced to prod CA
    expect(pool.options.ssl).toBeUndefined();
  });

  it('[TLS-06] PASS: 自簽不受信任之假憑證比對時能辨識差異', () => {
    const validSsl = resolveProductionSslConfig();
    const fakeCa = '-----BEGIN CERTIFICATE-----\nFAKE_CORRUPTED_BASE64\n-----END CERTIFICATE-----\n';

    expect((validSsl as any).ca).not.toBe(fakeCa);
  });

  it('[TLS-07] PASS: 驗證 Node.js 原廠 tls.checkServerIdentity 對 SAN 主機名比對防護行為', () => {
    // 模擬憑證主機名不相符的情境
    const mockCert = {
      subjectaltname: 'DNS:*.pooler.supabase.com, DNS:pooler.supabase.com',
    } as tls.PeerCertificate;

    // 正確主機名：應通過 (回傳 undefined)
    const validHostResult = tls.checkServerIdentity('aws-0-ap-southeast-2.pooler.supabase.com', mockCert);
    expect(validHostResult).toBeUndefined();

    // 錯誤/攻擊者偽冒主機名：應拋出 Error 或回傳 Error 物件
    const invalidHostResult = tls.checkServerIdentity('attacker.evil.com', mockCert);
    expect(invalidHostResult).toBeInstanceOf(Error);
    expect((invalidHostResult as Error).message).toContain('does not match');
  });

  it('[TLS-08] PASS: Render Staging 資料庫連線使用標準系統 CA (rejectUnauthorized=true，不強制需要 prod-supabase-ca.crt)', () => {
    const renderUrl = 'postgresql://c2k_user:secret@dpg-c1234567890-a.oregon-postgres.render.com:5432/code_to_know_staging?sslmode=require';
    const sslConfig = resolveProductionSslConfig(renderUrl);

    expect(sslConfig).toBeDefined();
    expect(sslConfig).toHaveProperty('rejectUnauthorized', true);
    // Render 使用公開信任 CA，無須注入自簽 pinned CA 檔案
    expect((sslConfig as any).ca).toBeUndefined();
  });

  it('[TLS-09] PASS: Render Staging 資料庫連線嚴禁 rejectUnauthorized=false，杜絕中間人攻擊', () => {
    const renderUrl = 'postgresql://c2k_user:secret@dpg-c1234567890-a:5432/code_to_know_staging';
    const sslConfig = resolveProductionSslConfig(renderUrl);

    expect((sslConfig as any).rejectUnauthorized).toBe(true);
    expect((sslConfig as any).rejectUnauthorized).not.toBe(false);
  });

  it('[TLS-10] PASS: 獨立 Supabase Staging 連線強制載入官方 Supabase Root CA 且維持 rejectUnauthorized=true', () => {
    const stagingSupabaseUrl =
      'postgresql://app_runtime.stgprojectref01234567:secret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full';
    const sslConfig = resolveProductionSslConfig(stagingSupabaseUrl);

    expect(sslConfig).toBeDefined();
    expect(sslConfig).toHaveProperty('rejectUnauthorized', true);
    expect(sslConfig).toHaveProperty('ca');
    const x509 = new crypto.X509Certificate((sslConfig as any).ca);
    expect(x509.subject).toContain('CN=Supabase Root 2021 CA');
  });

  it('[TLS-11] PASS (TLS-001 Regression): stripSslQueryParamsForPg 防止 pg ConnectionParameters 覆寫 ssl.ca 與 rejectUnauthorized', () => {
    const stagingUrl =
      'postgresql://app_runtime.jgtmtlrckujfkcyoheqy:dummy@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full&application_name=ctk_verify';
    const sslConfig = resolveProductionSslConfig(stagingUrl);
    const sanitized = stripSslQueryParamsForPg(stagingUrl);

    expect(sanitized).not.toContain('sslmode=');
    expect(sanitized).toContain('application_name=ctk_verify');

    const cp = new ConnectionParameters({
      connectionString: sanitized,
      ssl: sslConfig,
    });

    expect(cp.ssl).toBeDefined();
    expect(cp.ssl.rejectUnauthorized).toBe(true);
    expect(typeof cp.ssl.ca).toBe('string');
    expect(cp.ssl.ca).toContain('-----BEGIN CERTIFICATE-----');
    expect(cp.ssl.checkServerIdentity).toBeUndefined();
  });

  it('[TLS-12] PASS (TLS-001 Proof): 未移除 sslmode=verify-full 時 pg 會覆寫掉 ssl.ca，驗證修正必要性', () => {
    const stagingUrl =
      'postgresql://app_runtime.jgtmtlrckujfkcyoheqy:dummy@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full';
    const sslConfig = resolveProductionSslConfig(stagingUrl);

    // Raw URL with sslmode=verify-full gets clobbered by pg-connection-string
    const rawCp = new ConnectionParameters({
      connectionString: stagingUrl,
      ssl: sslConfig,
    });
    expect(rawCp.ssl.ca).toBeUndefined();

    // Stripped URL preserves explicit CA + rejectUnauthorized: true
    const fixedCp = new ConnectionParameters({
      connectionString: stripSslQueryParamsForPg(stagingUrl),
      ssl: sslConfig,
    });
    expect(fixedCp.ssl.ca).toBe((sslConfig as any).ca);
    expect(fixedCp.ssl.rejectUnauthorized).toBe(true);
  });
});
