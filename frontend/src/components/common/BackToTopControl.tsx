import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { usePrefersReducedMotion } from '../../utils/motion';

interface BackToTopControlProps {
  /** Current active page key so route changes re-sync scroll progress cleanly */
  routeKey?: string;
}

/**
 * Sitewide floating Back-to-Top + live scroll progress indicator.
 * Desktop: low-interference side glass capsule with circular progress, Top and Bottom actions.
 * Mobile: compact >= 44px Liquid Glass circular FAB positioned cleanly above mobile bottom navigation.
 */
export const BackToTopControl: React.FC<BackToTopControlProps> = ({ routeKey }) => {
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cookieOpen, setCookieOpen] = useState(false);

  useEffect(() => {
    const syncCookieVisibility = () => {
      if (typeof document === 'undefined') return;
      setCookieOpen(Boolean(document.querySelector('.ctk-cookie-banner:not(.is-closing)')));
    };

    const updateScrollState = () => {
      if (typeof window === 'undefined') return;
      const doc = document.documentElement;
      const scrollY = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((scrollY / maxScroll) * 100)));
      setProgress(pct);
      setVisible(scrollY > 240);
      syncCookieVisibility();
    };

    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState, { passive: true });
    window.addEventListener('ctk:cookie-consent-updated', syncCookieVisibility);
    window.addEventListener('ctk:open-cookie-settings', syncCookieVisibility);

    return () => {
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      window.removeEventListener('ctk:cookie-consent-updated', syncCookieVisibility);
      window.removeEventListener('ctk:open-cookie-settings', syncCookieVisibility);
    };
  }, [routeKey]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const scrollToBottom = () => {
    const doc = document.documentElement;
    window.scrollTo({ top: doc.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <div
      data-testid="ctk-back-to-top"
      className={`ctk-back-to-top-dock ${visible ? 'is-visible' : ''} ${cookieOpen ? 'has-cookie-banner' : ''}`}
      aria-hidden={!visible}
    >
      {/* Circular Progress Ring + Back to Top */}
      <button
        type="button"
        onClick={scrollToTop}
        tabIndex={visible ? 0 : -1}
        className="ctk-back-to-top-btn ctk-glass-button is-ivory"
        aria-label={`回到頂端（目前頁面捲動進度 ${progress}%）`}
        title={`回到頂端 (${progress}%)`}
      >
        <svg className="ctk-back-to-top-ring" width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
          <circle
            cx="19"
            cy="19"
            r={radius}
            fill="none"
            stroke="rgba(82, 107, 123, 0.16)"
            strokeWidth="2.5"
          />
          <circle
            cx="19"
            cy="19"
            r={radius}
            fill="none"
            stroke="var(--color-brand-gold, #BDA77E)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 19 19)"
          />
        </svg>
        <ArrowUp size={17} strokeWidth={2.3} aria-hidden="true" />
      </button>

      {/* Progress readout + Scroll to Bottom helper (Desktop only via CSS) */}
      <span className="ctk-back-to-top-pct" aria-hidden="true">
        {progress}%
      </span>

      <button
        type="button"
        onClick={scrollToBottom}
        tabIndex={visible ? 0 : -1}
        className="ctk-back-to-bottom-btn ctk-glass-button is-ivory"
        aria-label="前往頁面底部"
        title="前往頁面底部"
      >
        <ArrowDown size={15} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
};
