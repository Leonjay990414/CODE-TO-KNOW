import React from 'react';

export const GlassCard: React.FC<{
  children: React.ReactNode;
  hover?: boolean;
  style?: React.CSSProperties;
  className?: string;
}> = ({ children, hover = false, style, className = '' }) => (
  <div
    className={`zhiq-glass ${hover ? 'zhiq-glass-hover' : ''} ${className}`.trim()}
    style={{ padding: 22, ...style }}
  >
    {children}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md';
  }
> = ({ variant = 'primary', size = 'md', style, children, ...rest }) => {
  const base: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 'var(--radius-btn)',
    fontWeight: 600,
    fontSize: size === 'sm' ? 13 : 14,
    padding: size === 'sm' ? '7px 13px' : '10px 18px',
    whiteSpace: 'nowrap',
    cursor: rest.disabled ? 'not-allowed' : 'pointer',
    opacity: rest.disabled ? 0.6 : 1,
    border: '1px solid transparent',
    transition: 'transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease',
    fontFamily: 'inherit',
  };

  const variants: Record<string, React.CSSProperties> = {
    primary: {
      backgroundColor: '#344653',
      color: '#FFFFFF',
      boxShadow: '0 6px 16px rgba(52, 70, 83, 0.14)',
    },
    secondary: {
      backgroundColor: '#DCEAF3',
      color: '#344653',
      borderColor: '#B9D8E8',
    },
    ghost: {
      backgroundColor: 'rgba(255, 255, 255, 0.68)',
      color: '#344653',
      borderColor: '#DCEAF3',
    },
    danger: {
      backgroundColor: '#FEE2E2',
      color: '#991B1B',
      borderColor: '#FECACA',
    },
  };

  return (
    <button
      {...rest}
      className={`${variant === 'primary' ? 'zhiq-btn-shine' : ''} ${rest.className || ''}`.trim()}
      style={{ ...base, ...variants[variant], ...style }}
    >
      {children}
    </button>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'sky' | 'lavender' | 'mint' | 'neutral';
}> = ({ children, tone = 'sky' }) => {
  const tones: Record<string, { bg: string; color: string }> = {
    sky: { bg: '#DCEAF3', color: '#344653' },
    lavender: { bg: '#EAE6F7', color: '#344653' },
    mint: { bg: '#DFF1E8', color: '#245842' },
    neutral: { bg: '#EFF5F8', color: '#5A6D7A' },
  };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: 'var(--radius-badge)',
        fontSize: 12,
        fontWeight: 600,
        backgroundColor: tones[tone].bg,
        color: tones[tone].color,
      }}
    >
      {children}
    </span>
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ style, ...rest }) => (
  <input
    {...rest}
    style={{
      width: '100%',
      padding: '10px 14px',
      borderRadius: 12,
      border: '1px solid #DCEAF3',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      color: '#344653',
      fontSize: 14,
      fontFamily: 'inherit',
      outline: 'none',
      ...style,
    }}
  />
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  style,
  ...rest
}) => (
  <textarea
    {...rest}
    style={{
      width: '100%',
      padding: '10px 14px',
      borderRadius: 12,
      border: '1px solid #DCEAF3',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      color: '#344653',
      fontSize: 14,
      fontFamily: 'inherit',
      outline: 'none',
      resize: 'vertical',
      ...style,
    }}
  />
);

export const EmptyState: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <GlassCard style={{ textAlign: 'center', padding: 36 }}>
    <h3 style={{ margin: '0 0 8px', fontSize: 18 }}>{title}</h3>
    <p className="zhiq-muted" style={{ margin: '0 0 16px', fontSize: 14 }}>
      {description}
    </p>
    {action}
  </GlassCard>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = '載入中...' }) => (
  <GlassCard style={{ textAlign: 'center', padding: 32 }}>
    <p className="zhiq-muted" style={{ margin: 0 }}>
      {label}
    </p>
  </GlassCard>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <GlassCard style={{ borderColor: '#FECACA', background: 'rgba(254, 242, 242, 0.75)' }}>
    <p style={{ margin: '0 0 10px', color: '#991B1B', fontWeight: 600 }}>{message}</p>
    {onRetry && (
      <Button size="sm" variant="ghost" onClick={onRetry}>
        重試
      </Button>
    )}
  </GlassCard>
);
