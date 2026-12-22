import React from 'react';

export const ZhiqLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showText?: boolean }> = ({
  size = 'md',
  showText = true,
}) => {
  const px = size === 'sm' ? 30 : size === 'lg' ? 48 : 38;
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
      <img
        src="/brand/zhiq-logo.png"
        alt="知趣 ZHIQ Logo"
        width={px}
        height={px}
        style={{
          width: px,
          height: px,
          objectFit: 'contain',
          borderRadius: 10,
          display: 'block',
          flexShrink: 0,
        }}
      />
      {showText && (
        <span style={{ whiteSpace: 'nowrap' }}>
          知趣 <span style={{ fontWeight: 600, opacity: 0.78 }}>ZHIQ</span>
        </span>
      )}
    </span>
  );
};
