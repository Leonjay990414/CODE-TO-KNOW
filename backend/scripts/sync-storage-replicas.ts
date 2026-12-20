/**
 * CODE TO KNOW — Controlled Primary -> Backup Storage Replica Sync CLI
 *
 * Scoped strictly to curated PDF & MP3 assets (`isBackupEligibleAssetKey`).
 * Supports `--dry-run` (default), `--apply`, `--verify`, and `--report=<path>`.
 *
 * Safety Guarantees:
 * - Never deletes any remote object.
 * - Never overwrites existing objects whose SHA-256 differs (`CONFLICT`).
 * - Skips objects whose remote SHA-256 already matches (`SKIPPED_IDENTICAL`).
 * - Re-reads & verifies uploaded objects before marking `VERIFIED`.
 * - Never logs secrets, tokens, or signed URLs.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  expectedMimeForObjectKey,
  isBackupEligibleAssetKey,
  StorageProvider,
} from '../src/services/storage/storage-provider.types.js';

export type ReplicaSyncEntryStatus =
  | 'DRY_RUN_READY'
  | 'SKIPPED_IDENTICAL'
  | 'CONFLICT'
  | 'UPLOADED'
  | 'VERIFIED'
  | 'MISSING_SOURCE'
  | 'VERIFY_FAILED'
  | 'FAILED';

export interface ReplicaManifestItem {
  objectKey: string;
  expectedSha256: string;
  bytes: number;
  category?: string;
}

export interface ReplicaSyncEntryReport {
  objectKey: string;
  expectedSha256: string;
  actualSha256: string | null;
  bytes: number;
  status: ReplicaSyncEntryStatus;
  errorCode: string | null;
}

export interface ReplicaSyncReport {
  timestamp: string;
  mode: 'DRY_RUN' | 'APPLY' | 'VERIFY';
  primaryProvider: string;
  backupProvider: string;
  totalEligible: number;
  uploaded: number;
  verified: number;
  skippedIdentical: number;
  conflicts: number;
  missingSource: number;
  failed: number;
  entries: ReplicaSyncEntryReport[];
}

export async function runReplicaSync(params: {
  mode: 'DRY_RUN' | 'APPLY' | 'VERIFY';
  items: ReplicaManifestItem[];
  primary: StorageProvider;
  backup: StorageProvider;
  reportPath?: string;
}): Promise<ReplicaSyncReport> {
  const eligible = params.items.filter((item) =>
    isBackupEligibleAssetKey(item.objectKey, item.category)
  );

  const report: ReplicaSyncReport = {
    timestamp: new Date().toISOString(),
    mode: params.mode,
    primaryProvider: params.primary.name,
    backupProvider: params.backup.name,
    totalEligible: eligible.length,
    uploaded: 0,
    verified: 0,
    skippedIdentical: 0,
    conflicts: 0,
    missingSource: 0,
    failed: 0,
    entries: [],
  };

  for (const item of eligible) {
    const expectedSha = item.expectedSha256.toUpperCase();

    if (params.mode === 'VERIFY') {
      const readRes = await params.backup.read(item.objectKey, { method: 'GET' });
      if (!readRes.ok) {
        report.failed++;
        report.entries.push({
          objectKey: item.objectKey,
          expectedSha256: expectedSha,
          actualSha256: null,
          bytes: item.bytes,
          status: 'VERIFY_FAILED',
          errorCode: readRes.code,
        });
        continue;
      }
      const sha = readRes.sha256?.toUpperCase() || null;
      if (sha !== expectedSha) {
        report.conflicts++;
        report.entries.push({
          objectKey: item.objectKey,
          expectedSha256: expectedSha,
          actualSha256: sha,
          bytes: readRes.contentLength,
          status: 'CONFLICT',
          errorCode: 'HASH_MISMATCH',
        });
        continue;
      }
      report.verified++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: sha,
        bytes: readRes.contentLength,
        status: 'VERIFIED',
        errorCode: null,
      });
      continue;
    }

    // Check backup state first (never overwrite existing objects!)
    const backupMeta = await params.backup.getMetadata(item.objectKey);
    if (backupMeta.ok) {
      const remoteSha = backupMeta.metadata.sha256?.toUpperCase() || null;
      if (remoteSha && remoteSha === expectedSha) {
        report.skippedIdentical++;
        report.entries.push({
          objectKey: item.objectKey,
          expectedSha256: expectedSha,
          actualSha256: remoteSha,
          bytes: backupMeta.metadata.size,
          status: 'SKIPPED_IDENTICAL',
          errorCode: null,
        });
        continue;
      }
      report.conflicts++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: remoteSha,
        bytes: backupMeta.metadata.size,
        status: 'CONFLICT',
        errorCode: remoteSha ? 'HASH_MISMATCH' : 'MISSING_REMOTE_SHA256',
      });
      continue;
    }

    if (backupMeta.code !== 'NOT_FOUND' && backupMeta.code !== 'UNCONFIGURED') {
      report.failed++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: null,
        bytes: item.bytes,
        status: 'FAILED',
        errorCode: backupMeta.code,
      });
      continue;
    }

    if (params.mode === 'DRY_RUN') {
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: null,
        bytes: item.bytes,
        status: 'DRY_RUN_READY',
        errorCode: null,
      });
      continue;
    }

    // APPLY mode: fetch verified bytes from Primary, verify SHA-256, upload to Backup, re-verify
    const sourceRes = await params.primary.read(item.objectKey, {
      method: 'GET',
      expectedSha256: expectedSha,
    });
    if (!sourceRes.ok || !sourceRes.body) {
      report.missingSource++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: null,
        bytes: item.bytes,
        status: 'MISSING_SOURCE',
        errorCode: sourceRes.ok ? 'EMPTY_BODY' : sourceRes.code,
      });
      continue;
    }

    const computedSha = crypto.createHash('sha256').update(sourceRes.body).digest('hex').toUpperCase();
    if (computedSha !== expectedSha) {
      report.conflicts++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: computedSha,
        bytes: sourceRes.body.byteLength,
        status: 'CONFLICT',
        errorCode: 'SOURCE_HASH_MISMATCH',
      });
      continue;
    }

    const uploadRes = await params.backup.upload({
      objectKey: item.objectKey,
      content: sourceRes.body,
      contentType: expectedMimeForObjectKey(item.objectKey),
      sha256: computedSha,
      allowOverwrite: false,
    });

    if (!uploadRes.ok) {
      report.failed++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: null,
        bytes: sourceRes.body.byteLength,
        status: uploadRes.code === 'CONFLICT' ? 'CONFLICT' : 'FAILED',
        errorCode: uploadRes.code,
      });
      continue;
    }

    report.uploaded++;

    // Post-upload read-back verification
    const verifyRes = await params.backup.read(item.objectKey, {
      method: 'GET',
      expectedSha256: expectedSha,
    });
    if (!verifyRes.ok || verifyRes.sha256?.toUpperCase() !== expectedSha) {
      report.failed++;
      report.entries.push({
        objectKey: item.objectKey,
        expectedSha256: expectedSha,
        actualSha256: verifyRes.ok ? verifyRes.sha256 || null : null,
        bytes: sourceRes.body.byteLength,
        status: 'VERIFY_FAILED',
        errorCode: verifyRes.ok ? 'HASH_MISMATCH' : verifyRes.code,
      });
      continue;
    }

    report.verified++;
    report.entries.push({
      objectKey: item.objectKey,
      expectedSha256: expectedSha,
      actualSha256: verifyRes.sha256?.toUpperCase() || null,
      bytes: verifyRes.contentLength,
      status: 'VERIFIED',
      errorCode: null,
    });
  }

  if (params.reportPath) {
    fs.mkdirSync(path.dirname(params.reportPath), { recursive: true });
    fs.writeFileSync(params.reportPath, JSON.stringify(report, null, 2), 'utf8');
  }

  return report;
}
