/**
 * CODE TO KNOW 2.0 — Spatial Motion Kit
 * Motion patterns & micro-interactions attributed to Hannah's Motion Library (https://motion.kittenjam.com/)
 * Tailored for CODE TO KNOW's Light-First Warm Ivory (#F5F2EA), Misty Blue Gray (#D9E2EA),
 * Deep Slate (#526B7B), and Champagne Gold (#BDA77E / #7C663D) educational design system.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  gsap,
  ScrollTrigger,
  useGsapContext,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';

function useIsCompactViewport(maxWidthPx = 959): boolean {
  const [compact, setCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(`(max-width: ${maxWidthPx}px)`).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(`(max-width: ${maxWidthPx}px)`);
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, [maxWidthPx]);

  return compact;
}

/* ==========================================================================
   1. SplitRiseHeading — Line-level masked GSAP rise
   ========================================================================== */
export interface SplitRiseHeadingProps {
  lines: string[];
  className?: string;
  style?: React.CSSProperties;
  as?: 'h1' | 'h2' | 'h3';
  delayMs?: number;
}

export const SplitRiseHeading: React.FC<SplitRiseHeadingProps> = ({
  lines,
  className = '',
  style,
  as = 'h2',
  delayMs = 0,
}) => {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const linesKey = lines.join('\n');

  useGsapContext(
    headingRef,
    () => {
      const host = headingRef.current;
      if (!host) return;
      const lineEls = host.querySelectorAll<HTMLElement>('.ctk-split-rise-line');
      if (lineEls.length === 0) return;

      const play = () => {
        gsap.fromTo(
          lineEls,
          { yPercent: as === 'h1' ? 18 : 100 },
          {
            yPercent: 0,
            duration: as === 'h1' ? 0.52 : 0.72,
            stagger: 0.08,
            delay: delayMs / 1000,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      };

      const rect = host.getBoundingClientRect();
      const inViewportNow =
        as === 'h1' ||
        (typeof window !== 'undefined' && rect.top >= -40 && rect.top < window.innerHeight * 1.05);

      if (inViewportNow) {
        play();
      } else {
        ScrollTrigger.create({
          trigger: host,
          start: 'top 90%',
          once: true,
          onEnter: play,
        });
      }
    },
    [linesKey, delayMs]
  );

  const Tag = as;
  return (
    <Tag
      ref={headingRef}
      className={`ctk-split-rise-heading text-balance ${className}`.trim()}
      style={style}
      data-testid="ctk-split-rise-heading"
    >
      {lines.map((line, idx) => (
        <span key={`${idx}-${line}`} className="ctk-split-rise-mask">
          <span className="ctk-split-rise-line">{line}</span>
        </span>
      ))}
    </Tag>
  );
};

/* ==========================================================================
   2. BlurInHeadline — Smooth blur(8px -> 0) + opacity + Y reveal
   ========================================================================== */
export interface BlurInHeadlineProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export const BlurInHeadline: React.FC<BlurInHeadlineProps> = ({
  children,
  className = '',
  style,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useGsapContext(hostRef, () => {
    const el = hostRef.current;
    if (!el) return;

    const play = () => {
      gsap.fromTo(
        el,
        { filter: 'blur(8px)', opacity: 0, y: 14 },
        {
          filter: 'blur(0px)',
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'filter,opacity,transform',
        }
      );
    };

    const rect = el.getBoundingClientRect();
    const inViewportNow =
      typeof window !== 'undefined' && rect.top > 0 && rect.top < window.innerHeight * 0.92;

    if (inViewportNow) {
      play();
    } else {
      ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        once: true,
        onEnter: play,
      });
    }
  }, []);

  return (
    <div
      ref={hostRef}
      className={`ctk-blur-in-headline ${className}`.trim()}
      style={style}
      data-testid="ctk-blur-in-headline"
    >
      {children}
    </div>
  );
};

/* ==========================================================================
   3. HolographicCard — Subtle Ivory/Gold/Blue-Gray iridescent specular shimmer
   ========================================================================== */
export interface HolographicCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  accent?: 'gold' | 'slate' | 'sage';
}

export const HolographicCard: React.FC<HolographicCardProps> = ({
  children,
  className = '',
  style,
  accent = 'gold',
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();
  const [pointerVars, setPointerVars] = useState<{ x: string; y: string; opacity: number }>({
    x: '50%',
    y: '50%',
    opacity: 0,
  });

  const interactivePointer = !reducedMotion && !isCoarse;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactivePointer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
    setPointerVars({
      x: `${xPct.toFixed(1)}%`,
      y: `${yPct.toFixed(1)}%`,
      opacity: 1,
    });
  };

  const handleMouseLeave = () => {
    if (!interactivePointer) return;
    setPointerVars((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      className={`ctk-holo-card ctk-holo-${accent} ${className}`.trim()}
      data-testid="ctk-holographic-card"
      data-accent={accent}
      style={
        {
          ...style,
          '--holo-x': pointerVars.x,
          '--holo-y': pointerVars.y,
          '--holo-opacity': pointerVars.opacity,
        } as React.CSSProperties
      }
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="ctk-holo-sheen" aria-hidden="true" />
      <div className="ctk-holo-body">{children}</div>
    </div>
  );
};

/* ==========================================================================
   4. MagneticButton — Subtle desktop fine-pointer cursor pull via GSAP
   ========================================================================== */
export type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  strength?: number;
  children: React.ReactNode;
};

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  strength = 0.26,
  children,
  className = '',
  onMouseMove,
  onMouseLeave,
  type = 'button',
  disabled,
  ...rest
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();
  const canMagnet = !reducedMotion && !isCoarse && !disabled;

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    onMouseMove?.(e);
    if (!canMagnet || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    const clampedX = Math.max(-12, Math.min(12, dx));
    const clampedY = Math.max(-10, Math.min(10, dy));
    gsap.to(btnRef.current, {
      x: clampedX,
      y: clampedY,
      duration: 0.28,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    onMouseLeave?.(e);
    if (!btnRef.current || reducedMotion || isCoarse) return;
    gsap.to(btnRef.current, {
      x: 0,
      y: 0,
      duration: 0.42,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  };

  return (
    <button
      ref={btnRef}
      type={type}
      disabled={disabled}
      className={`ctk-magnetic-btn ${className}`.trim()}
      data-testid="ctk-magnetic-btn"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      {children}
    </button>
  );
};

/* ==========================================================================
   5. WaveDivider — Layered multi-opacity SVG section wave transition
   ========================================================================== */
export interface WaveDividerProps {
  topColor?: string;
  bottomColor?: string;
  flip?: boolean;
  height?: number;
}

export const WaveDivider: React.FC<WaveDividerProps> = ({
  topColor = '#F5F2EA',
  bottomColor = '#FAF8F2',
  flip = false,
  height = 72,
}) => {
  return (
    <div
      className={`ctk-wave-divider ${flip ? 'is-flipped' : ''}`.trim()}
      data-testid="ctk-wave-divider"
      aria-hidden="true"
      style={{
        backgroundColor: topColor,
        height: `${height}px`,
      }}
    >
      <svg
        className="ctk-wave-svg ctk-wave-layer-back"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
      >
        <path
          fill="#D9E2EA"
          fillOpacity="0.48"
          d="M0,56 C240,104 480,14 720,56 C960,98 1200,26 1440,56 L1440,120 L0,120 Z"
        />
      </svg>
      <svg
        className="ctk-wave-svg ctk-wave-layer-mid"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
      >
        <path
          fill={bottomColor}
          fillOpacity="0.58"
          d="M0,72 C300,24 600,110 920,62 C1160,26 1320,78 1440,66 L1440,120 L0,120 Z"
        />
      </svg>
      <svg
        className="ctk-wave-svg ctk-wave-layer-front"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
      >
        <path
          fill={bottomColor}
          fillOpacity="1"
          d="M0,84 C280,116 560,44 860,76 C1120,104 1300,62 1440,80 L1440,120 L0,120 Z"
        />
      </svg>
    </div>
  );
};

/* ==========================================================================
   6. FloatingShapesBg — Light, low-opacity Ivory/Slate/Gold geometric ambient
   ========================================================================== */
export interface FloatingShapesBgProps {
  density?: 'minimal' | 'normal';
}

export const FloatingShapesBg: React.FC<FloatingShapesBgProps> = ({ density = 'normal' }) => {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div
      className={`ctk-floating-shapes-bg is-${density} ${reducedMotion ? 'is-static' : ''}`.trim()}
      data-testid="ctk-floating-shapes-bg"
      aria-hidden="true"
    >
      <span className="ctk-float-shape ctk-float-ring-1" />
      <span className="ctk-float-shape ctk-float-pill-1" />
      <span className="ctk-float-shape ctk-float-ring-2" />
      {density === 'normal' && (
        <>
          <span className="ctk-float-shape ctk-float-pill-2" />
          <span className="ctk-float-shape ctk-float-ring-3" />
        </>
      )}
    </div>
  );
};

/* ==========================================================================
   7. StickyStackingShowcase — Desktop sticky depth cards, mobile vertical stack
   ========================================================================== */
export interface StickyStackingItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  metric?: string;
  bullets: string[];
  accentColor?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface StickyStackingShowcaseProps {
  items: StickyStackingItem[];
}

export const StickyStackingShowcase: React.FC<StickyStackingShowcaseProps> = ({ items }) => {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const compact = useIsCompactViewport(959);

  useGsapContext(
    scopeRef,
    () => {
      if (compact || !scopeRef.current) return;
      const cards = gsap.utils.toArray<HTMLElement>('.ctk-sticky-stack-card', scopeRef.current);
      if (cards.length <= 1) return;

      cards.forEach((card, idx) => {
        const nextCard = cards[idx + 1];
        if (!nextCard) return;
        gsap.to(card, {
          scale: Math.max(0.92, 1 - (cards.length - 1 - idx) * 0.022),
          opacity: 0.92,
          ease: 'none',
          scrollTrigger: {
            trigger: nextCard,
            start: 'top 78%',
            end: 'top 28%',
            scrub: true,
          },
        });
      });
    },
    [compact, items.length]
  );

  return (
    <div
      ref={scopeRef}
      className={`ctk-sticky-stack-showcase ${compact ? 'is-compact' : ''}`.trim()}
      data-testid="ctk-sticky-stack-showcase"
    >
      {items.map((item, idx) => {
        const accent = item.accentColor || '#526B7B';
        return (
          <article
            key={item.id}
            className="ctk-sticky-stack-card"
            style={
              !compact
                ? ({
                    top: `calc(var(--navbar-height, 72px) + 18px + ${idx * 16}px)`,
                    zIndex: idx + 1,
                    '--stack-accent': accent,
                  } as React.CSSProperties)
                : ({ '--stack-accent': accent } as React.CSSProperties)
            }
          >
            <div className="ctk-sticky-stack-head">
              <span className="ctk-sticky-stack-badge" style={{ borderColor: `${accent}33`, color: accent }}>
                {item.badge}
              </span>
              {item.metric && <span className="ctk-sticky-stack-metric">{item.metric}</span>}
            </div>

            <div className="ctk-sticky-stack-grid">
              <div>
                <h3 className="ctk-sticky-stack-title text-balance">{item.title}</h3>
                <p className="ctk-sticky-stack-subtitle text-pretty">{item.subtitle}</p>
              </div>
              <ul className="ctk-sticky-stack-bullets">
                {item.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>

            {item.onAction && item.actionLabel && (
              <div className="ctk-sticky-stack-foot">
                <button type="button" className="btn btn-outline btn-sm" onClick={item.onAction}>
                  <span>{item.actionLabel}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};

/* ==========================================================================
   8. ExpandingFeaturePanels — Horizontal desktop flex panels / mobile accordion
   ========================================================================== */
export interface ExpandingFeaturePanelItem {
  id: string;
  code: string;
  title: string;
  summary: string;
  tags: string[];
  onOpen?: () => void;
}

export interface ExpandingFeaturePanelsProps {
  items: ExpandingFeaturePanelItem[];
  defaultActiveId?: string;
}

export const ExpandingFeaturePanels: React.FC<ExpandingFeaturePanelsProps> = ({
  items,
  defaultActiveId,
}) => {
  const [activeId, setActiveId] = useState<string>(() => defaultActiveId || items[0]?.id || '');
  const baseId = useId().replace(/:/g, '');
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (items.length > 0 && !items.some((item) => item.id === activeId)) {
      setActiveId(defaultActiveId || items[0].id);
    }
  }, [items, activeId, defaultActiveId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (items.length === 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % items.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + items.length) % items.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = items.length - 1;
    }

    if (nextIdx >= 0) {
      e.preventDefault();
      setActiveId(items[nextIdx].id);
      btnRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      className="ctk-expanding-panels"
      data-testid="ctk-expanding-feature-panels"
      role="region"
      aria-label="核心學習模組展開總覽"
    >
      {items.map((item, idx) => {
        const isActive = item.id === activeId;
        const panelBodyId = `${baseId}-panel-${item.id}`;
        return (
          <div
            key={item.id}
            className={`ctk-expanding-panel ${isActive ? 'is-active' : ''}`.trim()}
          >
            <button
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              className="ctk-expanding-panel-trigger"
              aria-expanded={isActive}
              aria-controls={panelBodyId}
              onClick={() => setActiveId(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="ctk-expanding-panel-code">{item.code}</span>
              <span className="ctk-expanding-panel-title">{item.title}</span>
            </button>

            <div id={panelBodyId} className="ctk-expanding-panel-body" hidden={!isActive}>
              <p className="ctk-expanding-panel-summary text-pretty">{item.summary}</p>
              <div className="ctk-expanding-panel-tags">
                {item.tags.map((tag) => (
                  <span key={tag} className="ctk-expanding-panel-tag">
                    {tag}
                  </span>
                ))}
              </div>
              {item.onOpen && (
                <div className="ctk-expanding-panel-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={item.onOpen}>
                    <span>開啟此模組</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ==========================================================================
   9. DirectionalTabs — Smooth sliding pill tab strip with WAI-ARIA keyboard nav
   ========================================================================== */
export interface DirectionalTabItem<T extends string> {
  id: T;
  label: string;
  badge?: string;
}

export interface DirectionalTabsProps<T extends string> {
  items: Array<DirectionalTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}

export function DirectionalTabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel = '功能分頁切換',
}: DirectionalTabsProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    const syncPill = () => {
      const idx = items.findIndex((i) => i.id === activeId);
      const tabEl = tabRefs.current[idx];
      if (!tabEl) return;
      if (tabEl.offsetWidth > 0) {
        setPillStyle({
          left: tabEl.offsetLeft,
          width: tabEl.offsetWidth,
          ready: true,
        });
      }
    };
    syncPill();
    window.addEventListener('resize', syncPill);
    return () => window.removeEventListener('resize', syncPill);
  }, [activeId, items]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (items.length === 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % items.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + items.length) % items.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = items.length - 1;
    }
    if (nextIdx >= 0) {
      e.preventDefault();
      onChange(items[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      ref={listRef}
      className="ctk-dir-tabs"
      data-testid="ctk-directional-tabs"
      role="tablist"
      aria-label={ariaLabel}
    >
      {pillStyle.ready && (
        <span
          className="ctk-dir-tabs-pill"
          aria-hidden="true"
          style={{
            transform: `translateX(${pillStyle.left}px)`,
            width: `${pillStyle.width}px`,
          }}
        />
      )}
      {items.map((item, idx) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            className={`ctk-dir-tab ${isActive ? 'is-active' : ''}`.trim()}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            <span>{item.label}</span>
            {item.badge && <span className="ctk-dir-tab-badge">{item.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   10. LineChartDraw — SVG line + soft gradient fill with stroke-dashoffset draw
   ========================================================================== */
export interface LineChartPoint {
  label: string;
  value: number;
}

export interface LineChartDrawProps {
  points: LineChartPoint[];
  height?: number;
  strokeColor?: string;
  title?: string;
}

export const LineChartDraw: React.FC<LineChartDrawProps> = ({
  points,
  height = 180,
  strokeColor = '#526B7B',
  title,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const gradId = `ctk-line-grad-${useId().replace(/:/g, '')}`;
  const width = 420;
  const padX = 24;
  const padTop = 18;
  const padBottom = 30;

  const geometry = useMemo(() => {
    if (points.length === 0) {
      return { linePath: '', areaPath: '', coords: [] as Array<{ x: number; y: number; label: string; value: number }> };
    }
    const vals = points.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = Math.max(1, maxVal - minVal);
    const innerW = width - padX * 2;
    const innerH = Math.max(40, height - padTop - padBottom);

    const coords = points.map((pt, idx) => {
      const x = points.length === 1 ? width / 2 : padX + (idx / (points.length - 1)) * innerW;
      const ratio = (pt.value - minVal) / span;
      const y = padTop + (1 - ratio) * innerH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), label: pt.label, value: pt.value };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const baselineY = padTop + innerH;
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`
        : '';

    return { linePath, areaPath, coords };
  }, [points, height]);

  useGsapContext(
    hostRef,
    () => {
      const pathEl = pathRef.current;
      if (!pathEl || geometry.coords.length < 2) return;
      let len = 600;
      try {
        len = Math.max(1, Math.ceil(pathEl.getTotalLength()));
      } catch {
        len = 600;
      }

      const play = () => {
        gsap.fromTo(
          pathEl,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: 1.05,
            ease: 'power2.out',
            clearProps: 'strokeDashoffset,strokeDasharray',
          }
        );
      };

      const rect = hostRef.current?.getBoundingClientRect();
      const inViewportNow =
        typeof window !== 'undefined' && rect && rect.top > 0 && rect.top < window.innerHeight * 0.95;

      if (inViewportNow) {
        play();
      } else if (hostRef.current) {
        ScrollTrigger.create({
          trigger: hostRef.current,
          start: 'top 92%',
          once: true,
          onEnter: play,
        });
      }
    },
    [geometry.linePath]
  );

  const latest = points[points.length - 1];

  return (
    <div ref={hostRef} className="ctk-line-chart-draw" data-testid="ctk-line-chart-draw">
      {(title || latest) && (
        <div className="ctk-line-chart-head">
          {title && <strong className="ctk-line-chart-title">{title}</strong>}
          {latest && (
            <span className="ctk-line-chart-latest" style={{ color: strokeColor }}>
              {latest.label}: {latest.value}
            </span>
          )}
        </div>
      )}

      {points.length === 0 ? (
        <div className="ctk-line-chart-empty">尚無可繪製的趨勢數據</div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="ctk-line-chart-svg"
          role="img"
          aria-label={title || '學習趨勢折線圖'}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((step) => {
            const gy = padTop + step * Math.max(40, height - padTop - padBottom);
            return (
              <line
                key={step}
                x1={padX}
                y1={gy}
                x2={width - padX}
                y2={gy}
                stroke="rgba(143, 169, 184, 0.22)"
                strokeDasharray="3 4"
              />
            );
          })}

          {geometry.areaPath && <path d={geometry.areaPath} fill={`url(#${gradId})`} />}

          {geometry.linePath && (
            <path
              ref={pathRef}
              d={geometry.linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {geometry.coords.map((pt) => (
            <g key={`${pt.label}-${pt.x}`}>
              <circle cx={pt.x} cy={pt.y} r="4.2" fill="#FFFFFF" stroke={strokeColor} strokeWidth="2.2">
                <title>{`${pt.label}: ${pt.value}`}</title>
              </circle>
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                fontSize="11"
                fill="#566875"
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
};
