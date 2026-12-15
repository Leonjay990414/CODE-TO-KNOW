import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileCheck2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { prefersReducedMotion } from '../../utils/motion';

/* ==========================================================================
   1. ParticleNetworkCanvas (Knowledge Graph Background - <= 32 nodes)
   ========================================================================== */
export const ParticleNetworkCanvas: React.FC<{
  className?: string;
  nodeCount?: number;
}> = ({ className = '', nodeCount = 24 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cappedCount = Math.min(32, Math.max(8, nodeCount));
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(200, Math.floor(rect.width));
      canvas.height = Math.max(120, Math.floor(rect.height));
    };
    resize();

    const nodes = Array.from({ length: cappedCount }, (_, i) => ({
      x: ((i * 73) % 100) / 100 * canvas.width,
      y: ((i * 41) % 100) / 100 * canvas.height,
      vx: (((i % 5) - 2) || 1) * 0.25,
      vy: (((i % 3) - 1) || -1) * 0.22,
    }));

    let rafId = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
      }
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        ctx.fillStyle = 'rgba(189, 167, 126, 0.42)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 2, 0, Math.PI * 2);
        ctx.fill();
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 110) {
            ctx.strokeStyle = `rgba(143, 169, 184, ${(1 - dist / 110) * 0.25})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      rafId = window.requestAnimationFrame(draw);
    };

    window.addEventListener('resize', resize);
    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [nodeCount]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="ctk-particle-network"
      className={`ctk-particle-network ${className}`}
    />
  );
};

/* ==========================================================================
   2. BarChartGrow & CircularProgressRing
   ========================================================================== */
export const BarChartGrow: React.FC<{
  items: Array<{ label: string; value: number; max?: number; color?: string }>;
  title?: string;
}> = ({ items, title }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.max ?? i.value));
  return (
    <div className="ctk-bar-chart-grow" data-testid="ctk-bar-chart-grow">
      {title && <div className="ctk-bar-chart-title">{title}</div>}
      <div className="ctk-bar-chart-rows">
        {items.map((item) => {
          const pct = Math.min(100, Math.max(4, Math.round((item.value / maxVal) * 100)));
          return (
            <div key={item.label} className="ctk-bar-row">
              <div className="ctk-bar-meta">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
              <div className="ctk-bar-track" role="progressbar" aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={maxVal}>
                <div
                  className="ctk-bar-fill"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: item.color || 'var(--color-brand-gold, #BDA77E)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CircularProgressRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}> = ({ percent, size = 88, strokeWidth = 8, label }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="ctk-circular-progress" data-testid="ctk-circular-progress" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={label || `進度 ${clamped}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(143, 169, 184, 0.25)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-brand-gold, #BDA77E)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div className="ctk-circular-progress-label">
        <strong>{Math.round(clamped)}%</strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  );
};

/* ==========================================================================
   3. Typography Motions: ScrambleDecode, SplitTextHover, ZoomThroughText,
      NumberSlam, WordPulseGrid, TextCorridor
   ========================================================================== */
export const ScrambleDecodeText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const [display, setDisplay] = useState(text);
  const timerRef = useRef<number | null>(null);

  const runDecode = () => {
    if (prefersReducedMotion()) {
      setDisplay(text);
      return;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let frame = 0;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      frame += 1;
      const next = text
        .split('')
        .map((ch, idx) => {
          if (ch === ' ' || idx < frame) return ch;
          return chars[(idx + frame) % chars.length];
        })
        .join('');
      setDisplay(next);
      if (frame >= text.length && timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, 28);
  };

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
  }, []);

  return (
    <span
      className={`ctk-scramble-decode ${className}`}
      data-testid="ctk-scramble-decode"
      onMouseEnter={runDecode}
      onFocus={runDecode}
      tabIndex={0}
    >
      {display}
    </span>
  );
};

export const SplitTextHover: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <span className={`ctk-split-text-hover ${className}`} data-testid="ctk-split-text-hover">
    {text.split('').map((ch, idx) => (
      <span key={`${idx}-${ch}`} className="ctk-split-char" aria-hidden="true">
        {ch === ' ' ? '\u00A0' : ch}
      </span>
    ))}
    <span className="sr-only">{text}</span>
  </span>
);

export const ZoomThroughText: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`ctk-zoom-through-text ${className}`} data-testid="ctk-zoom-through-text">
    {children}
  </div>
);

export const NumberSlam: React.FC<{ value: string | number; label?: string }> = ({ value, label }) => (
  <span className="ctk-number-slam" data-testid="ctk-number-slam" aria-label={label ? `${label} ${value}` : String(value)}>
    {value}
  </span>
);

export const WordPulseGrid: React.FC<{
  words: Array<{ id: string; label: string }>;
  activeId?: string;
  onSelect?: (id: string) => void;
}> = ({ words, activeId, onSelect }) => (
  <div className="ctk-word-pulse-grid" data-testid="ctk-word-pulse-grid" role="group" aria-label="核心考點關鍵字">
    {words.map((w, idx) => (
      <button
        key={w.id}
        type="button"
        onClick={() => onSelect?.(w.id)}
        className={`ctk-word-pulse-chip ${activeId === w.id ? 'is-active' : ''}`}
        style={{ animationDelay: `${(idx % 6) * 0.25}s` }}
      >
        {w.label}
      </button>
    ))}
  </div>
);

export const TextCorridor: React.FC<{ items: string[] }> = ({ items }) => (
  <div className="ctk-text-corridor" data-testid="ctk-text-corridor" aria-label="核心學習主題">
    <div className="ctk-text-corridor-track">
      {[...items, ...items].map((item, idx) => (
        <span key={`${idx}-${item}`} className="ctk-text-corridor-item">
          {item}
        </span>
      ))}
    </div>
  </div>
);

/* ==========================================================================
   4. Buttons & Confirmation: NeonGlowButton, ShineSweepButton,
      SlideToConfirm, LiquidRadioGroup
   ========================================================================== */
export const NeonGlowButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <button {...props} className={`ctk-neon-glow-btn ${className}`} data-testid="ctk-neon-glow-btn">
    {children}
  </button>
);

export const ShineSweepButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <button {...props} className={`ctk-shine-sweep-btn ${className}`} data-testid="ctk-shine-sweep-btn">
    <span className="ctk-shine-sweep-label">{children}</span>
  </button>
);

export const SlideToConfirm: React.FC<{
  label: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
}> = ({ label, confirmedLabel = '已確認', onConfirm, disabled = false }) => {
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);

  const handleChange = (val: number) => {
    if (disabled || confirmed) return;
    setProgress(val);
    if (val >= 95) {
      setProgress(100);
      setConfirmed(true);
      onConfirm();
    }
  };

  return (
    <div className={`ctk-slide-confirm ${confirmed ? 'is-confirmed' : ''}`} data-testid="ctk-slide-confirm">
      <div className="ctk-slide-confirm-fill" style={{ width: `${progress}%` }} />
      <span className="ctk-slide-confirm-text">{confirmed ? confirmedLabel : label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={progress}
        disabled={disabled || confirmed}
        aria-label={label}
        onChange={(e) => handleChange(Number(e.target.value))}
        className="ctk-slide-confirm-input"
      />
      {!confirmed && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleChange(100)}
          className="ctk-slide-confirm-kbd-btn"
          aria-label={`鍵盤確認：${label}`}
        >
          <Check size={14} />
        </button>
      )}
    </div>
  );
};

export function LiquidRadioGroup<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="ctk-liquid-radio-group" data-testid="ctk-liquid-radio" role="radiogroup" aria-label={name}>
      {options.map((opt) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(opt.value)}
            className={`ctk-liquid-radio-item ${checked ? 'is-selected' : ''}`}
          >
            <span className="ctk-liquid-radio-dot" aria-hidden="true" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   5. Cards & Layout: FocusDimGrid, CardInfoSlideUp, ZigzagCascade,
      FoldingCard, PunchZoomCard, HorizontalScrollStrip
   ========================================================================== */
export const FocusDimGrid: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`ctk-focus-dim-grid ${className}`} data-testid="ctk-focus-dim-grid">
    {children}
  </div>
);

export const CardInfoSlideUp: React.FC<{
  title: string;
  summary: string;
  detail: string;
  onAction?: () => void;
  actionLabel?: string;
}> = ({ title, summary, detail, onAction, actionLabel = '前往' }) => (
  <div className="ctk-card-slide-up" data-testid="ctk-card-slide-up" tabIndex={0}>
    <div className="ctk-card-slide-up-base">
      <h4>{title}</h4>
      <p>{summary}</p>
    </div>
    <div className="ctk-card-slide-up-drawer">
      <p>{detail}</p>
      {onAction && (
        <button type="button" onClick={onAction} className="btn btn-primary btn-sm">
          {actionLabel}
        </button>
      )}
    </div>
  </div>
);

export const ZigzagCascade: React.FC<{
  items: Array<{ id: string; title: string; subtitle: string; onClick?: () => void }>;
}> = ({ items }) => (
  <div className="ctk-zigzag-cascade" data-testid="ctk-zigzag-cascade">
    {items.map((item, idx) => (
      <div
        key={item.id}
        className={`ctk-zigzag-item ${idx % 2 === 0 ? 'is-left' : 'is-right'}`}
        onClick={item.onClick}
      >
        <span className="ctk-zigzag-index">0{idx + 1}</span>
        <div>
          <strong>{item.title}</strong>
          <p>{item.subtitle}</p>
        </div>
      </div>
    ))}
  </div>
);

export const FoldingCard: React.FC<{
  title: string;
  preview: string;
  content: React.ReactNode;
}> = ({ title, preview, content }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className={`ctk-folding-card ${open ? 'is-open' : ''}`} data-testid="ctk-folding-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="ctk-folding-card-trigger"
      >
        <div>
          <strong>{title}</strong>
          <span>{preview}</span>
        </div>
        <span className="ctk-folding-caret">{open ? '收合' : '展開'}</span>
      </button>
      {open && <div className="ctk-folding-card-body">{content}</div>}
    </div>
  );
};

export const PunchZoomCard: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`ctk-punch-zoom-card ${className}`} data-testid="ctk-punch-zoom">
    {children}
  </div>
);

export const HorizontalScrollStrip: React.FC<{
  children: React.ReactNode;
  ariaLabel?: string;
}> = ({ children, ariaLabel = '橫向瀏覽清單' }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrollByAmount = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };
  return (
    <div className="ctk-horizontal-scroll-wrap" data-testid="ctk-horizontal-scroll">
      <button type="button" className="ctk-hscroll-btn" aria-label="向左捲動" onClick={() => scrollByAmount(-280)}>
        <ChevronLeft size={16} />
      </button>
      <div ref={trackRef} className="ctk-horizontal-scroll-track" role="region" aria-label={ariaLabel} tabIndex={0}>
        {children}
      </div>
      <button type="button" className="ctk-hscroll-btn" aria-label="向右捲動" onClick={() => scrollByAmount(280)}>
        <ChevronRight size={16} />
      </button>
    </div>
  );
};

/* ==========================================================================
   6. Interactive EdTech Tools: ScratchRevealCard, PickerWheel,
      SignaturePad, HoldToRecordVoiceNote, DrawYourSvgPad
   ========================================================================== */
export const ScratchRevealCard: React.FC<{
  title?: string;
  revealText: string;
}> = ({ title = '重點考點刮刮樂揭示', revealText }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className={`ctk-scratch-reveal ${revealed ? 'is-revealed' : ''}`} data-testid="ctk-scratch-reveal">
      <div className="ctk-scratch-header">
        <span>{title}</span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setRevealed((v) => !v)}
        >
          <Sparkles size={13} aria-hidden="true" />
          <span>{revealed ? '重新遮蓋' : '刮開／揭示解析'}</span>
        </button>
      </div>
      <div
        className="ctk-scratch-surface"
        onPointerMove={(e) => {
          if (e.buttons === 1) setRevealed(true);
        }}
      >
        {revealed ? (
          <p className="ctk-scratch-answer">{revealText}</p>
        ) : (
          <p className="ctk-scratch-mask">按住滑動或點擊上方按鈕揭示核心解析</p>
        )}
      </div>
    </div>
  );
};

export const PickerWheel: React.FC<{
  items: Array<{ id: string; label: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
  title?: string;
}> = ({ items, selectedId, onSelect, title = '每日學習目標轉盤' }) => {
  const [spinning, setSpinning] = useState(false);

  const handleSpin = () => {
    if (items.length === 0) return;
    setSpinning(true);
    const nextIdx = (items.findIndex((i) => i.id === selectedId) + 1 + Math.floor(Math.random() * items.length)) % items.length;
    window.setTimeout(() => {
      setSpinning(false);
      onSelect(items[nextIdx].id);
    }, prefersReducedMotion() ? 10 : 420);
  };

  return (
    <div className="ctk-picker-wheel" data-testid="ctk-picker-wheel">
      <div className="ctk-picker-wheel-header">
        <strong>{title}</strong>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleSpin} disabled={spinning}>
          {spinning ? '抽取中...' : '轉動選擇'}
        </button>
      </div>
      <div className={`ctk-picker-wheel-ring ${spinning ? 'is-spinning' : ''}`} role="listbox" aria-label={title}>
        {items.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => onSelect(item.id)}
              className={`ctk-picker-option ${active ? 'is-active' : ''}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const SignaturePad: React.FC<{
  label?: string;
  onChange?: (signed: boolean) => void;
}> = ({ label = '學術誠信與申請確認簽署', onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const startDraw = (x: number, y: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const moveDraw = (x: number, y: number) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasStroke) {
      setHasStroke(true);
      onChange?.(true);
    }
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange?.(false);
  };

  return (
    <div className="ctk-signature-pad" data-testid="ctk-signature-writing">
      <div className="ctk-signature-header">
        <span>{label}</span>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setHasStroke(true);
              onChange?.(true);
            }}
          >
            鍵盤確認簽署
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearPad} aria-label="清除簽名">
            <Eraser size={13} />
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={360}
        height={90}
        className="ctk-signature-canvas"
        aria-label={label}
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          startDraw(e.clientX - rect.left, e.clientY - rect.top);
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          moveDraw(e.clientX - rect.left, e.clientY - rect.top);
        }}
        onPointerUp={() => {
          drawingRef.current = false;
        }}
        onPointerLeave={() => {
          drawingRef.current = false;
        }}
      />
      <div className="ctk-signature-status">{hasStroke ? '已完成簽署確認' : '請於上方區域簽署或點擊鍵盤確認'}</div>
    </div>
  );
};

export const HoldToRecordVoiceNote: React.FC<{ title?: string }> = ({ title = '本機語音學習筆記（不上傳伺服器）' }) => {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('僅於您主動按住錄音時請求瀏覽器麥克風，檔案只留存本機。');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMsg('此瀏覽器環境不支援本機麥克風錄音，您仍可使用文字筆記功能。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        setStatusMsg('已完成本機語音筆記錄製（未上傳雲端）。');
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
      setStatusMsg('錄音中... 放開或點擊停止即完成本機儲存。');
    } catch {
      setStatusMsg('未取得麥克風權限或裝置未就緒，已安全取消錄音。');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="ctk-hold-record" data-testid="ctk-hold-to-record">
      <div className="ctk-hold-record-row">
        <strong>{title}</strong>
        <button
          type="button"
          className={`btn btn-sm ${recording ? 'btn-primary' : 'btn-outline'}`}
          onPointerDown={() => void startRecording()}
          onPointerUp={stopRecording}
          onClick={() => (recording ? stopRecording() : void startRecording())}
        >
          {recording ? <Square size={13} /> : <Mic size={13} />}
          <span>{recording ? '停止錄音' : '按住錄製筆記'}</span>
        </button>
      </div>
      <p className="ctk-hold-record-msg">{statusMsg}</p>
      {audioUrl && <audio controls src={audioUrl} style={{ width: '100%', height: '32px' }} />}
    </div>
  );
};

export const DrawYourSvgPad: React.FC<{ title?: string }> = ({ title = '版面結構 SVG 草圖板' }) => {
  const [points, setPoints] = useState<Array<{ x: number; y: number }>>([]);
  const pathData = useMemo(() => {
    if (points.length === 0) return '';
    return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }, [points]);

  return (
    <div className="ctk-draw-svg-pad" data-testid="ctk-draw-your-svg">
      <div className="ctk-draw-svg-header">
        <strong>{title}</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPoints([])}>
          清除草圖
        </button>
      </div>
      <svg
        viewBox="0 0 300 100"
        className="ctk-draw-svg-canvas"
        role="img"
        aria-label={title}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.round(((e.clientX - rect.left) / rect.width) * 300);
          const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
          setPoints((prev) => [...prev.slice(-24), { x, y }]);
        }}
      >
        <rect x="4" y="4" width="292" height="92" rx="8" fill="#FAF8F2" stroke="#CBD5E1" strokeDasharray="4 4" />
        {pathData && <path d={pathData} fill="none" stroke="#BDA77E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div className="ctk-draw-svg-meta">點擊畫布新增網頁區塊連線節點（目前 {points.length} 點）</div>
    </div>
  );
};

/* ==========================================================================
   7. Forms, Tags, Upload, Confetti, LongPress, SpeedDial, ExpandingSearch
   ========================================================================== */
export const FloatingLabelInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string }
> = ({ label, id, className = '', ...props }) => {
  const hasVal = Boolean(props.value && String(props.value).length > 0);
  return (
    <div className={`ctk-floating-field ${hasVal ? 'has-value' : ''} ${className}`} data-testid="ctk-floating-label">
      <input {...props} id={id} placeholder=" " className="ctk-floating-input" />
      <label htmlFor={id} className="ctk-floating-label">
        {label}
      </label>
    </div>
  );
};

export const PasswordStrengthMeter: React.FC<{ password: string }> = ({ password }) => {
  const score = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) s += 1;
    if (/\d/.test(password)) s += 1;
    if (/[^A-Za-z0-9]/.test(password)) s += 1;
    return s;
  }, [password]);

  const labels = ['未輸入', '偏弱', '尚可', '良好', '高強度'];
  return (
    <div className="ctk-password-strength" data-testid="ctk-password-strength" aria-live="polite">
      <div className="ctk-password-bars">
        {[1, 2, 3, 4].map((level) => (
          <span key={level} className={`ctk-password-bar ${score >= level ? `is-level-${score}` : ''}`} />
        ))}
      </div>
      <span className="ctk-password-text">密碼強度：{password ? labels[score] : labels[0]}</span>
    </div>
  );
};

export const TagInput: React.FC<{
  tags: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}> = ({ tags, onChange, placeholder = '輸入標籤後按 Enter' }) => {
  const [draft, setDraft] = useState('');
  const addTag = () => {
    const cleaned = draft.trim();
    if (!cleaned || tags.includes(cleaned)) return;
    onChange([...tags, cleaned]);
    setDraft('');
  };
  return (
    <div className="ctk-tag-input-wrap" data-testid="ctk-tag-input">
      <div className="ctk-tag-list">
        {tags.map((tag) => (
          <span key={tag} className="ctk-tag-chip">
            {tag}
            <button type="button" aria-label={`移除標籤 ${tag}`} onClick={() => onChange(tags.filter((t) => t !== tag))}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="ctk-tag-controls">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        <button type="button" className="btn btn-outline btn-sm" onClick={addTag}>
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
};

export const FileDropUpload: React.FC<{
  accept?: string;
  maxSizeMb?: number;
  onValidFile: (file: File) => void;
}> = ({ accept = '.pdf', maxSizeMb = 20, onValidFile }) => {
  const [dragging, setDragging] = useState(false);
  const [fileInfo, setFileInfo] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (accept === '.pdf' && !file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('僅支援 PDF 格式檔案。');
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setErrorMsg(`檔案大小不可超過 ${maxSizeMb} MB。`);
      return;
    }
    setFileInfo(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    onValidFile(file);
  };

  return (
    <label
      className={`ctk-file-drop ${dragging ? 'is-dragging' : ''}`}
      data-testid="ctk-file-drop-upload"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <input type="file" accept={accept} className="sr-only" onChange={(e) => handleFiles(e.target.files)} />
      {fileInfo ? <FileCheck2 size={20} color="#0F766E" /> : <Upload size={20} color="#7C663D" />}
      <span>{fileInfo ? `已驗證檔案：${fileInfo}` : '拖曳檔案至此處或點擊選取（實體驗證副檔名與大小）'}</span>
      {errorMsg && <strong style={{ color: '#B91C1C', fontSize: '12px' }}>{errorMsg}</strong>}
    </label>
  );
};

export const ConfettiBurst: React.FC<{ active: boolean; label?: string }> = ({
  active,
  label = '達成里程碑！',
}) => {
  if (!active) return null;
  return (
    <div className="ctk-confetti-burst" data-testid="ctk-confetti-burst" role="status" aria-live="polite">
      {!prefersReducedMotion() &&
        Array.from({ length: 12 }, (_, idx) => (
          <span key={idx} className="ctk-confetti-piece" style={{ '--idx': idx } as React.CSSProperties} aria-hidden="true" />
        ))}
      <span className="ctk-confetti-badge">{label}</span>
    </div>
  );
};

export const LongPressQuickMenu: React.FC<{
  children: React.ReactNode;
  actions: Array<{ label: string; onClick: () => void }>;
}> = ({ children, actions }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const startPress = () => {
    timerRef.current = window.setTimeout(() => setMenuOpen(true), 480);
  };
  const cancelPress = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <div
      className="ctk-long-press-host"
      data-testid="ctk-long-press-menu"
      onPointerDown={startPress}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuOpen((v) => !v);
      }}
    >
      {children}
      <button
        type="button"
        className="ctk-long-press-trigger btn btn-ghost btn-sm"
        aria-expanded={menuOpen}
        aria-label="快速操作選單"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
        }}
      >
        快速選單
      </button>
      {menuOpen && (
        <div className="ctk-long-press-popover" role="menu">
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                act.onClick();
              }}
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const SpeedDialFab: React.FC<{
  actions: Array<{ label: string; onClick: () => void }>;
}> = ({ actions }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="ctk-speed-dial" data-testid="ctk-speed-dial-fab">
      {open && (
        <div className="ctk-speed-dial-list" role="menu">
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              role="menuitem"
              className="ctk-speed-dial-item"
              onClick={() => {
                setOpen(false);
                act.onClick();
              }}
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={`ctk-speed-dial-main ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-label="開啟快速工具選單"
        onClick={() => setOpen((v) => !v)}
      >
        <Plus size={18} />
      </button>
    </div>
  );
};

export const ExpandingSearch: React.FC<{
  onSearchNavigate: (targetHash: string) => void;
}> = ({ onSearchNavigate }) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');

  const quickMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const routes = [
      { label: '學科題庫練習', hash: '#certifications/web-design-c/theory' },
      { label: '全真模擬測驗', hash: '#certifications/web-design-c/mock-exam' },
      { label: '五大術科實作', hash: '#certifications/web-design-c/practical' },
      { label: 'Cookie 政策與偏好', hash: '#cookies' },
      { label: '使用指南', hash: '#user-guide' },
    ];
    if (!q) return [];
    return routes.filter((r) => r.label.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className={`ctk-expanding-search ${expanded ? 'is-expanded' : ''}`} data-testid="ctk-expanding-search">
      <button
        type="button"
        className="ctk-expanding-search-toggle"
        aria-expanded={expanded}
        aria-label="展開站內搜尋"
        onClick={() => setExpanded((v) => !v)}
      >
        <Search size={14} aria-hidden="true" />
      </button>
      {expanded && (
        <div className="ctk-expanding-search-box">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋題庫、術科、Cookie..."
            aria-label="站內快速搜尋"
          />
          {quickMatches.length > 0 && (
            <div className="ctk-expanding-search-results">
              {quickMatches.map((m) => (
                <button
                  key={m.hash}
                  type="button"
                  onClick={() => {
                    onSearchNavigate(m.hash);
                    setExpanded(false);
                    setQuery('');
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
