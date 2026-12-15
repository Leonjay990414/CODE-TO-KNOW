import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeftRight, Check, Cookie, ExternalLink, Lock, SlidersHorizontal, X } from 'lucide-react';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/* ==========================================================================
   1. GradientFlowText (Subtle Bright Premium EdTech Gradient Text Flow)
   ========================================================================== */
export const GradientFlowText: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <span className={`ctk-gradient-flow ${className}`.trim()}>{children}</span>
);

/* ==========================================================================
   2. DrawHighlight (Pure SVG Hand-Drawn Circle/Underline Accent)
   ========================================================================== */
export const DrawHighlight: React.FC<{
  children: React.ReactNode;
  variant?: 'underline' | 'circle';
}> = ({ children, variant = 'underline' }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [drawn, setDrawn] = useState(prefersReducedMotion);

  useEffect(() => {
    if (drawn || typeof IntersectionObserver === 'undefined') {
      setDrawn(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [drawn]);

  return (
    <span ref={ref} className={`ctk-draw-highlight ${drawn ? 'is-drawn' : ''}`}>
      <span style={{ position: 'relative', zIndex: 1 }}>{children}</span>
      {variant === 'circle' ? (
        <svg
          className="ctk-draw-highlight-svg ctk-draw-highlight-circle"
          viewBox="0 0 120 44"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M8,24 C10,8 48,4 78,6 C108,8 116,18 112,28 C108,38 64,41 34,38 C12,36 4,28 10,18"
            fill="none"
            stroke="var(--color-brand-gold)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          className="ctk-draw-highlight-svg ctk-draw-highlight-underline"
          viewBox="0 0 120 14"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M3,10 C32,4 78,4 117,9"
            fill="none"
            stroke="var(--color-brand-gold)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
};

/* ==========================================================================
   3. LetterHoverBounce (Per-Letter Pointer Bounce, Screen-Reader Safe)
   ========================================================================== */
export const LetterHoverBounce: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = '' }) => {
  const [bouncingIndex, setBouncingIndex] = useState<number | null>(null);
  const chars = Array.from(text);

  return (
    <span className={`ctk-letter-bounce-wrap ${className}`.trim()} aria-label={text}>
      {chars.map((ch, idx) => (
        <span
          key={`${idx}-${ch}`}
          aria-hidden="true"
          className={`ctk-letter-bounce-char ${bouncingIndex === idx ? 'is-bouncing' : ''}`}
          onPointerEnter={() => {
            if (!prefersReducedMotion() && ch.trim() !== '') {
              setBouncingIndex(idx);
            }
          }}
          onAnimationEnd={() => {
            if (bouncingIndex === idx) {
              setBouncingIndex(null);
            }
          }}
        >
          {ch === ' ' ? '\u00A0' : ch}
        </span>
      ))}
    </span>
  );
};

/* ==========================================================================
   4. HeadlineSwap (Smooth Vertical Highlight Ticker, Pauses on Hover)
   ========================================================================== */
export const HeadlineSwap: React.FC<{
  label?: string;
  headlines: string[];
  intervalMs?: number;
}> = ({ label = '平台亮點', headlines, intervalMs = 2600 }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (headlines.length <= 1 || paused || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % headlines.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [headlines.length, intervalMs, paused]);

  const activeText = headlines[index] ?? headlines[0] ?? '';

  return (
    <div
      className="ctk-headline-swap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      data-testid="ctk-headline-swap"
    >
      <span className="ctk-headline-swap-label">{label}</span>
      <span className="ctk-headline-swap-viewport" aria-live="polite">
        <span key={`${index}-${activeText}`} className="ctk-headline-swap-item">
          {activeText}
        </span>
      </span>
    </div>
  );
};

/* ==========================================================================
   5. SpotlightCard (Cursor-Following Subtle Border & Soft Inner Glow)
   ========================================================================== */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}> = ({ children, className = '', style, onClick }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={cardRef}
      className={`ctk-spotlight-card ${className}`.trim()}
      style={style}
      onPointerMove={handlePointerMove}
      onClick={onClick}
    >
      <div className="ctk-spotlight-card-inner">{children}</div>
    </div>
  );
};

/* ==========================================================================
   6. ConnectedSteps (3-Step Horizontal Flow with Animated Connectors)
   ========================================================================== */
export interface ConnectedStepItem {
  number: string;
  title: string;
  description: string;
  badge?: string;
}

export const ConnectedSteps: React.FC<{
  steps: ConnectedStepItem[];
}> = ({ steps }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(prefersReducedMotion);

  useEffect(() => {
    if (visible || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`ctk-connected-steps ${visible ? 'is-visible' : ''}`}
      data-testid="ctk-connected-steps"
    >
      {steps.map((step, idx) => (
        <React.Fragment key={step.number}>
          <div
            className="ctk-connected-step-card"
            style={{ transitionDelay: `${idx * 160}ms` }}
          >
            <div className="ctk-connected-step-head">
              <span className="ctk-connected-step-num">{step.number}</span>
              {step.badge && <span className="ctk-connected-step-badge">{step.badge}</span>}
            </div>
            <h4 className="ctk-connected-step-title">{step.title}</h4>
            <p className="ctk-connected-step-desc">{step.description}</p>
          </div>
          {idx < steps.length - 1 && (
            <div
              className="ctk-connected-step-connector"
              aria-hidden="true"
              style={{ transitionDelay: `${idx * 160 + 90}ms` }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

/* ==========================================================================
   7. SegmentedControl (Smooth Sliding Pill Controller)
   ========================================================================== */
export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = '檢視模式切換',
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (nextValue: T) => void;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({ left: 4, width: 0 });

  useEffect(() => {
    const activeIdx = options.findIndex((o) => o.value === value);
    const activeBtn = buttonRefs.current[activeIdx];
    if (!activeBtn) return;
    setPillStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  }, [options, value]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="ctk-segmented-control"
      data-testid="ctk-segmented-control"
    >
      <span
        className="ctk-segmented-pill"
        aria-hidden="true"
        style={{
          transform: `translateX(${pillStyle.left}px)`,
          width: `${pillStyle.width}px`,
        }}
      />
      {options.map((option, idx) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`ctk-segmented-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   8. DonutChartSegments (Pure SVG Segment Arc Chart with Legend)
   ========================================================================== */
export interface DonutSegmentItem {
  label: string;
  value: number;
  color: string;
}

export const DonutChartSegments: React.FC<{
  title: string;
  totalLabel?: string;
  segments: DonutSegmentItem[];
  size?: number;
}> = ({ title, totalLabel = '總題數', segments, size = 152 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(prefersReducedMotion);
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (active || typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [active]);

  let cumulativeFraction = 0;

  return (
    <div ref={ref} className="ctk-donut-wrap" data-testid="ctk-donut-chart">
      <div className="ctk-donut-svg-box" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${title}：${total}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(82, 107, 123, 0.12)"
            strokeWidth={strokeWidth}
          />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {segments.map((seg, idx) => {
              const fraction = total > 0 ? Math.max(0, seg.value) / total : 0;
              const gap = segments.length > 1 ? 3 : 0;
              const segLen = Math.max(0, fraction * circumference - gap);
              const offset = -cumulativeFraction * circumference;
              cumulativeFraction += fraction;

              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={`${active ? segLen : 0} ${circumference}`}
                  strokeDashoffset={offset}
                  style={{
                    transition: `stroke-dasharray 850ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 140}ms`,
                  }}
                />
              );
            })}
          </g>
        </svg>
        <div className="ctk-donut-center">
          <span className="ctk-donut-total">{total.toLocaleString()}</span>
          <span className="ctk-donut-sub">{totalLabel}</span>
        </div>
      </div>

      <div className="ctk-donut-legend">
        <div className="ctk-donut-title">{title}</div>
        {segments.map((seg, idx) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.label}
              className={`ctk-donut-legend-row ${active ? 'is-visible' : ''}`}
              style={{ transitionDelay: `${idx * 100 + 120}ms` }}
            >
              <span className="ctk-donut-swatch" style={{ backgroundColor: seg.color }} />
              <span className="ctk-donut-legend-label">{seg.label}</span>
              <span className="ctk-donut-legend-val">
                {seg.value.toLocaleString()} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==========================================================================
   9. BeforeAfterSlider (Interactive Study Mode Comparison)
   ========================================================================== */
export const BeforeAfterSlider: React.FC<{
  beforeTitle: string;
  beforeSubtitle: string;
  beforePoints: string[];
  afterTitle: string;
  afterSubtitle: string;
  afterPoints: string[];
}> = ({ beforeTitle, beforeSubtitle, beforePoints, afterTitle, afterSubtitle, afterPoints }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [percent, setPercent] = useState(52);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    setPercent(Math.min(92, Math.max(8, Math.round(raw))));
  };

  return (
    <div
      ref={containerRef}
      className="ctk-before-after"
      data-testid="ctk-before-after-slider"
      style={{ '--split-pct': `${percent}%` } as React.CSSProperties}
      onPointerMove={(e) => {
        if (dragging) updateFromClientX(e.clientX);
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      {/* Underlying BEFORE panel */}
      <div className="ctk-ba-panel ctk-ba-before">
        <span className="ctk-ba-tag">BEFORE · 傳統方式</span>
        <h4 className="ctk-ba-title">{beforeTitle}</h4>
        <p className="ctk-ba-sub">{beforeSubtitle}</p>
        <ul className="ctk-ba-list">
          {beforePoints.map((pt) => (
            <li key={pt}>{pt}</li>
          ))}
        </ul>
      </div>

      {/* Clipped AFTER panel */}
      <div
        className="ctk-ba-panel ctk-ba-after"
        style={{ clipPath: `inset(0 0 0 ${percent}%)` }}
      >
        <span className="ctk-ba-tag ctk-ba-tag--after">AFTER · 碼上學 2.0</span>
        <h4 className="ctk-ba-title">{afterTitle}</h4>
        <p className="ctk-ba-sub">{afterSubtitle}</p>
        <ul className="ctk-ba-list">
          {afterPoints.map((pt) => (
            <li key={pt}>{pt}</li>
          ))}
        </ul>
      </div>

      {/* Draggable & Keyboard-Accessible Handle */}
      <button
        type="button"
        role="slider"
        aria-label="拖曳比較傳統學習與碼上學互動體驗"
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={percent}
        className="ctk-ba-handle"
        style={{ left: `${percent}%` }}
        onPointerDown={(e) => {
          setDragging(true);
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPercent((p) => Math.max(8, p - 5));
          if (e.key === 'ArrowRight') setPercent((p) => Math.min(92, p + 5));
        }}
      >
        <span className="ctk-ba-handle-knob">
          <ArrowLeftRight size={14} aria-hidden="true" />
        </span>
      </button>
    </div>
  );
};

/* ==========================================================================
   10. FlowingConnectors (4-Stage Socratic AI Data Flow Diagram)
   ========================================================================== */
export const FlowingConnectors: React.FC<{
  nodes: { label: string; caption: string }[];
}> = ({ nodes }) => (
  <div className="ctk-flowing-connectors" data-testid="ctk-flowing-connectors">
    <svg
      className="ctk-flowing-svg"
      viewBox="0 0 600 40"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        id="ctk-flow-path"
        d="M 40 20 L 560 20"
        fill="none"
        stroke="rgba(82, 107, 123, 0.35)"
        strokeWidth="2.5"
        strokeDasharray="6 6"
        className="ctk-flowing-dash"
      />
      <circle r="4.5" fill="var(--color-brand-gold)">
        <animateMotion dur="3.6s" repeatCount="indefinite" path="M 40 20 L 560 20" />
      </circle>
    </svg>
    <div className="ctk-flowing-nodes">
      {nodes.map((node, idx) => (
        <div key={node.label} className="ctk-flowing-node">
          <span className="ctk-flowing-dot">{idx + 1}</span>
          <div className="ctk-flowing-label">{node.label}</div>
          <div className="ctk-flowing-caption">{node.caption}</div>
        </div>
      ))}
    </div>
  </div>
);

/* ==========================================================================
   11. TimelineDraw (Vertical Learning Journey Timeline)
   ========================================================================== */
export interface TimelineNodeItem {
  step: string;
  title: string;
  summary: string;
}

export const TimelineDraw: React.FC<{
  items: TimelineNodeItem[];
}> = ({ items }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState(prefersReducedMotion);

  useEffect(() => {
    if (drawn || typeof IntersectionObserver === 'undefined') {
      setDrawn(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [drawn]);

  return (
    <div ref={ref} className={`ctk-timeline-draw ${drawn ? 'is-drawn' : ''}`}>
      <div className="ctk-timeline-rail" aria-hidden="true" />
      {items.map((item, idx) => (
        <div
          key={item.step}
          className="ctk-timeline-node"
          style={{ transitionDelay: `${idx * 130}ms` }}
        >
          <span className="ctk-timeline-bullet" aria-hidden="true" />
          <div className="ctk-timeline-content">
            <span className="ctk-timeline-step">{item.step}</span>
            <h4 className="ctk-timeline-title">{item.title}</h4>
            <p className="ctk-timeline-summary">{item.summary}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

/* ==========================================================================
   12. LinkPreviewPopover (Hover & Focus Official Resource Preview Card)
   ========================================================================== */
export const LinkPreviewPopover: React.FC<{
  href: string;
  label: string;
  previewTitle: string;
  previewDescription: string;
  domainLabel?: string;
}> = ({ href, label, previewTitle, previewDescription, domainLabel }) => (
  <span className="ctk-link-preview-host">
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="ctk-link-preview-anchor"
    >
      <span>{label}</span>
      <ExternalLink size={13} aria-hidden="true" />
    </a>
    <span className="ctk-link-preview-card" role="tooltip">
      <span className="ctk-link-preview-domain">{domainLabel || href}</span>
      <strong className="ctk-link-preview-title">{previewTitle}</strong>
      <span className="ctk-link-preview-desc">{previewDescription}</span>
    </span>
  </span>
);

/* ==========================================================================
   13. DirectionFillButton (Cursor-Entry-Aware Radial Fill Button)
   ========================================================================== */
export const DirectionFillButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    children: React.ReactNode;
  }
> = ({ children, className = '', onPointerEnter, onPointerLeave, ...rest }) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const updateOrigin = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const maxDist = Math.max(
      Math.hypot(x, y),
      Math.hypot(rect.width - x, y),
      Math.hypot(x, rect.height - y),
      Math.hypot(rect.width - x, rect.height - y)
    );
    el.style.setProperty('--fill-x', `${x}px`);
    el.style.setProperty('--fill-y', `${y}px`);
    el.style.setProperty('--fill-size', `${Math.ceil(maxDist * 2)}px`);
  };

  return (
    <button
      ref={btnRef}
      {...rest}
      className={`ctk-dir-fill-btn ${className}`.trim()}
      onPointerEnter={(e) => {
        updateOrigin(e);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        updateOrigin(e);
        onPointerLeave?.(e);
      }}
    >
      <span className="ctk-dir-fill-bg" aria-hidden="true" />
      <span className="ctk-dir-fill-label">{children}</span>
    </button>
  );
};

/* ==========================================================================
   14. RangeSliderBubble (Live Floating Numeric Bubble)
   ========================================================================== */
export const RangeSliderBubble: React.FC<{
  id: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ id, label, min, max, step = 1, value, unit = '', onChange }) => {
  const [active, setActive] = useState(false);
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div className="ctk-range-wrap">
      <div className="ctk-range-header">
        <label htmlFor={id} className="ctk-range-label">
          {label}
        </label>
        <span className="ctk-range-static-val">
          {value}
          {unit}
        </span>
      </div>
      <div className="ctk-range-track-box">
        <output
          htmlFor={id}
          className={`ctk-range-bubble ${active ? 'is-visible' : ''}`}
          style={{ left: `calc(${pct}% + ${8 - pct * 0.16}px)` }}
        >
          {value}
          {unit}
        </output>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          className="ctk-range-input"
          style={{ '--range-pct': `${pct}%` } as React.CSSProperties}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => setActive(true)}
          onPointerUp={() => setActive(false)}
          onFocus={() => setActive(true)}
          onBlur={() => setActive(false)}
        />
      </div>
    </div>
  );
};

/* ==========================================================================
   15. CookieBanner (GSAP Elastic Entrance + Versioned Real Preference Store)
   ========================================================================== */
export const COOKIE_CONSENT_STORAGE_KEY = 'ctk_cookie_consent_v1';
export const COOKIE_ANALYTICS_CLIENT_ID_KEY = 'ctk_analytics_client_id';
export const COOKIE_CONSENT_POLICY_VERSION = '2026-12-15';
export type CookieConsentLevel = 'essential' | 'partial' | 'all';

export interface CookieConsentRecord {
  version: string;
  level: CookieConsentLevel;
  essential: true;
  analytics: boolean;
  preferences: boolean;
  learningInsights: boolean;
  withdrawn?: boolean;
  decidedAt: string;
}

export interface GranularCookieConsentInput {
  analytics: boolean;
  preferences: boolean;
  learningInsights: boolean;
  withdrawn?: boolean;
}

function getOrCreateAnalyticsClientId(): string | undefined {
  try {
    let cid = window.localStorage.getItem(COOKIE_ANALYTICS_CLIENT_ID_KEY);
    if (!cid) {
      cid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ctk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(COOKIE_ANALYTICS_CLIENT_ID_KEY, cid);
    }
    return cid;
  } catch {
    return undefined;
  }
}

function clearAnalyticsClientId(): void {
  try {
    window.localStorage.removeItem(COOKIE_ANALYTICS_CLIENT_ID_KEY);
  } catch {
    // Ignore storage errors
  }
}

function syncConsentToServer(record: CookieConsentRecord, clientId?: string): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  try {
    const rawApiBase = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '/api';
    const apiBase = rawApiBase.replace(/\/+$/, '');
    const csrfMatch = typeof document !== 'undefined' ? document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/) : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (csrfMatch?.[1]) {
      headers['x-csrf-token'] = decodeURIComponent(csrfMatch[1]);
    }
    void window.fetch(`${apiBase}/analytics/consent`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        consentVersion: record.version,
        consentClientId: clientId,
        analyticsAccepted: record.analytics,
        preferenceAccepted: record.preferences,
        learningInsightsAccepted: record.learningInsights,
        withdrawn: Boolean(record.withdrawn),
      }),
    }).catch(() => {
      // Non-blocking: local consent remains authoritative when offline/demo
    });
  } catch {
    // Ignore sync errors
  }
}

export function getCookieConsentRecord(): CookieConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    if (raw === 'essential' || raw === 'all') {
      return {
        version: COOKIE_CONSENT_POLICY_VERSION,
        level: raw,
        essential: true,
        analytics: raw === 'all',
        preferences: raw === 'all',
        learningInsights: raw === 'all',
        decidedAt: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<CookieConsentRecord>;
    if (parsed && (parsed.level === 'essential' || parsed.level === 'partial' || parsed.level === 'all')) {
      return {
        version: typeof parsed.version === 'string' ? parsed.version : COOKIE_CONSENT_POLICY_VERSION,
        level: parsed.level,
        essential: true,
        analytics: typeof parsed.analytics === 'boolean' ? parsed.analytics : parsed.level === 'all',
        preferences: Boolean(parsed.preferences),
        learningInsights:
          typeof parsed.learningInsights === 'boolean' ? parsed.learningInsights : parsed.level === 'all',
        withdrawn: Boolean(parsed.withdrawn),
        decidedAt: typeof parsed.decidedAt === 'string' ? parsed.decidedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getCookieConsentPreference(): CookieConsentLevel | null {
  return getCookieConsentRecord()?.level ?? null;
}

export function saveGranularCookieConsent(input: GranularCookieConsentInput): CookieConsentRecord {
  const analytics = input.withdrawn ? false : Boolean(input.analytics);
  const preferences = input.withdrawn ? false : Boolean(input.preferences);
  const learningInsights = input.withdrawn ? false : Boolean(input.learningInsights);

  let level: CookieConsentLevel = 'essential';
  if (analytics && preferences && learningInsights) {
    level = 'all';
  } else if (analytics || preferences || learningInsights) {
    level = 'partial';
  }

  const record: CookieConsentRecord = {
    version: COOKIE_CONSENT_POLICY_VERSION,
    level,
    essential: true,
    analytics,
    preferences,
    learningInsights,
    withdrawn: Boolean(input.withdrawn),
    decidedAt: new Date().toISOString(),
  };

  let clientId: string | undefined;
  if (analytics || learningInsights) {
    clientId = getOrCreateAnalyticsClientId();
  } else {
    clearAnalyticsClientId();
  }

  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    window.dispatchEvent(new CustomEvent('ctk:cookie-consent-updated', { detail: record }));
  } catch {
    // Ignore storage quota errors
  }

  syncConsentToServer(record, clientId);
  return record;
}

export function saveCookieConsentPreference(acceptAll: boolean): CookieConsentRecord {
  return saveGranularCookieConsent({
    analytics: acceptAll,
    preferences: acceptAll,
    learningInsights: acceptAll,
    withdrawn: false,
  });
}

export function openCookieSettingsBanner(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ctk:open-cookie-settings'));
  }
}

export const CookieBanner: React.FC = () => {
  const [record, setRecord] = useState<CookieConsentRecord | null>(() => {
    if (typeof window === 'undefined') {
      return {
        version: COOKIE_CONSENT_POLICY_VERSION,
        level: 'essential',
        essential: true,
        analytics: false,
        preferences: false,
        learningInsights: false,
        decidedAt: '',
      };
    }
    return getCookieConsentRecord();
  });
  const [forceOpen, setForceOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(() => record?.analytics ?? true);
  const [prefEnabled, setPrefEnabled] = useState<boolean>(() => record?.preferences ?? true);
  const [insightsEnabled, setInsightsEnabled] = useState<boolean>(() => record?.learningInsights ?? true);
  const [closing, setClosing] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const iconRef = useRef<HTMLDivElement | null>(null);

  const isVisible = forceOpen || record === null || closing;

  useEffect(() => {
    const onOpenSettings = () => {
      const latest = getCookieConsentRecord();
      setAnalyticsEnabled(latest?.analytics ?? true);
      setPrefEnabled(latest?.preferences ?? true);
      setInsightsEnabled(latest?.learningInsights ?? true);
      setShowCustom(true);
      setClosing(false);
      setForceOpen(true);
    };
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentRecord>).detail;
      if (detail) setRecord(detail);
    };
    window.addEventListener('ctk:open-cookie-settings', onOpenSettings);
    window.addEventListener('ctk:cookie-consent-updated', onUpdated);
    return () => {
      window.removeEventListener('ctk:open-cookie-settings', onOpenSettings);
      window.removeEventListener('ctk:cookie-consent-updated', onUpdated);
    };
  }, []);

  useEffect(() => {
    if (!isVisible || closing || prefersReducedMotion()) return;
    const card = cardRef.current;
    const icon = iconRef.current;
    if (!card) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        card,
        { yPercent: 140, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.58, ease: 'back.out(1.4)', clearProps: 'transform' }
      );
      if (icon) {
        gsap.fromTo(
          icon,
          { rotation: -40, scale: 0.4 },
          { rotation: 0, scale: 1, duration: 0.72, ease: 'elastic.out(1, 0.55)', clearProps: 'transform' }
        );
      }
    }, card);
    return () => ctx.revert();
  }, [isVisible, closing]);

  if (!isVisible) {
    return null;
  }

  const handleSave = (nextInput: GranularCookieConsentInput) => {
    const next = saveGranularCookieConsent(nextInput);
    setClosing(true);

    const finalize = () => {
      setRecord(next);
      setForceOpen(false);
      setShowCustom(false);
      setClosing(false);
    };

    if (prefersReducedMotion() || !cardRef.current) {
      finalize();
      return;
    }

    gsap.to(cardRef.current, {
      yPercent: 140,
      opacity: 0,
      duration: 0.3,
      ease: 'power3.in',
      onComplete: finalize,
    });
  };

  return (
    <aside
      ref={cardRef}
      role="region"
      aria-label="Cookie 使用說明與偏好設定"
      data-testid="ctk-cookie-banner"
      className={`ctk-cookie-banner ${closing ? 'is-closing' : 'is-open'}`}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', width: '100%' }}>
        <div ref={iconRef} className="ctk-cookie-icon" aria-hidden="true">
          <Cookie size={20} color="var(--color-brand-gold-text)" />
        </div>
        <div className="ctk-cookie-copy">
          <strong>Cookie 與第一方隱私偏好說明</strong>
          <p>
            我們使用必要 Cookie（<code>CTK Essential</code>）維持登入 Session 與 CSRF 防護，拒絕非必要項目不會影響登入或安全。平台不使用廣告追蹤 Cookie。{' '}
            <a
              href="#cookies"
              onClick={() => setForceOpen(false)}
              style={{ color: 'var(--color-brand-deep-slate)', textDecoration: 'underline', fontWeight: 600, marginRight: '8px' }}
            >
              Cookie 政策
            </a>
            <a
              href="#privacy"
              onClick={() => setForceOpen(false)}
              style={{ color: 'var(--color-brand-deep-slate)', textDecoration: 'underline', fontWeight: 600 }}
            >
              隱私與資安中心
            </a>
          </p>
        </div>
      </div>

      {showCustom && (
        <div
          data-testid="ctk-cookie-custom-panel"
          style={{
            width: '100%',
            backgroundColor: '#FAF8F2',
            border: '1px solid rgba(82, 107, 123, 0.16)',
            borderRadius: '12px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '12.5px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#26343D' }}>
              <Lock size={13} color="var(--color-brand-sage)" aria-hidden="true" />
              CTK Essential（登入 Session / CSRF 防護）
            </span>
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--color-brand-sage)' }}>永遠啟用</span>
          </div>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#526B7B' }}>
            <span>
              <strong style={{ color: '#26343D' }}>CTK Analytics</strong>（第一方頁面瀏覽、音訊載入與錯誤統計，不含個資）
            </span>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              aria-label="啟用 CTK Analytics 第一方網站分析"
            />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#526B7B' }}>
            <span>
              <strong style={{ color: '#26343D' }}>CTK Preference</strong>（介面顯示與閱讀偏好記憶）
            </span>
            <input
              type="checkbox"
              checked={prefEnabled}
              onChange={(e) => setPrefEnabled(e.target.checked)}
              aria-label="啟用 CTK Preference 介面偏好"
            />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#526B7B' }}>
            <span>
              <strong style={{ color: '#26343D' }}>CTK Learning Insights</strong>（學習功能整體使用趨勢統計）
            </span>
            <input
              type="checkbox"
              checked={insightsEnabled}
              onChange={(e) => setInsightsEnabled(e.target.checked)}
              aria-label="啟用 CTK Learning Insights 學習功能統計"
            />
          </label>
        </div>
      )}

      <div className="ctk-cookie-actions" style={{ width: '100%', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowCustom((v) => !v)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>{showCustom ? '收合自訂' : '自訂設定'}</span>
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => handleSave({ analytics: false, preferences: false, learningInsights: false })}
        >
          只用必要
        </button>
        {showCustom ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() =>
              handleSave({
                analytics: analyticsEnabled,
                preferences: prefEnabled,
                learningInsights: insightsEnabled,
              })
            }
          >
            <Check size={14} aria-hidden="true" />
            <span>儲存設定</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleSave({ analytics: true, preferences: true, learningInsights: true })}
          >
            <Check size={14} aria-hidden="true" />
            <span>全部接受</span>
          </button>
        )}
      </div>
    </aside>
  );
};

/* ==========================================================================
   16. BottomSheet (Accessible Slide-Up Drawer for Mobile/Quick Actions)
   ========================================================================== */
export const BottomSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, title, children }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="ctk-bottom-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ctk-bottom-sheet-panel">
        <div className="ctk-bottom-sheet-handle" aria-hidden="true" />
        <div className="ctk-bottom-sheet-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
            {title}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="關閉面板"
          >
            <X size={16} />
          </button>
        </div>
        <div className="ctk-bottom-sheet-body">{children}</div>
      </div>
    </div>
  );
};
