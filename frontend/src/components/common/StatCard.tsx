import React, { useEffect, useId, useMemo, useRef } from 'react';
import { LucideIcon } from 'lucide-react';
import {
  gsap,
  ScrollTrigger,
  ensureGsapRegistered,
  prefersReducedMotion,
} from '../../utils/motion';

export interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  icon?: LucideIcon;
  iconColor?: string;
  trendText?: string;
  trendType?: 'positive' | 'neutral' | 'subtle';
  subText?: string;
  sparkline?: number[];
  sparklineColor?: string;
  index?: number;
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  unit,
  icon: Icon,
  iconColor = 'var(--color-brand-deep-slate)',
  trendText,
  trendType = 'positive',
  subText,
  sparkline,
  sparklineColor = '#526B7B',
  index = 0,
  onClick,
  className = '',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<SVGPolylineElement>(null);
  const trendRef = useRef<HTMLDivElement>(null);
  const clipId = useId();

  const parsedTarget = useMemo(() => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      const decimals = Number.isInteger(value) ? 0 : Math.min(2, (String(value).split('.')[1] || '').length);
      return { isNumeric: true, num: value, decimals, prefix: '', suffix: '' };
    }
    const str = String(value).trim();
    const match = str.match(/^([^0-9.-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (match) {
      const cleanNum = Number(match[2].replace(/,/g, ''));
      if (Number.isFinite(cleanNum)) {
        const decimals = (match[2].split('.')[1] || '').length;
        return {
          isNumeric: true,
          num: cleanNum,
          decimals,
          prefix: match[1] || '',
          suffix: match[3] || '',
        };
      }
    }
    return { isNumeric: false, num: 0, decimals: 0, prefix: '', suffix: '' };
  }, [value]);

  const polylinePoints = useMemo(() => {
    if (!sparkline || sparkline.length < 2) return '';
    const min = Math.min(...sparkline);
    const max = Math.max(...sparkline);
    const span = max - min || 1;
    const width = 120;
    const height = 28;
    return sparkline
      .map((pt, i) => {
        const x = (i / (sparkline.length - 1)) * width;
        const y = height - 4 - ((pt - min) / span) * (height - 8);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [sparkline]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || prefersReducedMotion()) return;
    ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: Math.min(index * 0.12, 0.48) });
      tl.fromTo(
        card,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'transform' }
      );

      if (parsedTarget.isNumeric && numberRef.current) {
        const counter = { val: 0 };
        const formatter = new Intl.NumberFormat('en-US', {
          minimumFractionDigits: parsedTarget.decimals,
          maximumFractionDigits: parsedTarget.decimals,
        });
        tl.to(
          counter,
          {
            val: parsedTarget.num,
            duration: 0.72,
            ease: 'power2.out',
            onUpdate: () => {
              if (numberRef.current) {
                numberRef.current.textContent = `${parsedTarget.prefix}${formatter.format(counter.val)}${parsedTarget.suffix}`;
              }
            },
          },
          '-=0.25'
        );
      }

      if (lineRef.current && polylinePoints) {
        try {
          const len = lineRef.current.getTotalLength();
          gsap.set(lineRef.current, { strokeDasharray: len, strokeDashoffset: len });
          tl.to(
            lineRef.current,
            { strokeDashoffset: 0, duration: 0.65, ease: 'power2.inOut' },
            '-=0.45'
          );
        } catch {
          // Safe fallback when SVG getTotalLength unavailable in JSDOM
        }
      }

      if (trendRef.current) {
        tl.fromTo(
          trendRef.current,
          { x: -10, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.3, ease: 'power2.out', clearProps: 'transform' },
          '-=0.2'
        );
      }
    }, cardRef);

    return () => {
      ctx.revert();
      void ScrollTrigger;
    };
  }, [index, parsedTarget, polylinePoints]);

  const getTrendColor = () => {
    switch (trendType) {
      case 'positive':
        return '#2E7D32';
      case 'neutral':
        return 'var(--text-secondary)';
      case 'subtle':
        return 'var(--text-muted)';
      default:
        return '#2E7D32';
    }
  };

  return (
    <div
      ref={cardRef}
      className={`card ${onClick ? 'interactive-card' : ''} ${className}`}
      onClick={onClick}
      style={{
        padding: '20px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500 }}>
          {label}
        </span>
        {Icon && <Icon size={16} color={iconColor} />}
      </div>

      <div
        style={{
          fontSize: '28px',
          fontWeight: 800,
          color: 'var(--color-brand-charcoal)',
          lineHeight: 1.1,
          fontFamily: 'var(--font-sans-en), var(--font-sans-tc)',
        }}
      >
        <span ref={numberRef}>{value}</span>{' '}
        {unit && (
          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {unit}
          </span>
        )}
      </div>

      {polylinePoints && (
        <div style={{ marginTop: '10px', height: '28px' }}>
          <svg
            viewBox="0 0 120 28"
            width="100%"
            height="28"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={clipId}>
                <rect x="0" y="0" width="120" height="28" />
              </clipPath>
            </defs>
            <polyline
              ref={lineRef}
              clipPath={`url(#${clipId})`}
              fill="none"
              stroke={sparklineColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          </svg>
        </div>
      )}

      {trendText && (
        <div
          ref={trendRef}
          style={{ fontSize: '11px', color: getTrendColor(), marginTop: '6px', fontWeight: 500 }}
        >
          {trendText}
        </div>
      )}

      {subText && (
        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          {subText}
        </div>
      )}
    </div>
  );
};
