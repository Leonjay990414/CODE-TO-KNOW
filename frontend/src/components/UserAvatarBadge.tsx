import React from 'react';
import { User as UserIcon } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

export interface AvatarPresetView {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  glyph: string;
}

export const DEFAULT_AVATAR_PRESETS: AvatarPresetView[] = [
  { id: 'preset-scholar', label: '學院藍調', bg: '#526B7B', fg: '#F5F2EA', accent: '#BDA77E', glyph: '學' },
  { id: 'preset-coder', label: '程式極簡', bg: '#26343D', fg: '#F5F2EA', accent: '#8FA9B8', glyph: '</>' },
  { id: 'preset-mentor', label: '人文鼠尾草', bg: '#5A7D6C', fg: '#F5F2EA', accent: '#E8DCD8', glyph: '知' },
  { id: 'preset-explorer', label: '晨曦米金', bg: '#BDA77E', fg: '#26343D', accent: '#526B7B', glyph: '探' },
  { id: 'preset-craftsman', label: '霧藍工藝', bg: '#8FA9B8', fg: '#1E293B', accent: '#F5F2EA', glyph: '工' },
  { id: 'preset-minimal', label: '溫潤陶土', bg: '#9B6B5E', fg: '#F5F2EA', accent: '#D9E2EA', glyph: '行' },
];

export function resolveAvatarSrc(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/')) {
    const root = API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL;
    return `${root}${trimmed}`;
  }
  return trimmed;
}

export const UserAvatarBadge: React.FC<{
  avatarUrl?: string | null;
  avatarType?: string;
  avatarPresetId?: string | null;
  displayName?: string;
  size?: number;
}> = ({ avatarUrl, avatarType, avatarPresetId, displayName, size = 32 }) => {
  const imgSrc = avatarType === 'PRESET' ? null : resolveAvatarSrc(avatarUrl);
  const preset =
    DEFAULT_AVATAR_PRESETS.find((p) => p.id === avatarPresetId) || DEFAULT_AVATAR_PRESETS[0];

  if (imgSrc) {
    return (
      <img
        src={imgSrc}
        alt={displayName ? `${displayName} 的頭像` : '個人頭像'}
        loading="lazy"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '999px',
          objectFit: 'cover',
          border: '1px solid rgba(82, 107, 123, 0.22)',
          flexShrink: 0,
        }}
      />
    );
  }

  if (avatarPresetId || preset) {
    return (
      <span
        aria-hidden="true"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '999px',
          backgroundColor: preset.bg,
          color: preset.fg,
          border: `1.5px solid ${preset.accent}`,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: `${Math.max(10, Math.round(size * 0.38))}px`,
          fontWeight: 700,
          flexShrink: 0,
          userSelect: 'none',
        }}
      >
        {preset.glyph}
      </span>
    );
  }

  return <UserIcon size={Math.round(size * 0.56)} />;
};
