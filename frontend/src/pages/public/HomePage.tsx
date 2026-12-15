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
  TextCorridor,
  ZoomThroughText,
} from '../../components/motion';
import { Bot, FileText, Terminal, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';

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

        {/* CODE TO KNOW 2.0 Streamlined Workspace Highlights */}
        <section
          aria-label="CODE TO KNOW 2.0 核心升級亮點"
          data-testid="home-v2-highlights"
          style={{
            padding: 'var(--space-10) 0',
            backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
            borderTop: '1px solid var(--border-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="container">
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
                className="card interactive-card"
                onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
                style={{ textAlign: 'left', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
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
              </button>

              <button
                type="button"
                className="card interactive-card"
                onClick={() => navigate('#resources/pdf')}
                style={{ textAlign: 'left', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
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
              </button>

              <button
                type="button"
                className="card interactive-card"
                onClick={() => navigate('#practical')}
                style={{ textAlign: 'left', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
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
              </button>
            </div>
          </div>
        </section>

        <TextCorridor
          items={[
            '17300 網頁設計丙級',
            'HTML5 語意結構',
            'CSS3 Flexbox & Grid',
            '五大術科實作沙盒',
            '1,124 道官方學科題庫',
            '四階引導思考訓練',
          ]}
        />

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
