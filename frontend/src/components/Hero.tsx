import React, { useState } from 'react';
import { ArrowRight, Sparkles, BookOpen, CheckCircle2, ChevronRight, Terminal, Award, Bot } from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { BRAND_CONFIG } from '../config/brand';
import { GlassSurface, GlassCard, GlassButton } from './common';
import {
  DrawHighlight,
  GradientFlowText,
  HeadlineSwap,
  LetterHoverBounce,
} from './motion/EdTechMotionKit';
import {
  ScrambleDecodeText,
  ShineSweepButton,
} from './motion/ExtendedMotionKit';
import {
  MagneticButton,
  SplitRiseHeading,
} from './motion/SpatialMotionKit';

export const Hero: React.FC = () => {
  const [activeHintStep, setActiveHintStep] = useState<number>(1);
  const { goToUserGuide, navigate } = useNavigation();

  const scaffoldingSteps = [
    {
      step: 1,
      title: '教材解析',
      tag: '重點萃取',
      content: '上傳 PDF、Word 或圖片教材後，AI 會自動識別章節架構、核心定義與常考概念，建立可搜尋的個人知識庫。',
      spark: '💡 提示：支援多種學科、證照講義與課堂筆記匯入。',
    },
    {
      step: 2,
      title: '自動建題',
      tag: '題型生成',
      content: '依指定難度與題數，自動生成選擇題、是非題與概念問答題，並附上詳解與教材出處，教師或學生皆可二次編修。',
      spark: '🔍 思考：試著調整難度比例，針對弱項章節加強出題。',
    },
    {
      step: 3,
      title: '模擬評量',
      tag: '弱點分析',
      content: '透過隨機模擬考試與錯題本自動追蹤作答正確率與答題時間，即時產生學習成績分析與下一步複習建議。',
      spark: '⚡ 重點：學科知識、個人題庫、班級評量一站整合。',
    },
  ];

  return (
    <section id="hero" style={{ position: 'relative', overflow: 'hidden', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-20)' }}>
      {/* Restrained Editorial Warmth Backdrop (no distracting particle or liquid animations) */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          right: '-5%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(189, 167, 126, 0.12) 0%, rgba(245, 242, 234, 0) 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '30%',
          left: '-10%',
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(143, 169, 184, 0.15) 0%, rgba(245, 242, 234, 0) 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      <div className="container-workspace" style={{ position: 'relative', zIndex: 1 }}>
        <div className="hero-grid">

          {/* Left Column: Brand Copy & CTAs */}
          <div className="fade-in-section is-visible">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
              <span className="badge badge-gold">
                <Sparkles size={12} color="#7C663D" />
                <span>{BRAND_CONFIG.brandName} · {BRAND_CONFIG.brandTagline}</span>
              </span>
              <span className="badge badge-neutral">
                <LetterHoverBounce text={`${BRAND_CONFIG.brandConcept} · 通用 AI 學習`} />
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
              <img
                src={BRAND_CONFIG.brandLogo}
                alt={`${BRAND_CONFIG.brandName} 官方標誌`}
                style={{
                  height: '120px',
                  width: 'auto',
                  maxWidth: '100%',
                  objectFit: 'contain',
                  backgroundColor: 'transparent',
                  border: 'none',
                  boxShadow: 'none',
                  padding: 0,
                  flexShrink: 0,
                }}
              />
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--color-brand-charcoal)', display: 'block' }}>{BRAND_CONFIG.brandName}（{BRAND_CONFIG.brandConcept}）</strong>
                <span>教材匯入 → AI 分析 → 建立題庫 → 練習測驗 → 錯題分析 → 學習改善</span>
              </div>
            </div>

            {/* Platform Quick Banner & Sitewide AI Assistant Entry */}
            <GlassSurface
              variant="surface"
              data-testid="hero-v2-banner"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                padding: '10px 14px',
                marginBottom: 'var(--space-4)',
                borderRadius: 'var(--radius-glass-md, 20px)',
                border: '1px solid rgba(189, 167, 126, 0.44)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <span className="badge badge-slate" style={{ fontSize: '10.5px', fontWeight: 700 }}>
                  AI 引擎
                </span>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-brand-charcoal)' }}>
                  支援教材匯入分析、AI 自動建題與跨科智慧助教
                </span>
              </div>
              <GlassButton
                tone="gold"
                data-testid="hero-v2-ai-entry"
                onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
                style={{ fontSize: '12px', fontWeight: 700, minHeight: '34px', padding: '0 14px', flexShrink: 0 }}
              >
                <Bot size={14} aria-hidden="true" />
                <span>呼叫 AI 助教 (⌘J)</span>
              </GlassButton>
            </GlassSurface>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <HeadlineSwap
                label="核心能力"
                headlines={[
                  '跨學科公開題庫探索與科目分類',
                  '匯入 PDF／教材，AI 自動解析與建題',
                  '個人題庫管理與隨機模擬考試',
                  '教師班級管理與學習成績弱點分析',
                ]}
              />
            </div>

            <SplitRiseHeading
              as="h1"
              className="text-h1"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.35rem)', marginBottom: 'var(--space-3)', letterSpacing: '-0.03em', lineHeight: 1.18 }}
              lines={['問題有去處，', '學習更知趣。']}
            />

            <div style={{ fontSize: 'clamp(1.12rem, 1.8vw, 1.38rem)', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: 'var(--space-4)', lineHeight: 1.5 }}>
              <span className="text-reveal-mask">
                <span className="text-reveal-up" style={{ animationDelay: '100ms' }}>
                  從教材匯入到弱點分析，打造真正屬於你的
                  <span className="accent-underline-grow is-active">
                    <GradientFlowText>智慧學習流程</GradientFlowText>
                  </span>
                  。
                </span>
              </span>
            </div>

            <p className="text-body container-prose text-pretty" style={{ fontSize: 'var(--font-size-md)', lineHeight: 1.8, marginBottom: 'var(--space-8)', marginLeft: 0 }}>
              適用於各類學科與年級、證照檢定、校內考試、競賽培訓與教師教學。整合{' '}
              <DrawHighlight variant="underline">AI 教材分析</DrawHighlight>、自動建題、個人題庫、模擬考試與學習成績追蹤，協助學習者自主掌握每一項知識點。
            </p>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', marginBottom: 'var(--space-10)' }}>
              <MagneticButton
                type="button"
                className="btn btn-primary btn-lg btn-mobile-full btn-nowrap ctk-btn-shine"
                onClick={goToUserGuide}
              >
                <span>探索公開題庫</span>
                <ArrowRight size={16} className="icon-interactive" />
              </MagneticButton>

              <a
                href="#resources"
                className="btn btn-outline btn-lg btn-mobile-full btn-nowrap"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('#resources');
                }}
                style={{ borderColor: 'var(--color-brand-gold)', color: 'var(--color-brand-deep-slate)' }}
              >
                <Award size={16} color="var(--color-brand-gold)" />
                <span>匯入教材與 AI 建題</span>
              </a>

              <a
                href="#mock-exam"
                className="btn btn-ghost btn-lg btn-mobile-full btn-nowrap"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('#mock-exam');
                }}
              >
                <BookOpen size={16} />
                <span>模擬考試</span>
              </a>

              <ShineSweepButton
                type="button"
                onClick={() => navigate('#theory')}
              >
                <ScrambleDecodeText text="AI 題庫" /> 立即練
              </ShineSweepButton>
            </div>

            {/* Trust Metrics / Micro Badges */}
            <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', paddingTop: 'var(--space-6)', borderTop: '1px solid var(--border-subtle)' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-brand-charcoal)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={16} color="var(--color-brand-gold)" />
                  4 階啟發式提示
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>循序引導不破壞思考</div>
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-brand-charcoal)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={16} color="var(--color-brand-gold)" />
                  理論與實務雙軌
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>課堂知識化作程式力</div>
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-brand-charcoal)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={16} color="var(--color-brand-gold)" />
                  師生雙端協同
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>數據驅動的教學儀表板</div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive AI Scaffolding Demo Card */}
          <div style={{ position: 'relative' }}>
            <GlassCard
              interactive={true}
              spotlight={true}
              style={{ padding: '24px', borderRadius: 'var(--radius-glass-xl, 32px)' }}
            >

              {/* Card Header: Simulated Learning Workspace */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#E8DCD8', display: 'inline-block' }} />
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#D9E2EA', display: 'inline-block' }} />
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#8FA9B8', display: 'inline-block' }} />
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-brand-deep-slate)', marginLeft: '6px', fontFamily: 'var(--font-mono)' }}>
                    DEMO // AI 智慧教材分析與建題流程
                  </span>
                </div>
                <span className="badge badge-gold" style={{ fontSize: '11px' }}>
                  四階引導示意
                </span>
              </div>

              {/* Problem Definition */}
              <div style={{ backgroundColor: 'rgba(239, 236, 227, 0.85)', padding: '14px', borderRadius: 'var(--radius-glass-sm, 14px)', border: '1px solid rgba(82, 107, 123, 0.1)', marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Terminal size={14} color="var(--color-brand-deep-slate)" />
                  教材範例：匯入一份課程講義 PDF，自動建立重點與練習題組
                </div>
                <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--color-brand-deep-slate)' }}>
                  目標規範：1024px × 768px 置中 ＋ target=&quot;iframe&quot;
                </div>
              </div>

              {/* Scaffolding Steps Selector */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
                  體驗 AI 分階段引導（點擊階梯切換提示深淺）：
                </div>
                <div className="ctk-grid-3-responsive" style={{ gap: '8px' }}>
                  {scaffoldingSteps.map((item) => (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveHintStep(item.step)}
                      className={`ctk-glass-button ${activeHintStep === item.step ? 'is-slate' : 'is-ivory'}`}
                      style={{
                        padding: '8px 6px',
                        minHeight: '36px',
                        borderRadius: 'var(--radius-glass-sm, 14px)',
                        fontSize: '12px',
                        fontWeight: activeHintStep === item.step ? 700 : 500,
                        whiteSpace: 'normal',
                      }}
                    >
                      階梯 {item.step}：{item.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Step Content Output */}
              <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)', padding: '16px', borderRadius: 'var(--radius-glass-md, 20px)', border: '1px solid rgba(217, 226, 234, 0.85)', boxShadow: 'var(--shadow-subtle)', minHeight: '140px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-brand-gold-text)', letterSpacing: '0.05em' }}>
                    ✦ AI 學習助教第 {activeHintStep} 階梯啟發
                  </span>
                  <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                    {scaffoldingSteps[activeHintStep - 1].tag}
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: '10px' }}>
                  {scaffoldingSteps[activeHintStep - 1].content}
                </p>
                <div style={{ fontSize: '12px', color: 'var(--color-brand-gold-text)', backgroundColor: 'rgba(189, 167, 126, 0.14)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {scaffoldingSteps[activeHintStep - 1].spark}
                </div>
              </div>

              {/* Interactive Footer */}
              <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
                <span>AI 協助釐清思考，非直接貼上代碼</span>
                <span style={{ color: 'var(--color-brand-deep-slate)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>
                  即時思考鷹架 <ChevronRight size={14} />
                </span>
              </div>
            </GlassCard>
          </div>

        </div>

        {/* Beginner Learning Flow & User Guide Entry Strip */}
        <GlassSurface
          variant="panel"
          className="hero-guide-strip"
          style={{
            marginTop: 'var(--space-12)',
            padding: '22px 24px',
            borderRadius: 'var(--radius-glass-lg, 26px)',
            border: '1px solid rgba(189, 167, 126, 0.36)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--color-brand-deep-slate)' }}>
                QUICK START FLOW // 新手學習路徑
              </div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginTop: '2px' }}>
                不知道從哪開始？跟著 4 步進入網頁設計與程式實作軌道
              </div>
            </div>
            <GlassButton
              tone="ivory"
              onClick={goToUserGuide}
              style={{ borderColor: 'rgba(189, 167, 126, 0.56)', color: 'var(--color-brand-charcoal)', minHeight: '34px', padding: '0 14px', fontSize: '12.5px' }}
            >
              <span>開啟完整使用指南</span>
              <ArrowRight size={14} />
            </GlassButton>
          </div>

          <div className="hero-guide-steps">
            {[
              { step: '01', title: '數位教材中心', desc: '看原試題 PDF、聽 MP3 並做畫筆筆記', hash: '#resources' },
              { step: '02', title: '公開與個人題庫', desc: '依科目、難度與章節練習並附完整解析', hash: '#theory' },
              { step: '03', title: 'AI 教材解析與建題', desc: '匯入教材自動萃取重點並產生候選試題', hash: '#resources' },
              { step: '04', title: 'AI 教練＋模考', desc: '4 階引導解惑、遊戲熟練與全真模考檢驗', hash: '#mock-exam' },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                className="ctk-glass-card is-interactive"
                onClick={() => navigate(item.hash)}
                style={{
                  textAlign: 'left',
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-glass-sm, 14px)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div className="ctk-glass-content" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--color-brand-gold-text)' }}>
                    STEP {item.step}
                  </span>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    {item.title}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {item.desc}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </GlassSurface>
      </div>

      <style>{`
        .hero-guide-steps {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        @media (max-width: 1023px) {
          .hero-grid {
            grid-template-columns: 1fr !important;
            gap: var(--space-10) !important;
          }
          .hero-guide-steps {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 639px) {
          .hero-guide-steps {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </section>
  );
};
