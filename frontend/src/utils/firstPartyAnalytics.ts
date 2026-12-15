import {
  COOKIE_ANALYTICS_CLIENT_ID_KEY,
  getCookieConsentRecord,
} from '../components/motion/EdTechMotionKit';

export type FirstPartyEventType =
  | 'page_view'
  | 'feature_use'
  | 'navigation_flow'
  | 'operation_outcome'
  | 'audio_playback'
  | 'system_error'
  | 'learning_trend';

export interface FirstPartyEventInput {
  eventType: FirstPartyEventType;
  featureKey: string;
  pagePath: string;
  outcome?: 'SUCCESS' | 'FAILURE';
  durationMs?: number;
  errorCode?: string;
}

export function detectDeviceCategory(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth || 1280;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function canTrackFirstPartyEvent(eventType: FirstPartyEventType): boolean {
  if (typeof window === 'undefined') return false;
  const record = getCookieConsentRecord();
  if (!record || record.withdrawn) return false;
  if (eventType === 'learning_trend') {
    return Boolean(record.learningInsights);
  }
  return Boolean(record.analytics);
}

export function trackFirstPartyEvent(
  input: FirstPartyEventInput
): { sent: boolean; reason?: 'CONSENT_REQUIRED' | 'OFFLINE_OR_UNAVAILABLE' } {
  if (!canTrackFirstPartyEvent(input.eventType)) {
    return { sent: false, reason: 'CONSENT_REQUIRED' };
  }

  if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return { sent: false, reason: 'OFFLINE_OR_UNAVAILABLE' };
  }

  try {
    const record = getCookieConsentRecord();
    const clientId = window.localStorage.getItem(COOKIE_ANALYTICS_CLIENT_ID_KEY) || undefined;
    const rawApiBase =
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '/api';
    const apiBase = rawApiBase.replace(/\/+$/, '');
    const csrfMatch =
      typeof document !== 'undefined' ? document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/) : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (csrfMatch?.[1]) {
      headers['x-csrf-token'] = decodeURIComponent(csrfMatch[1]);
    }

    void window
      .fetch(`${apiBase}/analytics/events`, {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
        headers,
        body: JSON.stringify({
          eventType: input.eventType,
          featureKey: input.featureKey,
          pagePath: input.pagePath,
          outcome: input.outcome ?? 'SUCCESS',
          deviceCategory: detectDeviceCategory(),
          durationMs: input.durationMs,
          errorCode: input.errorCode,
          consentClientId: clientId,
          consent: {
            analyticsAccepted: Boolean(record?.analytics),
            learningInsightsAccepted: Boolean(record?.learningInsights),
          },
        }),
      })
      .catch(() => {
        // Non-blocking first-party telemetry
      });

    return { sent: true };
  } catch {
    return { sent: false, reason: 'OFFLINE_OR_UNAVAILABLE' };
  }
}

export function trackPageView(pagePath: string) {
  return trackFirstPartyEvent({
    eventType: 'page_view',
    featureKey: 'navigation',
    pagePath,
    outcome: 'SUCCESS',
  });
}

export function trackAudioPlayback(
  featureKey: string,
  pagePath: string,
  success: boolean,
  errorCode?: string
) {
  return trackFirstPartyEvent({
    eventType: 'audio_playback',
    featureKey,
    pagePath,
    outcome: success ? 'SUCCESS' : 'FAILURE',
    errorCode,
  });
}

export function trackSystemError(featureKey: string, pagePath: string, errorCode: string) {
  return trackFirstPartyEvent({
    eventType: 'system_error',
    featureKey,
    pagePath,
    outcome: 'FAILURE',
    errorCode,
  });
}

export function trackLearningTrend(featureKey: string, pagePath: string) {
  return trackFirstPartyEvent({
    eventType: 'learning_trend',
    featureKey,
    pagePath,
    outcome: 'SUCCESS',
  });
}
