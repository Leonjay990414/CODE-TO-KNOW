import React, { useRef, useState } from 'react';
import { useIsCoarsePointer, usePrefersReducedMotion } from '../../utils/motion';

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'surface' | 'panel' | 'card';
  padding?: string;
}

/**
 * Reusable Light-EdTech 3D Translucent Glass container adhering to CODE TO KNOW 2.0 arc geometry.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  variant = 'surface',
  padding,
  className = '',
  style,
  ...rest
}) => {
  const variantClass =
    variant === 'panel'
      ? 'ctk-glass-panel'
      : variant === 'card'
        ? 'ctk-glass-card'
        : 'ctk-glass-surface';

  return (
    <div
      className={`${variantClass} ${className}`.trim()}
      style={{ ...(padding ? { padding } : {}), ...style }}
      {...rest}
    >
      {children}
    </div>
  );
};

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  interactive?: boolean;
  spotlight?: boolean;
}

export interface GlassPointerSpotlightState {
  active: boolean;
  style: React.CSSProperties;
  onMouseMove: React.MouseEventHandler<HTMLElement>;
  onMouseLeave: React.MouseEventHandler<HTMLElement>;
}

/**
 * Shared pointer spotlight & gentle 3D micro-tilt state for Liquid Glass interactive elements.
 * Runs exclusively on fine desktop pointers and respects prefers-reduced-motion.
 */
export function useGlassPointerSpotlight(
  enabled = true
): GlassPointerSpotlightState {
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();
  const [spot, setSpot] = useState<{
    x: string;
    y: string;
    tiltX: string;
    tiltY: string;
    active: boolean;
  }>({
    x: '50%',
    y: '22%',
    tiltX: '0deg',
    tiltY: '0deg',
    active: false,
  });

  const onMouseMove: React.MouseEventHandler<HTMLElement> = (e) => {
    if (!enabled || reducedMotion || isCoarse) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const x = `${Math.round(nx * 100)}%`;
    const y = `${Math.round(ny * 100)}%`;
    const tiltX = `${((nx - 0.5) * 3.6).toFixed(2)}deg`;
    const tiltY = `${((0.5 - ny) * 3.2).toFixed(2)}deg`;
    setSpot({ x, y, tiltX, tiltY, active: true });
  };

  const onMouseLeave: React.MouseEventHandler<HTMLElement> = () => {
    if (spot.active) {
      setSpot((prev) => ({ ...prev, tiltX: '0deg', tiltY: '0deg', active: false }));
    }
  };

  return {
    active: spot.active,
    style: {
      '--gx': spot.x,
      '--gy': spot.y,
      '--tilt-x': spot.tiltX,
      '--tilt-y': spot.tiltY,
    } as React.CSSProperties,
    onMouseMove,
    onMouseLeave,
  };
}

/**
 * Interactive 3D frosted glass card with cursor specular refraction on fine desktop pointers.
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  interactive = true,
  spotlight = true,
  className = '',
  style,
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const pointer = useGlassPointerSpotlight(spotlight && interactive);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    pointer.onMouseMove(e);
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    pointer.onMouseLeave(e);
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      className={`ctk-glass-card ${interactive ? 'is-interactive' : ''} ${pointer.active ? 'is-spotlight-active' : ''} ${className}`.trim()}
      style={{
        ...pointer.style,
        ...style,
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      <div className="ctk-glass-content">{children}</div>
    </div>
  );
};

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Floating 3D glass panel for sidebars, drawers, dropdown menus, and tool docks.
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  className = '',
  ...rest
}) => (
  <div className={`ctk-glass-panel ${className}`.trim()} {...rest}>
    {children}
  </div>
);

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  tone?: 'ivory' | 'slate' | 'gold';
}

/**
 * Tactile translucent capsule button with specular inner rim highlight and press depth.
 */
export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  tone = 'ivory',
  type = 'button',
  className = '',
  ...rest
}) => (
  <button
    type={type}
    className={`ctk-glass-button is-${tone} ${className}`.trim()}
    {...rest}
  >
    {children}
  </button>
);
