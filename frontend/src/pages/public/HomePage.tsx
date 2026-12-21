import React, { useState, useEffect } from 'react';
import { Navbar } from '../../components/Navbar';
import { AnnouncementBanner } from '../../components/AnnouncementBanner';
import { Hero } from '../../components/Hero';
import { BrandStory } from '../../components/BrandStory';
import { LearningExperience } from '../../components/LearningExperience';
import { AIScaffoldingDemo } from '../../components/AIScaffoldingDemo';
import { StudentTeacherDual } from '../../components/StudentTeacherDual';
import { MembershipComparison } from '../../components/MembershipComparison';
import { FinalCTA } from '../../components/FinalCTA';
import { Footer } from '../../components/Footer';
import { AuthModal } from '../../components/AuthModal';
import { TeacherApplyModal } from '../../components/TeacherApplyModal';
import {
  StaggeredCoreModulesSection,
  BorderSpotlightSection,
  BentoLearningShowcaseSection,
  GentleFadeUpGroup,
  HeroAuroraStage,
  HomeUsageStatsSection,
  CardFileTestimonialsSection,
  ZoomThroughText,
  BlurInHeadline,
  SplitRiseHeading,
  WaveDivider,
  StickyStackingShowcase,
  ExpandingFeaturePanels,
} from '../../components/motion';
import { Bot, FileText, Terminal, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { GlassCard } from '../../components/common';

interface GlassHighlightButtonCardProps {
  onClick: () => void;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  badgeClass: string;
  badgeText: string;
  title: string;
  description: string;
  ctaLabel: string;
}

const GlassHighlightButtonCard: React.FC<GlassHighlightButtonCardProps> = ({
  onClick,
  icon,
  iconBg,
  iconColor,
  badgeClass,
  badgeText,
  title,
  description,
  ctaLabel,
}) => (
  <GlassCard
    as="button"
    interactive
    spotlight
    onClick={onClick}
    style={{
      textAlign: 'left',
      padding: '22px',
      display: 'flex',
      flexDirection: 'column',
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span className="icon-box icon-box-md" style={{ backgroundColor: iconBg, color: iconColor }}>
          {icon}
        </span>
        <span className={`badge ${badgeClass}`}>{badgeText}</span>
      </div>
      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
        {title}
      </div>
      <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
        {description}
      </p>
      <span style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
        <span>{ctaLabel}</span>
        <ArrowRight size={14} aria-hidden="true" />
      </span>
    </div>
  </GlassCard>
);

interface HomePageProps {
  onOpenTeacherApply?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onOpenTeacherApply }) => {
  const { authModalOpen, authModalMode, openAuth, closeAuth } = useAuth();
  const { navigate } = useNavigation();
  const [localTeacherModalOpen, setLocalTeacherModalOpen] = useState(false);

  const handleTeacherApplyClick = () => {
    if (onOpenTeacherApply) {
      onOpenTeacherApply();
    } else {
      setLocalTeacherModalOpen(true);
    }
  };

  // IntersectionObserver for soft scroll-reveal animations with reduced-motion support
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.fade-in-section, .reveal-scroll-up').forEach((el) => {
        el.classList.add('is-visible', 'is-revealed');
      });
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('.fade-in-section, .reveal-scroll-up').forEach((el) => {
        el.classList.add('is-visible', 'is-revealed');
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible', 'is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    const sections = document.querySelectorAll('.fade-in-section, .reveal-scroll-up');
    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, []);

  return (
    <div className="homepage-wrapper" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        onOpenAuth={openAuth}
        onOpenTeacherApply={handleTeacherApplyClick}
      />

      <main style={{ flex: 1 }}>
        <AnnouncementBanner audience="ALL" />

        <div className="fade-in-section is-visible">
          <HeroAuroraStage>
            <Hero />
          </HeroAuroraStage>
        </div>

        <StaggeredCoreModulesSection />

        {/* Generic AI Question Bank Platform Highlights */}
        <section
          aria-label="智慧題庫平台核心功能亮點"
          data-testid="home-v2-highlights"
          style={{
            position: 'relative',
            overflow: 'hidden',
            padding: 'var(--space-10) 0',
            background: 'radial-gradient(circle at 12% 18%, rgba(189, 167, 126, 0.14) 0%, transparent 45%), radial-gradient(circle at 88% 82%, rgba(143, 169, 184, 0.18) 0%, transparent 48%), var(--color-brand-cream, #FAF8F2)',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div className="container-workspace" style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', marginBottom: 'var(--space-6)' }}>
              <div>
                <span className="badge badge-gold" style={{ marginBottom: '6px' }}>
                  AI QUESTION BANK // 通用智慧學習平台
                </span>
                <h2 className="text-h3 text-balance" style={{ margin: 0 }}>
                  三大核心引擎，串聯教材解析、智慧建題與評量追蹤
                </h2>
              </div>
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                按 Ctrl/⌘ + J 隨時喚醒 AI 助教 · Ctrl/⌘ + K 快速跳轉
              </span>
            </div>

            <div className="ctk-grid-3-responsive">
              <GlassHighlightButtonCard
                onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
                icon={<Bot size={20} aria-hidden="true" />}
                iconBg="rgba(189, 167, 126, 0.18)"
                iconColor="var(--color-brand-gold-text)"
                badgeClass="badge-gold"
                badgeText="⌘J 即時喚醒"
                title="AI 教材分析與自動建題"
                description="匯入 PDF、講義或筆記後，自動萃取重點概念並生成選擇、是非與問答題，搭配詳解與出處引用。"
                ctaLabel="開啟 AI 助教抽屜"
              />

              <GlassHighlightButtonCard
                onClick={() => navigate('#resources')}
                icon={<FileText size={20} aria-hidden="true" />}
                iconBg="var(--color-brand-ice-slate)"
                iconColor="var(--color-brand-deep-slate)"
                badgeClass="badge-neutral"
                badgeText="通用檔案解析"
                title="個人題庫與教材匯入中心"
                description="統一管理多科目教材與自建題庫，支援 PDF、Word 與圖片匯入、標註筆記及難度分類標籤。"
                ctaLabel="前往教材與匯入中心"
              />

              <GlassHighlightButtonCard
                onClick={() => navigate('#mock-exam')}
                icon={<Terminal size={20} aria-hidden="true" />}
                iconBg="var(--color-brand-sage-light)"
                iconColor="var(--color-brand-sage)"
                badgeClass="badge-sage"
                badgeText="智慧評量分析"
                title="模擬考試與教師班級管理"
                description="支援隨機抽題、限時模擬測驗、錯題本自動彙整與班級成績分析，同時滿足個人自學與課堂教學。"
                ctaLabel="前往模擬考試"
              />
            </div>
          </div>
        </section>

        <WaveDivider topColor="#FAF8F2" bottomColor="#F5F2EA" height={72} />

        {/* Platform Core Architecture Showcase */}
        <section
          aria-label="四大核心學習系統與多領域題庫分類總覽"
          data-testid="home-v2-spatial-showcase"
          style={{
            padding: 'clamp(44px, 5vw, 76px) 0',
            backgroundColor: '#F5F2EA',
          }}
        >
          <div className="container-workspace">
            <div style={{ maxWidth: '820px', marginBottom: 'var(--space-10)' }}>
              <BlurInHeadline>
                <span className="badge badge-gold" style={{ marginBottom: '12px' }}>
                  PLATFORM ARCHITECTURE // 通用學習架構
                </span>
              </BlurInHeadline>
              <SplitRiseHeading
                as="h2"
                className="text-h2"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.65rem)', lineHeight: 1.24, marginBottom: '14px' }}
                lines={['從教材匯入到成績分析，', '四大通用模組一次串聯']}
              />
              <p className="text-body container-prose text-pretty" style={{ marginLeft: 0, color: 'var(--text-secondary)', fontSize: '16px', lineHeight: 1.75 }}>
                適用於各類學科、證照檢定、校內考試與競賽培訓：建立專屬題庫、AI 自動解析教材與建題、隨機模擬測驗驗收，並由教師儀表板追蹤整體成效。
              </p>
            </div>

            <StickyStackingShowcase
              items={[
                {
                  id: 'public-question-bank',
                  badge: 'SYSTEM 01 // 公開與個人題庫',
                  title: '跨科目題庫探索與管理',
                  subtitle: '支援科目、年級、考試類型與難度分層管理，涵蓋選項、標準答案、結構化詳解與個人書籤筆記。',
                  metric: '多學科 · 多題型 · 難度分級',
                  bullets: [
                    '支援公開題庫探索與個人專屬題庫自由建立與分類',
                    '錯題本自動記錄失分次數，連續答對自動標記精熟',
                    '支援批次匯入與匯出，方便教師與學生整理考前重點',
                  ],
                  accentColor: '#526B7B',
                  actionLabel: '探索題庫',
                  onAction: () => navigate('#theory'),
                },
                {
                  id: 'ai-material-parsing',
                  badge: 'SYSTEM 02 // AI 教材解析與建題',
                  title: '通用檔案上傳與 AI 自動建題',
                  subtitle: '上傳 PDF、Word 或圖片教材後，自動萃取知識重點並產生結構化考題與詳解，大幅降低整理成本。',
                  metric: 'PDF / 文件 / 圖片解析',
                  bullets: [
                    '通用 PDF 解析與閱讀標註工作台，保留個人教材權限隔離',
                    '依難度比例與目標題數自動生成候選題目供人工審校',
                    '內建智慧問答助教，可針對教材內容進行分層提問引導',
                  ],
                  accentColor: '#5A7D6C',
                  actionLabel: '匯入教材',
                  onAction: () => navigate('#resources'),
                },
                {
                  id: 'mock-exam-engine',
                  badge: 'SYSTEM 03 // 智慧評量與模擬考',
                  title: '隨機出題與模擬考試',
                  subtitle: '可依科目、章節或難度權重隨機抽題，支援倒數計時、答題卡跳題、交卷自動批改與成績分析報告。',
                  metric: '隨機抽題 · 即時批改 · 弱點診斷',
                  bullets: [
                    '模擬真實考場倒數與跳題機制，減少實戰緊張感',
                    '考後立即彙整錯題與各章節正確率，產出個人化複習建議',
                    '支援草稿保留與跨裝置成績紀錄同步追蹤成長曲線',
                  ],
                  accentColor: '#7C663D',
                  actionLabel: '進入模擬考試',
                  onAction: () => navigate('#mock-exam'),
                },
                {
                  id: 'teacher-classroom-analytics',
                  badge: 'SYSTEM 04 // 教學協作與數據分析',
                  title: '教師班級管理與學習成績分析',
                  subtitle: '教師可建立班級、指派練習與測驗任務，透過視覺化統計快速掌握班級平均、高頻錯題與個別進度。',
                  metric: '班級管理 · 派題任務 · 成效分析',
                  bullets: [
                    '支援教師角色審核與多班級學生名單獨立管理',
                    '即時追蹤作業完成率、答題正確率與常見錯誤概念',
                    '結合 RBAC 權限與隱私保護，確保師生資料安全隔離',
                  ],
                  accentColor: '#526B7B',
                  actionLabel: '喚醒 AI 學習助教',
                  onAction: () => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant')),
                },
              ]}
            />

            <div style={{ marginTop: 'clamp(44px, 5vw, 72px)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                <div>
                  <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: '4px' }}>
                    CATEGORIES // 科目與考試分類
                  </span>
                  <h3 className="text-h3 text-balance" style={{ margin: 0 }}>
                    點擊展開多元學習情境與題庫分類入口
                  </h3>
                </div>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  支援鍵盤方向鍵切換展開面板
                </span>
              </div>

              <ExpandingFeaturePanels
                items={[
                  {
                    id: 'cat-academic',
                    code: 'CAT 01 // 學科學習',
                    title: '各年級學科題庫',
                    summary: '支援國高中、大專院校各學科章節題庫整理、重點筆記與隨堂測驗複習。',
                    tags: ['章節分類', '難度分級', '錯題追蹤'],
                    onOpen: () => navigate('#theory'),
                  },
                  {
                    id: 'cat-certifications',
                    code: 'CAT 02 // 證照檢定',
                    title: '各類證照與檢定',
                    summary: '自由匯入各類專業證照考古題與講義，搭配 AI 自動解析與模擬考試強化應試力。',
                    tags: ['考古題匯入', '限時模擬考', '弱點強化'],
                    onOpen: () => navigate('#mock-exam'),
                  },
                  {
                    id: 'cat-school-exam',
                    code: 'CAT 03 // 校內教學',
                    title: '教師班級與隨堂測驗',
                    summary: '教師快速建立專屬班級題庫、指派模擬測驗並檢視班級整體成績分布。',
                    tags: ['班級管理', '派卷評量', '成效報表'],
                    onOpen: () => navigate('#teacher'),
                  },
                  {
                    id: 'cat-competition',
                    code: 'CAT 04 // 競賽培訓',
                    title: '各類競賽與檢定衝刺',
                    summary: '針對程式、數理或語文競賽題型建立個人題庫，支援計時挑戰與詳解對照。',
                    tags: ['計時衝刺', '個人題庫', '詳解整理'],
                    onOpen: () => navigate('#theory'),
                  },
                  {
                    id: 'cat-personal-ai',
                    code: 'CAT 05 // 個人知識庫',
                    title: '教材匯入與 AI 建題',
                    summary: '上傳 PDF 或文字教材，一鍵交由 AI 萃取考點並建立屬於自己的練習題組。',
                    tags: ['PDF 解析', 'AI 自動建題', '私人權限'],
                    onOpen: () => navigate('#resources'),
                  },
                ]}
              />
            </div>
          </div>
        </section>

        <WaveDivider topColor="#F5F2EA" bottomColor="#FAF8F2" height={72} />

        <div className="fade-in-section">
          <ZoomThroughText>
            <BrandStory />
          </ZoomThroughText>
        </div>

        <div className="fade-in-section">
          <LearningExperience />
        </div>

        <BorderSpotlightSection />

        <div className="fade-in-section">
          <AIScaffoldingDemo />
        </div>

        <HomeUsageStatsSection />

        <CardFileTestimonialsSection />

        <div className="fade-in-section">
          <StudentTeacherDual
            onOpenTeacherApply={handleTeacherApplyClick}
          />
        </div>

        <GentleFadeUpGroup>
          <div data-gentle-item="">
            <BentoLearningShowcaseSection />
          </div>

          <div className="fade-in-section" data-gentle-item="">
            <MembershipComparison onOpenAuth={openAuth} />
          </div>

          <div className="fade-in-section" data-gentle-item="">
            <FinalCTA />
          </div>
        </GentleFadeUpGroup>
      </main>

      <Footer />

      {/* Standalone fallback if rendered without App root modals */}
      {!onOpenTeacherApply && (
        <>
          <AuthModal
            isOpen={authModalOpen}
            mode={authModalMode}
            onClose={closeAuth}
          />
          <TeacherApplyModal
            isOpen={localTeacherModalOpen}
            onClose={() => setLocalTeacherModalOpen(false)}
            onOpenAuth={openAuth}
          />
        </>
      )}
    </div>
  );
};
