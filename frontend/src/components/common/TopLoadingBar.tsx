import React, { useEffect, useState } from 'react';

interface TopLoadingBarProps {
  routeKey: string;
}

/**
 * Lightweight 2.5px top progress bar triggered briefly on hash/page navigation.
 * Uses GPU-composited transform: scaleX() and respects prefers-reduced-motion in motion.css.
 */
export const TopLoadingBar: React.FC<TopLoadingBarProps> = ({ routeKey }) => {
  const [phase, setPhase] = useState<'idle' | 'active' | 'done'>('idle');

  useEffect(() => {
    setPhase('active');
    const finishTimer = window.setTimeout(() => {
      setPhase('done');
    }, 260);
    const hideTimer = window.setTimeout(() => {
      setPhase('idle');
    }, 580);

    return () => {
      window.clearTimeout(finishTimer);
      window.clearTimeout(hideTimer);
    };
  }, [routeKey]);

  return (
    <div
      className={`ctk-top-loading-bar ${phase !== 'idle' ? `is-${phase}` : ''}`}
      aria-hidden="true"
      data-phase={phase}
    />
  );
};
