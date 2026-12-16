import React, { useEffect } from 'react';
import {
  gsap,
  ensureGsapRegistered,
  usePrefersReducedMotion,
} from '../../utils/motion';

ensureGsapRegistered();

/* ============================================================================
 * 26｜Aurora Gradient — 流動光暈漸層背景 (Warm Ivory / Misty Slate / Gold)
 * Wraps the existing Hero seamlessly without mutating user-edited Hero copy.
 * ============================================================================ */
export const HeroAuroraStage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = React.useRef<HTMLDivElement>(null);

  // 27｜Z-pattern Reveal — runs once cleanly on initial mount over Hero's real elements
  useEffect(() => {
    const el = stageRef.current;
    if (!el || reducedMotion) return;
    // Prevent replaying animation on tab re-visits within the same session
    const w = window as unknown as { __ctkHeroZRevealed?: boolean };
    if (w.__ctkHeroZRevealed) return;

    const ctx = gsap.context(() => {
      // Keep Hero <h1> visible immediately for instant LCP & first-paint legibility;
      // stagger subtle entrance on secondary description / visual / CTA blocks only.
      const targets = [
        el.querySelector('.badge-neutral'),
        el.querySelector('.hero-description'),
        el.querySelector('.hero-demo-card, .hero-visual-panel, [data-hero-visual]'),
        el.querySelector('.hero-cta-group'),
        el.querySelector('.hero-trust-row'),
      ].filter((n): n is Element => Boolean(n));

      if (targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.14,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          onComplete: () => {
            w.__ctkHeroZRevealed = true;
          },
        }
      );
    }, stageRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={stageRef} className="ctk-hero-aurora-stage" data-testid="hero-aurora-zpattern-stage">
      {!reducedMotion && (
        <div className="ctk-aurora-layer" aria-hidden="true">
          <div className="ctk-aurora-orb ctk-aurora-orb-1" />
          <div className="ctk-aurora-orb ctk-aurora-orb-2" />
          <div className="ctk-aurora-orb ctk-aurora-orb-3" />
          <div className="ctk-aurora-orb ctk-aurora-orb-4" />
        </div>
      )}
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );
};
