export interface CtkBuildInfo {
  sha: string;
  builtAt: string;
  mode: string;
}

export const CTK_BUILD_INFO: CtkBuildInfo = {
  sha: typeof __CTK_BUILD_SHA__ !== 'undefined' ? __CTK_BUILD_SHA__ : 'dev',
  builtAt: typeof __CTK_BUILD_TIME__ !== 'undefined' ? __CTK_BUILD_TIME__ : '',
  mode: import.meta.env.VITE_DEMO_MODE === 'true' ? 'demo' : import.meta.env.MODE || 'production',
};

if (typeof window !== 'undefined') {
  (window as unknown as { __CTK_BUILD__?: CtkBuildInfo }).__CTK_BUILD__ = CTK_BUILD_INFO;
}

export interface VersionCheckResult {
  hasUpdate: boolean;
  currentSha: string;
  remoteSha?: string;
  remoteBuiltAt?: string;
}

/**
 * Probes `./version.json` with `cache: 'no-store'` to detect whether the CDN / server
 * has published a newer build than the one currently running in this browser tab.
 * Strictly read-only: NEVER deletes IndexedDB study records or form state.
 */
export async function checkLatestBuildVersion(): Promise<VersionCheckResult> {
  const currentSha = CTK_BUILD_INFO.sha;
  if (
    typeof window === 'undefined' ||
    !currentSha ||
    currentSha === 'local' ||
    import.meta.env.MODE === 'test'
  ) {
    return { hasUpdate: false, currentSha };
  }

  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { hasUpdate: false, currentSha };
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      return { hasUpdate: false, currentSha };
    }
    const payload = (await res.json()) as Partial<CtkBuildInfo>;
    const remoteSha = typeof payload.sha === 'string' ? payload.sha.trim() : '';
    if (!remoteSha || remoteSha === 'local' || remoteSha === currentSha) {
      return { hasUpdate: false, currentSha, remoteSha };
    }
    return {
      hasUpdate: true,
      currentSha,
      remoteSha,
      remoteBuiltAt: payload.builtAt,
    };
  } catch {
    return { hasUpdate: false, currentSha };
  }
}
