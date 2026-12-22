import React from 'react';

export const ZhiqLogo: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const iconSize = size === 'sm' ? 26 : size === 'lg' ? 40 : 32;
  const fontSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 19;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        fontWeight: 700,
        fontSize,
        color: 'var(--text-primary)',
        letterSpacing: '-0.02em',
      }}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="32" height="32" rx="11" fill="#DCEAF3" stroke="#B9D8E8" strokeWidth="1.5" />
        <circle cx="17" cy="17" r="7.5" stroke="#344653" strokeWidth="2.4" />
        <path d="M22.5 22.5L26.5 26.5" stroke="#344653" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="25.5" cy="10.5" r="2.5" fill="#B9D8E8" />
      </svg>
      <span>
        知趣 <span style={{ fontWeight: 600, opacity: 0.78 }}>ZHIQ</span>
      </span>
    </span>
  );
};
