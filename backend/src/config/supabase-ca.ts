import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 載入 Supabase 官方 Root CA 憑證 (prod-supabase-ca.crt)。
 * 本函式無任何資料庫連線副作用，供 database.ts 與獨立 Seed 腳本共用，
 * 確保 Production 與 Staging Supabase 均以 rejectUnauthorized: true 嚴格校驗憑證鏈。
 */
export function loadSupabaseCaCertificate(customCertPath?: string): string {
  const effectiveCustomPath = customCertPath || process.env.SUPABASE_CA_CERT_PATH;

  let caPath: string | null = null;
  if (effectiveCustomPath) {
    const resolved = path.resolve(process.cwd(), effectiveCustomPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(
        `[DATABASE SSL CONFIG ERROR] Production CA certificate not found at specified path: '${resolved}'.`
      );
    }
    caPath = resolved;
  } else {
    const candidates = [
      path.resolve(process.cwd(), 'certs/prod-supabase-ca.crt'),
      path.resolve(process.cwd(), 'backend/certs/prod-supabase-ca.crt'),
      path.resolve(__dirname, '../../../certs/prod-supabase-ca.crt'),
      path.resolve(__dirname, '../../certs/prod-supabase-ca.crt'),
    ];

    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) {
      throw new Error(
        `[DATABASE SSL CONFIG ERROR] Production CA certificate not found in candidate paths: ${candidates.join(', ')}. ` +
          `Please ensure 'prod-supabase-ca.crt' exists or SUPABASE_CA_CERT_PATH is correctly configured.`
      );
    }
    caPath = found;
  }

  return fs.readFileSync(caPath, 'utf8');
}

/**
 * Strips libpq SSL query parameters (`sslmode`, `sslrootcert`, etc.) from an ALREADY-VALIDATED
 * PostgreSQL connection string before passing it to `node-postgres` (`pg.Pool` / `pg.Client`).
 *
 * Root cause prevented (TLS-001):
 * `pg`'s `ConnectionParameters` parses `sslmode=verify-full` from `connectionString` AFTER reading
 * explicit `config.ssl` and overwrites `config.ssl` with `{}`, silently discarding our pinned
 * `ca: Supabase Root 2021 CA` and causing `self-signed certificate in certificate chain`.
 *
 * Security invariant:
 * Callers MUST validate `sslmode=require|verify-ca|verify-full` via `validateCloudRuntimeDatabaseUrl()`
 * or `validateSeedDatabaseUrl()` BEFORE calling this helper, and MUST pass an explicit
 * `ssl: { rejectUnauthorized: true, ca }` (or `{ rejectUnauthorized: true }` for Render public CA).
 */
export function stripSslQueryParamsForPg(validatedConnectionString: string): string {
  const parsed = new URL(validatedConnectionString);
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslcrl', 'uselibpqcompat']) {
    parsed.searchParams.delete(key);
  }
  return parsed.toString();
}
