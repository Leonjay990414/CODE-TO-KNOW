/**
 * CODE TO KNOW (碼上學) - Staging Private Learning Resources Uploader
 *
 * Uploads prepared bundles under `tmp/ctk-storage-bundle/` to Supabase STAGING
 * private bucket `learning-resources`.
 *
 * Security & Safety:
 * - Strictly refuses Production project ref (`ypibmyfxfhsyfdwxprpi`).
 * - Defaults to `--dry-run`; pass `--execute` only when deploying to Staging.
 * - Never prints credentials or service keys.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const BUNDLE_DIR = path.join(ROOT, 'tmp', 'ctk-storage-bundle');

const PROD_REF = 'ypibmyfxfhsyfdwxprpi';
const EXPECTED_STAGING_REF = 'jgtmtlrckujfkcyoheqy';

function guessMime(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.zip': 'application/zip',
    '.7z': 'application/x-7z-compressed',
    '.html': 'text/html',
    '.htm': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.txt': 'text/plain',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
  };
  return map[ext] || 'application/octet-stream';
}

function collectBundleFiles(dir: string, base: string): Array<{ abs: string; key: string; bytes: number }> {
  const results: Array<{ abs: string; key: string; bytes: number }> = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectBundleFiles(abs, base));
    } else if (entry.isFile()) {
      results.push({
        abs,
        key: path.relative(base, abs).replace(/\\/g, '/'),
        bytes: fs.statSync(abs).size,
      });
    }
  }
  return results;
}

async function main() {
  const execute = process.argv.includes('--execute');
  const maxBytes = 50 * 1024 * 1024; // Supabase free-tier default object limit note (50 MiB)

  if (!fs.existsSync(BUNDLE_DIR)) {
    throw new Error(`Storage bundle directory not found: ${BUNDLE_DIR}. Run scripts/resources/build-ctk-resources.py first.`);
  }

  const files = collectBundleFiles(BUNDLE_DIR, BUNDLE_DIR);
  const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
  const over50Mb = files.filter((f) => f.bytes > maxBytes);

  console.log(`[STORAGE SYNC] Mode: ${execute ? 'EXECUTE (STAGING)' : 'DRY-RUN'}`);
  console.log(`[STORAGE SYNC] Files in bundle: ${files.length} (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`);
  if (over50Mb.length > 0) {
    console.log(
      `[STORAGE SYNC] Notice (${over50Mb.length} file > 50 MiB free-tier ceiling unless bucket limit raised to 100 MiB): ${over50Mb
        .map((f) => `${f.key} (${(f.bytes / 1024 / 1024).toFixed(2)} MB)`)
        .join(', ')}`
    );
  }

  if (!execute) {
    console.log('[STORAGE SYNC] Dry-run complete. Re-run with --execute after configuring Staging Storage env vars.');
    return;
  }

  const storageUrl = (process.env.SUPABASE_STORAGE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_STORAGE_SERVICE_KEY || '').trim();
  const bucket = (process.env.LEARNING_RESOURCES_BUCKET || 'learning-resources').trim();

  if (!storageUrl || !serviceKey) {
    throw new Error('[STORAGE SYNC] Missing SUPABASE_STORAGE_URL or SUPABASE_STORAGE_SERVICE_KEY.');
  }
  if (storageUrl.includes(PROD_REF)) {
    throw new Error('[SECURITY BLOCK] Refusing to upload to Production Supabase project ref.');
  }
  if (!storageUrl.includes(EXPECTED_STAGING_REF)) {
    throw new Error('[SECURITY BLOCK] Storage URL does not match Staging project ref.');
  }

  let uploaded = 0;
  let failed = 0;

  for (const item of files) {
    const encodedKey = item.key
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const endpoint = `${storageUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedKey}`;
    const body = fs.readFileSync(item.abs);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': guessMime(item.abs),
        'x-upsert': 'true',
      },
      body,
    });
    if (!resp.ok) {
      failed++;
      console.error(`[FAIL] ${item.key}: HTTP ${resp.status}`);
    } else {
      uploaded++;
    }
  }

  console.log(`[STORAGE SYNC] Finished: uploaded=${uploaded}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
