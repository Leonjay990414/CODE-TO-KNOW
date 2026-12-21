import React, { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  TriangleAlert,
  X,
} from 'lucide-react';

/* ============================================================================
 * 1. Typography
 * ========================================================================== */
export type HeadingLevel = 'display' | 'h1' | 'h2' | 'h3' | 'h4';

export interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level?: HeadingLevel;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'div';
}

export const Heading: React.FC<HeadingProps> = ({
  level = 'h2',
  as,
  className = '',
  children,
  ...rest
}) => {
  const Tag = as || (level === 'display' ? 'h1' : level);
  return (
    <Tag className={`type-${level} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
};

export interface TextProps extends React.HTMLAttributes<HTMLParagraphElement> {
  variant?: 'body-lg' | 'body' | 'body-sm' | 'caption';
  as?: 'p' | 'span' | 'div';
}

export const Text: React.FC<TextProps> = ({
  variant = 'body',
  as: Tag = 'p',
  className = '',
  children,
  ...rest
}) => (
  <Tag className={`type-${variant} ${className}`.trim()} {...rest}>
    {children}
  </Tag>
);

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const Label: React.FC<LabelProps> = ({
  required,
  className = '',
  children,
  ...rest
}) => (
  <label className={`type-label zhiq-field-label ${className}`.trim()} {...rest}>
    <span>{children}</span>
    {required && (
      <span className="zhiq-field-required" aria-label="必填">
        *
      </span>
    )}
  </label>
);

/* ============================================================================
 * 2. Button & IconButton
 * ========================================================================== */
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={`zhiq-btn zhiq-btn--${variant} zhiq-btn--${size} ${
      fullWidth ? 'zhiq-btn--full' : ''
    } ${className}`.trim()}
    {...rest}
  >
    {loading && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
    {children}
  </button>
);

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  variant = 'tertiary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={`zhiq-icon-btn zhiq-btn--${variant} zhiq-icon-btn--${size} ${className}`.trim()}
    {...rest}
  >
    {children}
  </button>
);

/* ============================================================================
 * 3. Form Controls (FormField, Input, Select, Textarea, Checkbox, Radio)
 * ========================================================================== */
export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}) => (
  <div className="zhiq-form-field">
    <Label htmlFor={htmlFor} required={required}>
      {label}
    </Label>
    {children}
    {error ? (
      <div role="alert" className="zhiq-field-error">
        <AlertCircle size={13} aria-hidden="true" />
        <span>{error}</span>
      </div>
    ) : hint ? (
      <div className="type-caption zhiq-field-hint">{hint}</div>
    ) : null}
  </div>
);

export const Input: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
> = ({ hasError, className = '', ...rest }) => (
  <input
    aria-invalid={hasError || undefined}
    className={`zhiq-input ${hasError ? 'is-error' : ''} ${className}`.trim()}
    {...rest}
  />
);

export const Select: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
> = ({ hasError, className = '', children, ...rest }) => (
  <select
    aria-invalid={hasError || undefined}
    className={`zhiq-input zhiq-select ${hasError ? 'is-error' : ''} ${className}`.trim()}
    {...rest}
  >
    {children}
  </select>
);

export const Textarea: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }
> = ({ hasError, className = '', ...rest }) => (
  <textarea
    aria-invalid={hasError || undefined}
    className={`zhiq-input zhiq-textarea ${hasError ? 'is-error' : ''} ${className}`.trim()}
    {...rest}
  />
);

export interface ChoiceControlProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const Checkbox: React.FC<ChoiceControlProps> = ({ label, className = '', id, ...rest }) => {
  const autoId = useId();
  const controlId = id || autoId;
  return (
    <label htmlFor={controlId} className={`zhiq-choice ${className}`.trim()}>
      <input id={controlId} type="checkbox" className="zhiq-choice-input" {...rest} />
      <span className="type-body-sm">{label}</span>
    </label>
  );
};

export const Radio: React.FC<ChoiceControlProps> = ({ label, className = '', id, ...rest }) => {
  const autoId = useId();
  const controlId = id || autoId;
  return (
    <label htmlFor={controlId} className={`zhiq-choice ${className}`.trim()}>
      <input id={controlId} type="radio" className="zhiq-choice-input" {...rest} />
      <span className="type-body-sm">{label}</span>
    </label>
  );
};

/* ============================================================================
 * 4. Card, Badge, Alert, Progress, LoadingState, ErrorState
 * ========================================================================== */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'muted';
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  interactive = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`zhiq-card zhiq-card--${variant} ${
      interactive ? 'zhiq-card--interactive' : ''
    } ${className}`.trim()}
    {...rest}
  >
    {children}
  </div>
);

export type SemanticTone = 'neutral' | 'gold' | 'success' | 'warning' | 'error' | 'info';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: SemanticTone;
}

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  className = '',
  children,
  ...rest
}) => (
  <span className={`zhiq-badge zhiq-badge--${tone} ${className}`.trim()} {...rest}>
    {children}
  </span>
);

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'success' | 'warning' | 'error' | 'info';
  title?: string;
}

export const Alert: React.FC<AlertProps> = ({
  tone = 'info',
  title,
  className = '',
  children,
  ...rest
}) => {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
      ? TriangleAlert
      : tone === 'error'
      ? AlertCircle
      : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`zhiq-alert zhiq-alert--${tone} ${className}`.trim()}
      {...rest}
    >
      <Icon size={18} className="zhiq-alert-icon" aria-hidden="true" />
      <div className="zhiq-alert-content">
        {title && <div className="zhiq-alert-title">{title}</div>}
        <div className="type-body-sm">{children}</div>
      </div>
    </div>
  );
};

export const Progress: React.FC<{ value: number; max?: number; label?: string }> = ({
  value,
  max = 100,
  label,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <div className="zhiq-progress-wrap">
      {label && (
        <div className="zhiq-progress-header">
          <span className="type-caption">{label}</span>
          <span className="type-caption">{pct}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || '進度'}
        className="zhiq-progress-track"
      >
        <div className="zhiq-progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({
  message = '資料載入中，請稍候...',
}) => (
  <div role="status" className="zhiq-state-box">
    <Loader2 size={24} className="animate-spin" style={{ color: 'var(--primary)' }} aria-hidden="true" />
    <span className="type-body-sm">{message}</span>
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = '無法載入內容', message, onRetry }) => (
  <Alert tone="error" title={title}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-start' }}>
      <span>{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          重新嘗試
        </Button>
      )}
    </div>
  </Alert>
);

/* ============================================================================
 * 5. Navigation & Data Display (Tabs, Breadcrumb, Pagination, Table, Dialog, Tooltip, Dropdown)
 * ========================================================================== */
export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
}

export const Tabs: React.FC<{
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ items, activeId, onChange }) => (
  <div role="tablist" className="zhiq-tabs">
    {items.map((item) => {
      const active = item.id === activeId;
      return (
        <button
          key={item.id}
          role="tab"
          type="button"
          aria-selected={active}
          className={`zhiq-tab ${active ? 'is-active' : ''}`}
          onClick={() => onChange(item.id)}
        >
          <span>{item.label}</span>
          {item.badge !== undefined && <span className="zhiq-tab-badge">{item.badge}</span>}
        </button>
      );
    })}
  </div>
);

export const Breadcrumb: React.FC<{
  items: Array<{ label: string; onClick?: () => void }>;
}> = ({ items }) => (
  <nav aria-label="麵包屑導覽" className="zhiq-breadcrumb">
    {items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      return (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <span aria-hidden="true">/</span>}
          {item.onClick && !isLast ? (
            <button type="button" onClick={item.onClick} className="zhiq-breadcrumb-link">
              {item.label}
            </button>
          ) : (
            <span aria-current={isLast ? 'page' : undefined} className={isLast ? 'is-current' : ''}>
              {item.label}
            </span>
          )}
        </React.Fragment>
      );
    })}
  </nav>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="分頁導覽" className="zhiq-pagination">
      <IconButton
        label="上一頁"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft size={16} />
      </IconButton>
      <span className="type-body-sm">
        第 {page} / {totalPages} 頁
      </span>
      <IconButton
        label="下一頁"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <ChevronRight size={16} />
      </IconButton>
    </nav>
  );
};

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className="zhiq-table-scroll">
    <table className={`zhiq-table ${className}`.trim()} {...rest}>
      {children}
    </table>
  </div>
);

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="zhiq-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="zhiq-dialog"
      >
        <div className="zhiq-dialog-header">
          <div>
            <Heading level="h3">{title}</Heading>
            {description && <Text variant="body-sm">{description}</Text>}
          </div>
          <IconButton label="關閉視窗" size="sm" onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <div className="zhiq-dialog-body">{children}</div>
        {footer && <div className="zhiq-dialog-footer">{footer}</div>}
      </div>
    </div>
  );
};

export const Tooltip: React.FC<{ content: string; children: React.ReactNode }> = ({
  content,
  children,
}) => (
  <span className="zhiq-tooltip-wrap" title={content} aria-label={content}>
    {children}
  </span>
);

export const Dropdown: React.FC<{
  trigger: React.ReactNode;
  items: Array<{ label: string; onClick: () => void; disabled?: boolean }>;
}> = ({ trigger, items }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="zhiq-dropdown">
      <div onClick={() => setOpen((v) => !v)}>{trigger}</div>
      {open && (
        <div role="menu" className="zhiq-dropdown-menu">
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              type="button"
              disabled={it.disabled}
              className="zhiq-dropdown-item"
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
