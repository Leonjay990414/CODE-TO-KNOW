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
import { BRAND_CONFIG } from '../../config/brand';
import { isDemoMode } from '../../services/api';
import { AccordionFaq } from '../../components/motion';
import {
  COOKIE_CONSENT_POLICY_VERSION,
  getCookieConsentRecord,
  openCookieSettingsBanner,
  saveCookieConsentPreference,
  saveGranularCookieConsent,
  type CookieConsentRecord,
} from '../../components/motion/EdTechMotionKit';

export type LegalTab = 'privacy' | 'security' | 'cookies' | 'terms' | 'ethics' | 'faq';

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
    } else if (tab === 'cookies') {
      window.location.hash = '#cookies';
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
        <div className="container ctk-legal-shell">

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
            className="ctk-glass-surface"
            style={{
              borderRadius: 'var(--radius-glass-lg, 26px)',
              padding: 'clamp(20px, 4vw, 36px) clamp(16px, 4vw, 32px)',
              marginBottom: '24px',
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
              {BRAND_CONFIG.brandChineseName}｜隱私與資訊安全中心
            </h1>
            <p style={{ fontSize: '15px', color: 'var(--color-text-secondary, #526B7B)', lineHeight: 1.7, margin: 0, maxWidth: '850px' }}>
              歡迎參閱 {BRAND_CONFIG.brandChineseName}（{BRAND_CONFIG.brandName}）的隱私權政策、教材上傳安全政策、公開題庫使用規範與 AI 倫理聲明。個人題庫預設為 PRIVATE（私人隔離），所有上傳教材均視為不可信輸入並經格式與安全檢查；AI 產生之候選題一律先進入 PENDING_REVIEW，經人工確認後方可入庫，且未連接外部付費模型時明確標示 LOCAL_RAG_FALLBACK。
            </p>
            <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--color-text-muted, #64748B)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <HelpCircle size={14} style={{ flexShrink: 0 }} />
              <span>
                版本：v2.1（依通用智慧題庫平台架構修訂）｜最後更新日期：2026 年 12 月 21 日｜修訂紀錄：新增個人／班級／公開題庫權限隔離、不可信教材解析防護與 PENDING_REVIEW 人工審核揭露
              </span>
            </div>
          </div>

          {/* Tabs Navigation */}
          <div
            role="tablist"
            className="ctk-glass-panel"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '24px',
              padding: '8px',
              borderRadius: 'var(--radius-glass-md, 20px)',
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
              aria-selected={activeTab === 'cookies'}
              onClick={() => handleTabChange('cookies')}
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
                backgroundColor: activeTab === 'cookies' ? '#FFFFFF' : 'transparent',
                color: activeTab === 'cookies' ? 'var(--color-brand-charcoal, #1E293B)' : 'var(--color-text-muted, #526B7B)',
                borderBottom: activeTab === 'cookies' ? '3px solid var(--color-brand-gold, #BDA77E)' : '3px solid transparent',
                transition: 'all 0.15s ease',
                maxWidth: '100%',
                textAlign: 'left',
              }}
            >
              <Cookie size={18} style={{ flexShrink: 0 }} color={activeTab === 'cookies' ? 'var(--color-brand-gold, #BDA77E)' : 'currentColor'} />
              Cookie 政策 (Cookie Policy)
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
            className="ctk-glass-surface ctk-legal-prose"
            style={{
              borderRadius: 'var(--radius-glass-lg, 26px)',
              padding: '10px',
            }}
          >
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 'var(--radius-glass-md, 20px)',
                padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 36px)',
                border: '1px solid rgba(143, 169, 184, 0.18)',
                fontSize: '15px',
                lineHeight: 1.8,
                color: 'var(--color-brand-charcoal, #2C3E50)',
              }}
            >
              {activeTab === 'privacy' && <PrivacyPolicyContent />}
              {activeTab === 'security' && <SecurityCenterContent />}
              {activeTab === 'cookies' && <CookiePolicyContent />}
              {activeTab === 'terms' && <TermsOfServiceContent />}
              {activeTab === 'ethics' && <AIEthicsContent />}
              {activeTab === 'faq' && <PlatformFaqContent />}
            </div>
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
          知趣（知趣 ZHIQ）僅於提供教學、評量與帳號安全管理之必要範圍內蒐集資料。以下為實際資料庫與瀏覽器儲存清冊：
        </p>
        <div className="ctk-legal-table-wrap">
          <table className="ctk-legal-table" style={{ minWidth: '520px' }}>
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
              帳號註冊驗證碼、忘記密碼重設與教師申請通知透過 知趣 ZHIQ 郵件服務與 Google Apps Script（寄件帳號 <code>codetoknow.notification@gmail.com</code>）寄送，僅傳遞必要收件信箱與通知內容。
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
          受理說明：為確保帳號身分核對與稽核安全，本平台目前尚未開放前端一鍵自動永久刪除帳號；如需提出正式個資調閱或帳號刪除申請，請透過唯一官方指定信箱 <a href="mailto:codetoknow.notification@gmail.com" style={{ color: '#1E293B', fontWeight: 600 }}>codetoknow.notification@gmail.com</a> 聯繫平台管理團隊。
        </p>
      </div>

      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', fontSize: '13px', color: '#64748B' }}>
        官方指定聯絡與通知信箱：<a href="mailto:codetoknow.notification@gmail.com" style={{ textDecoration: 'underline', color: '#334155' }}><code>codetoknow.notification@gmail.com</code></a>｜詳細書面政策請參閱 <code>docs/legal/PRIVACY_POLICY.md</code>。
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
          知趣（知趣 ZHIQ）資訊安全防護架構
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
          <a href="mailto:codetoknow.notification@gmail.com" style={{ color: '#78350F', fontWeight: 700, textDecoration: 'underline' }}>
            codetoknow.notification@gmail.com
          </a>{' '}
          通報，我們將優先進行風險評估與修補。
        </div>
      </div>
    </div>
  );
};

/* --- TAB 3: STANDALONE COOKIE POLICY & FIRST-PARTY CONSENT CENTER --- */
const CookiePolicyContent: React.FC = () => {
  const [record, setRecord] = useState<CookieConsentRecord | null>(() => getCookieConsentRecord());
  const [analytics, setAnalytics] = useState<boolean>(() => record?.analytics ?? false);
  const [preferences, setPreferences] = useState<boolean>(() => record?.preferences ?? false);
  const [learningInsights, setLearningInsights] = useState<boolean>(() => record?.learningInsights ?? false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const syncState = (next: CookieConsentRecord) => {
    setRecord(next);
    setAnalytics(next.analytics);
    setPreferences(next.preferences);
    setLearningInsights(next.learningInsights);
  };

  const handleSaveCustom = () => {
    const next = saveGranularCookieConsent({ analytics, preferences, learningInsights, withdrawn: false });
    syncState(next);
    setStatusMessage('已儲存您的四類第一方 Cookie 偏好設定。');
  };

  const handleWithdrawAll = () => {
    const next = saveGranularCookieConsent({
      analytics: false,
      preferences: false,
      learningInsights: false,
      withdrawn: true,
    });
    syncState(next);
    setStatusMessage('已撤回所有非必要 Cookie 與第一方分析同意；必要性 Session 與 CSRF 防護不受影響。');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1E293B', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Cookie size={22} color="#7C663D" />
          知趣（知趣 ZHIQ）Cookie 政策與第一方同意管理
        </h2>
        <p style={{ margin: 0, color: '#475569' }}>
          本政策依據 知趣 ZHIQ 實際系統架構撰寫，清楚說明本平台如何以第一方技術運作必要性 Cookie、可選分析統計與本機儲存機制，並保障您的選擇權與撤回同意權利。
        </p>
      </div>

      {/* 1. 定義與運作原理 */}
      <div>
        <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', marginBottom: '8px' }}>
          一、Cookie 定義與運作原理
        </h3>
        <p style={{ margin: 0 }}>
          Cookie 是網站在您瀏覽網頁時，透過瀏覽器儲存於您裝置中的小型純文字識別檔案。當您再次向同一網域發送請求時，瀏覽器會依安全屬性自動附帶對應 Cookie，讓伺服器辨識登入階段、防護跨站偽造攻擊或記住您的偏好設定。依生命週期可分為「工作階段 Cookie（Session Cookie，關閉瀏覽器後清除）」與「持續性 Cookie（Persistent Cookie，於設定到期日前保留）」；依來源可分為「第一方 Cookie（由本平台網域直接設定）」與「第三方 Cookie（由外部網域設定）」。
        </p>
      </div>

      {/* 2-4. 分類與第三方實況 */}
      <div>
        <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', marginBottom: '10px' }}>
          二、知趣 ZHIQ 四類第一方技術分類與未使用聲明
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
          <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }}>
            <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>1. CTK Essential（必要性／功能與安全）</div>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              維持帳號登入（<code>code_to_know_session</code>）、CSRF 防護（<code>XSRF-TOKEN</code>）與 Cookie 同意版本紀錄（<code>ctk_cookie_consent_v1</code>）。屬網站安全與基本運作必要項目，<strong>不可關閉</strong>，亦不會因拒絕分析項目而失效。
            </p>
          </div>
          <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
            <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>2. CTK Analytics（第一方網站分析）</div>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              僅於您明確同意後啟用，用於統計頁面瀏覽次數、功能操作成敗、音訊播放成功率與系統錯誤趨勢（經去識別化後送至自有後端資料庫）。<strong>預設關閉，可隨時拒絕或撤回</strong>。
            </p>
          </div>
          <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
            <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>3. CTK Preference（個人化介面偏好）</div>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              記憶靜態展示角色切換與介面檢視輔助偏好。<strong>需經同意後寫入，可隨時拒絕</strong>。
            </p>
          </div>
          <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
            <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>4. CTK Learning Insights（學習功能趨勢）</div>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
              統計教材模組與學習功能整體使用趨勢，協助改善教學設計；絕不透過 Cookie 儲存密碼、驗證碼或完整測驗作答內容。<strong>可隨時拒絕</strong>。
            </p>
          </div>
        </div>
        <div style={{ marginTop: '12px', padding: '12px 14px', borderRadius: '8px', backgroundColor: '#FAF7F0', border: '1px solid rgba(189, 167, 126, 0.45)', fontSize: '13.5px', color: '#475569' }}>
          <strong>廣告 Cookie 與第三方追蹤器（明確標示「未使用」）：</strong>
          本平台<strong>未使用</strong>任何廣告追蹤 Cookie、再行銷（Retargeting）像素、Google Analytics 或 Meta Pixel。外部基礎設施僅包含 Render（網站託管）、Supabase PostgreSQL（資料庫）與 Google Apps Script（<code>codetoknow.notification@gmail.com</code> 系統通知寄信），上述基礎設施不會植入廣告追蹤 Cookie。
        </div>
      </div>

      {/* 5. CTK 第一方完整清單 */}
      <div>
        <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', marginBottom: '10px' }}>
          三、CTK 第一方 Cookie 與類似儲存技術完整清單
        </h3>
        <div className="ctk-legal-table-wrap">
          <table className="ctk-legal-table" style={{ minWidth: '760px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#1E293B' }}>
                <th style={{ padding: '10px 12px' }}>名稱</th>
                <th style={{ padding: '10px 12px' }}>分類／型態</th>
                <th style={{ padding: '10px 12px' }}>第一方／網域</th>
                <th style={{ padding: '10px 12px' }}>用途</th>
                <th style={{ padding: '10px 12px' }}>保存期限</th>
                <th style={{ padding: '10px 12px' }}>安全屬性</th>
                <th style={{ padding: '10px 12px' }}>可否拒絕</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 12px' }}><code>code_to_know_session</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Essential / Persistent HTTP Cookie</td>
                <td style={{ padding: '10px 12px' }}>第一方（目前網站／API 網域）</td>
                <td style={{ padding: '10px 12px' }}>維持登入 Session 驗證</td>
                <td style={{ padding: '10px 12px' }}>7 天（剩餘不足 50% 時自動續期）</td>
                <td style={{ padding: '10px 12px' }}><code>HttpOnly: true</code>；正式環境 <code>Secure: true</code>；<code>SameSite: Lax/None</code></td>
                <td style={{ padding: '10px 12px' }}>不可（必要）</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 12px' }}><code>XSRF-TOKEN</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Essential / Session HTTP Cookie</td>
                <td style={{ padding: '10px 12px' }}>第一方（目前網站／API 網域）</td>
                <td style={{ padding: '10px 12px' }}>CSRF 跨站請求偽造防護</td>
                <td style={{ padding: '10px 12px' }}>瀏覽器工作階段結束</td>
                <td style={{ padding: '10px 12px' }}><code>HttpOnly: false</code>（供前端讀取放入標頭）；正式環境 <code>Secure: true</code></td>
                <td style={{ padding: '10px 12px' }}>不可（必要）</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 12px' }}><code>ctk_cookie_consent_v1</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Essential / LocalStorage</td>
                <td style={{ padding: '10px 12px' }}>第一方（本機瀏覽器同源）</td>
                <td style={{ padding: '10px 12px' }}>儲存四類同意設定與政策版本</td>
                <td style={{ padding: '10px 12px' }}>持續保存至手動清除或撤回</td>
                <td style={{ padding: '10px 12px' }}>僅存本機，不隨跨站請求傳送</td>
                <td style={{ padding: '10px 12px' }}>不可（記錄選擇）</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 12px' }}><code>ctk_intended_route</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Essential / SessionStorage</td>
                <td style={{ padding: '10px 12px' }}>第一方（本機瀏覽器分頁）</td>
                <td style={{ padding: '10px 12px' }}>登入前目標路由導回</td>
                <td style={{ padding: '10px 12px' }}>關閉分頁即清除</td>
                <td style={{ padding: '10px 12px' }}>僅存本機分頁</td>
                <td style={{ padding: '10px 12px' }}>不可（基本導覽）</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px 12px' }}><code>ctk_demo_user</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Preference / LocalStorage</td>
                <td style={{ padding: '10px 12px' }}>第一方（本機瀏覽器同源）</td>
                <td style={{ padding: '10px 12px' }}>展示模式身分切換記憶</td>
                <td style={{ padding: '10px 12px' }}>至清除或關閉偏好同意</td>
                <td style={{ padding: '10px 12px' }}>僅存本機</td>
                <td style={{ padding: '10px 12px' }}><strong>可拒絕</strong></td>
              </tr>
              <tr>
                <td style={{ padding: '10px 12px' }}><code>ctk_analytics_client_id</code></td>
                <td style={{ padding: '10px 12px' }}>CTK Analytics / LocalStorage</td>
                <td style={{ padding: '10px 12px' }}>第一方（本機瀏覽器同源）</td>
                <td style={{ padding: '10px 12px' }}>經同意後產生去識別化統計代碼（後端 SHA-256 雜湊）</td>
                <td style={{ padding: '10px 12px' }}>最長 90 天；撤回同意即移除</td>
                <td style={{ padding: '10px 12px' }}>僅存本機，不含個資</td>
                <td style={{ padding: '10px 12px' }}><strong>可拒絕／撤回</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: '13.5px', color: '#475569' }}>
          <strong>類似 Cookie 的技術說明：</strong>本平台使用瀏覽器 <code>localStorage</code> 與 <code>sessionStorage</code> 進行同源偏好與學習暫存；<strong>未使用</strong>追蹤像素（Pixel）、Web Beacon 或瀏覽器指紋識別（Browser Fingerprinting）。
        </p>
      </div>

      {/* 6-8. IP/伺服器日誌、TLS 與瀏覽器管理 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
        <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B', marginTop: 0, marginBottom: '8px' }}>
            四、IP 位址與伺服器日誌（與 Cookie 分開說明）
          </h3>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
            IP 位址與 HTTP 存取日誌<strong>不屬於 Cookie</strong>。當您的裝置連線至本平台 API 時，伺服器與反向代理會依連線協定暫時處理來源 IP，用於 Rate Limiting 防暴力嘗試、CSRF 異常偵測與資安稽核日誌。第一方分析事件資料表則不會儲存明文 IP 位址。
          </p>
        </div>
        <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B', marginTop: 0, marginBottom: '8px' }}>
            五、HTTPS、TLS 與傳輸安全
          </h3>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
            線上正式與 Staging 服務透過 HTTPS / TLS 協定加密傳輸瀏覽器與伺服器間之 Cookie 與請求資料，具體加密套件與金鑰長度依雲端代管平台（Render）與瀏覽器實際協商之 TLS 憑證為準；本平台亦設定 CORS 白名單與安全標頭降低中間人與跨站風險。
          </p>
        </div>
        <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1E293B', marginTop: 0, marginBottom: '8px' }}>
            六、瀏覽器 Cookie 管理方式
          </h3>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
            您可於 Chrome、Edge、Safari 或 Firefox 的「隱私權與安全性」設定中檢視、封鎖或清除 Cookie 與網站資料。請注意：若於瀏覽器層級強制封鎖必要性 Cookie（<code>code_to_know_session</code>、<code>XSRF-TOKEN</code>），將導致無法維持登入狀態或送出受 CSRF 保護的表單。
          </p>
        </div>
      </div>

      {/* 9-10. 偏好設定與撤回同意 */}
      <div style={{ padding: '20px', borderRadius: '12px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }}>
        <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1E293B', marginTop: 0, marginBottom: '8px' }}>
          七、Cookie 偏好設定、撤回同意與政策更新紀錄
        </h3>
        <p style={{ marginTop: 0, marginBottom: '12px', fontSize: '13.5px', color: '#475569' }}>
          目前政策版本：<code>{COOKIE_CONSENT_POLICY_VERSION}</code>（v1.0 2026-11-13 初版 → v2.0 2026-12-15 建立獨立 Cookie 政策、四類第一方分析分類與撤回機制）。
          {record?.decidedAt ? `｜最近一次設定時間：${new Date(record.decidedAt).toLocaleString('zh-TW')}` : ''}
          {record?.withdrawn ? '｜目前狀態：已撤回所有非必要同意' : ''}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px', fontSize: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
            <span><strong>CTK Essential</strong>（登入 Session、CSRF 防護、同意版本紀錄）</span>
            <span style={{ color: '#0F766E', fontWeight: 700 }}>必要・永遠啟用</span>
          </div>
          <label style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}>
            <span><strong>CTK Analytics</strong>（頁面瀏覽、音訊載入與系統錯誤統計）</span>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}>
            <span><strong>CTK Preference</strong>（介面顯示與展示模式偏好）</span>
            <input type="checkbox" checked={preferences} onChange={(e) => setPreferences(e.target.checked)} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}>
            <span><strong>CTK Learning Insights</strong>（學習功能整體使用趨勢）</span>
            <input type="checkbox" checked={learningInsights} onChange={(e) => setLearningInsights(e.target.checked)} />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={handleSaveCustom}
            style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', backgroundColor: '#1E293B', color: '#FFFFFF', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            儲存四類偏好設定
          </button>
          <button
            type="button"
            onClick={handleWithdrawAll}
            style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #DC2626', backgroundColor: '#FEF2F2', color: '#B91C1C', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            撤回所有非必要同意
          </button>
          <button
            type="button"
            onClick={() => openCookieSettingsBanner()}
            style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid rgba(189, 167, 126, 0.7)', backgroundColor: 'rgba(189, 167, 126, 0.14)', color: '#7C663D', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            開啟浮動 Cookie 設定橫幅
          </button>
        </div>

        {statusMessage && (
          <p style={{ margin: '10px 0 0', fontSize: '13px', color: '#0F766E', fontWeight: 600 }}>
            {statusMessage}
          </p>
        )}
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
          歡迎使用知趣（知趣 ZHIQ）。本服務條款為您與本平台間之正式規範。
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
          本平台引用之各類國家檢定試題（如通用學科技術士學術科題目），其版權與出處屬相關政府主管機關所有。本平台本於教學推廣與輔導之合理使用原則進行學習化編排，非屬商業轉售商品。使用者自撰之實作程式碼，著作權仍歸使用者本人所有。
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
        官方指定聯絡信箱：<a href="mailto:codetoknow.notification@gmail.com" style={{ textDecoration: 'underline', color: '#334155' }}><code>codetoknow.notification@gmail.com</code></a>｜詳細完整條款請參閱 <code>docs/legal/TERMS_OF_SERVICE.md</code>。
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
          「問題有去處，學習更知趣。」—— 真正的軟體工程能力來自深入的理解與反覆除錯實踐，而非複製貼上 AI 生成的現成代碼。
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
    q: 'Q1. 知趣 ZHIQ 目前支援哪些檢定題庫與術科教材？',
    a: '目前完整收錄勞動部勞動力發展署 通用學科題庫學科官方題庫（代號 173003A17，工作項目 01~04 全量 605 題單選題）、共同科目 90006~90011（共 519 題），以及術科 173003B12 題組一至題組五（104301~104305）原題說明、標準教學範例、題庫圖檔／語音解析等官方學習資產。',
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
    a: '若於註冊驗證、教師申請通知或重設密碼時未收到由官方指定信箱 codetoknow.notification@gmail.com 寄出的信件，請先檢查垃圾信件匣；有任何帳戶、建議或平台問題，歡迎透過頁尾「意見回饋」或來信至 codetoknow.notification@gmail.com 與我們聯繫。',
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
