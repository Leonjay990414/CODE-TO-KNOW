import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  ClipboardCheck,
  Sparkles,
  LineChart,
  FolderOpen,
} from 'lucide-react';

interface CardFileHighlight {
  id: string;
  tabCode: string;
  title: string;
  category: string;
  summary: string;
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
    title: '學科單題練習與結構化解析',
    category: '17300 網頁設計丙級學科',
    summary:
      '逐題提供正解說明、核心觀念、誘答選項辨析與對應教材出處，將零碎背誦轉為可追溯的知識脈絡。',
    capabilities: [
      '支援按工作項目與知識子分類篩選練習',
      '錯題自動納入個人待加強追蹤清單',
      '搭配音訊導讀與重點提示即時對照',
    ],
    routeHash: '#theory',
    actionLabel: '前往學科練習',
    accentColor: '#526B7B',
    icon: <BookOpen size={18} color="#526B7B" />,
  },
  {
    id: 'mock-exam',
    tabCode: 'FILE 02',
    title: '全真模擬考與隨機組卷引擎',
    category: '正式考試節奏模擬',
    summary:
      '保留官方原始題幹與正解語意，同時在每次作答隨機調整題序與選項排列，檢驗真實理解度而非死背位置。',
    capabilities: [
      '提供倒數計時、作答進度與未答題提示',
      '交卷後立即產生完整逐題診斷與解析',
      '教師端可直接派卷、收卷並匯出成績報表',
    ],
    routeHash: '#mock-exam',
    actionLabel: '開始模擬測驗',
    accentColor: '#BDA77E',
    icon: <ClipboardCheck size={18} color="#BDA77E" />,
  },
  {
    id: 'practical-sandbox',
    tabCode: 'FILE 03',
    title: '術科五大題組實戰與即時預覽',
    category: 'HTML / CSS / JS 多檔專案',
    summary:
      '整合術科參考講義、標準答案唯讀瀏覽及前端程式沙盒，支援獨立頁面放大與相對路徑素材載入。',
    capabilities: [
      '完整支援 index.html 與 index.htm 入口識別',
      '提供獨立完整視窗開啟與桌機/行動裝置檢視',
      '自動保留各檔案夾結構與素材相對引用路徑',
    ],
    routeHash: '#resources',
    actionLabel: '探索術科教材',
    accentColor: '#5A7D6C',
    icon: <Code2 size={18} color="#5A7D6C" />,
  },
  {
    id: 'ai-scaffolding',
    tabCode: 'FILE 04',
    title: 'AI 引導式提示與蘇格拉底助教',
    category: '鼓勵獨立思考的 AI 輔導',
    summary:
      'AI 助教專注在概念拆解、除錯線索與步驟提醒，協助學習者自行完成實作，不直接代寫整份考卷答案。',
    capabilities: [
      '依照當前題目或程式碼上下文給予分層提示',
      '自動記錄學習對話歷程供考前快速複習',
      '當外部 AI 服務離線時優雅退回本機學習支援',
    ],
    routeHash: '#ai-coach',
    actionLabel: '查看 AI 助教',
    accentColor: '#526B7B',
    icon: <Sparkles size={18} color="#BDA77E" />,
  },
  {
    id: 'weakness-tracker',
    tabCode: 'FILE 05',
    title: '弱點追蹤、PDF 批註與個人同步',
    category: '跨裝置實時學習紀錄',
    summary:
      '每次學科答題、模擬考成績、PDF 批註與書籤進度都會安全寫入後端 PostgreSQL，清楚呈現需補強的章節。',
    capabilities: [
      '學生個人頁面即時整合錯題與完成率曲線',
      'PDF 講義支援頁內題號偵測、標註與音訊連結',
      '嚴格區分學生、教師與管理員權限與資料保護',
    ],
    routeHash: '#user-guide',
    actionLabel: '閱讀使用指南',
    accentColor: '#5A7D6C',
    icon: <LineChart size={18} color="#5A7D6C" />,
  },
];

export const CardFileTestimonialsSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const activeCard = PLATFORM_CARD_FILES[activeIndex];

  const stepCard = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + PLATFORM_CARD_FILES.length) % PLATFORM_CARD_FILES.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) < 36) return;
    stepCard(diff < 0 ? 1 : -1);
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
              <FolderOpen size={14} />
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
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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

        <div className="ctk-cardfile-deck">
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
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: item.accentColor, letterSpacing: '0.06em' }}>
                      {item.tabCode}
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#26343D', marginTop: '2px' }}>
                      {item.title}
                    </div>
                  </div>
                  <span style={{ flexShrink: 0 }}>{item.icon}</span>
                </button>
              );
            })}
          </div>

          <div
            className="ctk-cardfile-stage"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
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
            aria-label={`目前檢視 ${activeCard.title}，可使用左右方向鍵或滑動切換卡片`}
          >
            <div className="ctk-cardfile-backplate-1" aria-hidden="true" />
            <div className="ctk-cardfile-backplate-2" aria-hidden="true" />

            <article
              key={activeCard.id}
              className="ctk-cardfile-card"
              style={{ position: 'relative', zIndex: 2 }}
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
                <span style={{ fontSize: '12px', color: '#8FA9B8', fontWeight: 600 }}>
                  {activeIndex + 1} / {PLATFORM_CARD_FILES.length}
                </span>
              </div>

              <h3
                style={{
                  margin: '0 0 10px',
                  fontSize: 'clamp(1.25rem, 2vw, 1.55rem)',
                  fontWeight: 800,
                  color: '#26343D',
                }}
              >
                {activeCard.title}
              </h3>

              <p style={{ margin: '0 0 16px', fontSize: '14.5px', lineHeight: 1.7, color: '#526B7B' }}>
                {activeCard.summary}
              </p>

              <ul style={{ margin: '0 0 22px', paddingLeft: '18px', display: 'grid', gap: '8px', color: '#26343D', fontSize: '13.5px' }}>
                {activeCard.capabilities.map((cap) => (
                  <li key={cap}>{cap}</li>
                ))}
              </ul>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '12px', color: '#6E7F8D' }}>
                  碼上學系統實測功能規格（非虛構展示）
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigateToModule(activeCard.routeHash)}
                >
                  {activeCard.actionLabel}
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
};
