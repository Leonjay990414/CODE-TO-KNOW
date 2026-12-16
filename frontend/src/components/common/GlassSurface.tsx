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
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();
  const [spot, setSpot] = useState<{ x: string; y: string; active: boolean }>({
    x: '50%',
    y: '22%',
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (spotlight && interactive && !reducedMotion && !isCoarse && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const x = `${Math.round(((e.clientX - rect.left) / rect.width) * 100)}%`;
        const y = `${Math.round(((e.clientY - rect.top) / rect.height) * 100)}%`;
        setSpot({ x, y, active: true });
      }
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if (spot.active) {
      setSpot((prev) => ({ ...prev, active: false }));
    }
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      className={`ctk-glass-card ${interactive ? 'is-interactive' : ''} ${spot.active ? 'is-spotlight-active' : ''} ${className}`.trim()}
      style={
        {
          '--gx': spot.x,
          '--gy': spot.y,
          ...style,
        } as React.CSSProperties
      }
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
