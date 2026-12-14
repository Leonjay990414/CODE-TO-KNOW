import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  ClipboardCheck,
  GripHorizontal,
  Pause,
  Play,
  Sparkles,
  LineChart,
  FolderOpen,
} from 'lucide-react';
import {
  gsap,
  ensureGsapRegistered,
  useGsapContext,
  usePrefersReducedMotion,
} from '../../utils/motion';

ensureGsapRegistered();

type TabAlign = 'left' | 'center' | 'right';

interface CardFileHighlight {
  id: string;
  tabCode: string;
  shortTab: string;
  tabAlign: TabAlign;
  title: string;
  category: string;
  summaryPrefix: string;
  summaryHighlight: string;
  summarySuffix: string;
  capabilities: string[];
  routeHash: string;
  actionLabel: string;
  accentColor: string;
  icon: React.ReactNode;
}

const PLATFORM_CARD_FILES: readonly CardFileHighlight[] = [
  {
    id: 'theory-bank',
    tabCode: 'FILE 01',
    shortTab: '學科解析',
    tabAlign: 'left',
    title: '學科單題練習與結構化解析',
    category: '17300 網頁設計丙級學科',
    summaryPrefix: '逐題提供正解說明、核心觀念、誘答選項辨析與對應教材出處，將',
    summaryHighlight: '零碎背誦轉為可追溯的知識脈絡',
    summarySuffix: '。',
    capabilities: [
      '支援按工作項目與知識子分類篩選練習',
      '錯題自動納入個人待加強追蹤清單',
      '搭配音訊導讀與重點提示即時對照',
    ],
    routeHash: '#theory',
    actionLabel: '前往學科練習',
    accentColor: '#526B7B',
    icon: <BookOpen size={17} color="#526B7B" />,
  },
  {
    id: 'mock-exam',
    tabCode: 'FILE 02',
    shortTab: '全真模考',
    tabAlign: 'center',
    title: '全真模擬考與隨機組卷引擎',
    category: '正式考試節奏模擬',
    summaryPrefix: '保留官方原始題幹與正解語意，同時在每次作答隨機調整題序與選項排列，檢驗',
    summaryHighlight: '真實理解度而非死背選項位置',
    summarySuffix: '。',
    capabilities: [
      '提供倒數計時、作答進度與未答題提示',
      '交卷後立即產生完整逐題診斷與解析',
      '教師端可直接派卷、收卷並匯出成績報表',
    ],
    routeHash: '#mock-exam',
    actionLabel: '開始模擬測驗',
    accentColor: '#7C663D',
    icon: <ClipboardCheck size={17} color="#7C663D" />,
  },
  {
    id: 'practical-sandbox',
    tabCode: 'FILE 03',
    shortTab: '術科沙盒',
    tabAlign: 'right',
    title: '術科五大題組實戰與即時預覽',
    category: 'HTML / CSS / JS 多檔專案',
    summaryPrefix: '整合術科參考講義、標準答案唯讀瀏覽及前端程式沙盒，支援',
    summaryHighlight: '獨立頁面放大與相對路徑素材載入',
    summarySuffix: '。',
    capabilities: [
      '完整支援 index.html 與 index.htm 入口識別',
      '提供獨立完整視窗開啟與桌機／行動裝置檢視',
      '自動保留各檔案夾結構與素材相對引用路徑',
    ],
    routeHash: '#resources',
    actionLabel: '探索術科教材',
    accentColor: '#5A7D6C',
    icon: <Code2 size={17} color="#5A7D6C" />,
  },
  {
    id: 'ai-scaffolding',
    tabCode: 'FILE 04',
    shortTab: 'AI 輔導',
    tabAlign: 'left',
    title: 'AI 引導式提示與蘇格拉底助教',
    category: '鼓勵獨立思考的 AI 輔導',
    summaryPrefix: 'AI 助教專注在概念拆解、除錯線索與步驟提醒，協助學習者自行完成實作，',
    summaryHighlight: '不直接代寫整份考卷答案',
    summarySuffix: '。',
    capabilities: [
      '依照當前題目或程式碼上下文給予分層提示',
      '自動記錄學習對話歷程供考前快速複習',
      '當外部 AI 服務離線時優雅退回本機學習支援',
    ],
    routeHash: '#ai-coach',
    actionLabel: '查看 AI 助教',
    accentColor: '#4F6D7A',
    icon: <Sparkles size={17} color="#7C663D" />,
  },
  {
    id: 'weakness-tracker',
    tabCode: 'FILE 05',
    shortTab: '進度追蹤',
    tabAlign: 'right',
    title: '弱點追蹤、PDF 批註與個人同步',
    category: '跨裝置實時學習紀錄',
    summaryPrefix: '每次學科答題、模擬考成績、PDF 批註與書籤進度都會安全寫入後端 PostgreSQL，清楚呈現',
    summaryHighlight: '需優先補強的核心章節',
    summarySuffix: '。',
    capabilities: [
      '學生個人頁面即時整合錯題與完成率曲線',
      'PDF 講義支援頁內題號偵測、標註與音訊連結',
      '嚴格區分學生、教師與管理員權限與資料保護',
    ],
    routeHash: '#user-guide',
    actionLabel: '閱讀使用指南',
    accentColor: '#5A7D6C',
    icon: <LineChart size={17} color="#5A7D6C" />,
  },
];

const AUTO_CYCLE_MS = 5600;

export const CardFileTestimonialsSection: React.FC = () => {
  const prefersReduced = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredDrawerIndex, setHoveredDrawerIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const drawerSlotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeCardRef = useRef<HTMLElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  const activeCard = PLATFORM_CARD_FILES[activeIndex];
  const filedIndices = PLATFORM_CARD_FILES.map((_, idx) => idx).filter((idx) => idx !== activeIndex);

  const stepCard = (delta: number) => {
    setActiveIndex(
      (prev) => (prev + delta + PLATFORM_CARD_FILES.length) % PLATFORM_CARD_FILES.length
    );
  };

  // Idle auto-cycle when visible and user is not hovering/dragging/paused
  useEffect(() => {
    if (prefersReduced || isPaused || isPointerInside || isDragging) return;
    if (typeof window === 'undefined') return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % PLATFORM_CARD_FILES.length);
    }, AUTO_CYCLE_MS);

    return () => window.clearInterval(timer);
  }, [prefersReduced, isPaused, isPointerInside, isDragging]);

  // Entrance stagger once + smooth GSAP damped translateY transition per active card switch
  useGsapContext(
    stageWrapRef,
    () => {
      const slotEls = drawerSlotRefs.current.filter(Boolean);
      if (slotEls.length > 0) {
        gsap.fromTo(
          slotEls,
          { y: 18, opacity: 0.78 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.07,
            ease: 'power3.out',
            clearProps: 'opacity',
          }
        );
      }
    },
    []
  );

  useGsapContext(
    stageWrapRef,
    () => {
      if (!activeCardRef.current) return;
      gsap.fromTo(
        activeCardRef.current,
        { y: 26, opacity: 0.9 },
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          ease: 'power3.out',
          clearProps: 'opacity',
        }
      );
    },
    [activeIndex]
  );

  const handleDragPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const interactiveEl = (e.target as HTMLElement)?.closest('button, a');
    if (interactiveEl) return;

    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = Date.now();
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging || dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    // Damped vertical pull within safe visual range
    const damped = Math.max(-76, Math.min(92, rawDy * 0.56));
    setDragOffsetY(damped);
  };

  const handleDragPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging || dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    const elapsed = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = Math.abs(rawDy) / elapsed; // px/ms

    dragStartYRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    // Pull down past distance/velocity -> file current & advance next; pull up -> previous
    if (rawDy > 54 || (rawDy > 28 && velocity > 0.45)) {
      stepCard(1);
    } else if (rawDy < -54 || (rawDy < -28 && velocity > 0.45)) {
      stepCard(-1);
    }
  };

  const navigateToModule = (hash: string) => {
    if (typeof window !== 'undefined') {
      window.location.hash = hash;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <section
      aria-labelledby="ctk-cardfile-heading"
      data-testid="card-file-showcase"
      style={{
        padding: 'clamp(52px, 6vw, 84px) 0',
        backgroundColor: '#FAF8F2',
      }}
    >
      <div className="container" style={{ maxWidth: '1160px', margin: '0 auto', padding: '0 20px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
            marginBottom: '26px',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '5px 12px',
                borderRadius: '999px',
                backgroundColor: '#EBE5D8',
                color: '#526B7B',
                fontSize: '12px',
                fontWeight: 700,
                marginBottom: '10px',
              }}
            >
              <FolderOpen size={14} aria-hidden="true" />
              CARD FILE 模組檔案夾
            </div>
            <h2
              id="ctk-cardfile-heading"
              style={{
                margin: 0,
                fontSize: 'clamp(1.45rem, 2.4vw, 2rem)',
                fontWeight: 800,
                color: '#26343D',
                lineHeight: 1.25,
              }}
            >
              切換翻閱 CODE TO KNOW 核心學習規格
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '13.5px', color: '#566573' }}>
              點擊抽屜內錯開的索引標籤，或上下拖曳抽出中的學習索引卡即可翻閱下一份平台檔案。
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setIsPaused((p) => !p)}
              aria-pressed={isPaused}
              aria-label={isPaused ? '恢復索引卡自動輪播' : '暫停索引卡自動輪播'}
              data-testid="cardfile-autoplay-toggle"
            >
              {isPaused ? <Play size={14} /> : <Pause size={14} />}
              <span>{isPaused ? '繼續輪播' : '暫停輪播'}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => stepCard(-1)}
              aria-label="上一張模組檔案卡"
            >
              <ArrowLeft size={15} />
              上一張
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => stepCard(1)}
              aria-label="下一張模組檔案卡"
            >
              下一張
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div
          ref={stageWrapRef}
          className="ctk-cardfile-deck ctk-cardfile-cabinet-layout"
          onMouseEnter={() => setIsPointerInside(true)}
          onMouseLeave={() => {
            setIsPointerInside(false);
            setHoveredDrawerIndex(null);
          }}
          onFocus={() => setIsPointerInside(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsPointerInside(false);
            }
          }}
        >
          {/* Left Column: Staggered Accessible Index Tabs List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }} role="tablist" aria-label="學習模組檔案卡索引">
            {PLATFORM_CARD_FILES.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`ctk-cardfile-tab ${isSelected ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                  onMouseEnter={() => setHoveredDrawerIndex(idx)}
                  onMouseLeave={() => setHoveredDrawerIndex(null)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: item.accentColor, letterSpacing: '0.06em' }}>
                      {item.tabCode}
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#26343D', marginTop: '2px' }}>
                      {item.title}
                    </div>
                  </div>
                  <span style={{ flexShrink: 0 }} aria-hidden="true">{item.icon}</span>
                </button>
              );
            })}
          </div>

          {/* Right Column: Wood & Champagne-Trimmed File Drawer Stage */}
          <div
            className="ctk-cardfile-stage ctk-cardfile-drawer-shell"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                stepCard(1);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                stepCard(-1);
              }
            }}
            aria-label={`目前檢視 ${activeCard.title}，可使用方向鍵或上下拖曳切換卡片`}
          >
            {/* Top Drawer Rail Stack: Filed Index Cards with Left/Center/Right Staggered Tab Ears */}
            <div className="ctk-cardfile-drawer-stack" aria-label="抽屜內排隊索引卡">
              {filedIndices.map((fileIdx, stackDepth) => {
                const filedItem = PLATFORM_CARD_FILES[fileIdx];
                const isPeeking = hoveredDrawerIndex === fileIdx;
                return (
                  <button
                    key={filedItem.id}
                    ref={(el) => {
                      drawerSlotRefs.current[stackDepth] = el;
                    }}
                    type="button"
                    className={`ctk-cardfile-filed-card ${isPeeking ? 'is-peeking' : ''}`}
                    style={{
                      ['--stack-depth' as string]: String(stackDepth),
                      zIndex: 4 + stackDepth,
                    }}
                    onMouseEnter={() => setHoveredDrawerIndex(fileIdx)}
                    onMouseLeave={() => setHoveredDrawerIndex(null)}
                    onClick={() => setActiveIndex(fileIdx)}
                    aria-label={`抽出 ${filedItem.tabCode} ${filedItem.title}`}
                  >
                    <span className={`ctk-cardfile-tab-ear align-${filedItem.tabAlign}`}>
                      <strong>{filedItem.tabCode}</strong>
                      <span>{filedItem.shortTab}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Pulled-Out Index Card (Highest z-index, draggable vertically with damping) */}
            <article
              ref={activeCardRef}
              className={`ctk-cardfile-card ${isDragging ? 'is-dragging' : ''}`}
              style={{
                position: 'relative',
                zIndex: 18,
                transform: dragOffsetY !== 0 ? `translateY(${dragOffsetY}px)` : undefined,
                touchAction: 'pan-y',
                cursor: isDragging ? 'grabbing' : 'grab',
              }}
              onPointerDown={handleDragPointerDown}
              onPointerMove={handleDragPointerMove}
              onPointerUp={handleDragPointerEnd}
              onPointerCancel={handleDragPointerEnd}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: activeCard.accentColor,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    backgroundColor: '#EBE5D8',
                  }}
                >
                  {activeCard.tabCode}・{activeCard.category}
                </span>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    color: '#566573',
                    fontWeight: 600,
                  }}
                >
                  <GripHorizontal size={14} aria-hidden="true" />
                  <span>可上下拖曳 · {activeIndex + 1} / {PLATFORM_CARD_FILES.length}</span>
                </span>
              </div>

              <h3
                style={{
                  margin: '0 0 10px',
                  fontSize: 'clamp(1.22rem, 2vw, 1.5rem)',
                  fontWeight: 800,
                  color: '#26343D',
                }}
              >
                {activeCard.title}
              </h3>

              <p style={{ margin: '0 0 16px', fontSize: '14.5px', lineHeight: 1.7, color: '#526B7B' }}>
                {activeCard.summaryPrefix}
                <mark className="ctk-highlighter-mark">{activeCard.summaryHighlight}</mark>
                {activeCard.summarySuffix}
              </p>

              <ul
                style={{
                  margin: '0 0 20px',
                  paddingLeft: '18px',
                  display: 'grid',
                  gap: '8px',
                  color: '#26343D',
                  fontSize: '13.5px',
                }}
              >
                {activeCard.capabilities.map((cap) => (
                  <li key={cap}>{cap}</li>
                ))}
              </ul>

              <div style={{ borderTop: '1px solid rgba(189, 167, 126, 0.35)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '12px', color: '#566573' }}>
                  碼上學系統實測功能規格（非虛構展示）
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigateToModule(activeCard.routeHash)}
                >
                  {activeCard.actionLabel}
                  <ArrowRight size={14} />
                </button>
              </div>
            </article>

            {/* Wooden Front Lip & Brass Nameplate covering lower file pocket */}
            <div className="ctk-cardfile-drawer-lip" aria-hidden="true">
              <div className="ctk-cardfile-nameplate">
                <span className="ctk-cardfile-rivet" />
                <span>CODE TO KNOW · LEARNING ARCHIVE</span>
                <span className="ctk-cardfile-rivet" />
              </div>
              <div className="ctk-cardfile-handle" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
