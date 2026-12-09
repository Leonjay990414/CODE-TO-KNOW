import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  Compass,
  FileCheck2,
  Gamepad2,
  LucideIcon,
  Pause,
  Play,
  RotateCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  gsap,
  ScrollTrigger,
  ensureGsapRegistered,
  prefersReducedMotion,
  useGsapContext,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';
import { useNavigation } from '../../context/NavigationContext';
import { resourceApi } from '../../services/api';

/* ============================================================================
 * 01｜Staggered Card Reveal — 首頁 3×2 核心學習模組斜向浮現
 * ============================================================================ */
interface CoreModuleCard {
  id: string;
  tag: string;
  title: string;
  line1: string;
  line2: string;
  href: string;
  accent: string;
  icon: LucideIcon;
}

const CORE_MODULES: CoreModuleCard[] = [
  {
    id: 'theory-bank',
    tag: 'THEORY · 605 + 519',
    title: '學科題庫與八段深度解析',
    line1: '17300 專業科目 605 題與共同科目 519 題逐題核實。',
    line2: '每題具備官方考點、誘答誤區與即時標註復習機制。',
    href: '#theory',
    accent: '#526B7B',
    icon: BookOpen,
  },
  {
    id: 'mock-exam',
    tag: 'MOCK · SEEDED RANDOM',
    title: '80 題全真計時模擬測驗',
    line1: '每場建立獨立隨機種子，題序與選項序各自獨立洗牌。',
    line2: '支援 F5 重整原貌恢復、100 分鐘計時與自動錯題匯入。',
    href: '#mock-exam',
    accent: '#BDA77E',
    icon: FileCheck2,
  },
  {
    id: 'practical-hub',
    tag: 'PRACTICAL · T1–T5',
    title: '術科五大題組與安全沙盒',
    line1: '104301–104305 官方完整圖文素材、ZIP 打包與全頁預覽。',
    line2: '搭配 35 項靜態結構自檢與連續滾輪 PDF 畫筆筆記。',
    href: '#resources',
    accent: '#3D6B58',
    icon: Code2,
  },
  {
    id: 'ai-coach',
    tag: 'AI COACH · OFFLINE_RULES',
    title: 'AI 四階段蘇格拉底引導',
    line1: '先聚焦觀念與破題邊界，逐步拆解考場常見扣分陷阱。',
    line2: '協助建立獨立除錯能力，絕不直接代寫整份作業程式碼。',
    href: '#ai-coach',
    accent: '#7C663D',
    icon: Sparkles,
  },
  {
    id: 'interactive-games',
    tag: 'GAMES · 5 MODES',
    title: '五大程式與設計闖關遊戲',
    line1: 'CodePuzzle 語法拼裝、CSSDesigner 排版與 WebBuilder 積木實戰。',
    line2: '搭配 BugHunter 除錯挑戰與 QuizRush 限時快答強化檢定反應力。',
    href: '#games',
    accent: '#526B7B',
    icon: Gamepad2,
  },
  {
    id: 'progress-hub',
    tag: 'ANALYTICS · POSTGRESQL',
    title: '個人歷程與教師組卷追蹤',
    line1: '登入後學科錯題、PDF 畫筆標註與檢核進度跨裝置同步。',
    line2: '認證教師可使用 12 維題庫篩選、四種試卷版本與班級分析。',
    href: '#progress',
    accent: '#26343D',
    icon: TrendingUp,
  },
];

export const StaggeredCoreModulesSection: React.FC = () => {
  const scopeRef = useRef<HTMLDivElement>(null);
  const { navigate } = useNavigation();
  const [replaySeed, setReplaySeed] = useState(0);

  const isCoarse = useIsCoarsePointer();

  useGsapContext(
    scopeRef,
    () => {
      const cards = gsap.utils.toArray<HTMLElement>('.ctk-stagger-card');
      if (cards.length === 0) return;

      const anim = () => {
        gsap.fromTo(
          cards,
          { y: isCoarse ? 14 : 24, scale: isCoarse ? 0.98 : 0.96, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: isCoarse ? 0.45 : 0.62,
            ease: 'power3.out',
            stagger: {
              grid: [2, 3],
              from: 'start',
              amount: isCoarse ? 0.32 : 0.55,
            },
            clearProps: 'transform,opacity',
          }
        );

        cards.forEach((card, idx) => {
          const parts = card.querySelectorAll<HTMLElement>('.ctk-stagger-part');
          gsap.fromTo(
            parts,
            { y: 12, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.4,
              stagger: 0.06,
              delay: 0.14 + (idx % 3) * 0.08 + Math.floor(idx / 3) * 0.12,
              ease: 'power2.out',
              clearProps: 'transform',
            }
          );
        });
      };

      if (replaySeed > 0) {
        anim();
      } else {
        ScrollTrigger.create({
          trigger: scopeRef.current,
          start: 'top 82%',
          once: true,
          onEnter: anim,
        });
      }
    },
    [replaySeed, isCoarse]
  );

  return (
    <section
      ref={scopeRef}
      id="core-modules"
      className="section-padding"
      style={{ backgroundColor: 'var(--surface-base)' }}
      aria-label="平台六大核心學習模組"
    >
      <div className="container">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: 'var(--space-10)',
          }}
        >
          <div style={{ maxWidth: '680px' }}>
            <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
              CORE LEARNING ARCHITECTURE // 六大核心學習系統
            </span>
            <h2 className="text-h2" style={{ marginBottom: '8px' }}>
              從理論理解到實作應試的完整學習路徑
            </h2>
            <p className="text-body" style={{ margin: 0 }}>
              每一張模組卡皆對應 CODE TO KNOW 真實開放之核心功能，點擊即可直接前往練習。
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setReplaySeed((s) => s + 1)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RotateCw size={14} />
            <span>重播進場節奏</span>
          </button>
        </div>

        <div className="ctk-core-grid">
          {CORE_MODULES.map((mod) => {
            const IconComp = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => navigate(mod.href)}
                className="card ctk-stagger-card"
                style={{
                  padding: '24px',
                  textAlign: 'left',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-default)',
                  borderRadius: '18px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div
                  className="ctk-stagger-part"
                  style={{
                    height: '86px',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    background: `linear-gradient(135deg, rgba(245, 242, 234, 0.95) 0%, rgba(217, 226, 234, 0.45) 100%)`,
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      backgroundColor: '#FFFFFF',
                      border: `1px solid ${mod.accent}33`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(38, 52, 61, 0.08)',
                    }}
                  >
                    <IconComp size={22} color={mod.accent} />
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: mod.accent,
                      fontFamily: 'var(--font-sans-en)',
                    }}
                  >
                    {mod.tag}
                  </span>
                </div>

                <h3
                  className="ctk-stagger-part"
                  style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-charcoal)', margin: 0 }}
                >
                  {mod.title}
                </h3>

                <p className="ctk-stagger-part" style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                  {mod.line1}
                </p>

                <p className="ctk-stagger-part" style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
                  {mod.line2}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        .ctk-core-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
        }
        @media (max-width: 1023px) {
          .ctk-core-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 639px) {
          .ctk-core-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
};

/* ============================================================================
 * 02｜Focus Carousel — 焦點學習路徑輪播
 * ============================================================================ */
const FOCUS_SLIDES = [
  {
    id: 'focus-t1',
    badge: '題組一 · 17300-104301',
    title: '校園社團介紹網（動態社團展示與跑馬燈）',
    desc: '內含 frameset/iframe 版型結構、社團切換連結與藍色標楷體跑馬燈查核要點。',
    href: '#resources/practical/1',
    cta: '前往題組一教材',
    tone: '#526B7B',
  },
  {
    id: 'focus-t2',
    badge: '題組二 · 17300-104302',
    title: '運動廣場連結網（互動變色與子頁面回導）',
    desc: '收錄完整 CSS hover/mouseover 圖文連結與原試題 GIF/JPG 素材包下載。',
    href: '#resources/practical/2',
    cta: '前往題組二教材',
    tone: '#7C663D',
  },
  {
    id: 'focus-t3',
    badge: '題組三 · 17300-104303',
    title: '國家公園介紹網（影像地圖座標與 park.mp3）',
    desc: '完整涵蓋矩形與多邊形 Image Map 座標檢查、音檔下載屬性與跨分頁導覽。',
    href: '#resources/practical/3',
    cta: '前往題組三教材',
    tone: '#3D6B58',
  },
  {
    id: 'focus-t4',
    badge: '題組四 · 17300-104304',
    title: '網路行銷購物網（商品彈窗與 0401.mp3 背景樂）',
    desc: '練習 3×3 商品排列、target="_blank" 視窗及表單結帳彈窗互動驗證。',
    href: '#resources/practical/4',
    cta: '前往題組四教材',
    tone: '#26343D',
  },
  {
    id: 'focus-t5',
    badge: '題組五 · 17300-104305',
    title: '書曼的旅遊相簿（縮圖切大圖與按鈕翻轉）',
    desc: '涵蓋 album5 相簿點擊換大圖 JavaScript 互動、0501.mp3 與外圍色票檢查。',
    href: '#resources/practical/5',
    cta: '前往題組五教材',
    tone: '#526B7B',
  },
];

function circularOffset(index: number, active: number, length: number): number {
  let diff = index - active;
  if (diff > length / 2) diff -= length;
  if (diff < -length / 2) diff += length;
  return diff;
}

export const FocusCarouselSection: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const { navigate } = useNavigation();
  const reducedMotion = usePrefersReducedMotion();
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!autoPlay || isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % FOCUS_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoPlay, isPaused, reducedMotion]);

  const goTo = (nextIndex: number, pauseAuto = true) => {
    const wrapped = ((nextIndex % FOCUS_SLIDES.length) + FOCUS_SLIDES.length) % FOCUS_SLIDES.length;
    setActiveIdx(wrapped);
    if (pauseAuto) setAutoPlay(false);
  };

  const stepWidth = viewportWidth < 640 ? 276 : viewportWidth < 1024 ? 330 : 380;

  return (
    <section
      className="section-padding"
      style={{ backgroundColor: 'var(--surface-sunken)', overflow: 'hidden' }}
      aria-label="五大官方術科題組焦點輪播"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="container">
        <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto var(--space-8) auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
            FOCUS CAROUSEL // 術科題組焦點速覽
          </span>
          <h2 className="text-h2" style={{ marginBottom: '8px' }}>
            五大官方術科題組重點與實作導覽
          </h2>
          <p className="text-body" style={{ margin: 0 }}>
            點擊兩側卡片、使用左右箭頭或手機滑動，即可切換檢視各題組的考點規範。
          </p>
        </div>

        {/* 3D Depth Stage */}
        <div
          style={{
            position: 'relative',
            height: viewportWidth < 640 ? '300px' : '320px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            touchAction: 'pan-y',
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            if (Math.abs(delta) > 40) {
              goTo(activeIdx + (delta < 0 ? 1 : -1));
            }
            touchStartX.current = null;
          }}
        >
          {FOCUS_SLIDES.map((slide, idx) => {
            const offset = circularOffset(idx, activeIdx, FOCUS_SLIDES.length);
            const abs = Math.abs(offset);
            const isCenter = offset === 0;
            const scale = isCenter ? 1 : abs === 1 ? 0.82 : 0.66;
            const opacity = isCenter ? 1 : abs === 1 ? 0.68 : 0.34;
            const translateX = offset * stepWidth;
            const zIndex = 10 - abs * 3;

            return (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-hidden={!isCenter}
                onClick={() => {
                  if (!isCenter) goTo(idx);
                }}
                style={{
                  position: 'absolute',
                  width: viewportWidth < 640 ? 'min(320px, 86vw)' : 'min(420px, 82vw)',
                  padding: '26px',
                  borderRadius: '20px',
                  backgroundColor: '#FFFFFF',
                  border: isCenter ? `2px solid ${slide.tone}` : '1px solid var(--border-default)',
                  boxShadow: isCenter ? '0 22px 44px rgba(38, 52, 61, 0.16)' : '0 10px 24px rgba(38, 52, 61, 0.06)',
                  transform: `translateX(${translateX}px) scale(${scale})`,
                  opacity,
                  zIndex,
                  cursor: isCenter ? 'default' : 'pointer',
                  transition: reducedMotion
                    ? 'none'
                    : 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.4s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  pointerEvents: abs > 2 ? 'none' : 'auto',
                }}
              >
                <div>
                  <span
                    className="badge"
                    style={{
                      backgroundColor: `${slide.tone}18`,
                      color: slide.tone,
                      border: `1px solid ${slide.tone}40`,
                      marginBottom: '12px',
                    }}
                  >
                    {slide.badge}
                  </span>
                  <h3 style={{ fontSize: '19px', fontWeight: 700, color: 'var(--color-brand-charcoal)', margin: '0 0 8px 0' }}>
                    {slide.title}
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                    {slide.desc}
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-sans-en)' }}>
                    {idx + 1} / {FOCUS_SLIDES.length}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    tabIndex={isCenter ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isCenter) {
                        goTo(idx);
                        return;
                      }
                      navigate(slide.href);
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <span>{slide.cta}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Carousel Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', marginTop: '20px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="上一張焦點卡片"
            onClick={() => goTo(activeIdx - 1)}
            style={{ width: '36px', height: '36px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}
          >
            <ArrowLeft size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }} role="tablist" aria-label="輪播頁數指示">
            {FOCUS_SLIDES.map((s, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`切換至第 ${idx + 1} 張卡片`}
                  onClick={() => goTo(idx)}
                  style={{
                    height: '8px',
                    width: active ? '26px' : '8px',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? '#526B7B' : '#CBD5E1',
                    transition: reducedMotion ? 'none' : 'width 0.35s ease, background-color 0.25s ease',
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="下一張焦點卡片"
            onClick={() => goTo(activeIdx + 1)}
            style={{ width: '36px', height: '36px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}
          >
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setAutoPlay((v) => !v)}
            aria-label={autoPlay ? '暫停輪播自動播放' : '恢復輪播自動播放'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
          >
            {autoPlay && !isPaused ? <Pause size={12} /> : <Play size={12} />}
            <span>{autoPlay ? '自動切換中' : '已暫停自動切換'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 03｜Border Spotlight Grid — 邊框聚光網格（滑鼠跨卡光源跟隨）
 * ============================================================================ */
const SPOTLIGHT_ITEMS = [
  {
    code: '01 · ACCURACY',
    title: '原始選項 ID 精準判題',
    desc: '模擬考不論題序與選項如何隨機打亂，皆依照資料庫真實 QuestionOption ID 核分，絕不發生答案錯位。',
  },
  {
    code: '02 · RECOVERY',
    title: 'F5 重整同場狀態還原',
    desc: '作答暫存、剩餘時間、題序與選項排列即時保存於 PostgreSQL，意外重新整理也不會遺失考卷進度。',
  },
  {
    code: '03 · VERIFIED',
    title: '605 題八段式深度解析',
    desc: '每道專業題全面補充考點定位、正解推導與誘答誤區比較，缺乏附圖者誠實標註 NEEDS_REVIEW。',
  },
  {
    code: '04 · SANDBOX',
    title: '五大題組原檔目錄與預覽',
    desc: '完整保存 HTML/CSS/IMAGES/JS 與音樂素材相對路徑，提供放大的全螢幕檢視與 35 項結構靜態快檢。',
  },
  {
    code: '05 · RBAC',
    title: '師生與系統權限嚴格隔離',
    desc: '學生端專注自學、教師端管理 12 維題庫與四類試卷版本、平台維運與系統監控徹底分離。',
  },
  {
    code: '06 · PERSISTENCE',
    title: 'PDF 連續滾輪與雙端同步',
    desc: '搭配畫筆、螢光筆與個人文字註記持久化，支援跨裝置保留歷次標記與錯題複習紀錄。',
  },
];

export const BorderSpotlightSection: React.FC = () => {
  const gridRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const isCoarse = useIsCoarsePointer();
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || isCoarse || reducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current !== null) return;

      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const cards = grid.querySelectorAll<HTMLElement>('.ctk-spotlight-card');
        cards.forEach((card) => {
          const rect = card.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          const dx = Math.max(0, Math.max(rect.left - clientX, clientX - rect.right));
          const dy = Math.max(0, Math.max(rect.top - clientY, clientY - rect.bottom));
          const dist = Math.hypot(dx, dy);
          const intensity = Math.max(0.18, Math.min(1, 1 - dist / 280));
          card.style.setProperty('--x', `${x}px`);
          card.style.setProperty('--y', `${y}px`);
          card.style.setProperty('--spot-opacity', intensity.toFixed(2));
        });
      });
    };

    const handlePointerLeave = () => {
      const cards = grid.querySelectorAll<HTMLElement>('.ctk-spotlight-card');
      cards.forEach((card) => {
        card.style.setProperty('--spot-opacity', '0');
      });
    };

    grid.addEventListener('pointermove', handlePointerMove, { passive: true });
    grid.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      grid.removeEventListener('pointermove', handlePointerMove);
      grid.removeEventListener('pointerleave', handlePointerLeave);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isCoarse, reducedMotion]);

  return (
    <section className="section-padding" style={{ backgroundColor: 'var(--surface-base)' }} aria-label="平台技術規範亮點">
      <div className="container">
        <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto var(--space-10) auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
            PRECISION ENGINEERING // 平台設計與嚴謹機制
          </span>
          <h2 className="text-h2" style={{ marginBottom: '8px' }}>
            每一項細節皆為穩定的學習與考試體驗而設
          </h2>
          <p className="text-body" style={{ margin: 0 }}>
            移動游標探索跨卡片邊框的柔和聚光效果（觸控螢幕維持靜態細緻邊框）。
          </p>
        </div>

        <div ref={gridRef} className="ctk-spotlight-grid">
          {SPOTLIGHT_ITEMS.map((item) => (
            <div key={item.code} className="ctk-spotlight-card">
              <div className="ctk-spotlight-card-inner">
                <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.07em', color: '#8A7349', marginBottom: '10px', fontFamily: 'var(--font-sans-en)' }}>
                  {item.code}
                </div>
                <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--color-brand-charcoal)', margin: '0 0 8px 0' }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 05｜Liquid Glass Flip Card — 依滑鼠進入象限 3D 翻轉 + 雙層透鏡 + 稜鏡光邊
 * ============================================================================ */
interface FlipCardSpec {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  backDesc: string;
  href: string;
  ctaLabel: string;
}

const FLIP_CARDS: FlipCardSpec[] = [
  {
    id: 'flip-ai',
    badge: 'AI SCAFFOLDING',
    title: '四階段不劇透思考引導',
    subtitle: 'OFFLINE_RULES 蘇格拉底反問引擎',
    backDesc: '面對 HTML 標籤誤植或 CSS 版面偏移，依序提供觀念提示、方向線索與考規提醒，引導學生自行突破。',
    href: '#ai-coach',
    ctaLabel: '進入 AI 教練頁面',
  },
  {
    id: 'flip-practical',
    badge: '104301–104305',
    title: '五大術科深度步驟與檢核',
    subtitle: '35 項靜態規格快檢與獨立檢核清單',
    backDesc: '從建立目錄結構、跑馬燈 31 字查驗到表單互動與相對路徑核對，幫助考生掌握實際得分點。',
    href: '#resources/practical/1/checklist',
    ctaLabel: '開啟術科檢核清單',
  },
  {
    id: 'flip-teacher',
    badge: 'EDUCATOR CENTER',
    title: '教師題庫策展與四種版本組卷',
    subtitle: '固定題序・隨機題序・隨機選項・班級專屬版',
    backDesc: '在不改動官方原始題幹與標準答案的前提下，輕鬆排出各班專屬模擬卷並分析每題失分熱點。',
    href: '#teacher',
    ctaLabel: '前往教師教學中心',
  },
];

const SingleLiquidFlipCard: React.FC<{ card: FlipCardSpec; index: number }> = ({ card, index }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const borderRef = useRef<HTMLDivElement>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [flipAxis, setFlipAxis] = useState<'X' | 'Y'>('Y');
  const [flipSign, setFlipSign] = useState<1 | -1>(1);
  const isInteractingRef = useRef(false);
  const { navigate } = useNavigation();
  const isCoarse = useIsCoarsePointer();
  const reducedMotion = usePrefersReducedMotion();

  const applyTransform = (flipped: boolean, axis: 'X' | 'Y', sign: 1 | -1, tiltX = 0, tiltY = 0) => {
    if (!cardRef.current) return;
    ensureGsapRegistered();
    const targetRotY = flipped && axis === 'Y' ? 180 * sign : tiltY;
    const targetRotX = flipped && axis === 'X' ? 180 * sign : tiltX;

    if (reducedMotion) {
      gsap.set(cardRef.current, { rotateX: targetRotX, rotateY: targetRotY });
      return;
    }

    gsap.to(cardRef.current, {
      rotateX: targetRotX,
      rotateY: targetRotY,
      duration: flipped ? 0.85 : 0.9,
      ease: flipped ? 'back.out(1.2)' : 'elastic.out(1, 0.72)',
    });

    if (sheenRef.current && flipped) {
      gsap.fromTo(
        sheenRef.current,
        { x: '-120%', opacity: 0.75 },
        { x: '130%', opacity: 0, duration: 0.7, ease: 'power2.out' }
      );
    }
    if (borderRef.current && flipped) {
      borderRef.current.style.setProperty('--prism-angle', `${flipped ? 180 * sign : 0}deg`);
    }
  };

  // Gentle auto-flip ONLY when user isn't hovering/focusing/touching
  useEffect(() => {
    if (isCoarse || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (isInteractingRef.current) return;
      setIsFlipped((prev) => {
        const next = !prev;
        applyTransform(next, 'Y', index % 2 === 0 ? 1 : -1);
        return next;
      });
    }, 6500 + index * 1100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCoarse, reducedMotion, index]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isCoarse) return;
    isInteractingRef.current = true;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const axis: 'X' | 'Y' = Math.abs(dx) >= Math.abs(dy) ? 'Y' : 'X';
    const sign: 1 | -1 = axis === 'Y' ? (dx >= 0 ? -1 : 1) : (dy >= 0 ? 1 : -1);
    setFlipAxis(axis);
    setFlipSign(sign);
    setIsFlipped(true);
    applyTransform(true, axis, sign);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isCoarse || reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const rx = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const ry = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    if (isFlipped) {
      const baseRotY = flipAxis === 'Y' ? 180 * flipSign : 0;
      const baseRotX = flipAxis === 'X' ? 180 * flipSign : 0;
      gsap.to(cardRef.current, {
        rotateY: baseRotY + ry * 8,
        rotateX: baseRotX - rx * 8,
        duration: 0.28,
        ease: 'power2.out',
      });
    }
  };

  const handlePointerLeave = () => {
    if (isCoarse) return;
    isInteractingRef.current = false;
    setIsFlipped(false);
    applyTransform(false, flipAxis, flipSign, 0, 0);
  };

  return (
    <div
      className="ctk-glass-flip-stage"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onFocus={() => {
        isInteractingRef.current = true;
      }}
      onBlur={() => {
        isInteractingRef.current = false;
      }}
    >
      <div
        ref={cardRef}
        className="ctk-glass-flip-card"
        role="button"
        tabIndex={0}
        aria-label={`${card.title}（點擊或懸停翻面檢視詳情）`}
        aria-pressed={isFlipped}
        onClick={() => {
          const next = !isFlipped;
          setIsFlipped(next);
          applyTransform(next, 'Y', 1);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const next = !isFlipped;
            setIsFlipped(next);
            applyTransform(next, 'Y', 1);
          }
        }}
      >
        {/* Front Face */}
        <div className="ctk-glass-face">
          <div className="ctk-glass-lens" />
          <div ref={borderRef} className="ctk-prismatic-border" />
          <div ref={sheenRef} className="ctk-flip-sheen" />

          <div className="ctk-glass-content" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="badge badge-gold" style={{ fontSize: '11px' }}>{card.badge}</span>
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: 'rgba(255,255,255,0.72)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-brand-deep-slate)',
              }}
            >
              <RotateCw size={15} />
            </span>
          </div>

          <div className="ctk-glass-content" style={{ marginTop: 'auto' }}>
            <div style={{ fontSize: '12px', color: 'var(--color-brand-deep-slate)', fontWeight: 700, marginBottom: '6px' }}>
              {card.subtitle}
            </div>
            <h3 style={{ fontSize: '21px', fontWeight: 800, color: 'var(--color-brand-charcoal)', margin: '0 0 10px 0', lineHeight: 1.35 }}>
              {card.title}
            </h3>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {isCoarse ? '輕觸翻面查看實際功能入口 →' : '移入游標自動依方向 3D 翻轉 →'}
            </div>
          </div>
        </div>

        {/* Back Face */}
        <div className={`ctk-glass-face ctk-glass-face-back ${flipAxis === 'X' ? 'is-vertical-flip' : ''}`}>
          <div className="ctk-glass-lens" />
          <div className="ctk-prismatic-border" />

          <div className="ctk-glass-content" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: '#BDA77E' }}>
              {card.badge} · FEATURE DETAIL
            </span>
            <ShieldCheck size={16} color="#BDA77E" />
          </div>

          <div className="ctk-glass-content" style={{ my: 'auto' } as React.CSSProperties}>
            <h4 style={{ fontSize: '18px', fontWeight: 700, color: '#FFFFFF', margin: '0 0 10px 0' }}>
              {card.title}
            </h4>
            <p style={{ fontSize: '13.5px', color: '#D9E2EA', lineHeight: 1.7, margin: 0 }}>
              {card.backDesc}
            </p>
          </div>

          <div className="ctk-glass-content">
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', backgroundColor: '#BDA77E', color: '#26343D', fontWeight: 700 }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(card.href);
              }}
            >
              <span>{card.ctaLabel}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LiquidGlassFlipSection: React.FC = () => {
  return (
    <section
      className="section-padding"
      style={{
        background: 'linear-gradient(180deg, var(--surface-sunken) 0%, #EDF2F5 100%)',
      }}
      aria-label="液態玻璃平台核心特色翻卡"
    >
      <div className="container">
        <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto var(--space-10) auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
            LIQUID GLASS PERSPECTIVE // 智慧輔導與教學核心
          </span>
          <h2 className="text-h2" style={{ marginBottom: '8px' }}>
            從多個維度認識 CODE TO KNOW 教學設計
          </h2>
          <p className="text-body" style={{ margin: 0 }}>
            將滑鼠從任一側移入卡片（手機可點擊），立即翻開背後對應的實作功能入口。
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '24px',
          }}
        >
          {FLIP_CARDS.map((card, i) => (
            <SingleLiquidFlipCard key={card.id} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 06｜Bento Learning Showcase — 真實平台統計與功能成果展示牆（零假評價）
 * ============================================================================ */
interface BentoRect {
  left: string;
  top: string;
  width: string;
  height: string;
}

const BENTO_LAYOUT_A: BentoRect[] = [
  { left: '0%', top: '0%', width: '58%', height: '48%' },
  { left: '60%', top: '0%', width: '40%', height: '48%' },
  { left: '0%', top: '52%', width: '32%', height: '48%' },
  { left: '34%', top: '52%', width: '34%', height: '48%' },
  { left: '70%', top: '52%', width: '30%', height: '48%' },
];

const BENTO_LAYOUT_B: BentoRect[] = [
  { left: '0%', top: '0%', width: '38%', height: '100%' },
  { left: '40%', top: '0%', width: '29%', height: '48%' },
  { left: '71%', top: '0%', width: '29%', height: '48%' },
  { left: '40%', top: '52%', width: '29%', height: '48%' },
  { left: '71%', top: '52%', width: '29%', height: '48%' },
];

export const BentoLearningShowcaseSection: React.FC = () => {
  const [layoutPage, setLayoutPage] = useState<0 | 1>(0);
  const [hovered, setHovered] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [assetCount, setAssetCount] = useState<number>(85);
  const [theoryCount, setTheoryCount] = useState<number>(1124);

  useEffect(() => {
    let active = true;
    resourceApi
      .getCatalog()
      .then((res) => {
        if (!active || !res.success || !res.data) return;
        const catalogAssets = (res.data as any).assets?.length;
        if (typeof catalogAssets === 'number' && catalogAssets > 0) {
          setAssetCount(catalogAssets);
        }
        const totalQ = (res.data as any).summary?.totalTheoryQuestions;
        if (typeof totalQ === 'number' && totalQ > 0) {
          setTheoryCount(totalQ);
        }
      })
      .catch(() => {
        // Keep verified offline counts: 605 professional + 519 common = 1,124
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (hovered || reducedMotion) return;
    const timer = window.setInterval(() => {
      setLayoutPage((p) => (p === 0 ? 1 : 0));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [hovered, reducedMotion]);

  const cards = useMemo(
    () => [
      {
        id: 'bento-philosophy',
        kind: 'statement' as const,
        bg: layoutPage === 0 ? '#FFFFFF' : '#F5F2EA',
        label: '核心教學架構',
        title: 'AI 引導與人工檢核雙軌並進',
        highlight: '引導獨立拆解問題，而非取代學生親手完成程式碼。',
        meta: '四階段蘇格拉底鷹架 · 開放公開檢視',
      },
      {
        id: 'bento-theory-count',
        kind: 'stat' as const,
        bg: layoutPage === 0 ? '#26343D' : '#526B7B',
        dark: true,
        label: '官方認證學科題庫',
        targetValue: theoryCount,
        unit: '題（605 專業 + 519 共同）',
        highlight: '17300 全題型完成八面向深度解析與答案核對',
      },
      {
        id: 'bento-practical-photo',
        kind: 'preview' as const,
        bg: '#1E293B',
        dark: true,
        imgSrc: './practical/104303/answer/images/national_park.jpg',
        label: 'T1–T5 原檔教材中心',
        title: '104301–104305 官方題組與圖檔音訊完整封裝',
        highlight: '完整目錄結構打包下載與安全隔離沙盒',
      },
      {
        id: 'bento-assets-stat',
        kind: 'stat' as const,
        bg: layoutPage === 0 ? '#F5F2EA' : '#FFFFFF',
        label: '已彙整實作數位資源與檢核點',
        targetValue: assetCount,
        unit: '份官方學習資源與檔案',
        highlight: '支援全頁瀏覽、PDF 連續滾輪與 35 項結構規範檢查',
      },
      {
        id: 'bento-exam-statement',
        kind: 'statement' as const,
        bg: layoutPage === 0 ? '#EDF2F5' : '#FFFFFF',
        label: '模擬考與教師中心',
        title: '80 題種子隨機洗牌 × 四種不可變試卷版本',
        highlight: '依據原始 Option ID 嚴格計分並同步錯題本',
        meta: '支援班級派發與逐題失分率分析',
      },
    ],
    [layoutPage, theoryCount, assetCount]
  );

  // Animate Bento layout morphing + highlighter sweep + numeric counters on desktop
  useEffect(() => {
    if (!stageRef.current || prefersReducedMotion()) return;
    const isDesktop = typeof window !== 'undefined' ? window.innerWidth > 900 : true;
    ensureGsapRegistered();
    const layout = layoutPage === 0 ? BENTO_LAYOUT_A : BENTO_LAYOUT_B;
    const ctx = gsap.context(() => {
      if (isDesktop) {
        const cardEls = gsap.utils.toArray<HTMLElement>('.ctk-bento-card');
        cardEls.forEach((el, idx) => {
          const rect = layout[idx];
          if (!rect) return;
          gsap.to(el, {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            duration: 0.72,
            delay: idx * 0.05,
            ease: 'power3.inOut',
          });
        });
      }

      const highlights = gsap.utils.toArray<HTMLElement>('.ctk-highlighter');
      gsap.fromTo(
        highlights,
        { backgroundSize: '0% 100%' },
        { backgroundSize: '100% 100%', duration: 0.75, stagger: 0.08, delay: 0.25, ease: 'power2.out' }
      );

      const counters = gsap.utils.toArray<HTMLElement>('.ctk-bento-counter');
      counters.forEach((counterEl) => {
        const target = Number(counterEl.dataset.target || '0');
        const state = { val: 0 };
        gsap.to(state, {
          val: target,
          duration: 1.0,
          ease: 'power2.out',
          onUpdate: () => {
            counterEl.textContent = Math.round(state.val).toLocaleString('en-US');
          },
        });
      });
    }, stageRef);

    return () => ctx.revert();
  }, [layoutPage, theoryCount, assetCount]);

  return (
    <section
      className="section-padding"
      style={{ backgroundColor: 'var(--surface-sunken)' }}
      aria-label="CODE TO KNOW 學習成果與平台特色展示牆"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="container">
        {/* Bento Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
          <div>
            <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '6px' }}>
              BENTO PLATFORM SHOWCASE // 真實平台能力與教材總覽
            </span>
            <h2 className="text-h2" style={{ margin: 0 }}>
              每一組數字皆來自系統真實題庫與教材資產
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '10px 16px', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }}>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>學科題庫</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#26343D' }}>{theoryCount.toLocaleString('en-US')} 題</div>
            </div>
            <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-subtle)' }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>術科題組</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#526B7B' }}>5 組（35 項規範）</div>
            </div>
            <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-subtle)' }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>互動遊戲</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#7C663D' }}>5 款實作訓練</div>
            </div>
          </div>
        </div>

        {/* Bento Morphing Stage */}
        <div ref={stageRef} className="ctk-bento-stage">
          {cards.map((c, idx) => {
            const initRect = BENTO_LAYOUT_A[idx];
            return (
              <div
                key={c.id}
                className="ctk-bento-card"
                style={{
                  left: initRect.left,
                  top: initRect.top,
                  width: initRect.width,
                  height: initRect.height,
                  backgroundColor: c.bg,
                  color: c.dark ? '#F5F2EA' : 'var(--color-brand-charcoal)',
                }}
              >
                {c.kind === 'preview' && (
                  <>
                    <img
                      src={c.imgSrc}
                      alt={c.title}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: 0.72,
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(180deg, rgba(38,52,61,0.18) 0%, rgba(20,28,34,0.92) 92%)',
                      }}
                    />
                  </>
                )}

                <div style={{ position: 'relative', zIndex: 1, fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: c.dark ? '#BDA77E' : '#526B7B' }}>
                  {c.label}
                </div>

                {c.kind === 'stat' ? (
                  <div style={{ position: 'relative', zIndex: 1 }}>
                    <div
                      className="ctk-bento-counter"
                      data-target={c.targetValue}
                      style={{ fontSize: 'clamp(28px, 3vw, 40px)', fontWeight: 800, lineHeight: 1.05, fontFamily: 'var(--font-sans-en)' }}
                    >
                      {c.targetValue.toLocaleString('en-US')}
                    </div>
                    <div style={{ fontSize: '12px', opacity: 0.85, marginTop: '4px' }}>{c.unit}</div>
                    <div style={{ marginTop: '10px', fontSize: '13px', fontWeight: 600 }}>
                      <span className="ctk-highlighter">{c.highlight}</span>
                    </div>
                  </div>
                ) : (
                  <div style={{ position: 'relative', zIndex: 1 }}>
                    <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 6px 0', color: c.dark ? '#FFFFFF' : '#26343D' }}>
                      {c.title}
                    </h3>
                    <p style={{ fontSize: '13px', margin: 0, lineHeight: 1.55, color: c.dark ? '#E2E8F0' : 'var(--text-secondary)' }}>
                      <span className="ctk-highlighter">{c.highlight}</span>
                    </p>
                    {c.meta && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Compass size={12} color="#BDA77E" />
                        <span>{c.meta}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Layout Switch Controls */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '14px', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            aria-label="切換上一版面"
            onClick={() => setLayoutPage((p) => (p === 0 ? 1 : 0))}
          >
            <ArrowLeft size={14} />
          </button>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            {[0, 1].map((idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`版面 ${idx + 1}`}
                onClick={() => setLayoutPage(idx as 0 | 1)}
                style={{
                  height: '8px',
                  width: layoutPage === idx ? '26px' : '8px',
                  borderRadius: '999px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: layoutPage === idx ? '#526B7B' : '#CBD5E1',
                  transition: reducedMotion ? 'none' : 'width 0.3s ease',
                  padding: 0,
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-sans-en)' }}>
            {layoutPage + 1} / 2
          </span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            aria-label="切換下一版面"
            onClick={() => setLayoutPage((p) => (p === 0 ? 1 : 0))}
          >
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
};
