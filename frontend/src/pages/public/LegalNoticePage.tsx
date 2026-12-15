import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  FileText,
  Sparkles,
  ArrowLeft,
  Scale,
  HelpCircle,
  Lock,
  Cookie,
  Database,
  Server,
  EyeOff,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../context/NavigationContext';
import { isDemoMode } from '../../services/api';
import { AccordionFaq } from '../../components/motion';
import {
  COOKIE_CONSENT_POLICY_VERSION,
  getCookieConsentRecord,
  openCookieSettingsBanner,
  saveCookieConsentPreference,
  type CookieConsentRecord,
} from '../../components/motion/EdTechMotionKit';

export type LegalTab = 'privacy' | 'security' | 'terms' | 'ethics' | 'faq';

interface LegalNoticePageProps {
  initialTab?: LegalTab;
  onOpenTeacherApply?: () => void;
}

export const LegalNoticePage: React.FC<LegalNoticePageProps> = ({
  initialTab = 'privacy',
  onOpenTeacherApply,
}) => {
  const { route, goToHome } = useNavigation();
  const [activeTab, setActiveTab] = useState<LegalTab>(() => {
    return route.legalTab || initialTab;
  });

  useEffect(() => {
    if (route.legalTab) {
      setActiveTab(route.legalTab);
    }
  }, [route.legalTab]);

  const handleTabChange = (tab: LegalTab) => {
    setActiveTab(tab);
    if (tab === 'privacy') {
      window.location.hash = '#privacy';
    } else if (tab === 'security') {
      window.location.hash = '#security';
    } else if (tab === 'terms') {
      window.location.hash = '#terms';
    } else if (tab === 'faq') {
      window.location.hash = '#faq';
    } else {
      window.location.hash = '#legal';
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-bg-ivory, #F5F2EA)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: 'calc(var(--navbar-height, 72px) + 24px)', paddingBottom: '64px' }}>
        <div className="container">

          {/* Back & Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', fontSize: '14px', color: 'var(--color-text-muted, #526B7B)' }}>
            <button
              onClick={() => goToHome()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'none',
                border: 'none',
                color: 'var(--color-text-muted, #526B7B)',
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: '6px',
                fontSize: '14px',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-brand-slate, #2C3E50)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-muted, #526B7B)')}
            >
              <ArrowLeft size={16} />
              返回首頁
            </button>
            <span>/</span>
            <span style={{ color: 'var(--color-brand-slate, #2C3E50)', fontWeight: 600 }}>平台政策與法規聲明</span>
          </div>

          {/* Header Banner */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              padding: 'clamp(20px, 4vw, 36px) clamp(16px, 4vw, 32px)',
              marginBottom: '28px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
              border: '1px solid rgba(143, 169, 184, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', borderRadius: '20px', backgroundColor: 'rgba(189, 167, 126, 0.15)', color: 'var(--color-brand-gold-text, #7C663D)', width: 'fit-content', fontSize: '13px', fontWeight: 600 }}>
              <Scale size={16} />
              隱私與資訊安全中心・個資保護・教學倫理
            </div>
            <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--color-brand-charcoal, #1E293B)', margin: 0, lineHeight: 1.3 }}>
              碼上學｜隱私與資訊安全中心
            </h1>
            <p style={{ fontSize: '15px', color: 'var(--color-text-secondary, #526B7B)', lineHeight: 1.7, margin: 0, maxWidth: '850px' }}>
              歡迎參閱碼上學（CODE TO KNOW）的隱私權政策、資訊安全防護架構、Cookie 偏好管理與 AI 使用倫理聲明。我們堅持依據實際系統架構誠實揭露資料流向，並秉持「AI 輔助思考，不取代思考」之核心理念。
            </p>
            <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--color-text-muted, #64748B)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <HelpCircle size={14} style={{ flexShrink: 0 }} />
              <span>
                版本：v2.0（依系統實際架構盤點修訂）｜最後更新日期：2026 年 12 月 15 日｜修訂紀錄：v1.0 (2026-11-13) 初版 → v2.0 (2026-12-15) 新增資訊安全中心、Cookie 偏好管理與實證 AI／資料流揭露
              </span>
            </div>
          </div>

          {/* Tabs Navigation */}
          <div
            role="tablist"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '28px',
              borderBottom: '2px solid rgba(143, 169, 184, 0.2)',
              paddingBottom: '6px',
              maxWidth: '100%',
            }}
          >
            <button
              role="tab"
              aria-selected={activeTab === 'privacy'}
              onClick={() => handleTabChange('privacy')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                fontSize: '14px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                backgroundColor: activeTab === 'privacy' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'privacy' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'privacy' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <ShieldCheck size={18} style={{ flexShrink: 0 }} color={activeTab === 'privacy' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              隱私權保護政策 (Privacy Policy)
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'security'}
              onClick={() => handleTabChange('security')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                fontSize: '14px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                backgroundColor: activeTab === 'security' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'security' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'security' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <Lock size={18} style={{ flexShrink: 0 }} color={activeTab === 'security' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              資訊安全與資料保護 (Security Center)
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'terms'}
              onClick={() => handleTabChange('terms')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                fontSize: '14px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                backgroundColor: activeTab === 'terms' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'terms' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'terms' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <FileText size={18} style={{ flexShrink: 0 }} color={activeTab === 'terms' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              使用者服務條款 (Terms of Service)
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'ethics'}
              onClick={() => handleTabChange('ethics')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                fontSize: '14px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                backgroundColor: activeTab === 'ethics' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'ethics' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'ethics' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <Sparkles size={18} style={{ flexShrink: 0 }} color={activeTab === 'ethics' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              AI 使用倫理聲明 (AI Ethics)
            </button>

            <button
              role="tab"
              aria-selected={activeTab === 'faq'}
              onClick={() => handleTabChange('faq')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                fontSize: '14px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '8px 8px 0 0',
                cursor: 'pointer',
                backgroundColor: activeTab === 'faq' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'faq' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'faq' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <HelpCircle size={18} style={{ flexShrink: 0 }} color={activeTab === 'faq' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              常見問題 (FAQ)
            </button>
          </div>

          {/* Tab Content Body */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 36px)',
              boxShadow: '0 4px 24px rgba(0, 0, 0, 0.03)',
              border: '1px solid rgba(143, 169, 184, 0.2)',
              fontSize: '15px',
              lineHeight: 1.8,
              color: 'var(--color-brand-charcoal, #2C3E50)',
            }}
          >
            {activeTab === 'privacy' && <PrivacyPolicyContent />}
            {activeTab === 'security' && <SecurityCenterContent />}
            {activeTab === 'terms' && <TermsOfServiceContent />}
            {activeTab === 'ethics' && <AIEthicsContent />}
            {activeTab === 'faq' && <PlatformFaqContent />}
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
};

/* --- TAB 1: PRIVACY POLICY & COOKIE MANAGEMENT --- */
const PrivacyPolicyContent: React.FC = () => {
  const [consentRecord, setConsentRecord] = useState<CookieConsentRecord | null>(() => getCookieConsentRecord());
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');

  const refreshConsent = () => {
    setConsentRecord(getCookieConsentRecord());
  };

  const handleSetPreference = (acceptPreferences: boolean) => {
    const saved = saveCookieConsentPreference(acceptPreferences);
    setConsentRecord(saved);
    setFeedbackMsg(
      acceptPreferences
        ? '已儲存您的偏好：全部接受（含學習體驗偏好，僅存於本機瀏覽器）。'
        : '已儲存您的偏好：僅使用必要 Cookie（功能性與安全認證不受影響）。'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Quick Anchor Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569', alignSelf: 'center', marginRight: '4px' }}>
          快速跳轉：
        </span>
        {[
          { href: '#privacy-data', label: '資料蒐集清冊' },
          { href: '#privacy-third-party', label: '第三方與 AI 揭露' },
          { href: '#privacy-cookie', label: 'Cookie 偏好管理' },
          { href: '#privacy-rights', label: '個資權利與未成年保護' },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: '#334155',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '999px',
              padding: '4px 12px',
              textDecoration: 'none',
            }}
          >
            {item.label}
          </a>
        ))}
      </div>

      <div style={{ backgroundColor: '#F8FAFC', padding: '14px 18px', borderRadius: '10px', borderLeft: '4px solid #8FA9B8' }}>
        <p style={{ margin: 0, fontSize: '14px', color: '#334155' }}>
          <strong>【資料儲存模式說明】</strong>：
          {isDemoMode
            ? '目前執行於前端靜態展示模式（Demo Mode），示範角色與題庫進度僅暫存於您的瀏覽器本機，不會傳送至遠端資料庫。'
            : '未登入訪客的筆記與練習暫存於本裝置瀏覽器 IndexedDB / LocalStorage；登入帳號後，學習紀錄與題庫作答將安全同步至平台後端資料庫。'}
        </p>
      </div>

      {/* Section 1 */}
      <div id="privacy-data">
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={20} color="#7C663D" />
          一、資料蒐集範圍與儲存清冊（依實際系統架構）
        </h2>
        <p style={{ marginBottom: '12px' }}>
          碼上學（CODE TO KNOW）僅於提供教學、評量與帳號安全管理之必要範圍內蒐集資料。以下為實際資料庫與瀏覽器儲存清冊：
        </p>
        <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
          <table style={{ width: '100%', minWidth: '480px', borderCollapse: 'collapse', fontSize: '14px', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#1E293B' }}>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>資料類別</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>實際欄位與用途</th>
                <th style={{ padding: '10px 14px', fontWeight: 700 }}>儲存與保護方式</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 14px', fontWeight: 600 }}>帳號與身分驗證</td>
                <td style={{ padding: '10px 14px' }}>姓名、電子郵件、角色權限（STUDENT／TEACHER／PLATFORM_ADMIN）、教師申請審核資料</td>
                <td style={{ padding: '10px 14px' }}>PostgreSQL 儲存；密碼以 Argon2id / bcryptjs 單向雜湊；驗證碼與重設權杖採 SHA-256 雜湊與時效控制</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 14px', fontWeight: 600 }}>學習與評量紀錄</td>
                <td style={{ padding: '10px 14px' }}>模擬考作答紀錄、成績統計、弱點分析與各單元學習進度</td>
                <td style={{ padding: '10px 14px' }}>PostgreSQL 關聯資料表儲存，僅供本人、授權教師或系統管理維運檢視</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 14px', fontWeight: 600 }}>安全與稽核日誌</td>
                <td style={{ padding: '10px 14px' }}>帳號登入稽核、管理操作紀錄與系統通知寄送狀態</td>
                <td style={{ padding: '10px 14px' }}>寫入稽核資料表，嚴格禁止記錄明文密碼、Session Token 或 OTP 驗證碼</td>
              </tr>
              <tr>
                <td style={{ padding: '10px 14px', fontWeight: 600 }}>本機瀏覽器儲存</td>
                <td style={{ padding: '10px 14px' }}>Cookie 同意版本紀錄（<code>ctk_cookie_consent_v1</code>）、示範切換（<code>ctk_demo_user</code>）與登入導回（<code>ctk_intended_route</code>）</td>
                <td style={{ padding: '10px 14px' }}>僅存於使用者本機瀏覽器 <code>localStorage</code> / <code>sessionStorage</code>，不上傳第三方追蹤平台</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2 */}
      <div id="privacy-third-party">
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Server size={20} color="#7C663D" />
          二、第三方服務、郵件通知與 AI 處理實況揭露
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B', margin: '0 0 6px' }}>雲端託管與資料庫</h3>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              網站前端與後端 API 託管於 Render，關聯式資料庫託管於 Supabase PostgreSQL；所有網路傳輸皆經由 HTTPS / TLS 加密。
            </p>
          </div>
          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B', margin: '0 0 6px' }}>系統郵件通知服務</h3>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              帳號註冊驗證碼、忘記密碼重設與教師申請通知透過 CODE TO KNOW 郵件服務與 Google Apps Script（寄件帳號 <code>codetoknow.notification@gmail.com</code>）寄送，僅傳遞必要收件信箱與通知內容。
            </p>
          </div>
          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid rgba(189, 167, 126, 0.45)', backgroundColor: '#FAF7F0' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1E293B', margin: '0 0 6px' }}>AI 學習輔助模式（誠實揭露）</h3>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              目前後端 AI 服務運行於 <code>OFFLINE_RULES</code> 模式（<code>provider: NONE</code>、<code>llmConnected: false</code>），<strong>尚未串接外部第三方大型語言模型 API</strong>；且系統在處理學習提問前，會先於本地端自動遮罩台灣身分證字號、手機號碼與電子郵件。
            </p>
          </div>
        </div>
      </div>

      {/* Section 3: Cookie Management Center */}
      <div id="privacy-cookie" style={{ padding: '20px', borderRadius: '12px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginTop: 0, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Cookie size={20} color="#7C663D" />
          三、Cookie 與本機儲存偏好管理中心
        </h2>
        <p style={{ marginTop: 0, marginBottom: '14px', fontSize: '14.5px' }}>
          我們嚴格區分「必要性 Cookie」與「可選偏好儲存」。本平台目前<strong>未使用任何第三方廣告追蹤 Cookie、跨站行銷像素或商業分析追蹤器</strong>。
        </p>

        <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', marginBottom: '14px', fontSize: '13.5px' }}>
          <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>
            目前偏好狀態：
            <span style={{ color: '#7C663D', marginLeft: '6px' }}>
              {consentRecord === null
                ? '尚未設定（目前僅套用必要 Cookie）'
                : consentRecord.preferences
                  ? '已接受全部（必要 Cookie + 學習體驗偏好）'
                  : '僅使用必要 Cookie'}
            </span>
          </div>
          <div style={{ color: '#64748B', fontSize: '12.5px' }}>
            政策版本：<code>{consentRecord?.version ?? COOKIE_CONSENT_POLICY_VERSION}</code>
            {consentRecord?.decidedAt ? `｜最後儲存時間：${new Date(consentRecord.decidedAt).toLocaleString('zh-TW')}` : ''}
          </div>
        </div>

        <ul style={{ margin: '0 0 16px', paddingLeft: '20px', fontSize: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <li>
            <strong>必要性 Cookie（不可關閉）：</strong>
            <code>code_to_know_session</code>（HttpOnly 登入驗證憑證）、<code>XSRF-TOKEN</code>（CSRF 跨站請求偽造防護）與 <code>ctk_cookie_consent_v1</code>（紀錄您的 Cookie 同意選擇）。
          </li>
          <li>
            <strong>學習體驗偏好（可自訂開關）：</strong>
            紀錄教材檢視與操作介面顯示偏好（僅儲存於本機瀏覽器）。
          </li>
        </ul>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={() => handleSetPreference(false)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#1E293B',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            切換為「只用必要 Cookie」
          </button>
          <button
            type="button"
            onClick={() => handleSetPreference(true)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#1E293B',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            切換為「全部接受」
          </button>
          <button
            type="button"
            onClick={() => {
              openCookieSettingsBanner();
              refreshConsent();
            }}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(189, 167, 126, 0.7)',
              backgroundColor: 'rgba(189, 167, 126, 0.14)',
              color: '#7C663D',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            開啟浮動 Cookie 設定橫幅
          </button>
        </div>

        {feedbackMsg && (
          <p style={{ margin: '10px 0 0', fontSize: '13px', color: '#0F766E', fontWeight: 600 }}>
            {feedbackMsg}
          </p>
        )}
      </div>

      {/* Section 4 */}
      <div id="privacy-rights">
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          四、使用者個人資料權利與未成年人保護
        </h2>
        <p style={{ marginBottom: '10px' }}>
          依中華民國個人資料保護法規定，您得隨時向本平台申請查詢、閱覽、製給複製本、補充、更正、停止處理利用或請求刪除您的個人帳號及相關紀錄。
        </p>
        <p style={{ marginBottom: '10px' }}>
          未成年人使用本平台應由法定代理人或學校師長陪同指導。本平台絕不將學生個人資料轉作任何外部商業廣告或行銷推播用途。
        </p>
        <p style={{ margin: 0, fontSize: '14px', color: '#475569' }}>
          受理說明：為確保帳號身分核對與稽核安全，本平台目前尚未開放前端一鍵自動永久刪除帳號；如需提出正式個資調閱或帳號刪除申請，請透過公開聯絡信箱 <a href="mailto:contact@codetoknow.edu" style={{ color: '#1E293B', fontWeight: 600 }}>contact@codetoknow.edu</a> 聯繫平台管理團隊。
        </p>
      </div>

      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', fontSize: '13px', color: '#64748B' }}>
        網站公開聯絡信箱：<a href="mailto:contact@codetoknow.edu" style={{ textDecoration: 'underline', color: '#334155' }}><code>contact@codetoknow.edu</code></a>（系統自動通知專用寄件信箱為 <code>codetoknow.notification@gmail.com</code>）｜詳細書面政策請參閱 <code>docs/legal/PRIVACY_POLICY.md</code>。
      </div>
    </div>
  );
};

/* --- TAB 2: SECURITY CENTER --- */
const SecurityCenterContent: React.FC = () => {
  const controls = [
    {
      icon: KeyRound,
      title: '密碼、驗證碼與憑證保護',
      desc: '使用者密碼於後端透過 Argon2id / bcryptjs 單向加鹽雜湊儲存，不留存明文；Email 驗證碼與重設密碼權杖採用 SHA-256 雜湊儲存並設有過期時間與防重複使用機制。',
    },
    {
      icon: Lock,
      title: 'Session 與 CSRF 雙重防護',
      desc: '登入憑證存放於 HttpOnly Cookie（code_to_know_session），降低前端腳本竊取風險；寫入與變更操作搭配 XSRF-TOKEN 與 Rate Limiting 防護，抵禦跨站請求偽造與暴力嘗試。',
    },
    {
      icon: ShieldCheck,
      title: '嚴格後端權限驗證 (RBAC)',
      desc: '學生（STUDENT）、教師（TEACHER）與平台管理員（PLATFORM_ADMIN）權限分離，所有受保護 API 皆於伺服器端重新驗證身分與角色，絕不信任前端單方面傳入的角色宣告。',
    },
    {
      icon: EyeOff,
      title: '傳輸加密與日誌脫敏規範',
      desc: '線上服務全面採用 HTTPS / TLS 加密，搭配 CORS 來源白名單與 Helmet 安全標頭；稽核紀錄與系統日誌嚴格禁止寫入密碼、Session Secret、HMAC Secret 或資料庫連線字串。',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '10px' }}>
          碼上學（CODE TO KNOW）資訊安全防護架構
        </h2>
        <p style={{ margin: 0, color: '#475569' }}>
          本頁依據目前程式碼與實際部署設定整理而成，不誇大未建置項目，協助師生與學校資訊人員透明檢視平台安全設計。
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
        {controls.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              style={{
                padding: '18px',
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
                backgroundColor: '#FFFFFF',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#1E293B', fontWeight: 700, fontSize: '15px' }}>
                <Icon size={18} color="#7C663D" />
                <span>{item.title}</span>
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: 1.65 }}>
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div style={{ padding: '16px 18px', borderRadius: '12px', border: '1px solid #FDE68A', backgroundColor: '#FFFBEB', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
        <AlertCircle size={20} color="#B45309" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '13.5px', color: '#78350F', lineHeight: 1.65 }}>
          <strong>誠實揭露與安全邊界說明：</strong>
          本平台目前<strong>尚未建置</strong> 24/7 自動化 SOC 安全監控中心、全自動異地備份排程系統或前端自助永久刪除帳號功能；相關維運備份與異常處置仍由系統管理員依標準作業程序定期執行。若您發現任何安全弱點或異常行為，請立即來信{' '}
          <a href="mailto:contact@codetoknow.edu" style={{ color: '#78350F', fontWeight: 700, textDecoration: 'underline' }}>
            contact@codetoknow.edu
          </a>{' '}
          通報，我們將優先進行風險評估與修補。
        </div>
      </div>
    </div>
  );
};

/* --- TAB 2: TERMS OF SERVICE --- */
const TermsOfServiceContent: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          一、服務接受與五層架構說明
        </h2>
        <p>
          歡迎使用碼上學（CODE TO KNOW）。本服務條款為您與本平台間之正式規範。
          本平台劃分為五層服務架構：公開宣傳網站（第 1 層）、學生學習平台（第 2 層）、教師管理後台（第 3 層）、平台管理後台（第 4 層）及系統營運中心（第 5 層）。不同層級均有獨立角色驗證與權限邊界。
        </p>
      </div>

      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          二、使用者守則與禁止事項
        </h2>
        <ul style={{ paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <li><strong>學術誠信守則</strong>：嚴禁在正式測驗或認證考試中利用外掛程式、機器人腳本自動化答題或竄改交卷成績。</li>
          <li><strong>系統與資安防護</strong>：嚴禁對本平台執行任何未經授權之滲透掃描、DDoS 阻斷攻擊或利用越權漏洞存取他人資料。</li>
          <li><strong>帳號管理責任</strong>：個人帳號嚴禁轉借、轉售或與他人共用，使用者應對其帳號發生之一切操作承擔責任。</li>
          <li><strong>智慧財產權尊重</strong>：未經許可不得擅自批次爬取、重製或商業轉售本平台自編教材與介面原始碼。</li>
        </ul>
      </div>

      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          三、智慧財產權歸屬與官方試題合理使用
        </h2>
        <p>
          本平台引用之各類國家檢定試題（如網頁設計丙級技術士學術科題目），其版權與出處屬相關政府主管機關所有。本平台本於教學推廣與輔導之合理使用原則進行學習化編排，非屬商業轉售商品。使用者自撰之實作程式碼，著作權仍歸使用者本人所有。
        </p>
      </div>

      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          四、服務中斷、免責聲明與準據法
        </h2>
        <p>
          本平台依「現況」及「現有技術」提供服務。我們將盡合理努力維持系統穩定與數據安全，但因伺服器例行維護、網路故障或不可抗力事件所生之暫時性中斷，本平台不負衍生之損害賠償責任。
        </p>
        <p>
          本條款以中華民國法律為準據法。若因本服務產生爭端，雙方同意以臺灣臺北地方法院為第一審管轄法院。
        </p>
      </div>

      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', fontSize: '13px', color: '#64748B' }}>
        網站聯絡信箱：<a href="mailto:contact@codetoknow.edu" style={{ textDecoration: 'underline', color: '#334155' }}><code>contact@codetoknow.edu</code></a>｜詳細完整條款請參閱 <code>docs/legal/TERMS_OF_SERVICE.md</code>。
      </div>
    </div>
  );
};

/* --- TAB 3: AI ETHICS DISCLOSURE --- */
const AIEthicsContent: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <Sparkles size={22} color="var(--color-brand-gold, #BDA77E)" />
          <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', margin: 0 }}>
            核心原則：AI 輔助思考，不取代思考
          </h2>
        </div>
        <p style={{ fontSize: '16px', color: '#334155', fontWeight: 500 }}>
          「碼上學，學無止境。｜Learn Beyond Limits.」—— 真正的軟體工程能力來自深入的理解與反覆除錯實踐，而非複製貼上 AI 生成的現成代碼。
        </p>
      </div>

      <div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          一、四階段引導法（Cognitive Scaffolding）
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
          <div style={{ padding: '16px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>第 1 階：觀念聚焦</div>
            <div style={{ fontSize: '14px', color: '#64748B' }}>釐清計算思維與核心定義，定位問題發生之本質。</div>
          </div>
          <div style={{ padding: '16px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>第 2 階：思考破題</div>
            <div style={{ fontSize: '14px', color: '#64748B' }}>引導學習者回顧排版與邏輯結構，提出自我反思。</div>
          </div>
          <div style={{ padding: '16px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>第 3 階：邊界提點</div>
            <div style={{ fontSize: '14px', color: '#64748B' }}>指出考場規格陷阱、解析度適應與常見扣分細節。</div>
          </div>
          <div style={{ padding: '16px', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '6px' }}>第 4 階：完整解構</div>
            <div style={{ fontSize: '14px', color: '#64748B' }}>在充分思考後提供完整代碼範例與現代化最佳實踐。</div>
          </div>
        </div>
      </div>

      <div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#1E293B', marginBottom: '12px' }}>
          二、AI 生成內容之侷限性與真實查核
        </h2>
        <ul style={{ paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <li><strong>可能存在幻覺（Hallucination）</strong>：大型語言模型生成之內容具備機率性，可能存在語法過時或解答不精確之情況，學習者應以實際執行結果與官方手冊為準。</li>
          <li><strong>隱私與安全防護</strong>：請勿在 AI 對話介面中輸入個人機敏資料（如帳號、密碼、個資）。</li>
          <li><strong>示範原型誠實揭露</strong>：本平台展示站目前使用精選考題本地引導示範，在正式商業 API 連線完成前，絕不虛假宣稱具備全雲端即時即答功能。</li>
        </ul>
      </div>

      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', fontSize: '13px', color: '#64748B' }}>
        詳細完整規範請參閱 <code>docs/legal/AI_ETHICS_DISCLOSURE.md</code>。
      </div>
    </div>
  );
};

/* --- TAB 4: PLATFORM FAQ --- */
const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'Q1. CODE TO KNOW 目前支援哪些檢定題庫與術科教材？',
    a: '目前完整收錄勞動部勞動力發展署 17300 網頁設計丙級學科官方題庫（代號 173003A17，工作項目 01~04 全量 605 題單選題）、共同科目 90006~90011（共 519 題），以及術科 173003B12 題組一至題組五（104301~104305）原題說明、標準教學範例、題庫圖檔／語音解析等官方學習資產。',
  },
  {
    q: 'Q2. 未登入訪客與註冊學員的功能差別為何？',
    a: '訪客可直接體驗公開首頁、證照路線、學科題庫預覽、基礎規格指南與常見問題；登入學員可額外享有題庫書籤筆記同步、錯題自動追蹤與複習、80 題計時模擬考紀錄、術科五題組雙版本步驟進度保存，以及班級課程加入功能。',
  },
  {
    q: 'Q3. 如何成為認證教師（TEACHER）並管理班級？',
    a: '請於網站右上角或專屬入口提交「認證教師申請」，上傳在職／資格證明文件（系統會強制校驗檔案標頭與雜湊值並存放於私有加密儲存槽）。待管理員於後台審核通過後，即可建立班級邀請碼、指派學習作業並追蹤班級常見錯題熱點。',
  },
  {
    q: 'Q4. AI 助教目前是連接雲端大模型，還是規則引導引擎？',
    a: '基於教學嚴謹性與透明揭露原則，平台目前預設採用 OFFLINE_RULES 四階段蘇格拉底規則引導引擎，結合本機 HTML/CSS/語法檢查器與使用者提問之實際題庫／錯題脈絡提供不直接劇透答案的提示，不虛假宣稱已接通無限額外商業 LLM API。',
  },
  {
    q: 'Q5. 忘記密碼、收不到系統信件或遇到系統錯誤怎麼辦？',
    a: '若於註冊驗證、教師申請通知或重設密碼時未收到由系統自動通知信箱 codetoknow.notification@gmail.com 寄出的信件，請先檢查垃圾信件匣；有任何帳戶、建議或平台問題，歡迎透過頁尾「意見回饋」或來信至網站公開聯絡信箱 contact@codetoknow.edu 與我們聯繫。',
  },
];

const PlatformFaqContent: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '8px' }}>
          平台常見問題與使用指引（FAQ）
        </h2>
        <p style={{ color: '#64748B', fontSize: '14px', margin: 0 }}>
          以下整理學生、教師與首次訪客最常詢問的題庫範圍、帳號同步、教師審核與 AI 引導機制說明。
        </p>
      </div>
      <AccordionFaq items={FAQ_ITEMS} defaultOpenIndex={0} />
    </div>
  );
};
