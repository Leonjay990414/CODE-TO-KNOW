import React, { useState } from 'react';
import { BookOpen, CheckSquare, Sparkles, BarChart3, Layers, ArrowUpRight } from 'lucide-react';
import { BeforeAfterSlider } from './motion/EdTechMotionKit';
import { ScrollTextReveal } from './motion/ScrollVisualUpgrades';
import { HolographicCard, WaveDivider } from './motion/SpatialMotionKit';

export const LearningExperience: React.FC = () => {
  const [activeTab, setActiveTab] = useState<number>(0);

  const pillars = [
    {
      id: 'theory',
      icon: BookOpen,
      title: '學科題庫與數位教材中心',
      subtitle: '系統整合',
      desc: '收錄 17300 專業學科 605 題與共同科目 519 題，搭配原試題連續滾輪 PDF、有聲題庫 MP3 與畫筆筆記同步，讓條文與理論觀念都能有跡可循。',
      mockupType: 'theory',
    },
    {
      id: 'practice',
      icon: CheckSquare,
      title: '五大術科題組與沙盒演練',
      subtitle: '動手實作',
      desc: '完整涵蓋 104301～104305 題組教學、安全隔離程式碼沙盒即時預覽、35 項靜態結構初檢與 80 題計時模擬考，將規範記熟並化為手感。',
      mockupType: 'practice',
    },
    {
      id: 'ai-tutor',
      icon: Sparkles,
      title: 'AI 四階段引導教練',
      subtitle: '分階提示',
      desc: '遇到卡點時依序透過觀念釐清、問題定位、邏輯提示與結構方向拆解疑問，引導你自己找出錯因，不代替寫完整考題代碼。',
      mockupType: 'ai-tutor',
    },
    {
      id: 'analytics',
      icon: BarChart3,
      title: '個人學習歷程與弱點追蹤',
      subtitle: '記錄掌握度',
      desc: '即時記錄作答準確率、錯題複習次數、術科檢核勾選進度與遊戲練習紀錄，登入後跨裝置保留所有學習狀態。',
      mockupType: 'analytics',
    },
  ];

  return (
    <section id="experience" style={{ backgroundColor: 'var(--surface-base)' }}>
      <div className="container-workspace section-padding">

        {/* Section Header */}
        <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto var(--space-12) auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: 'var(--space-2)' }}>
            LEARNING ECOSYSTEM // 平台核心模組
          </span>
          <ScrollTextReveal>
            <h2 className="text-h2" style={{ marginBottom: 'var(--space-4)' }}>
              學習開新頁，程式玩出新境界
            </h2>
          </ScrollTextReveal>
          <p className="text-body container-prose text-pretty" style={{ fontSize: 'var(--font-size-md)' }}>
            從 PDF 教材閱讀、AI 題目生成與審核、線上練習到個人進度追蹤，協助建立高效率自主學習節奏。
          </p>
        </div>

        {/* Pillars Grid & Interactive Showcase */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 'var(--space-10)', alignItems: 'stretch' }} className="experience-grid">

          {/* Left: Tab Selector List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', justifyContent: 'space-between' }}>
            {pillars.map((pillar, idx) => {
              const IconComp = pillar.icon;
              const isActive = activeTab === idx;
              return (
                <div
                  key={pillar.id}
                  onClick={() => setActiveTab(idx)}
                  className={`card card-interactive`}
                  style={{
                    padding: '20px',
                    borderColor: isActive ? 'var(--color-brand-deep-slate)' : 'var(--border-default)',
                    backgroundColor: isActive ? 'var(--surface-raised)' : 'transparent',
                    boxShadow: isActive ? 'var(--shadow-md)' : 'none',
                    borderLeft: isActive ? '4px solid var(--color-brand-gold)' : '1px solid var(--border-default)',
                    transition: 'border-color var(--dur-base) var(--ease-standard), background-color var(--dur-base) var(--ease-standard), box-shadow var(--dur-base) var(--ease-standard), transform var(--dur-fast) var(--ease-standard)',
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: isActive ? 'var(--color-brand-deep-slate)' : 'var(--color-brand-ice-slate)',
                        color: isActive ? 'var(--color-brand-ivory)' : 'var(--color-brand-deep-slate)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconComp size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-brand-gold-text)', letterSpacing: '0.05em' }}>
                        {pillar.subtitle}
                      </div>
                      <h4 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                        {pillar.title}
                      </h4>
                    </div>
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0, paddingLeft: '48px' }}>
                    {pillar.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right: Dynamic Interactive Preview Canvas */}
          <HolographicCard accent="gold" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <div
            className="card glass-card experience-showcase-card"
            style={{
              padding: '28px',
              height: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: 'none',
              backgroundColor: 'transparent',
              boxShadow: 'none',
            }}
          >

            {/* Top Bar of the Mockup */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={16} color="var(--color-brand-deep-slate)" />
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  平台介面模擬 // {pillars[activeTab].title}
                </span>
              </div>
              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                UI 原型預覽
              </span>
            </div>

            {/* Dynamic View Mockups based on activeTab */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>

              {activeTab === 0 && (
                /* Theory Reading Mockup */
                <div style={{ backgroundColor: 'var(--surface-raised)', padding: '20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <span className="badge badge-gold" style={{ marginBottom: '8px' }}>章節 03 · 計算機理論</span>
                  <h4 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>
                    什麼是動態規劃（Dynamic Programming）？
                  </h4>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '12px' }}>
                    動態規劃是一種將複雜大問題分解為互有重疊的子問題（Overlapping Subproblems），並透過記憶化（Memoization）避免重複計算的高效算法思維。
                  </p>
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 14px', borderRadius: 'var(--radius-xs)', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--color-brand-deep-slate)' }}>
                    狀態轉移方程：DP[i] = DP[i-1] + DP[i-2]
                  </div>
                </div>
              )}

              {activeTab === 1 && (
                /* Practice / Question Bank Mockup */
                <div style={{ backgroundColor: 'var(--surface-raised)', padding: '20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span className="badge badge-neutral">題號 #104 · 二元樹深度</span>
                    <span style={{ fontSize: '12px', color: 'var(--status-success)', fontWeight: 600 }}>通過率 72.4% (示範題組參考值)</span>
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                    給定一個二元樹根節點 root，返回其最大深度（從根到最遠葉節點的路徑長度）。
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ padding: '8px 12px', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-sm)', fontSize: '13px', backgroundColor: '#FAF9F6', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ width: '16px', height: '16px', borderRadius: '50%', border: '1.5px solid var(--color-brand-slate)', display: 'inline-block' }} />
                      選項 A：使用深度優先搜尋（DFS）遞迴計算
                    </div>
                    <div style={{ padding: '8px 12px', border: '1.5px solid var(--color-brand-deep-slate)', borderRadius: 'var(--radius-sm)', fontSize: '13px', backgroundColor: 'var(--color-brand-ice-slate)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'var(--color-brand-deep-slate)', display: 'inline-block' }} />
                      選項 B：使用廣度優先搜尋（BFS）層序遍歷
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 2 && (
                /* AI Scaffolding Mockup */
                <div style={{ backgroundColor: 'var(--surface-raised)', padding: '20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <Sparkles size={16} color="var(--color-brand-gold)" />
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                      分階段智能引導對話
                    </span>
                  </div>
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: 'var(--radius-sm)', fontSize: '13px', marginBottom: '10px' }}>
                    <strong>學生提問：</strong>「我寫的遞迴函式在處理大數時直接記憶體崩潰（Stack Overflow），為什麼？」
                  </div>
                  <div style={{ backgroundColor: 'rgba(189, 167, 126, 0.12)', borderLeft: '3px solid var(--color-brand-gold)', padding: '12px', borderRadius: '0 var(--radius-sm) var(--radius-sm) 0', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <strong>AI 鷹架提示：</strong>「遞迴過深會消耗呼叫堆疊。請檢查：(1) 終止條件（Base Case）是否在所有路徑均可達成？(2) 是否能改用『迴圈 + 迭代』消除呼叫開銷？」
                  </div>
                </div>
              )}

              {activeTab === 3 && (
                /* Analytics Mockup */
                <div style={{ backgroundColor: 'var(--surface-raised)', padding: '20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 700 }}>知識掌握雷達分佈</span>
                    <span className="badge badge-success">成長率 +18% (示範模擬)</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: 'var(--radius-xs)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>邏輯演算法</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>88 / 100</div>
                    </div>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: 'var(--radius-xs)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>代碼編寫穩定度</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>92 / 100</div>
                    </div>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: 'var(--radius-xs)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>解題推導速度</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>76 / 100</div>
                    </div>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: 'var(--radius-xs)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>持續學習天數</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>24 天</div>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Bottom Status Caption */}
            <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '8px' }}>
              <span>展示說明：四項模組完全互聯（*本區數據為展示評估模型，非線上真實學員統計）</span>
              <span style={{ color: 'var(--color-brand-deep-slate)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                查看模組詳細規格 <ArrowUpRight size={14} />
              </span>
            </div>

          </div>
          </HolographicCard>

        </div>

        {/* Interactive Before/After Comparison Slider */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <BeforeAfterSlider
            beforeTitle="靜態文字題庫與單向背誦"
            beforeSubtitle="傳統備考常見瓶頸"
            beforePoints={[
              '題庫只附簡略答案，不知背後考點與陷阱',
              '術科 HTML／CSS 錯誤只能盲目重試，缺少即時檢查',
              '教材、音檔與練習紀錄分散各處，難以追蹤弱點',
            ]}
            afterTitle="互動視覺化 × 即時沙盒引導"
            afterSubtitle="碼上學整合式學習流程"
            afterPoints={[
              '1,124 題結構化詳解搭配 MP3 有聲教材與 PDF 同步閱讀',
              '五大術科隔離沙盒即時預覽＋ 35 項靜態規範即時診斷',
              '四階 AI 蘇格拉底提示與學習進度圖表跨裝置同步',
            ]}
          />
        </div>

      </div>

      <WaveDivider topColor="#F5F2EA" bottomColor="#FAF8F2" height={64} />

      <style>{`
        @media (max-width: 1023px) {
          .experience-grid {
            grid-template-columns: 1fr !important;
            align-items: stretch !important;
          }
          .experience-showcase-card {
            min-height: 440px !important;
            height: auto !important;
          }
        }
      `}</style>
    </section>
  );
};
