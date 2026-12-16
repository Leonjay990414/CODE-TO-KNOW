import React, { useState } from 'react';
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

export interface GlassCardProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  as?: 'div' | 'button';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  interactive?: boolean;
  spotlight?: boolean;
}

export interface GlassPointerSpotlightState {
  active: boolean;
  style: React.CSSProperties;
  onMouseMove: React.MouseEventHandler<HTMLElement>;
  onPointerMove: React.PointerEventHandler<HTMLElement>;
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

  const updateFromClientPos = (el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const x = `${Math.round(nx * 100)}%`;
    const y = `${Math.round(ny * 100)}%`;
    const tiltX = `${((nx - 0.5) * 3.6).toFixed(2)}deg`;
    const tiltY = `${((0.5 - ny) * 3.2).toFixed(2)}deg`;
    setSpot({ x, y, tiltX, tiltY, active: true });
  };

  const onMouseMove: React.MouseEventHandler<HTMLElement> = (e) => {
    if (!enabled || reducedMotion || isCoarse) return;
    updateFromClientPos(e.currentTarget, e.clientX, e.clientY);
  };

  const onPointerMove: React.PointerEventHandler<HTMLElement> = (e) => {
    if (!enabled || reducedMotion || isCoarse || e.pointerType === 'touch') return;
    updateFromClientPos(e.currentTarget, e.clientX, e.clientY);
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
    onPointerMove,
    onMouseLeave,
  };
}

/**
 * Interactive 3D frosted glass card with cursor specular refraction on fine desktop pointers.
 * Supports polymorphic `as="button"` for accessible interactive cards.
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  as = 'div',
  type = 'button',
  disabled,
  interactive = true,
  spotlight = true,
  className = '',
  style,
  onMouseMove,
  onPointerMove,
  onMouseLeave,
  ...rest
}) => {
  const pointer = useGlassPointerSpotlight(spotlight && interactive);

  const handleMouseMove: React.MouseEventHandler<HTMLElement> = (e) => {
    pointer.onMouseMove(e);
    onMouseMove?.(e);
  };

  const handlePointerMove: React.PointerEventHandler<HTMLElement> = (e) => {
    pointer.onPointerMove(e);
    onPointerMove?.(e);
  };

  const handleMouseLeave: React.MouseEventHandler<HTMLElement> = (e) => {
    pointer.onMouseLeave(e);
    onMouseLeave?.(e);
  };

  const commonProps = {
    className: `ctk-glass-card ${interactive ? 'is-interactive' : ''} ${pointer.active ? 'is-spotlight-active' : ''} ${className}`.trim(),
    style: {
      ...pointer.style,
      ...style,
    },
    onMouseMove: handleMouseMove,
    onPointerMove: handlePointerMove,
    onMouseLeave: handleMouseLeave,
    ...rest,
  };

  if (as === 'button') {
    return (
      <button type={type} disabled={disabled} {...(commonProps as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
        <div className="ctk-glass-content">{children}</div>
      </button>
    );
  }

  return (
    <div {...(commonProps as React.HTMLAttributes<HTMLDivElement>)}>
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
