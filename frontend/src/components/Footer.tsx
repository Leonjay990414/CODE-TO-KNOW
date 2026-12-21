import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { FeedbackModal } from './FeedbackModal';
import { CTK_BUILD_INFO } from '../utils/buildVersion';
import { BRAND_CONFIG } from '../config/brand';
import { openCookieSettingsBanner } from './motion/EdTechMotionKit';

export const Footer: React.FC = () => {
  const { user } = useAuth();
  const { route, navigate, goToLegalNotice } = useNavigation();
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const canAccessTeacherConsole = Boolean(
    user?.roles?.some((r) => r === 'TEACHER' || r === 'ADMIN')
  );

  const handleSectionAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string
  ) => {
    e.preventDefault();
    if (route.page !== 'home') {
      navigate('home');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 140);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer style={{ backgroundColor: 'var(--color-brand-charcoal)', color: 'var(--color-brand-sand)', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-12)', borderTop: '1px solid rgba(82, 107, 123, 0.2)' }}>
      <div className="container">

        {/* Main Footer 4-Column Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr 1fr', gap: 'var(--space-8)', marginBottom: 'var(--space-12)' }} className="footer-grid">

          {/* Col 1: Brand Introduction */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div style={{ width: '40px', height: '40px', flexShrink: 0, borderRadius: '10px', overflow: 'hidden', backgroundColor: 'transparent', padding: '2px' }}>
                <img
                  src={BRAND_CONFIG.brandFavicon}
                  alt="知趣 ZHIQ Logo"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '18px', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.1 }}>{BRAND_CONFIG.brandChineseName}</span>
                </div>
                <div style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '1.6px', color: 'var(--color-brand-gold)', marginTop: '2px' }}>
                  {BRAND_CONFIG.brandEnglishName} · {BRAND_CONFIG.brandConcept}
                </div>
              </div>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--color-brand-slate)', lineHeight: 1.8, marginBottom: '14px', maxWidth: '320px' }}>
              {BRAND_CONFIG.brandDescription}
            </p>
            <div style={{ fontSize: '12px', color: 'var(--color-brand-gold)', fontStyle: 'italic' }}>
              {BRAND_CONFIG.brandTagline}
            </div>
          </div>

          {/* Col 2: Navigation Links */}
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', marginBottom: '16px', letterSpacing: '0.05em' }}>
              平台核心
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <li><a href="#hero" onClick={(e) => handleSectionAnchorClick(e, 'hero')} className="footer-link">首頁總覽</a></li>
              <li><a href="#user-guide" className="footer-link">使用指南（如何開始學習）</a></li>
              <li><a href="#story" onClick={(e) => handleSectionAnchorClick(e, 'story')} className="footer-link">品牌教育理念</a></li>
              <li><a href="#experience" onClick={(e) => handleSectionAnchorClick(e, 'experience')} className="footer-link">學習體驗系統</a></li>
              <li><a href="#ai-learning" onClick={(e) => handleSectionAnchorClick(e, 'ai-learning')} className="footer-link">AI 分階段引導</a></li>
              <li><a href="#dual-audience" onClick={(e) => handleSectionAnchorClick(e, 'dual-audience')} className="footer-link">師生雙端架構</a></li>
            </ul>
          </div>

          {/* Col 3: Educational Services */}
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', marginBottom: '16px', letterSpacing: '0.05em' }}>
              學習與教學服務
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <li><a href="#resources" className="footer-link">數位教材中心（總覽與教材／影音）</a></li>
              <li><a href="#resources" className="footer-link">匯入題庫與 AI 解析中心</a></li>
              <li><a href="#theory" className="footer-link">題庫中心與即時解析練習</a></li>
              <li><a href="#mock-exam" className="footer-link">隨機模擬考試</a></li>
              <li><a href="#games" className="footer-link">互動教育遊戲與 AI 鷹架練習</a></li>
              <li><a href="#progress" className="footer-link">個人學習歷程與弱點分析</a></li>
              {canAccessTeacherConsole ? (
                <li><a href="#teacher" className="footer-link">教師班級教學後台</a></li>
              ) : (
                <li><a href="#dual-audience" onClick={(e) => handleSectionAnchorClick(e, 'dual-audience')} className="footer-link">師生雙端與教師申請說明</a></li>
              )}
            </ul>
          </div>

          {/* Col 4: Trust & Contact */}
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', marginBottom: '16px', letterSpacing: '0.05em' }}>
              諮詢與政策
            </div>
            <p style={{ fontSize: '13px', color: 'var(--color-brand-slate)', lineHeight: 1.7, marginBottom: '12px' }}>
              歡迎學校、培訓單位或教育合作夥伴洽詢教學解決方案。
            </p>
            <div style={{ fontSize: '13px', color: 'var(--color-brand-sand)', marginBottom: '8px' }}>
              官方聯絡與系統通知信箱：
              <a
                href="mailto:codetoknow.notification@gmail.com"
                className="footer-link"
                style={{ textDecoration: 'underline', wordBreak: 'break-all' }}
              >
                codetoknow.notification@gmail.com
              </a>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-brand-slate)', marginTop: '12px' }}>
              {BRAND_CONFIG.brandName} · 符合 WCAG 2.1 AA 無障礙標準
            </div>
          </div>

        </div>

        {/* Bottom Copyright & Legal Notice */}
        <div style={{ paddingTop: 'var(--space-8)', borderTop: '1px solid rgba(82, 107, 123, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', fontSize: '12px', color: 'var(--color-brand-slate)' }}>
          <div>
            © {new Date().getFullYear()} {BRAND_CONFIG.brandChineseName} ({BRAND_CONFIG.brandName}). All rights reserved.
            <span
              data-testid="ctk-build-version"
              title={CTK_BUILD_INFO.builtAt ? `建置時間：${CTK_BUILD_INFO.builtAt}` : undefined}
              style={{
                marginLeft: '10px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono, monospace)',
                color: 'var(--color-brand-gold, #BDA77E)',
                opacity: 0.85,
              }}
            >
              v.{CTK_BUILD_INFO.sha}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '14px 20px', alignItems: 'center', flexWrap: 'wrap' }}>
            <a
              href="#privacy"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('privacy');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              隱私權政策
            </a>
            <a
              href="#security"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('security');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              資訊安全中心
            </a>
            <a
              href="#cookies"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('cookies');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              Cookie 政策
            </a>
            <button
              type="button"
              data-testid="footer-cookie-settings-btn"
              onClick={() => openCookieSettingsBanner()}
              className="footer-legal-link"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                fontSize: '12px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              Cookie 偏好設定
            </button>
            <a
              href="#terms"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('terms');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              服務條款
            </a>
            <a
              href="#legal"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('ethics');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              AI 使用倫理聲明
            </a>
            <a
              href="#faq"
              onClick={(e) => {
                e.preventDefault();
                goToLegalNotice('faq');
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              常見問題 FAQ
            </a>
            <a
              href="#feedback"
              onClick={(e) => {
                e.preventDefault();
                setIsFeedbackOpen(true);
              }}
              className="footer-legal-link"
              style={{
                color: 'var(--color-brand-sand)',
                textDecoration: 'none',
                cursor: 'pointer',
                padding: '2px 4px',
                borderRadius: '4px',
                transition: 'color 0.15s ease, background-color 0.15s ease',
              }}
            >
              意見回饋
            </a>
          </div>
        </div>

      </div>

      <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />

      <style>{`
        .footer-link {
          color: var(--color-brand-sand, #D9D2C4);
          text-decoration: none;
          transition: color 0.15s ease, text-decoration 0.15s ease;
        }
        .footer-link:hover {
          color: #FFFFFF !important;
          text-decoration: underline !important;
        }
        .footer-link:focus-visible {
          outline: var(--focus-ring-width, 2px) solid var(--focus-ring-color-dark, var(--color-brand-gold, #BDA77E));
          outline-offset: var(--focus-ring-offset, 2px);
          color: #FFFFFF !important;
        }
        .footer-legal-link:hover {
          color: #FFFFFF !important;
          text-decoration: underline !important;
        }
        .footer-legal-link:focus-visible {
          outline: var(--focus-ring-width, 2px) solid var(--focus-ring-color-dark, var(--color-brand-gold, #BDA77E));
          outline-offset: var(--focus-ring-offset, 2px);
        }
        @media (max-width: 840px) {
          .footer-grid {
            grid-template-columns: 1fr 1fr !important;
            gap: var(--space-6) !important;
          }
        }
        @media (max-width: 540px) {
          .footer-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </footer>
  );
};
