import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Search, X } from 'lucide-react';
import { useRouter } from '../../app/providers';

gsap.registerPlugin(useGSAP);

export function useZhiqFadeUp(containerRef: React.RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(
    () => {
      if (!containerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const targets = containerRef.current?.querySelectorAll('[data-animate="fade-up"]');
        if (targets && targets.length > 0) {
          gsap.fromTo(
            targets,
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.48, stagger: 0.06, ease: 'power2.out', clearProps: 'transform' }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: deps }
  );
}

export const AnimatedStatNumber: React.FC<{ value: number }> = ({ value }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      if (!ref.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const obj = { val: 0 };
        gsap.to(obj, {
          val: value,
          duration: 0.75,
          ease: 'power2.out',
          onUpdate: () => {
            if (ref.current) ref.current.textContent = String(Math.round(obj.val));
          },
        });
      });
      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (ref.current) ref.current.textContent = String(value);
      });
      return () => mm.revert();
    },
    { dependencies: [value] }
  );

  return (
    <span ref={ref} className="zhiq-stat-num">
      {value}
    </span>
  );
};

export const HeroParticleCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 960) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['rgba(185,216,232,0.55)', 'rgba(234,230,247,0.65)', 'rgba(223,241,232,0.55)'];
    const dots = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 3 + (i % 4) * 2,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      c: colors[i % colors.length],
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < 0 || d.x > canvas.width) d.vx *= -1;
        if (d.y < 0 || d.y > canvas.height) d.vy *= -1;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = d.c;
        ctx.fill();
      }
      animId = window.requestAnimationFrame(tick);
    };
    animId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        borderRadius: 'inherit',
      }}
    />
  );
};

const QUICK_COMMANDS = [
  { label: '首頁', path: '/' },
  { label: '題庫與教材匯入中心', path: '/question-banks' },
  { label: '教材中心', path: '/materials' },
  { label: '練習系統', path: '/practice' },
  { label: '模擬考試', path: '/exams' },
  { label: 'AI 學習工作室 (三欄模式)', path: '/ai-assistant' },
  { label: 'AI 個人知識地圖', path: '/knowledge-map' },
  { label: '個人學習中心', path: '/learning' },
  { label: '教師中心', path: '/teacher' },
  { label: '管理員後台', path: '/admin' },
  { label: '關於知趣', path: '/about' },
  { label: '功能介紹', path: '/features' },
];

export function useChatMessagePop(
  listRef: React.RefObject<HTMLElement | null>,
  messageCount: number
) {
  useGSAP(
    () => {
      if (!listRef.current || messageCount === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const last = listRef.current?.querySelector('[data-chat-msg]:last-child');
        if (last) {
          gsap.fromTo(
            last,
            { opacity: 0, scale: 0.96, y: 10 },
            { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: 'back.out(1.4)', clearProps: 'transform' }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: listRef, dependencies: [messageCount] }
  );
}

export const StepProgressBar: React.FC<{ steps: string[]; currentStep: number }> = ({
  steps,
  currentStep,
}) => (
  <div
    role="progressbar"
    aria-valuenow={currentStep + 1}
    aria-valuemin={1}
    aria-valuemax={steps.length}
    style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
  >
    {steps.map((label, idx) => {
      const done = idx < currentStep;
      const active = idx === currentStep;
      return (
        <div
          key={label}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 12px',
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: active || done ? 700 : 500,
            backgroundColor: done ? '#DFF1E8' : active ? '#DCEAF3' : '#EFF5F8',
            color: '#344653',
            border: active ? '1px solid #B9D8E8' : '1px solid transparent',
            transition: 'background-color 180ms ease, border-color 180ms ease',
          }}
        >
          <span>{idx + 1}.</span>
          <span>{label}</span>
        </div>
      );
    })}
  </div>
);

export const LightboxModal: React.FC<{
  open: boolean;
  title: string;
  content: React.ReactNode;
  onClose: () => void;
}> = ({ open, title, content, onClose }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!open || !cardRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          cardRef.current,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.24, ease: 'power2.out', clearProps: 'transform' }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [open] }
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        backgroundColor: 'rgba(52, 70, 83, 0.32)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        ref={cardRef}
        className="zhiq-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 780,
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: 24,
          background: 'rgba(255,255,255,0.97)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <strong style={{ fontSize: 17 }}>{title}</strong>
          <button
            type="button"
            aria-label="關閉預覽"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#344653' }}
          >
            <X size={20} />
          </button>
        </div>
        {content}
      </div>
    </div>
  );
};

export const CommandPaletteModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = QUICK_COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全站快速指令"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        backgroundColor: 'rgba(52, 70, 83, 0.22)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '12vh',
        paddingInline: 16,
      }}
    >
      <div
        className="zhiq-panel"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, padding: 18, background: 'rgba(255,255,255,0.96)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid #DCEAF3', paddingBottom: 10 }}>
          <Search size={18} color="#81919B" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="輸入頁面或功能名稱快速跳轉..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: 15,
              background: 'transparent',
              color: '#344653',
            }}
          />
          <button
            type="button"
            aria-label="關閉快速指令"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#81919B' }}
          >
            <X size={18} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10, maxHeight: 320, overflowY: 'auto' }}>
          {filtered.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                navigate(item.path);
                onClose();
              }}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 12,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                color: '#344653',
                fontSize: 14,
              }}
            >
              <span>{item.label}</span>
              <span className="zhiq-muted" style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                {item.path}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
