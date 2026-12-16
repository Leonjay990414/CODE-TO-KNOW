import type { User } from '../services/api';

export interface DisplayNameSource {
  displayName?: string | null;
  nickname?: string | null;
  profile?: {
    nickname?: string | null;
  } | null;
}

function normalizeDisplayCandidate(value?: string | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'undefined' || lower === 'null') return null;
  return trimmed;
}

/**
 * Resolve the UI display name with consistent priority:
 * `UserProfile.nickname || User.displayName || fallback`.
 *
 * Note: `nickname` is strictly a display-only alias and must never be treated
 * as a verified real/legal identity name.
 */
export function getPreferredDisplayName(
  source?: DisplayNameSource | null,
  fallback = '學習者'
): string {
  const safeFallback = normalizeDisplayCandidate(fallback) || '學習者';
  if (!source) return safeFallback;

  return (
    normalizeDisplayCandidate(source.profile?.nickname) ||
    normalizeDisplayCandidate(source.nickname) ||
    normalizeDisplayCandidate(source.displayName) ||
    safeFallback
  );
}

export const PROFILE_UPDATED_EVENT = 'ctk:profile-updated';

export function dispatchProfileUpdatedEvent(user?: User | null): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return;
  }
  try {
    window.dispatchEvent(
      new CustomEvent<{ user?: User | null }>(PROFILE_UPDATED_EVENT, {
        detail: { user: user ?? null },
      })
    );
  } catch {
    // Ignore CustomEvent issues in restricted SSR/test shims
  }
}
