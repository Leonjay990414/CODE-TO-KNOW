import React from 'react';
import { LucideIcon, Search, RotateCcw } from 'lucide-react';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: LucideIcon;
  className?: string;
  maxWidth?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: _Icon = Search,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon: ActionIcon = RotateCcw,
  className = '',
  maxWidth = '540px',
}) => {
  return (
    <div
      className={`card ${className}`}
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px dashed var(--border-strong)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--space-12) var(--space-6)',
        textAlign: 'center',
        maxWidth,
        margin: '0 auto',
      }}
      role="status"
      aria-live="polite"
    >
      <div
        className="ctk-empty-box-anim"
        style={{
          width: '78px',
          height: '72px',
          margin: '0 auto 14px auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-hidden="true"
        data-testid="empty-state-illustration"
      >
        <svg viewBox="0 0 88 80" width="78" height="72" fill="none">
          {/* Floating Question Mark */}
          <g className="ctk-empty-qmark-anim">
            <circle cx="44" cy="14" r="10" fill="#F3EFE4" stroke="#BDA77E" strokeWidth="1.8" />
            <text
              x="44"
              y="18"
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="#7C663D"
            >
              ?
            </text>
          </g>
          {/* Animated Box Lid */}
          <path
            className="ctk-empty-lid-anim"
            d="M18 30 L44 22 L70 30 L44 38 Z"
            fill="#E8DCD8"
            stroke="#526B7B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Box Body */}
          <path
            d="M20 33 L44 41 L44 68 L20 58 Z"
            fill="#F5F2EA"
            stroke="#526B7B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M68 33 L44 41 L44 68 L68 58 Z"
            fill="#D9E2EA"
            stroke="#526B7B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h3 className="text-h3 ctk-empty-text-fade" style={{ fontSize: '18px', marginBottom: '8px', color: 'var(--color-brand-charcoal)' }}>
        {title}
      </h3>

      <p className="ctk-empty-text-fade" style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: actionLabel ? '20px' : '0', lineHeight: 1.6 }}>
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          className="btn btn-secondary btn-sm ctk-empty-text-fade"
          onClick={onAction}
          data-testid="empty-state-cta"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          {ActionIcon && <ActionIcon size={14} />}
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};
