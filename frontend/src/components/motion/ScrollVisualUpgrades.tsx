import React, { useEffect, useRef, useState } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  ScrollTrigger,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';

/* ==========================================================================
   1. ScrollMarqueeText (3-Row GSAP Timeline + ScrollTrigger scrub: 0.6)
   ========================================================================== */
export const ScrollMarqueeText: React.FC<{
  row1Text?: string;
  row2Text?: string;
  row3Text?: string;
}> = ({
  row1Text = 'CODE TO KNOW · LEARN BEYOND LIMITS · ',
  row2Text = 'DIGITAL LEARNING · CREATE YOUR FUTURE · ',
  row3Text = '碼上學 · 學無止境 · 網頁設計丙級 17300 · ',
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const row1Ref = useRef<HTMLDivElement | null>(null);
  const row2Ref = useRef<HTMLDivElement | null>(null);
  const row3Ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();

  useEffect(() => {
    const container = containerRef.current;
    const r1 = row1Ref.current;
    const r2 = row2Ref.current;
    const r3 = row3Ref.current;
    if (!container || !r1 || !r2 || !r3 || reducedMotion) return;

    ensureGsapRegistered();
    const shift = isCoarse ? 24 : 40;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
        },
      });

      tl.fromTo(r1, { xPercent: 0 }, { xPercent: -shift, ease: 'none' }, 0)
        .fromTo(r2, { xPercent: -shift * 0.5 }, { xPercent: shift * 0.5, ease: 'none' }, 0)
        .fromTo(r3, { xPercent: 0 }, { xPercent: -shift, ease: 'none' }, 0);
    }, containerRef);

    const onRefresh = () => {
      try {
        ScrollTrigger.refresh();
      } catch {
        // Ignore in SSR/test environments
      }
    };

    window.addEventListener('load', onRefresh);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(onRefresh);
    }

    return () => {
      window.removeEventListener('load', onRefresh);
      ctx.revert();
    };
  }, [reducedMotion, isCoarse]);

  return (
    <section
      ref={containerRef}
      aria-label="CODE TO KNOW 品牌視覺動態標語"
      data-testid="ctk-scroll-marquee-text"
      className="ctk-scroll-marquee-section"
    >
      <div ref={row1Ref} className="ctk-scroll-marquee-row ctk-scroll-marquee-solid">
        <span>{row1Text.repeat(4)}</span>
      </div>
      <div ref={row2Ref} className="ctk-scroll-marquee-row ctk-scroll-marquee-outline">
        <span>{row2Text.repeat(4)}</span>
      </div>
      <div ref={row3Ref} className="ctk-scroll-marquee-row ctk-scroll-marquee-solid">
        <span>{row3Text.repeat(4)}</span>
      </div>
    </section>
  );
};

/* ==========================================================================
   2. OutlineTextReveal (Multi-Row Alternating Outline + Top-to-Bottom 3.2s Fill)
   ========================================================================== */
export const OutlineTextReveal: React.FC<{
  lines?: string[];
  className?: string;
}> = ({
  lines = ['CODE TO KNOW', 'LEARN BEYOND LIMITS'],
  className = '',
}) => (
  <div className={`ctk-outline-text-wrap ${className}`} data-testid="ctk-outline-text" aria-hidden="true">
    {lines.map((line, idx) => (
      <div
        key={`${idx}-${line}`}
        className={`ctk-outline-text-line ${idx % 2 === 0 ? 'is-dir-left' : 'is-dir-right'}`}
        data-text={`${line} · ${line} · ${line}`}
      >
        {`${line} · ${line} · ${line}`}
      </div>
    ))}
  </div>
);

/* ==========================================================================
   3. ScrollTextReveal (Left-to-Right Clip Reveal at 85% Viewport, scrub: true)
   ========================================================================== */
export const ScrollTextReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const elRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = elRef.current;
    if (!el || reducedMotion) return;

    ensureGsapRegistered();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { clipPath: 'inset(0 100% 0 0)', opacity: 0.25 },
        {
          clipPath: 'inset(0 0% 0 0)',
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            end: 'top 45%',
            scrub: true,
          },
        }
      );
    }, elRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={elRef} className={`ctk-scroll-reveal-text ${className}`} data-testid="ctk-scroll-reveal">
      {children}
    </div>
  );
};

/* ==========================================================================
   4. TiltSpotlightCard (Subtle 3D Tilt on Desktop Hover; Touch/Reduced Safe)
   ========================================================================== */
export const TiltSpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, className = '', style }) => {
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || isCoarse) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTiltStyle({
      transform: `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg)`,
    });
  };

  const handleMouseLeave = () => {
    if (reducedMotion || isCoarse) return;
    setTiltStyle({ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)' });
  };

  return (
    <div
      className={`ctk-tilt-card ${className}`}
      data-testid="ctk-tilt-card"
      style={{ ...style, ...tiltStyle }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  );
};

/* ==========================================================================
   5. ScrollReadingProgressBar (GPU scaleX Top Reading Indicator)
   ========================================================================== */
export const ScrollReadingProgressBar: React.FC = () => {
  const [ratio, setRatio] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) return;
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setRatio(Math.max(0, Math.min(1, window.scrollY / maxScroll)));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="ctk-scroll-progress-bar"
      className="ctk-scroll-progress-bar"
      style={{ transform: `scaleX(${ratio})` }}
    />
  );
};
