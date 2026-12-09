import React, { useEffect, useRef, useState } from 'react';
import { Award } from 'lucide-react';
import {
  gsap,
  ensureGsapRegistered,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';

export interface StickerPeelBadgeProps {
  title: string;
  subtitle?: string;
  accentColor?: string;
  isUnlocked?: boolean;
  icon?: React.ReactNode;
}

const PEEL_THEMES = [
  { bg: '#F5F2EA', border: '#BDA77E' },
  { bg: '#EDF2F5', border: '#526B7B' },
  { bg: '#F4F8F5', border: '#5A7D6C' },
];

export const StickerPeelBadge: React.FC<StickerPeelBadgeProps> = ({
  title,
  subtitle,
  accentColor = '#BDA77E',
  isUnlocked = true,
  icon,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const peelTlRef = useRef<gsap.core.Timeline | null>(null);
  const [themeIndex, setThemeIndex] = useState(0);
  const [peelDepth, setPeelDepth] = useState(14);
  const [hovered, setHovered] = useState(false);

  const isCoarse = useIsCoarsePointer();
  const reducedMotion = usePrefersReducedMotion();
  const activeTheme = PEEL_THEMES[themeIndex % PEEL_THEMES.length];

  // Perpendicular bisector geometry for top-right corner peel
  const updateCornerGeometry = (clientX: number, clientY: number) => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = Math.max(12, Math.min(84, rect.right - clientX));
    const dy = Math.max(12, Math.min(84, clientY - rect.top));
    const d = Math.round((dx + dy) * 0.55);
    setPeelDepth(Math.max(14, Math.min(68, d)));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isUnlocked || isCoarse || reducedMotion) return;
    setHovered(true);
    updateCornerGeometry(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    setPeelDepth(14);
  };

  useEffect(() => {
    return () => {
      peelTlRef.current?.kill();
      peelTlRef.current = null;
    };
  }, []);

  const handlePeelClick = () => {
    if (!isUnlocked || !frontRef.current) return;
    ensureGsapRegistered();

    if (reducedMotion || isCoarse) {
      setThemeIndex((prev) => prev + 1);
      return;
    }

    peelTlRef.current?.kill();
    const el = frontRef.current;
    peelTlRef.current = gsap
      .timeline()
      .to(el, {
        x: -28,
        y: 36,
        rotation: -14,
        opacity: 0,
        duration: 0.28,
        ease: 'power2.in',
        onComplete: () => {
          setThemeIndex((prev) => prev + 1);
        },
      })
      .fromTo(
        el,
        {
          x: 0,
          y: -12,
          scale: 1.22,
          rotation: gsap.utils.random(-5, 5),
          opacity: 0,
        },
        {
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'back.out(1.8)',
          clearProps: 'transform',
        }
      );
  };

  const cut = isUnlocked ? peelDepth : 0;

  return (
    <div
      ref={wrapRef}
      className="ctk-sticker-peel-wrap"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Underlying Adhesive Shadow Slot */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '14px',
          backgroundColor: 'rgba(38, 52, 61, 0.08)',
          border: '1px dashed rgba(82, 107, 123, 0.35)',
        }}
      />

      {/* Active Peelable Sticker Layer */}
      <div
        ref={frontRef}
        role={isUnlocked ? 'button' : undefined}
        tabIndex={isUnlocked ? 0 : undefined}
        aria-label={isUnlocked ? `互動學習成就貼紙：${title}（點擊體驗撕貼替換效果）` : `尚未解鎖：${title}`}
        onClick={handlePeelClick}
        onKeyDown={(e) => {
          if (isUnlocked && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handlePeelClick();
          }
        }}
        className={isUnlocked && !hovered && !reducedMotion ? 'ctk-sticker-breathing' : ''}
        style={{
          position: 'relative',
          padding: '14px 16px',
          borderRadius: '14px',
          backgroundColor: isUnlocked ? activeTheme.bg : '#F8FAFC',
          border: `3px solid ${isUnlocked ? activeTheme.border : '#CBD5E1'}`,
          boxShadow: hovered ? '0 10px 20px rgba(38, 52, 61, 0.14)' : '0 4px 12px rgba(38, 52, 61, 0.06)',
          clipPath: isUnlocked
            ? `polygon(0 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% 100%, 0 100%)`
            : undefined,
          cursor: isUnlocked ? 'pointer' : 'default',
          opacity: isUnlocked ? 1 : 0.72,
          transition: 'clip-path 0.16s ease-out, box-shadow 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingRight: isUnlocked ? '18px' : 0 }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: isUnlocked ? `${accentColor}22` : '#E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon || <Award size={20} color={isUnlocked ? accentColor : '#64748B'} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#26343D' }}>{title}</div>
            {subtitle && (
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px', lineHeight: 1.4 }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {/* Folded Back-Adhesive Triangle Corner */}
        {isUnlocked && (
          <div
            ref={flapRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: `${cut}px`,
              height: `${cut}px`,
              background: 'linear-gradient(225deg, #FFFFFF 0%, #D9D2C4 62%, #B6AEA0 100%)',
              boxShadow: '-3px 3px 6px rgba(38, 52, 61, 0.22)',
              clipPath: 'polygon(0 0, 100% 100%, 0 100%)',
              transition: 'width 0.16s ease-out, height 0.16s ease-out',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    </div>
  );
};
