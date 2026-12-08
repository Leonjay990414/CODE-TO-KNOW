import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type ToastKind = 'success' | 'warning' | 'error' | 'info';

export interface ToastInput {
  type: ToastKind;
  title: string;
  message?: string;
  persistent?: boolean;
  durationMs?: number;
}

interface ToastRecord extends ToastInput {
  id: string;
  exiting?: boolean;
}

interface ToastContextValue {
  showToast: (input: ToastInput) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
  dismissToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const DEFAULT_DURATION_MS = 3400;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const removeToastNow = useCallback((id: string) => {
    const t = timersRef.current.get(id);
    if (t) {
      window.clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      window.setTimeout(() => removeToastNow(id), 260);
    },
    [removeToastNow]
  );

  const showToast = useCallback(
    (input: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const isPersistent = input.persistent ?? false;
      const duration = input.durationMs ?? DEFAULT_DURATION_MS;

      setToasts((prev) => {
        const next = [...prev, { ...input, id, exiting: false }];
        // Keep at most 3 concurrent visible toasts
        return next.slice(-3);
      });

      if (!isPersistent) {
        const timer = window.setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const renderIcon = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return <CheckCircle2 size={18} color="#166534" />;
      case 'warning':
        return <AlertTriangle size={18} color="#92400E" />;
      case 'error':
        return <AlertCircle size={18} color="#991B1B" />;
      default:
        return <Info size={18} color="#526B7B" />;
    }
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        className="ctk-toast-stack"
        role="region"
        aria-label="系統即時通知"
        aria-live="polite"
        data-testid="ctk-toast-stack"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`ctk-toast-item is-${toast.type} ${toast.exiting ? 'is-exiting' : ''}`}
            data-testid={`ctk-toast-${toast.type}`}
          >
            <div style={{ flexShrink: 0, marginTop: '2px' }}>{renderIcon(toast.type)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ctk-toast-title">{toast.title}</div>
              {toast.message && <div className="ctk-toast-msg">{toast.message}</div>}
            </div>
            <button
              type="button"
              className="ctk-toast-close"
              aria-label="關閉此通知"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
