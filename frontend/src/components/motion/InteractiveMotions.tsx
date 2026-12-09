import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Code2, Compass, Gamepad2, GraduationCap, Plus, ShieldCheck } from 'lucide-react';
import {
  gsap,
  ScrollTrigger,
  ensureGsapRegistered,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';
import { useNavigation } from '../../context/NavigationContext';

ensureGsapRegistered();

/* ============================================================================
 * #17｜Bento Grid Expand — 3x2 彈性展開能力磚牆
 * ============================================================================ */
interface BentoExpandTile {
  id: string;
  colIndex: number;
  rowIndex: number;
  badge: string;
  title: string;
  desc: string;
  targetHash: string;
  accent: string;
  bg: string;
  dark?: boolean;
  icon: React.ComponentType<{ size?: number | string; color?: string }>;
}

const BENTO_EXPAND_TILES: BentoExpandTile[] = [
  {
    id: 'bento-theory',
    colIndex: 0,
    rowIndex: 0,
    badge: '01 · 學科題庫',
    title: '605 題八段式深度解析',
    desc: '17300 專業與 90011 共同科目對照官方試題 PDF 與原音朗讀。',
    targetHash: '#theory',
    accent: '#526B7B',
    bg: '#FFFFFF',
    icon: BookOpen,
  },
  {
    id: 'bento-practical',
    colIndex: 1,
    rowIndex: 0,
    badge: '02 · 術科標準答案',
    title: '五大題組安全沙盒預覽',
    desc: '104301～104305 真實解答網頁與子頁面切換、null-origin CSP 隔離。',
    targetHash: '#resources/practical',
    accent: '#3D6B58',
    bg: '#F2F7F4',
    icon: ShieldCheck,
  },
  {
    id: 'bento-sandbox',
    colIndex: 2,
    rowIndex: 0,
    badge: '03 · 程式碼實作',
    title: '分步驟教學與結構查核',
    desc: '13 大模組結構引導加上即時 HTML/CSS/JS 預覽與規範檢查。',
    targetHash: '#practical',
    accent: '#BDA77E',
    bg: '#26343D',
    dark: true,
    icon: Code2,
  },
  {
    id: 'bento-exam',
    colIndex: 0,
    rowIndex: 1,
    badge: '04 · 全真模考',
    title: '雙層隨機不改變語意檢定',
    desc: '題序與選項雙重洗牌，考後即時標示官方原始題號與錯題診斷。',
    targetHash: '#mock-exam',
    accent: '#8C754B',
    bg: '#FAF8F2',
    icon: GraduationCap,
  },
  {
    id: 'bento-games',
    colIndex: 1,
    rowIndex: 1,
    badge: '05 · 互動實戰遊戲',
    title: '語法拼圖・CSS・除錯訓練',
    desc: '結合倒數節奏與即時驗證，在操作中鞏固選擇器與語法記憶。',
    targetHash: '#games',
    accent: '#526B7B',
    bg: '#EDF3F7',
    icon: Gamepad2,
  },
  {
    id: 'bento-guide',
    colIndex: 2,
    rowIndex: 1,
    badge: '06 · 學習總導覽',
    title: '新生指南與資源路徑總表',
    desc: '一次掌握檢定規則、教材 PDF 閱讀器筆記與師生雙端流程。',
    targetHash: '#user-guide',
    accent: '#26343D',
    bg: '#FFFFFF',
    icon: Compass,
  },
];

export const BentoGridExpandSection: React.FC = () => {
  const { navigate } = useNavigation();
  const [hoveredTile, setHoveredTile] = useState<BentoExpandTile | null>(null);
  const [tappedId, setTappedId] = useState<string | null>(null);
  const activeTile = hoveredTile || BENTO_EXPAND_TILES.find((t) => t.id === tappedId) || null;

  const colTemplate = activeTile
    ? [0, 1, 2].map((c) => (c === activeTile.colIndex ? '2.4fr' : '1fr')).join(' ')
    : '1fr 1fr 1fr';
  const rowTemplate = activeTile
    ? [0, 1].map((r) => (r === activeTile.rowIndex ? '1.8fr' : '1fr')).join(' ')
    : '1fr 1fr';

  return (
    <section
      className="section-padding"
      style={{ backgroundColor: 'var(--bg-primary)' }}
      aria-label="CODE TO KNOW 六大實戰路徑彈性磚牆"
      data-testid="motion-bento-expand-section"
    >
      <div className="container">
        <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 30px auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
            BENTO GRID EXPAND // 互動學習能力磚牆
          </span>
          <h2 className="text-h2" style={{ marginBottom: '8px' }}>
            滑過任一模組方塊，展開對應學習路徑
          </h2>
          <p className="text-body" style={{ margin: 0 }}>
            支援桌機懸停平滑展開與行動裝置點擊切換，直接連結平台核心訓練功能。
          </p>
        </div>

        <div
          className="ctk-bento-expand-grid"
          style={{
            gridTemplateColumns: colTemplate,
            gridTemplateRows: rowTemplate,
          }}
          onMouseLeave={() => setHoveredTile(null)}
        >
          {BENTO_EXPAND_TILES.map((tile) => {
            const Icon = tile.icon;
            const isExpanded = activeTile?.id === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                data-testid={`bento-expand-tile-${tile.id}`}
                className={`ctk-bento-expand-card ${isExpanded ? 'is-expanded' : ''}`}
                style={{
                  backgroundColor: tile.bg,
                  color: tile.dark ? '#F5F2EA' : '#26343D',
                  borderColor: isExpanded ? tile.accent : 'var(--border-default)',
                }}
                onMouseEnter={() => setHoveredTile(tile)}
                onFocus={() => setHoveredTile(tile)}
                onClick={() => {
                  // On touch / narrow screens, first tap expands and second tap navigates
                  if (typeof window !== 'undefined' && window.innerWidth < 960 && tappedId !== tile.id) {
                    setTappedId(tile.id);
                    return;
                  }
                  navigate(tile.targetHash);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: tile.dark ? '#BDA77E' : tile.accent,
                    }}
                  >
                    {tile.badge}
                  </span>
                  <Icon size={18} color={tile.dark ? '#BDA77E' : tile.accent} />
                </div>

                <div>
                  <h3
                    className="ctk-bento-expand-title"
                    style={{
                      color: tile.dark ? '#FFFFFF' : '#26343D',
                    }}
                  >
                    {tile.title}
                  </h3>
                  <p
                    className="ctk-bento-expand-desc"
                    style={{
                      color: tile.dark ? '#CBD5E1' : '#475569',
                    }}
                  >
                    {tile.desc}
                  </p>
                  <div
                    className="ctk-bento-expand-cta"
                    style={{ color: tile.dark ? '#BDA77E' : tile.accent }}
                  >
                    <span>進入模組</span>
                    <ArrowRight size={13} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * #18｜Gentle Fade Up — 溫和垂直浮現 (18px, stagger 0.14s, 0.9s power2.out)
 * ============================================================================ */
export const GentleFadeUpGroup: React.FC<{
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}> = ({ children, className = '', stagger = 0.14 }) => {
  const groupRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();

  useEffect(() => {
    const el = groupRef.current;
    if (!el) return;
    if (reducedMotion) {
      el.querySelectorAll<HTMLElement>('[data-gentle-item]').forEach((item) => {
        item.style.opacity = '1';
        item.style.transform = 'none';
      });
      return;
    }

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('[data-gentle-item]', el);
      const targets = items.length > 0 ? items : [el];
      gsap.fromTo(
        targets,
        { opacity: 0, y: isCoarse ? 12 : 18 },
        {
          opacity: 1,
          y: 0,
          duration: isCoarse ? 0.55 : 0.9,
          stagger: isCoarse ? Math.min(stagger, 0.08) : stagger,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        }
      );
    }, groupRef);

    return () => ctx.revert();
  }, [reducedMotion, isCoarse, stagger]);

  return (
    <div ref={groupRef} className={className}>
      {children}
    </div>
  );
};

/* ============================================================================
 * #20｜Step Progress — 步驟進度條 (圓形編號 / 完成勾選 / 連線填滿)
 * ============================================================================ */
export interface StepProgressItem {
  key: string;
  label: string;
}

export const StepProgressBar: React.FC<{
  steps: StepProgressItem[];
  currentStepIndex: number;
  onSelectStep?: (idx: number) => void;
}> = ({ steps, currentStepIndex, onSelectStep }) => {
  const pct =
    steps.length > 1
      ? Math.max(0, Math.min(100, (currentStepIndex / (steps.length - 1)) * 100))
      : 100;

  return (
    <div
      className="ctk-step-progress"
      role="group"
      aria-label="申請步驟進度"
      data-testid="step-progress-bar"
    >
      <div className="ctk-step-track" aria-hidden="true">
        <div className="ctk-step-track-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="ctk-step-list" style={{ ['--step-count' as any]: steps.length }}>
        {steps.map((s, idx) => {
          const isCompleted = idx < currentStepIndex;
          const isActive = idx === currentStepIndex;
          return (
            <button
              key={s.key}
              type="button"
              disabled={!onSelectStep}
              onClick={() => onSelectStep?.(idx)}
              className={`ctk-step-node ${isCompleted ? 'is-completed done' : ''} ${isActive ? 'is-active on' : ''}`}
              aria-current={isActive ? 'step' : undefined}
              data-testid={`step-progress-node-${idx}`}
            >
              <span className="ctk-step-circle">
                {isCompleted ? <Check size={14} strokeWidth={2.8} /> : idx + 1}
              </span>
              <span className="ctk-step-label">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * #21｜List Row Fill — 編號列表左至右滑動填滿 Hover
 * ============================================================================ */
export interface ListRowFillItem {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  tag?: string;
  onClick: () => void;
}

export const ListRowFillGroup: React.FC<{
  items: ListRowFillItem[];
  ariaLabel?: string;
}> = ({ items, ariaLabel = '編號索引清單' }) => {
  return (
    <div className="ctk-list-row-group" role="list" aria-label={ariaLabel} data-testid="list-row-fill-group">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="listitem"
          className="ctk-list-row-fill"
          onClick={item.onClick}
          data-testid={`list-row-fill-${item.id}`}
        >
          <span className="ctk-list-row-bg" aria-hidden="true" />
          <span className="ctk-list-row-num">{item.num}</span>
          <span className="ctk-list-row-main">
            <span className="ctk-list-row-title">{item.title}</span>
            <span className="ctk-list-row-sub">{item.subtitle}</span>
          </span>
          {item.tag && <span className="ctk-list-row-tag">{item.tag}</span>}
          <span className="ctk-list-row-arrow" aria-hidden="true">
            <ArrowRight size={16} />
          </span>
        </button>
      ))}
    </div>
  );
};

/* ============================================================================
 * #22｜Accordion FAQ — grid-template-rows + 135° 加號旋轉風琴面板
 * ============================================================================ */
export interface AccordionFaqItem {
  q: string;
  a: string;
}

export const AccordionFaq: React.FC<{
  items: AccordionFaqItem[];
  defaultOpenIndex?: number | null;
}> = ({ items, defaultOpenIndex = 0 }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);
  const baseId = useId();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        ScrollTrigger.refresh();
      } catch {
        // Ignore if ScrollTrigger unavailable in test env
      }
    }, 480);
    return () => window.clearTimeout(timer);
  }, [openIndex]);

  return (
    <div className="ctk-faq-list" data-testid="accordion-faq-list">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `${baseId}-panel-${idx}`;
        const btnId = `${baseId}-btn-${idx}`;
        return (
          <div
            key={item.q}
            className={`ctk-faq-item ${isOpen ? 'is-open' : ''}`}
            data-testid={`faq-item-${idx}`}
          >
            <button
              id={btnId}
              type="button"
              className="ctk-faq-trigger"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex((prev) => (prev === idx ? null : idx))}
              data-testid={`faq-trigger-${idx}`}
            >
              <span className="ctk-faq-question">{item.q}</span>
              <span className="ctk-faq-icon" aria-hidden="true">
                <Plus size={18} />
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              className="ctk-faq-collapse"
            >
              <div className="ctk-faq-collapse-inner">
                <p className="ctk-faq-answer">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ============================================================================
 * #24｜Split Doors Reveal — ScrollTrigger 雙門左右滑開揭曉品牌願景
 * ============================================================================ */
export const SplitDoorsRevealSection: React.FC = () => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const leftDoorRef = useRef<HTMLDivElement>(null);
  const rightDoorRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const { navigate } = useNavigation();

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || reducedMotion) return;

    const ctx = gsap.context(() => {
      if (leftDoorRef.current && rightDoorRef.current && contentRef.current) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: wrap,
            start: 'top 80%',
            end: 'bottom 55%',
            scrub: 0.7,
          },
        });
        tl.fromTo(leftDoorRef.current, { xPercent: 0 }, { xPercent: -96, ease: 'power2.inOut' }, 0)
          .fromTo(rightDoorRef.current, { xPercent: 0 }, { xPercent: 96, ease: 'power2.inOut' }, 0)
          .fromTo(
            contentRef.current,
            { scale: 0.84, opacity: 0.72 },
            { scale: 1, opacity: 1, ease: 'power2.out' },
            0
          );
      }
    }, wrapRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={wrapRef}
      className="ctk-split-doors-section"
      aria-label="品牌核心願景揭曉"
      data-testid="split-doors-reveal-section"
    >
      <div className="container">
        <div className="ctk-split-doors-stage">
          {/* Center Revealed Brand Block */}
          <div ref={contentRef} className="ctk-split-doors-content">
            <span
              style={{
                display: 'inline-block',
                padding: '4px 12px',
                borderRadius: '999px',
                backgroundColor: 'rgba(189, 167, 126, 0.2)',
                border: '1px solid rgba(189, 167, 126, 0.5)',
                color: '#BDA77E',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '1.6px',
                marginBottom: '12px',
              }}
            >
              CODE TO KNOW · 自主學習 × 知識創造的未來
            </span>
            <h2
              style={{
                fontSize: 'clamp(22px, 3vw, 34px)',
                fontWeight: 800,
                color: '#FFFFFF',
                margin: '0 0 10px 0',
                lineHeight: 1.3,
              }}
            >
              從讀懂每一題觀念，到親手完成可運行的網頁作品
            </h2>
            <p
              style={{
                fontSize: '14px',
                color: '#D9E2EA',
                maxWidth: '640px',
                margin: '0 auto 20px auto',
                lineHeight: 1.7,
              }}
            >
              碼上學不代替你思考，而是把「學科試題、五大術科答案拆解、沙盒除錯與模擬考」整合為循序自主訓練路徑。
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#user-guide')}>
                閱讀完整學習使用指南
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ color: '#F5F2EA', borderColor: '#8FA9B8' }}
                onClick={() => navigate('#resources/practical')}
              >
                前往五大題組標準答案預覽
              </button>
            </div>
          </div>

          {/* Left & Right Split Doors (disabled/parted automatically under reduced-motion) */}
          {!reducedMotion && (
            <>
              <div ref={leftDoorRef} className="ctk-split-door ctk-split-door-left" aria-hidden="true">
                <div className="ctk-split-door-label">學習開新頁</div>
              </div>
              <div ref={rightDoorRef} className="ctk-split-door ctk-split-door-right" aria-hidden="true">
                <div className="ctk-split-door-label">程式玩出新境界</div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * #25｜Curtain Page Transition — 3 條垂直布簾非阻塞頁間轉場
 * ============================================================================ */
export const CurtainTransitionOverlay: React.FC<{ routeKey: string }> = ({ routeKey }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const prevKeyRef = useRef<string>(routeKey);
  const activeTlRef = useRef<gsap.core.Timeline | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCoarsePointer = useIsCoarsePointer();

  useEffect(() => {
    // Skip initial mount and reduced-motion preference
    if (prevKeyRef.current === routeKey) return;
    prevKeyRef.current = routeKey;

    if (reducedMotion || !overlayRef.current) return;

    const strips = overlayRef.current.querySelectorAll<HTMLElement>('.ctk-curtain-strip');
    if (strips.length === 0) return;

    if (activeTlRef.current) {
      activeTlRef.current.kill();
    }

    const overlay = overlayRef.current;
    overlay.style.display = 'flex';
    overlay.style.pointerEvents = 'none';
    overlay.dataset.active = 'true';

    // Mobile/coarse touch uses shorter, non-blocking timing (~0.56s vs 1.19s desktop)
    const enterDur = isCoarsePointer ? 0.2 : 0.42;
    const exitDur = isCoarsePointer ? 0.22 : 0.45;
    const staggerDur = isCoarsePointer ? 0.04 : 0.08;

    // Non-blocking fail-safe timer: never leave overlay locked above UI
    const safetyTimer = window.setTimeout(() => {
      overlay.style.display = 'none';
      overlay.dataset.active = 'false';
    }, isCoarsePointer ? 800 : 1500);

    const tl = gsap.timeline({
      onComplete: () => {
        window.clearTimeout(safetyTimer);
        overlay.style.display = 'none';
        overlay.dataset.active = 'false';
      },
    });
    activeTlRef.current = tl;

    tl.fromTo(
      strips,
      { scaleY: 0, transformOrigin: 'bottom center' },
      { scaleY: 1, duration: enterDur, stagger: staggerDur, ease: 'power3.inOut' }
    ).to(strips, {
      scaleY: 0,
      transformOrigin: 'top center',
      duration: exitDur,
      stagger: staggerDur,
      ease: 'power3.inOut',
    });

    return () => {
      window.clearTimeout(safetyTimer);
      if (activeTlRef.current) {
        activeTlRef.current.kill();
      }
      if (overlayRef.current) {
        overlayRef.current.style.display = 'none';
        overlayRef.current.dataset.active = 'false';
      }
    };
  }, [routeKey, reducedMotion, isCoarsePointer]);

  if (reducedMotion) return null;

  return (
    <div
      ref={overlayRef}
      className="ctk-curtain-overlay"
      aria-hidden="true"
      data-testid="curtain-page-transition"
      data-active="false"
    >
      <div className="ctk-curtain-strip ctk-curtain-strip-1" />
      <div className="ctk-curtain-strip ctk-curtain-strip-2" />
      <div className="ctk-curtain-strip ctk-curtain-strip-3" />
    </div>
  );
};
