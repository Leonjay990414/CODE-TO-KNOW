import React, { useState } from 'react';

export const ZhiqLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showText?: boolean }> = ({
  size = 'md',
  showText = true,
}) => {
  const px = size === 'sm' ? 30 : size === 'lg' ? 48 : 38;
  const fontSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 19;
  const [imgFailed, setImgFailed] = useState(false);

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
      {!imgFailed ? (
        <img
          src="/brand/zhiq-logo.png"
          alt="知趣 ZHIQ Logo"
          width={px}
          height={px}
          onError={() => setImgFailed(true)}
          style={{
            width: px,
            height: px,
            objectFit: 'contain',
            borderRadius: 10,
            display: 'block',
            flexShrink: 0,
          }}
        />
      ) : (
        <span
          role="img"
          aria-label="知趣 ZHIQ Logo 載入失敗"
          style={{
            width: px,
            height: px,
            borderRadius: 10,
            border: '1px solid #FECACA',
            background: '#FEE2E2',
            color: '#991B1B',
            fontSize: 11,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          !
        </span>
      )}
      {showText && (
        <span style={{ whiteSpace: 'nowrap' }}>
          知趣 <span style={{ fontWeight: 600, opacity: 0.78 }}>ZHIQ</span>
        </span>
      )}
    </span>
  );
};
