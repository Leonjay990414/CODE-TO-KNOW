import {
  isBackupEligibleAssetKey,
  isFallbackEligibleError,
  StorageHealthState,
  StorageHealthSummary,
  StorageProvider,
  StorageReadOptions,
  StorageReadResult,
} from './storage-provider.types.js';

export interface StorageFallbackServiceOptions {
  primary: StorageProvider;
  backup: StorageProvider;
  readFallbackEnabled?: boolean;
}

/**
 * Coordinates Primary (Supabase Storage) and Backup (Google Cloud Storage) reads.
 *
 * Security & Integrity Guarantees:
 * - Always attempts Primary first.
 * - Falls back to Backup ONLY on NOT_FOUND (404), SERVICE_UNAVAILABLE (5xx), TIMEOUT, or NETWORK_ERROR.
 * - NEVER silently falls back on AUTH_ERROR (401/403) or PRODUCTION_BLOCKED.
 * - Verifies expected SHA-256 on full reads and rejects HASH_MISMATCH / VERSION_MISMATCH.
 * - Never falls back for non-PDF/MP3 assets (ZIP, 7z, GIF, HTML, user uploads).
 */
export class StorageFallbackService {
  private readonly primary: StorageProvider;
  private readonly backup: StorageProvider;
  private readonly readFallbackEnabled: boolean;

  private lastSuccessfulCheck: string | null = null;
  private lastReplicationAt: string | null = null;
  private primaryStatus: StorageHealthState;
  private backupStatus: StorageHealthState;

  constructor(options: StorageFallbackServiceOptions) {
    this.primary = options.primary;
    this.backup = options.backup;
    this.readFallbackEnabled = Boolean(options.readFallbackEnabled);
    this.primaryStatus = options.primary.isConfigured() ? 'degraded' : 'unconfigured';
    this.backupStatus = options.backup.isConfigured() ? 'degraded' : 'unconfigured';
  }

  async readAsset(
    objectKey: string,
    options: StorageReadOptions & { category?: string } = {}
  ): Promise<StorageReadResult> {
    const primaryRes = await this.primary.read(objectKey, options);

    if (primaryRes.ok) {
      this.primaryStatus = 'healthy';
      this.lastSuccessfulCheck = new Date().toISOString();
      return primaryRes;
    }

    // Strict security rule: never mask 401/403 auth errors or Production blocks with fallback
    if (!isFallbackEligibleError(primaryRes.code)) {
      if (primaryRes.code === 'AUTH_ERROR') {
        this.primaryStatus = 'degraded';
      }
      return primaryRes;
    }

    this.primaryStatus = primaryRes.code === 'NOT_FOUND' ? 'degraded' : 'unavailable';

    if (!this.readFallbackEnabled || !this.backup.isConfigured()) {
      return primaryRes;
    }

    if (!isBackupEligibleAssetKey(objectKey, options.category)) {
      return primaryRes;
    }

    // For full reads with expectedSha256, check backup metadata version first to avoid serving stale replicas
    if (options.expectedSha256 && options.method !== 'HEAD') {
      const metaRes = await this.backup.getMetadata(objectKey);
      if (
        metaRes.ok &&
        metaRes.metadata.sha256 &&
        metaRes.metadata.sha256.toUpperCase() !== options.expectedSha256.toUpperCase()
      ) {
        return {
          ok: false,
          provider: this.backup.name,
          code: 'VERSION_MISMATCH',
          message: 'Backup replica version SHA-256 does not match manifest expectation.',
        };
      }
    }

    const backupRes = await this.backup.read(objectKey, options);
    if (backupRes.ok) {
      this.backupStatus = 'healthy';
      this.lastSuccessfulCheck = new Date().toISOString();
      return backupRes;
    }

    this.backupStatus = backupRes.code === 'NOT_FOUND' ? 'degraded' : 'unavailable';
    return backupRes;
  }

  recordReplicationTimestamp(isoTimestamp: string): void {
    this.lastReplicationAt = isoTimestamp;
  }

  getHealthSummary(counts?: {
    totalAssets?: number;
    verifiedAssets?: number;
    missingAssets?: number;
    mismatchedAssets?: number;
    failedAssets?: number;
  }): StorageHealthSummary {
    return {
      primaryProvider: this.primary.name,
      backupProvider: this.backup.name,
      primaryStatus: this.primary.isConfigured() ? this.primaryStatus : 'unconfigured',
      backupStatus: this.backup.isConfigured() ? this.backupStatus : 'unconfigured',
      lastSuccessfulCheck: this.lastSuccessfulCheck,
      lastReplicationAt: this.lastReplicationAt,
      totalAssets: counts?.totalAssets ?? 0,
      verifiedAssets: counts?.verifiedAssets ?? 0,
      missingAssets: counts?.missingAssets ?? 0,
      mismatchedAssets: counts?.mismatchedAssets ?? 0,
      failedAssets: counts?.failedAssets ?? 0,
    };
  }
}
