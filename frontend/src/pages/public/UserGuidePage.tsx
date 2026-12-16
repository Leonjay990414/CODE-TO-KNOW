import React, { useEffect, useRef, useState } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  useIsCoarsePointer,
  usePrefersReducedMotion,
} from '../../utils/motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  ClipboardCheck,
  Compass,
  FileCheck2,
  FileText,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LineChart,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Target,
  UserCheck,
  Volume2,
  Wrench,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { TimelineDraw } from '../../components/motion';
import { useNavigation } from '../../context/NavigationContext';
import { useAuth } from '../../context/AuthContext';

interface UserGuidePageProps {
  onOpenTeacherApply?: () => void;
}

interface GuideTocItem {
  id: string;
  num: string;
  title: string;
  shortTitle: string;
}

const GUIDE_TOC: GuideTocItem[] = [
  { id: 'guide-01', num: '01', title: '平台介紹', shortTitle: '01 平台介紹' },
  { id: 'guide-02', num: '02', title: '新手開始', shortTitle: '02 新手開始' },
  { id: 'guide-03', num: '03', title: '教材中心', shortTitle: '03 教材中心' },
  { id: 'guide-04', num: '04', title: '學科題庫', shortTitle: '04 學科題庫' },
  { id: 'guide-05', num: '05', title: '術科實作', shortTitle: '05 術科實作' },
  { id: 'guide-06', num: '06', title: '程式查核', shortTitle: '06 程式查核' },
  { id: 'guide-07', num: '07', title: 'AI 教練', shortTitle: '07 AI 教練' },
  { id: 'guide-08', num: '08', title: '遊戲中心', shortTitle: '08 遊戲中心' },
  { id: 'guide-09', num: '09', title: '學習進度', shortTitle: '09 學習進度' },
  { id: 'guide-10', num: '10', title: '教師與管理員', shortTitle: '10 教師與管理' },
];

const PRACTICAL_GROUPS = [
  { id: 1, code: '17300-104301', name: '校園社團介紹網', focus: '頁首橫幅、左側選單、iframe 子頁切換與社團介紹排版' },
  { id: 2, code: '17300-104302', name: '運動廣場連結網', focus: '橫向導覽與賽程／運動介紹表格及多欄結構實作' },
  { id: 3, code: '17300-104303', name: '國家公園介紹網', focus: '地圖熱區／選單導向與園區圖文影音配置規則' },
  { id: 4, code: '17300-104304', name: '網路行銷購物網', focus: '商品型錄表格、音訊背景規範與訂單表單互動結構' },
  { id: 5, code: '17300-104305', name: '書曼的旅遊相簿', focus: '相簿縮圖切換、CSS 版面寬度限制與字型色彩規範' },
];

const GAME_CARDS = [
  {
    name: 'Code Puzzle｜程式積木拼圖',
    hash: '#games/code-puzzle',
    objective: '依題意排列 HTML/CSS/邏輯積木順序，建立無語法負擔的程式架構思維（對應平台離線與多關卡積木訓練概念）。',
    controls: '滑鼠拖曳／點擊積木方塊至作答區，完成順序後按「提交檢查」。',
    scoring: '依答對關卡基礎分 × 連續過關倍率計算，使用提示會扣除該題部分分數。',
    stars: '1 星達標完成核心結構；2 星維持少提示通關；3 星高正確率與快速通關。',
  },
  {
    name: 'CSS Designer｜樣式切版調校師',
    hash: '#games/css-designer',
    objective: '調整 Flexbox 對齊、間距與色碼屬性，使即時預覽面板吻合題目設計規格。',
    controls: '點選 CSS 屬性控制項或填入數值，觀察右側即時對照框變化。',
    scoring: '完成度達標給基礎分，多餘重試次數或過長耗時會減少時間加分。',
    stars: '1 星版型主軸一致；2 星尺寸誤差內通過；3 星零提示快速吻合目標。',
  },
  {
    name: 'Bug Hunter｜程式碼除錯獵人',
    hash: '#games/bug-hunter',
    objective: '限時找出 HTML 標籤未閉合、CSS 拼寫錯誤或屬性遺漏等常見術科失分點。',
    controls: '點擊程式碼片段中的問題行並選擇正確修正方式。',
    scoring: '依命中率＋剩餘時間計算積分；誤判與提示會影響加分係數。',
    stars: '依準確率與倒數結束前修正數量核給 1～3 星。',
  },
  {
    name: 'Quiz Rush｜知識極速挑戰',
    hash: '#games/quiz-rush',
    objective: '於倒數計時內連續作答 17300 網頁設計學科觀念題，鍛鍊反應速度與直覺。',
    controls: '鍵盤 1–4 快捷鍵或點擊選項卡作答，答錯題可延伸回題庫查看解析。',
    scoring: '基礎答對分 × 連擊倍數（Combo），連勝越高單題倍率越高。',
    stars: '依目標題數與連擊紀錄結算 1～3 星熟練評價。',
  },
  {
    name: 'Web Builder｜網頁組裝工廠',
    hash: '#games/web-builder',
    objective: '在視覺設計圖指引下，依序選用正確語意標籤組裝完整網頁區塊骨架。',
    controls: '依區段需求選取對應區塊元件並驗證層級。',
    scoring: '正確組裝節點數與一次性通過率計分，錯誤重排將扣減獎勵倍率。',
    stars: '依構造正確性與完成速度頒發 1～3 星。',
  },
];

export const UserGuidePage: React.FC<UserGuidePageProps> = ({ onOpenTeacherApply }) => {
  const { navigate } = useNavigation();
  const { user, openAuth } = useAuth();
  const [activeSection, setActiveSection] = useState<string>('guide-01');
  const [previewGroupIndex, setPreviewGroupIndex] = useState<number>(0);
  const [previewPracticalMode, setPreviewPracticalMode] = useState<'lesson' | 'practice' | 'challenge' | 'check'>('lesson');
  const heroRef = useRef<HTMLElement | null>(null);
  const parallaxBgRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isCoarse = useIsCoarsePointer();

  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    if (reducedMotion) {
      heroEl
        .querySelectorAll<HTMLElement>('[data-guide-badge], [data-guide-mask-line], [data-guide-desc], [data-guide-cta]')
        .forEach((node) => {
          node.style.opacity = '1';
          node.style.transform = 'none';
        });
      return;
    }

    ensureGsapRegistered();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.fromTo(
        '[data-guide-badge]',
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' }
      )
        .fromTo(
          '[data-guide-mask-line]',
          { yPercent: 110, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.72, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' },
          '-=0.22'
        )
        .fromTo(
          '[data-guide-desc]',
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.68, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.38'
        )
        .fromTo(
          '[data-guide-cta]',
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.54, stagger: 0.09, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.36'
        );

      if (parallaxBgRef.current && !isCoarse) {
        gsap.to(parallaxBgRef.current, {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.5,
          },
        });
      }
    }, heroRef);

    return () => ctx.revert();
  }, [reducedMotion, isCoarse]);

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const selectedGroup = PRACTICAL_GROUPS[previewGroupIndex];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1 }}>
        {/* Hero Banner */}
        <section
          ref={heroRef}
          data-testid="guide-hero-editorial"
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #F5F2EA 0%, #ECE8DD 55%, #E4EBEF 100%)',
            borderBottom: '1px solid var(--border-subtle)',
            padding: 'clamp(28px, 4vw, 52px) 0',
          }}
        >
          {/* Low-amplitude Decorative Parallax Layer */}
          <div
            ref={parallaxBgRef}
            aria-hidden="true"
            className="ctk-guide-hero-parallax"
          >
            <span className="ctk-guide-hero-watermark">GUIDE</span>
            <span className="ctk-guide-hero-ring" />
          </div>

          <div className="container-workspace" style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ maxWidth: '880px' }}>
              <div
                data-guide-badge=""
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '14px' }}
              >
                <span className="badge badge-gold">
                  <HelpCircle size={13} color="#7C663D" />
                  <span>USER GUIDE // 使用指南</span>
                </span>
                <span className="badge badge-neutral">碼上學｜CODE TO KNOW 官方學習導覽</span>
              </div>

              <h1 className="guide-hero-h1">
                <span className="ctk-guide-mask-clip">
                  <span data-guide-mask-line="" className="guide-hero-lead ctk-guide-mask-line">
                    使用指南
                  </span>
                </span>
                <span className="ctk-guide-mask-clip">
                  <span data-guide-mask-line="" className="guide-hero-sub ctk-guide-mask-line">
                    如何開始在 <span className="guide-nowrap">CODE TO KNOW</span>{' '}
                    <span className="guide-nowrap">有效學習</span>
                  </span>
                </span>
              </h1>

              <p
                data-guide-desc=""
                style={{
                  fontSize: '16px',
                  lineHeight: 1.75,
                  color: 'var(--text-secondary)',
                  marginBottom: '22px',
                  maxWidth: '760px',
                }}
              >
                無論你是第一次準備勞動部「網頁設計丙級（17300）」檢定的學習者，或是帶領班級備考的授課教師，這份指南完整說明平台各模組的實際位置、操作順序、功能邊界與帳號權益差異，讓你零摸索直接進入正確學習軌道。
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                <button
                  type="button"
                  data-guide-cta=""
                  className="btn btn-primary ctk-guide-cta-btn"
                  onClick={() => (user ? navigate('#resources') : openAuth('register'))}
                >
                  <span>{user ? '立即前往數位教材中心' : '免費註冊並開始學習'}</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  data-guide-cta=""
                  className="btn btn-outline ctk-guide-cta-btn"
                  onClick={() => navigate('#certifications')}
                >
                  <Award size={16} color="var(--color-brand-gold-text)" />
                  <span>瀏覽證照學習中心</span>
                </button>
                <button
                  type="button"
                  data-guide-cta=""
                  className="btn btn-ghost ctk-guide-cta-btn"
                  onClick={() => scrollToSection('guide-05')}
                >
                  <Compass size={16} />
                  <span>直接看五大術科題組教學</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Quick-Jump Strip */}
        <div className="guide-toc-mobile-wrapper">
          <div className="container-workspace">
            <div className="guide-toc-mobile" aria-label="使用指南章節快速跳轉">
              {GUIDE_TOC.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '999px',
                      border: isActive ? '1px solid var(--color-brand-gold)' : '1px solid var(--border-subtle)',
                      backgroundColor: isActive ? '#EFECE3' : '#FFFFFF',
                      color: isActive ? 'var(--color-brand-charcoal)' : 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: isActive ? 700 : 500,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {item.shortTitle}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Content Grid: Sticky TOC + 10 Guide Chapters */}
        <section style={{ padding: 'clamp(24px, 3.5vw, 48px) 0 72px 0' }}>
          <div className="container-workspace">
            <div className="guide-layout-grid">
              {/* Desktop Sticky TOC Sidebar */}
              <aside className="guide-toc-desktop" aria-label="使用指南目錄">
                <div
                  className="card ctk-glass-panel"
                  style={{
                    position: 'sticky',
                    top: '92px',
                    padding: '18px',
                    borderRadius: 'var(--radius-glass-md, 20px)',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', letterSpacing: '0.06em', marginBottom: '12px' }}>
                    GUIDE CHAPTERS // 章節導覽
                  </div>
                  <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {GUIDE_TOC.map((item) => {
                      const isActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => scrollToSection(item.id)}
                          style={{
                            textAlign: 'left',
                            padding: '9px 12px',
                            borderRadius: '8px',
                            border: 'none',
                            borderLeft: isActive ? '3px solid var(--color-brand-gold)' : '3px solid transparent',
                            backgroundColor: isActive ? '#F5F2EA' : 'transparent',
                            color: isActive ? 'var(--color-brand-charcoal)' : 'var(--text-secondary)',
                            fontWeight: isActive ? 700 : 500,
                            fontSize: '13px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                          }}
                        >
                          <span style={{ color: 'var(--color-brand-gold-text)', fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 700 }}>
                            {item.num}
                          </span>
                          <span>{item.title}</span>
                        </button>
                      );
                    })}
                  </nav>

                  <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      目前身分：{user ? `${user.displayName || user.email}（${user.roles.join(' / ')}）` : '訪客預覽模式'}
                    </div>
                    {!user && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%', justifyContent: 'center' }}
                        onClick={() => openAuth('login')}
                      >
                        登入開啟完整同步
                      </button>
                    )}
                  </div>
                </div>
              </aside>

              {/* Main Chapters Column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', width: '100%', minWidth: 0, maxWidth: '100%' }}>
                {/* 01 平台介紹 */}
                <article id="guide-01" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">01</span>
                    <div>
                      <div className="guide-section-kicker">PLATFORM OVERVIEW</div>
                      <h2 className="guide-section-title">平台介紹：碼上學 CODE TO KNOW</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    <strong>碼上學（CODE TO KNOW）</strong>結合「知識教材、官方題庫訓練、術科多檔案沙盒實作、AI 鷹架引導與教師班級管理」，以勞動部「網頁設計丙級（17300）」為核心示範領域，強調 <em>AI 應協助獨立思考，而非取代思考</em>。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">適合誰使用</h3>
                      <ul className="guide-ul">
                        <li><strong>自學與在校學生</strong>：從零建立 HTML/CSS 概念、演練學科 173003＋共用／共同科目並累積錯題複習。</li>
                        <li><strong>技術士檢定備考者</strong>：依照五大官方術科題組逐步驟拆解，直接對照檢核清單確認考場失分點。</li>
                        <li><strong>認證教師與培訓機構</strong>：管理教學班級、追蹤學員模考落點與指派術科／學科任務。</li>
                      </ul>
                    </div>

                    <div className="guide-info-box" style={{ backgroundColor: '#F8FAFC' }}>
                      <h3 className="guide-sub-h3">推薦全流程（5 步掌握檢定）</h3>
                      <ol className="guide-ol">
                        <li>先到 <strong>教材中心</strong> 確認學科 PDF／有聲檔與術科題組規格。</li>
                        <li>到 <strong>學科題庫</strong> 逐章練習與閱讀解析，標記常錯題。</li>
                        <li>到 <strong>術科實作與程式查核</strong> 依步驟撰寫 104301～104305 題組並執行初檢。</li>
                        <li>使用 <strong>AI 教練</strong> 或 <strong>遊戲中心</strong> 補強卡關觀念與除錯直覺。</li>
                        <li>透過 <strong>全真模考</strong>（80 題／100 分鐘）與 <strong>學習進度</strong> 檢視應試準備度。</li>
                      </ol>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#certifications')}>
                      <span>前往證照中心</span>
                      <ArrowRight size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources')}>
                      <span>開啟數位教材中心</span>
                    </button>
                  </div>
                </article>

                {/* 02 新手開始 */}
                <article id="guide-02" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">02</span>
                    <div>
                      <div className="guide-section-kicker">GETTING STARTED</div>
                      <h2 className="guide-section-title">新手開始：註冊帳號與訪客 vs 登入差異</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    不登入也能體驗多數公開教材、部分題庫與互動遊戲；但若要讓錯題本、PDF 標註、術科工作區進度與學習歷程能跨裝置保留，建議先註冊並登入正式帳號。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-compare-card" style={{ borderColor: '#D9D2C4' }}>
                      <div className="guide-compare-title">
                        <BookOpen size={16} color="#526B7B" />
                        <span>訪客模式（未登入）</span>
                      </div>
                      <ul className="guide-ul">
                        <li>可自由瀏覽首頁、使用指南、教材中心公開預覽與證照介紹。</li>
                        <li>可試玩遊戲中心 5 款遊戲與基礎單頁程式沙盒。</li>
                        <li>練習與標註僅暫存於目前瀏覽器，清除快取或換電腦會遺失。</li>
                        <li>無法進入「術科互動學習中心（#student/practical）」、「學習進度（#progress）」與「教師／管理員控制台」。</li>
                      </ul>
                    </div>

                    <div className="guide-compare-card" style={{ borderColor: '#BDA77E', backgroundColor: '#FDFBF7' }}>
                      <div className="guide-compare-title">
                        <UserCheck size={16} color="#7C663D" />
                        <span>登入學員帳號（PostgreSQL 雲端持久化）</span>
                      </div>
                      <ul className="guide-ul">
                        <li>錯題本、模擬考成績、個人書籤與 PDF 筆記／畫筆標註永久存回資料庫。</li>
                        <li>解鎖術科五大題組獨立進度、步驟儲存副本與自我檢核勾選清單。</li>
                        <li>AI 教學教練對話歷程（<code>AIChatSession</code>）會完整保存於帳號中。</li>
                        <li>若為經審核通過之「認證教師」，同時開放教師班級管理控制台。</li>
                      </ul>
                    </div>
                  </div>

                  {/* UI Schematic: First day order */}
                  <div className="guide-ui-preview">
                    <div className="guide-ui-preview-bar" style={{ marginBottom: '12px' }}>
                      <span>新手學習步驟路線｜第一天建議點擊路徑</span>
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>實際功能導航</span>
                    </div>
                    <TimelineDraw
                      items={[
                        {
                          step: 'STEP 01',
                          title: '註冊 / 登入學員帳號',
                          summary: '右上角點「免費開始學習」建立學員帳號，開啟雲端錯題與進度同步。',
                        },
                        {
                          step: 'STEP 02',
                          title: '開啟數位教材中心',
                          summary: '選 17300 網頁設計丙級檢視官方學科 PDF、有聲題庫與五大題組資源。',
                        },
                        {
                          step: 'STEP 03',
                          title: '練一章學科並檢視解析',
                          summary: '先練習 20 題學科並檢查 6 段式深度教學解析，標記常錯題。',
                        },
                        {
                          step: 'STEP 04',
                          title: '試跑術科題組一（104301）',
                          summary: '進入 104301 校園社團網體驗版本步驟、即時預覽與評分檢核。',
                        },
                      ]}
                    />
                  </div>

                  <div className="guide-actions-row">
                    {!user ? (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth('register')}>
                          <span>免費註冊學員帳號</span>
                          <ArrowRight size={14} />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openAuth('login')}>
                          <span>已有帳號？立即登入</span>
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#student')}>
                        <span>進入我的學生中心</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </article>

                {/* 03 教材中心 */}
                <article id="guide-03" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">03</span>
                    <div>
                      <div className="guide-section-kicker">DIGITAL RESOURCE HUB</div>
                      <h2 className="guide-section-title">教材中心：學科 PDF、有聲題庫與術科素材包</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    教材中心（<code>#resources</code>）整合了學科資源與術科五大題組數位教材。你不需在電腦裡零散翻找資料，直接在瀏覽器即可閱覽原試題 PDF、聆聽 MP3 朗讀並留下重點畫筆標註。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <FileText size={16} color="#526B7B" />
                        <span>學科資源（#resources/theory）</span>
                      </h3>
                      <ul className="guide-ul">
                        <li><strong>173003 專業學科</strong>（605 題官方 PDF ＋ 有聲題庫分段 MP3）。</li>
                        <li><strong>90011 資訊相關職類共用科目</strong>與 <strong>90006–90009 共同科目</strong>（共 519 題 PDF 與音訊支援）。</li>
                        <li><strong>連續滾輪 PDF 閱讀器</strong>：支援滑鼠滾輪從第一頁滑至最後一頁，也可隨時切換頁碼跳轉、雙擊／縮放與使用畫筆、螢光筆、便利貼標註（登入後自動存回雲端）。</li>
                      </ul>
                    </div>

                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <Volume2 size={16} color="#7C663D" />
                        <span>術科資源與檢核（#resources/practical/1）</span>
                      </h3>
                      <ul className="guide-ul">
                        <li>收錄 104301～104305 官方完整圖檔、文字稿、音樂檔與規範說明。</li>
                        <li>單一步驟圖文導讀 + 版型區域標示圖放大預覽。</li>
                        <li>每個題組配有獨立「考場必評點自我檢核清單」，可即時勾選確認完成項目。</li>
                      </ul>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#resources')}>
                      <span>開啟數位教材中心總覽</span>
                      <ArrowRight size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources/theory')}>
                      <span>學科 PDF 與有聲中心</span>
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources/practical/1')}>
                      <span>術科素材中心 (題組一)</span>
                    </button>
                  </div>
                </article>

                {/* 04 學科題庫 */}
                <article id="guide-04" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">04</span>
                    <div>
                      <div className="guide-section-kicker">THEORY BANK &amp; MOCK EXAM</div>
                      <h2 className="guide-section-title">學科題庫：章節練習、深度解析、錯題本與全真模考</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    學科訓練分為日常「章節練習（<code>#theory</code>）」與檢定前驗收「全真模擬考（<code>#mock-exam</code>）」。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">核心練習功能</h3>
                      <ul className="guide-ul">
                        <li><strong>章節篩選作答</strong>：依工作項目分類練習，答題即時顯示回饋。</li>
                        <li><strong>錯題本與個人筆記</strong>：答錯題自動記錄於錯題區，可搭配個人解題備忘錄重複複習。</li>
                        <li><strong>原試題 PDF 與語音朗讀</strong>：右側可對照官方 PDF 原始題號與朗讀播放器。</li>
                        <li><strong>全真模擬考（80 題／100 分鐘）</strong>：比照勞動部正式檢定配分與倒數計時，交卷後產出診斷報表。</li>
                      </ul>
                    </div>

                    <div className="guide-honest-box">
                      <div className="guide-honest-title">
                        <ShieldAlert size={16} color="#8A5A19" />
                        <span>目前解析覆蓋範圍說明（誠實標註）</span>
                      </div>
                      <ul className="guide-ul" style={{ marginBottom: 0 }}>
                        <li><strong>605 題專業學科（173003）</strong>：已完成逐題 6 段式深度教學解析（觀念核心、正解依據、錯誤選項辨析、實務連結、延伸補充、記憶關鍵）。</li>
                        <li><strong>519 題共同／共用科目（90006–90009、90011）</strong>：已同步補齊結構化考點解析、錯誤選項排除、實務連結與記憶重點；其中 8 題涉及原 PDF 標章與流程圖示（標記 <code>NEEDS_REVIEW</code>）時，請點開原題 PDF 對應頁碼對照圖例。</li>
                      </ul>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#theory')}>
                      <span>進入學科章節練習</span>
                      <ArrowRight size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#mock-exam')}>
                      <span>開始 80 題全真模擬考</span>
                    </button>
                  </div>
                </article>

                {/* 05 術科實作 */}
                <article id="guide-05" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">05</span>
                    <div>
                      <div className="guide-section-kicker">PRACTICAL WORKSHOP</div>
                      <h2 className="guide-section-title">術科實作：五大題組、四種學習模式與雙版本教學</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    網頁設計丙級術科考題涵蓋五大網站實作題組。平台提供公開規格預覽頁（<code>#practical</code>）以及登入後可存取、支援個人雲端存檔與 35 項靜態自動檢驗的「術科互動學習中心（<code>#student/practical</code>）」。
                  </p>

                  {/* Interactive Preview: 5 Groups Selector */}
                  <div className="guide-ui-preview">
                    <div className="guide-ui-preview-bar">
                      <span>五大術科題組互動預覽（點選題組查看考題重心）</span>
                      <span className="badge badge-gold" style={{ fontSize: '11px' }}>104301 – 104305</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                      {PRACTICAL_GROUPS.map((grp, idx) => {
                        const selected = previewGroupIndex === idx;
                        return (
                          <button
                            key={grp.code}
                            type="button"
                            onClick={() => setPreviewGroupIndex(idx)}
                            style={{
                              padding: '7px 12px',
                              borderRadius: '8px',
                              border: selected ? '1px solid var(--color-brand-gold)' : '1px solid var(--border-subtle)',
                              backgroundColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
                              color: selected ? 'var(--color-brand-charcoal)' : 'var(--text-secondary)',
                              fontWeight: selected ? 700 : 500,
                              fontSize: '13px',
                              cursor: 'pointer',
                            }}
                          >
                            {grp.id}. {grp.name}
                          </button>
                        );
                      })}
                    </div>
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '12px 14px',
                        borderRadius: '8px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--color-brand-deep-slate)', fontWeight: 700 }}>
                        {selectedGroup.code} // 題組 {selectedGroup.id}
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginTop: '2px' }}>
                        {selectedGroup.name}
                      </div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        核心實作重點：{selectedGroup.focus}
                      </div>
                    </div>
                  </div>

                  {/* 4 Learning Modes Interactive Switcher */}
                  <div className="guide-ui-preview" style={{ marginTop: '14px' }}>
                    <div className="guide-ui-preview-bar">
                      <span>學習流程四種模式切換與雙版本（Version A / Version B）說明</span>
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>4 Modes</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                      {[
                        { key: 'lesson', label: '1. 教學模式（分步拆解）' },
                        { key: 'practice', label: '2. 練習模式（多檔沙盒編輯）' },
                        { key: 'challenge', label: '3. 挑戰模式（限時無提示驗收）' },
                        { key: 'check', label: '4. 檢查模式（規則自動查核＋人工清單）' },
                      ].map((mode) => {
                        const active = previewPracticalMode === mode.key;
                        return (
                          <button
                            key={mode.key}
                            type="button"
                            onClick={() => setPreviewPracticalMode(mode.key as typeof previewPracticalMode)}
                            style={{
                              padding: '7px 12px',
                              borderRadius: '8px',
                              border: active ? '1px solid var(--color-brand-deep-slate)' : '1px solid var(--border-subtle)',
                              backgroundColor: active ? '#526B7B' : '#FFFFFF',
                              color: active ? '#FFFFFF' : 'var(--text-primary)',
                              fontWeight: active ? 700 : 500,
                              fontSize: '13px',
                              cursor: 'pointer',
                            }}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                    <div style={{ marginTop: '12px', padding: '12px 14px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-subtle)', fontSize: '13.5px', lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                      {previewPracticalMode === 'lesson' && (
                        <span>
                          <strong>教學模式：</strong>將每個題組拆為 13 個標準學習模組與步驟指南，提供 <strong>Version A（基礎語意表格／傳統考場結構寫法）</strong> 與 <strong>Version B（現代 CSS Flexbox/結構優化寫法）</strong> 兩種解答對照，讓你先看懂邏輯再動手。
                        </span>
                      )}
                      {previewPracticalMode === 'practice' && (
                        <span>
                          <strong>練習模式：</strong>在瀏覽器多檔工作區（<code>index.html</code>、<code>style.css</code>、子分頁與圖片路徑）修改程式碼，系統會為登入學員儲存專屬個人副本至資料庫／本地端，並於隔離預覽窗格即時顯示畫面效果。
                        </span>
                      )}
                      {previewPracticalMode === 'challenge' && (
                        <span>
                          <strong>挑戰模式：</strong>完成基礎練習後，透過不開提示在沙盒限時重構版面，並結合「全真模擬考」與遊戲中心「Quiz Rush / Bug Hunter」檢驗是否能在檢定限制時間內無輔助完成。
                        </span>
                      )}
                      {previewPracticalMode === 'check' && (
                        <span>
                          <strong>檢查模式：</strong>送出「執行 HTML 靜態規則檢查（35 項）」自動檢驗標籤、尺寸與規範重點，並搭配獨立題組「考場人工檢核清單（<code>#resources/practical/:id/checklist</code>）」逐項打勾覆核。
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#student/practical')}>
                      <span>開啟術科互動學習中心（需登入）</span>
                      <Lock size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#practical')}>
                      <span>術科五大題組規格總覽</span>
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('#resources/practical/1/checklist')}>
                      <ClipboardCheck size={14} />
                      <span>題組一檢核清單</span>
                    </button>
                  </div>
                </article>

                {/* 06 程式查核 */}
                <article id="guide-06" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">06</span>
                    <div>
                      <div className="guide-section-kicker">CODE SANDBOX &amp; INSPECTION</div>
                      <h2 className="guide-section-title">程式查核：多頁／單頁沙盒與自動 vs 人工檢查界線</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    程式查核工作區（<code>#code-editor</code>）支援「多頁 HTML/CSS 網站沙盒」與「單頁程式碼快速演練」雙模式。預覽窗格採用 W3C 規格之 <code>iframe sandbox=&quot;allow-scripts&quot;</code> 與內容安全政策（CSP），隔離外部腳本與敏感權限，安全執行網頁編輯練習。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <FileCheck2 size={16} color="#526B7B" />
                        <span>目前可自動檢查項目</span>
                      </h3>
                      <ul className="guide-ul">
                        <li>透過瀏覽器端 <code>DOMParser</code> 靜態檢查 <code>index.html</code> 的 35 項檢定結構規範（例如標籤對稱性、框架／頁首／版面容器屬性與基礎語法警訊）。</li>
                        <li>支援 Version A / B 切換與即時雙欄對照預覽。</li>
                      </ul>
                    </div>

                    <div className="guide-honest-box">
                      <div className="guide-honest-title">
                        <Wrench size={16} color="#8A5A19" />
                        <span>必須人工檢查與尚未完成之自動化項目</span>
                      </div>
                      <ul className="guide-ul" style={{ marginBottom: 0 }}>
                        <li><strong>子頁面串聯與視覺呈現</strong>：跨頁超連結跳轉後各子頁完整像素位置、圖片比例美觀、以及 JavaScript 互動動態執行結果，需由學員或老師於檢核狀態手動標記確認（<code>manualReviewStatus</code>）。</li>
                        <li><strong>尚未開通項目</strong>：後端自動化無頭瀏覽器（Playwright）多頁截圖比對評分服務目前尚未建置完成，請務必搭配術科檢核清單與參考完成頁比對。</li>
                      </ul>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#code-editor')}>
                      <span>前往程式沙盒與查核工具</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </article>

                {/* 07 AI 教練 */}
                <article id="guide-07" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">07</span>
                    <div>
                      <div className="guide-section-kicker">SOCRATIC AI COACH</div>
                      <h2 className="guide-section-title">AI 教練：四階段鷹架引導與提問技巧</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    AI 教練（<code>#ai-coach</code>）依照蘇格拉底反問與認知鷹架原則設計，不直接幫你交出完整答案或替代撰寫全部試題程式碼，而是依據你的卡關位置分階段給予精準指引。
                  </p>

                  <div className="guide-four-steps">
                    <div className="guide-step-chip">
                      <strong>Stage 1｜觀念聚焦</strong>
                      <span>釐清題目想驗證哪個 HTML/CSS 或資訊邏輯核心概念。</span>
                    </div>
                    <div className="guide-step-chip">
                      <strong>Stage 2｜問題定位</strong>
                      <span>引導你觀察結構、屬性或邊界條件可能出錯的位置。</span>
                    </div>
                    <div className="guide-step-chip">
                      <strong>Stage 3｜思路拆解</strong>
                      <span>提出關鍵檢查順序或簡短範例結構提示。</span>
                    </div>
                    <div className="guide-step-chip">
                      <strong>Stage 4｜結構方向</strong>
                      <span>指出修正方向與自行驗證重點，最後仍由你親手完成驗證。</span>
                    </div>
                  </div>

                  <div className="guide-honest-box" style={{ marginTop: '14px' }}>
                    <div className="guide-honest-title">
                      <Bot size={16} color="#8A5A19" />
                      <span>目前連線模式與提問建議（誠實技術說明）</span>
                    </div>
                    <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.7, margin: '4px 0 8px 0' }}>
                      目前 AI 教練端運行於 <strong>OFFLINE_RULES（規則引擎＋偵錯啟發模式，未串接外部商業 LLM API）</strong>。因此遇到高度客製化或開放式聊天問題時會聚焦於題組規則與常見語法提示；登入學員的對話與階段進度仍可穩定保存至後端 PostgreSQL 資料庫。
                    </p>
                    <div style={{ fontSize: '13px', color: 'var(--color-brand-charcoal)' }}>
                      <strong>提問好習慣：</strong>同時附上「你正在做哪一題／哪個術科題組」、「預期畫面應該是什麼」以及「你已經嘗試過什麼改法」，才能獲得最有用的分階提示。
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#ai-coach')}>
                      <span>啟動 AI 鷹架教學教練</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </article>

                {/* 08 遊戲中心 */}
                <article id="guide-08" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">08</span>
                    <div>
                      <div className="guide-section-kicker">INTERACTIVE GAME CENTER</div>
                      <h2 className="guide-section-title">遊戲中心：5 款訓練遊戲規則、計分機制與定位說明</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    遊戲中心（<code>#games</code>）將枯燥的語法與學科名詞轉化為限時練習關卡，每款遊戲開局均附「戰術說明彈窗（Briefing Modal）」，並從資料庫讀取最新過關與時間設定。
                  </p>

                  <div className="guide-honest-box" style={{ marginBottom: '16px', backgroundColor: '#FBF5EA', borderColor: '#D6BE96' }}>
                    <div className="guide-honest-title">
                      <ShieldCheck size={16} color="#7C663D" />
                      <span>重要定位聲明：平台練習指標 ≠ 檢定官方分數</span>
                    </div>
                    <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>
                      遊戲中心的星等（1–3 ★）、積分、連擊數與每日任務獎勵僅供<strong>平台內記憶強化與學習熟練度參考</strong>，不代表勞動部技能檢定官方評分標準。考前務必以「全真模擬考」及「術科實作檢查」為正式檢核基準。
                    </p>
                  </div>

                  <div className="guide-game-grid">
                    {GAME_CARDS.map((game) => (
                      <div key={game.hash} className="guide-info-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <Gamepad2 size={16} color="#526B7B" />
                            <h3 className="guide-sub-h3" style={{ margin: 0 }}>{game.name}</h3>
                          </div>
                          <ul className="guide-ul" style={{ fontSize: '13px', marginBottom: 0 }}>
                            <li><strong>訓練目標</strong>：{game.objective}</li>
                            <li><strong>操作方式</strong>：{game.controls}</li>
                            <li><strong>計分與提示</strong>：{game.scoring}</li>
                            <li><strong>過關星等</strong>：{game.stars}</li>
                          </ul>
                        </div>
                        <div>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ width: '100%', justifyContent: 'center' }}
                            onClick={() => navigate(game.hash)}
                          >
                            <Play size={13} />
                            <span>進入此遊戲</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    <strong>錯題連動學習：</strong>於 <em>Quiz Rush</em> 或 <em>Bug Hunter</em> 答錯的題目可記下關鍵觀念，回到「學科題庫」或「錯題本」搭配完整 6 段式教學解析徹底釐清原因。
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#games')}>
                      <span>進入互動遊戲中心總覽</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </article>

                {/* 09 學習進度 */}
                <article id="guide-09" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">09</span>
                    <div>
                      <div className="guide-section-kicker">LEARNING ANALYTICS</div>
                      <h2 className="guide-section-title">學習進度：個人數據追蹤與帳號同步說明</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    登入學員可進入「學習進度（<code>#progress</code>）」或「學生中心（<code>#student</code>）」統一檢視所有學習痕跡，包含：
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <LineChart size={16} color="#526B7B" />
                        <span>追蹤項目</span>
                      </h3>
                      <ul className="guide-ul">
                        <li><strong>學科統計</strong>：作答題數、答對率、模擬考歷史趨勢、錯題掌握狀態。</li>
                        <li><strong>術科追蹤</strong>：五大題組單元進度、沙盒作業保存次數與自我檢核進度。</li>
                        <li><strong>互動訓練紀錄</strong>：五款教育遊戲場次紀錄與強弱項標籤回饋。</li>
                      </ul>
                    </div>

                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <Target size={16} color="#7C663D" />
                        <span>資料持久化機制</span>
                      </h3>
                      <ul className="guide-ul">
                        <li><strong>訪客狀態</strong>：未登入瀏覽會要求先登入才可進入個人化儀表板頁面，不顯示他人或虛擬範例成績充數。</li>
                        <li><strong>已登入學員</strong>：資料即時寫入後端 PostgreSQL，無論在學校教室或家中筆電登入皆能接續最新進度。</li>
                      </ul>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#progress')}>
                      <span>查看個人學習進度（需登入）</span>
                      <Lock size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#student')}>
                      <span>前往學生中心（需登入）</span>
                    </button>
                  </div>
                </article>

                {/* 10 教師與管理員 */}
                <article id="guide-10" className="card guide-article-card">
                  <div className="guide-section-header">
                    <span className="guide-section-num">10</span>
                    <div>
                      <div className="guide-section-kicker">EDUCATORS &amp; GOVERNANCE</div>
                      <h2 className="guide-section-title">教師與管理員：認證教師申請、班級教學與權限邊界</h2>
                    </div>
                  </div>
                  <p className="guide-body-p">
                    平台嚴格落實<strong>角色權限分離（RBAC）</strong>：一般學習介面僅提供學員學習與教師教學功能，平台系統管理與營運控制台保持獨立隔離。
                  </p>

                  <div className="guide-two-col">
                    <div className="guide-info-box">
                      <h3 className="guide-sub-h3">
                        <GraduationCap size={16} color="#526B7B" />
                        <span>認證教師功能流程（#teacher）</span>
                      </h3>
                      <ul className="guide-ul">
                        <li><strong>申請成為教師</strong>：登入後可透過申請表單填寫任教單位與上傳佐證檔案（狀態為待審核，若退件可線上補件）。</li>
                        <li><strong>班級與學生管理</strong>：建立授課班級、發放邀請碼、檢視同班學員的模考成績落點與未達標預警。</li>
                        <li><strong>作業指派與組卷</strong>：針對班級發送模擬考與重點單元練習指示。</li>
                      </ul>
                    </div>

                    <div className="guide-info-box" style={{ backgroundColor: '#F8FAFC' }}>
                      <h3 className="guide-sub-h3">
                        <ShieldCheck size={16} color="#526B7B" />
                        <span>角色與後台權限邊界</span>
                      </h3>
                      <ul className="guide-ul">
                        <li><strong>學生（<code>STUDENT</code>）</strong>：僅可存取個人學習歷程、公開教材與個人所屬班級任務，禁止查看他班資料。</li>
                        <li><strong>認證教師（<code>TEACHER</code>）</strong>：僅可管理自己授課班級的教學數據與個人教學檔案，無法更改全站帳號權限或系統維運設定。</li>
                        <li><strong>平台治理與維運（<code>ADMIN</code> / <code>PLATFORM_ADMIN</code> / <code>SYSTEM_OPERATOR</code>）</strong>：於獨立授權路由運作，不會混入一般學生／教師導覽列中；並依據角色職責限制各自可編輯的題庫、公告、設定或維運紀錄範圍。</li>
                        <li><strong>公開聯絡與系統通知區分</strong>：網站公開諮詢與客服問題請來信 <a href="mailto:contact@codetoknow.edu" style={{ textDecoration: 'underline', color: 'var(--color-brand-deep-slate)' }}>contact@codetoknow.edu</a>；註冊驗證、重設密碼與教師審核系統自動通知信則統一由專用通知信箱 <code>codetoknow.notification@gmail.com</code>（寄件名稱：CODE TO KNOW）寄出。</li>
                      </ul>
                    </div>
                  </div>

                  <div className="guide-actions-row">
                    {onOpenTeacherApply && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onOpenTeacherApply}>
                        <span>申請成為認證教師</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#teacher')}>
                      <span>進入教師教學控制台（需教師權限）</span>
                      <Lock size={14} />
                    </button>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <style>{`
        .guide-hero-h1 {
          font-size: clamp(1.75rem, 3.4vw, 2.55rem);
          font-weight: 700;
          color: var(--color-brand-charcoal);
          line-height: 1.3;
          letter-spacing: -0.02em;
          margin: 0 0 14px 0;
        }
        .guide-hero-lead {
          display: block;
          margin-bottom: 4px;
        }
        .guide-hero-sub {
          display: block;
        }
        .guide-nowrap {
          display: inline-block;
          white-space: nowrap;
        }
        .guide-layout-grid {
          display: grid;
          grid-template-columns: 240px minmax(0, 1fr);
          gap: clamp(20px, 2.5vw, 32px);
          align-items: start;
        }
        .guide-toc-mobile-wrapper {
          display: none;
          position: sticky;
          top: 72px;
          z-index: var(--z-index-raised, 10);
          background-color: rgba(245, 242, 234, 0.9);
          backdrop-filter: blur(10px) saturate(150%);
          -webkit-backdrop-filter: blur(10px) saturate(150%);
          border-bottom: 1px solid var(--border-subtle);
          padding: 10px 0;
        }
        .guide-toc-mobile {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 2px;
          scrollbar-width: thin;
        }
        .guide-article-card {
          padding: clamp(20px, 3vw, 32px);
          border-radius: var(--radius-glass-lg, 26px);
          background: linear-gradient(155deg, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.88) 100%);
          border: 1px solid rgba(255, 255, 255, 0.88);
          box-shadow: var(--glass-inner-bevel), var(--glass-shadow-3d);
          scroll-margin-top: 96px;
          width: 100%;
          box-sizing: border-box;
        }
        .guide-section-header {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 14px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--border-subtle);
        }
        .guide-section-num {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background-color: #EFECE3;
          color: var(--color-brand-charcoal);
          font-family: var(--font-mono);
          font-weight: 800;
          font-size: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border: 1px solid rgba(189, 167, 126, 0.45);
        }
        .guide-section-kicker {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: var(--color-brand-deep-slate);
        }
        .guide-section-title {
          font-size: clamp(1.15rem, 2vw, 1.4rem);
          font-weight: 800;
          color: var(--color-brand-charcoal);
          margin: 2px 0 0 0;
          line-height: 1.3;
        }
        .guide-body-p {
          font-size: 14.5px;
          line-height: 1.78;
          color: var(--text-secondary);
          margin: 0 0 16px 0;
          max-width: 78ch;
          text-wrap: pretty;
        }
        .guide-two-col {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .guide-game-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 14px;
        }
        .guide-info-box,
        .guide-compare-card {
          padding: 16px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-subtle);
          background-color: var(--surface-sunken);
        }
        .guide-honest-box {
          padding: 16px;
          border-radius: var(--radius-md);
          border: 1px solid #E2C897;
          background-color: #FCF7EC;
        }
        .guide-honest-title {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 700;
          color: #6B4412;
          margin-bottom: 8px;
        }
        .guide-sub-h3 {
          font-size: 14.5px;
          font-weight: 700;
          color: var(--color-brand-charcoal);
          margin: 0 0 10px 0;
          display: flex;
          align-items: center;
          gap: 7px;
        }
        .guide-compare-title {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 15px;
          font-weight: 700;
          color: var(--color-brand-charcoal);
          margin-bottom: 10px;
        }
        .guide-ul,
        .guide-ol {
          margin: 0 0 8px 0;
          padding-left: 18px;
          font-size: 13.5px;
          line-height: 1.7;
          color: var(--text-secondary);
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .guide-ui-preview {
          margin-top: 16px;
          padding: 16px;
          border-radius: var(--radius-md);
          background-color: #F4F1E8;
          border: 1px solid rgba(189, 167, 126, 0.35);
        }
        .guide-ui-preview-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          font-size: 12.5px;
          font-weight: 700;
          color: var(--color-brand-deep-slate);
        }
        .guide-four-steps {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 10px;
        }
        .guide-step-chip {
          background-color: #FFFFFF;
          border: 1px solid var(--border-subtle);
          border-radius: 8px;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 12.5px;
          line-height: 1.55;
          color: var(--text-secondary);
        }
        .guide-step-chip strong {
          color: var(--color-brand-charcoal);
          font-size: 13px;
        }
        .guide-actions-row {
          margin-top: 18px;
          padding-top: 14px;
          border-top: 1px solid var(--border-subtle);
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
        }
        @media (max-width: 960px) {
          .guide-layout-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .guide-toc-desktop {
            display: none;
          }
          .guide-toc-mobile-wrapper {
            display: block;
          }
        }
        @media (max-width: 720px) {
          .guide-two-col {
            grid-template-columns: minmax(0, 1fr);
          }
          .guide-article-card {
            scroll-margin-top: 132px;
          }
        }
      `}</style>
    </div>
  );
};
