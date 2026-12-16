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

interface HomePageProps {
  onOpenTeacherApply?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onOpenTeacherApply }) => {
  const { authModalOpen, authModalMode, openAuth, closeAuth } = useAuth();
  const { goToStudentPractical, navigate } = useNavigation();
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

        {/* CODE TO KNOW 2.0 Streamlined Workspace Highlights */}
        <section
          aria-label="CODE TO KNOW 2.0 核心升級亮點"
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
                  CODE TO KNOW 2.0 // 全新升級體驗
                </span>
                <h2 className="text-h3 text-balance" style={{ margin: 0 }}>
                  三大核心學習引擎，串聯理解、實作與檢定實戰
                </h2>
              </div>
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                按 Ctrl/⌘ + J 隨時喚醒 AI 助教 · Ctrl/⌘ + K 快速跳轉
              </span>
            </div>

            <div className="ctk-grid-3-responsive">
              <button
                type="button"
                className="ctk-glass-card is-interactive"
                onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
                style={{ textAlign: 'left', padding: '22px', display: 'flex', flexDirection: 'column' }}
              >
                <div className="ctk-glass-content" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="icon-box icon-box-md" style={{ backgroundColor: 'rgba(189, 167, 126, 0.18)', color: 'var(--color-brand-gold-text)' }}>
                      <Bot size={20} aria-hidden="true" />
                    </span>
                    <span className="badge badge-gold">⌘J 即時喚醒</span>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    6 角色 RAG AI 學習助教
                  </div>
                  <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                    支援教材助教、題目解析、程式助教與錯題教練，結合 17300 知識庫引文與四階蘇格拉底引導。
                  </p>
                  <span style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>開啟 AI 助教抽屜</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="ctk-glass-card is-interactive"
                onClick={() => navigate('#resources/pdf')}
                style={{ textAlign: 'left', padding: '22px', display: 'flex', flexDirection: 'column' }}
              >
                <div className="ctk-glass-content" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="icon-box icon-box-md" style={{ backgroundColor: 'var(--color-brand-ice-slate)', color: 'var(--color-brand-deep-slate)' }}>
                      <FileText size={20} aria-hidden="true" />
                    </span>
                    <span className="badge badge-neutral">雙向題庫連動</span>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    智慧 PDF 閱讀與標註工作台
                  </div>
                  <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                    支援螢光筆、畫筆、箭頭與文字筆記，框選題目直接對照官方解析與有聲教材。
                  </p>
                  <span style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>前往智慧 PDF 工作台</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="ctk-glass-card is-interactive"
                onClick={() => navigate('#practical')}
                style={{ textAlign: 'left', padding: '22px', display: 'flex', flexDirection: 'column' }}
              >
                <div className="ctk-glass-content" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="icon-box icon-box-md" style={{ backgroundColor: 'var(--color-brand-sage-light)', color: 'var(--color-brand-sage)' }}>
                      <Terminal size={20} aria-hidden="true" />
                    </span>
                    <span className="badge badge-sage">104301～104305</span>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    五大術科隔離沙盒與檢核清單
                  </div>
                  <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                    零安裝即時預覽 HTML5／CSS3 切版成果，搭配 35 項考場規則初檢與逐題自評清單。
                  </p>
                  <span style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>探索五大術科實作</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>

        <WaveDivider topColor="#FAF8F2" bottomColor="#F5F2EA" height={72} />

        {/* CODE TO KNOW 2.0 Spatial Showcase: 4 Core Systems + 17300 Tasks 1–5 */}
        <section
          aria-label="四大核心學習系統與 17300 五大題組總覽"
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
                  CODE TO KNOW 2.0 // 學習系統架構
                </span>
              </BlurInHeadline>
              <SplitRiseHeading
                as="h2"
                className="text-h2"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.65rem)', lineHeight: 1.24, marginBottom: '14px' }}
                lines={['從觀念拆解到考場實戰，', '四大核心系統一次串聯']}
              />
              <p className="text-body container-prose text-pretty" style={{ marginLeft: 0, color: 'var(--text-secondary)', fontSize: '16px', lineHeight: 1.75 }}>
                針對 17300 網頁設計丙級檢定規劃完整學習閉環：以官方題源與教材打底、即時隔離沙盒演練、全真模擬考驗收，並由四階引導助教陪伴除錯。
              </p>
            </div>

            <StickyStackingShowcase
              items={[
                {
                  id: 'theory-1124',
                  badge: 'SYSTEM 01 // 學科與共同科目題庫',
                  title: '17300 學科 1,124 題',
                  subtitle: '整合 605 題專業學科與 519 題共同科目，對照原版 PDF 頁碼、有聲題庫 MP3 與 6 段式結構化詳解，讓條文觀念有跡可循。',
                  metric: '605 專業 ＋ 519 共同',
                  bullets: [
                    '支援工作項目分類、收藏題目與個人學習筆記同步',
                    '錯題本自動記錄失分次數，連續答對 2 次即標記攻克',
                    '可即時開啟原試題 PDF 頁碼與有聲朗讀教材雙向對照',
                  ],
                  accentColor: '#526B7B',
                  actionLabel: '前往學科練習',
                  onAction: () => navigate('#theory'),
                },
                {
                  id: 'practical-sandbox',
                  badge: 'SYSTEM 02 // 術科隔離實作工作台',
                  title: '五大術科沙盒與 35 項查核',
                  subtitle: '零安裝在瀏覽器執行 HTML5／CSS3 切版預覽，搭配 35 項考場靜態規範初檢與逐題自檢清單，把檢定要求轉化為穩定手感。',
                  metric: '104301～104305 · 35 項規則',
                  bullets: [
                    '步驟式教學拆解與雙視窗即時預覽，快速核對版面寬高與連結 target',
                    '靜態 HTML／CSS 結構規則初檢，協助提早抓出路徑大小寫與漏設屬性',
                    '支援作品匯出與考前檢核清單打勾同步，保留跨裝置實作進度',
                  ],
                  accentColor: '#5A7D6C',
                  actionLabel: '開啟術科沙盒',
                  onAction: () => navigate('#practical'),
                },
                {
                  id: 'mock-exam-80',
                  badge: 'SYSTEM 03 // 全真考場模擬測驗',
                  title: '80 題全真模擬考',
                  subtitle: '依 17300 官方工作項目比例分層權重抽樣或全庫隨機抽題，提供 100 分鐘與 60 分鐘倒數模式，考後立即產出九段式複盤成績單。',
                  metric: '80 題 · 每題 1.25 分 · 及格 60 分',
                  bullets: [
                    '測驗中隱藏 AI 提示與解析，完整還原檢定考場節奏與答題卡跳題',
                    '時間到期自動交卷並同步錯題本，不遺漏任何需補強考點',
                    '支援草稿保留與續考機制，登入後成績寫入成長趨勢曲線',
                  ],
                  accentColor: '#7C663D',
                  actionLabel: '進入全真模擬考',
                  onAction: () => navigate('#mock-exam'),
                },
                {
                  id: 'ai-socratic-rag',
                  badge: 'SYSTEM 04 // 啟發式學習陪伴',
                  title: 'RAG ＋ Qwen3 AI 四階助教',
                  subtitle: '結合 17300 本地知識庫引文與蘇格拉底四階思考鷹架，從觀念聚焦、策略引導到邊界提點循序發問，協助你自行想通解法。',
                  metric: '6 角色 · 4 階思考鷹架 · ⌘J',
                  bullets: [
                    '支援教材助教、題目解析、程式助教、錯題教練與學習分析師等 6 種角色',
                    '附帶來源知識片段參考，回答聚焦課綱與題幹邏輯而非直接貼答案',
                    '全站按 Ctrl／⌘ + J 隨時喚醒側邊抽屜，不中斷當前學習頁面',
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
                    17300 PRACTICAL TASKS // 五大術科題組導覽
                  </span>
                  <h3 className="text-h3 text-balance" style={{ margin: 0 }}>
                    點擊展開題組 104301～104305 實作重點與沙盒入口
                  </h3>
                </div>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  支援鍵盤方向鍵切換展開面板
                </span>
              </div>

              <ExpandingFeaturePanels
                items={[
                  {
                    id: 'task-104301',
                    code: '104301 // 題組一',
                    title: '校園社團介紹網',
                    summary: '訓練 1024px × 768px 固定頁框配置、iframe 內嵌主頁與社團介紹子頁切換，以及跑馬燈與圖示按鈕規範。',
                    tags: ['1024×768 框架', 'iframe target', '跑馬燈與選單'],
                    onOpen: () => goToStudentPractical(1, 'detail'),
                  },
                  {
                    id: 'task-104302',
                    code: '104302 // 題組二',
                    title: '運動廣場連結網',
                    summary: '聚焦導覽列互動按鈕切換、多頁子頁面版面比例與運動項目圖文對齊，強化超連結路徑與替代文字規範。',
                    tags: ['圖文切換', '相對路徑核對', 'CSS 置中佈局'],
                    onOpen: () => goToStudentPractical(2, 'detail'),
                  },
                  {
                    id: 'task-104303',
                    code: '104303 // 題組三',
                    title: '國家公園介紹網',
                    summary: '練習首頁形象進場排版、國家公園分區圖片與影音資料整合，並確認背景音樂／圖片尺寸符合考場查核條件。',
                    tags: ['形象進場頁', '多媒體嵌入', '影像尺寸規格'],
                    onOpen: () => goToStudentPractical(3, 'detail'),
                  },
                  {
                    id: 'task-104304',
                    code: '104304 // 題組四',
                    title: '網路行銷購物網',
                    summary: '掌握商品目錄表格排版、彈出式視窗或明細連結互動與表單欄位屬性，避免跨瀏覽器跑版與無障礙缺漏。',
                    tags: ['商品表格佈局', '互動明細頁', '表單檢核'],
                    onOpen: () => goToStudentPractical(4, 'detail'),
                  },
                  {
                    id: 'task-104305',
                    code: '104305 // 題組五',
                    title: '書法教學推廣網',
                    summary: '結合電子相簿縮圖切換、書法作品展示與多層子選單導覽，訓練乾淨的 CSS 階層樣式與資源檔案組織。',
                    tags: ['作品相簿切換', '階層樣式設計', '結構清單查核'],
                    onOpen: () => goToStudentPractical(5, 'detail'),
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
