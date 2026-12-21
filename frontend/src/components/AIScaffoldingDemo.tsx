import React, { useState } from 'react';
import { Sparkles, MessageSquare, HelpCircle, Check } from 'lucide-react';
import { FlowingConnectors } from './motion/EdTechMotionKit';

export const AIScaffoldingDemo: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<number>(1);

  const guidanceLevels = [
    {
      level: 1,
      name: '階段一：觀念聚焦',
      shortDesc: '先對齊題組規格條件',
      prompt: '我剛上傳一份課程講義，想先整理重點並練習最容易混淆的觀念，該怎麼開始？',
      aiReply: '先檢查外層主容器寬度！題本規定整體版面寬度固定為 1024px 並於視窗置中，可先確認是否對主容器或表格設定 `width: 1024px` 搭配左右 `margin: 0 auto`。',
      benefit: '先聚焦考場版面與 CSS 寬高條件，不直接貼出完整檔案代碼。',
    },
    {
      level: 2,
      name: '階段二：問題定位',
      shortDesc: '排查路徑或屬性拼寫',
      prompt: '設定了寬度與置中，但點選左邊「吉他社」超連結後右側區塊還是空白？',
      aiReply: '請同時核對兩個屬性：第一，<iframe> 的 name 屬性是否與 <a target="..."> 完全相同；第二，href 指向的子頁面檔名大小寫與路徑位置是否和資料夾一致。',
      benefit: '引導學習者自己逐項核對屬性名稱與檔案路徑。',
    },
    {
      level: 3,
      name: '階段三：邏輯提示',
      shortDesc: '指出邊界條件與常扣分陷阱',
      prompt: '子頁可以切換了，還有哪些細節是評分容易失分的地方？',
      aiReply: '請注意圖片尺寸屬性與背景規範：題組規定首頁圖片須集中於 images/ 資料夾、LOGO 寬高與 marquee 跑馬燈字數／顏色皆須符合規定，不可只憑外觀大致相同就略過。',
      benefit: '引導先拆解核心概念與易混淆條件，培養自主思考與自檢習慣。',
    },
    {
      level: 4,
      name: '階段四：結構覆核',
      shortDesc: '搭配程式查核與自我檢核表',
      prompt: '我調整完結構與樣式後，怎麼確認是否還有遺漏？',
      aiReply: '可以回到平台「程式沙盒」執行 35 項 HTML 靜態規則檢查，並打開對應題組的自我檢核清單對照標準參考答案逐一覆核每一項視覺呈現。',
      benefit: '完成實作後回到檢查清單確認結果，形成可重現的驗收流程。',
    },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedLevel((prev) => (prev >= guidanceLevels.length ? 1 : prev + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedLevel((prev) => (prev <= 1 ? guidanceLevels.length : prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedLevel(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedLevel(guidanceLevels.length);
    }
  };

  return (
    <section id="ai-learning" className="section-padding" style={{ backgroundColor: 'var(--surface-sunken)', position: 'relative' }}>
      <div className="container">

        {/* Section Header */}
        <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto var(--space-12) auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: 'var(--space-2)' }}>
            <Sparkles size={16} color="var(--color-brand-gold)" />
            <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)' }}>
              SCAFFOLDING INTELLIGENCE // 鷹架智能導航
            </span>
          </div>
          <h2 className="text-h2" style={{ marginBottom: 'var(--space-4)' }}>
            AI 引導練習：分階段提示，不代替作答
          </h2>
          <p className="text-body" style={{ fontSize: 'var(--font-size-md)' }}>
            與其直接提供完整答案，知趣的四階引導會依照你的問題拆解觀念與排查方向，由你自己完成修改與驗證。
          </p>
        </div>

        {/* Flowing AI Data Connector Overview */}
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <FlowingConnectors
            nodes={[
              { label: '01 觀念聚焦', caption: '對齊考場規格' },
              { label: '02 問題定位', caption: '排查路徑屬性' },
              { label: '03 邏輯提示', caption: '點出扣分陷阱' },
              { label: '04 結構覆核', caption: '35 項靜態檢查' },
            ]}
          />
        </div>

        {/* 4-Step Scaffolding Selector */}
        <div
          role="tablist"
          aria-label="思考鷹架四階引導階段選單"
          onKeyDown={handleTabKeyDown}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: 'var(--space-8)' }}
          className="scaffolding-level-grid"
        >
          {guidanceLevels.map((lvl) => {
            const isSelected = selectedLevel === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                role="tab"
                id={`tab-scaffolding-${lvl.level}`}
                aria-selected={isSelected}
                aria-controls={`panel-scaffolding-${lvl.level}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedLevel(lvl.level)}
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: isSelected ? 'var(--color-brand-deep-slate)' : 'var(--surface-raised)',
                  color: isSelected ? 'var(--color-brand-ivory)' : 'var(--text-primary)',
                  border: isSelected ? '1px solid var(--color-brand-deep-slate)' : '1px solid var(--border-default)',
                  cursor: 'pointer',
                  boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-subtle)',
                  transition: 'all var(--duration-fast) var(--ease-out)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: isSelected ? 'var(--color-brand-gold-text)' : 'var(--text-muted)' }}>
                    STEP 0{lvl.level}
                  </span>
                  {isSelected && <Check size={14} color="var(--color-brand-gold)" />}
                </div>
                <div style={{ fontSize: '15px', fontWeight: 700 }}>
                  {lvl.name}
                </div>
                <div style={{ fontSize: '12px', opacity: isSelected ? 0.85 : 0.65 }}>
                  {lvl.shortDesc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Simulated Dialogue Box */}
        <div
          role="tabpanel"
          id={`panel-scaffolding-${selectedLevel}`}
          aria-labelledby={`tab-scaffolding-${selectedLevel}`}
          tabIndex={0}
          className="card"
          style={{ padding: '32px', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-lg)' }}
        >

          {/* Status Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={18} color="var(--color-brand-deep-slate)" />
              <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                分階段引導情境模擬：{guidanceLevels[selectedLevel - 1].name}
              </span>
            </div>
            <span className="badge badge-gold" style={{ fontSize: '11px' }}>
              ✦ 啟發式推理對話
            </span>
          </div>

          {/* Student Bubble */}
          <div style={{ display: 'flex', gap: '14px', marginBottom: '20px', alignItems: 'flex-start' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--color-brand-ice-slate)', color: 'var(--color-brand-deep-slate)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px', flexShrink: 0 }}>
              學
            </div>
            <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '14px 18px', borderRadius: '4px 16px 16px 16px', maxWidth: '80%' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>學生提問</div>
              <div style={{ fontSize: '14px', color: 'var(--text-primary)', lineHeight: 1.6 }}>
                &quot;{guidanceLevels[selectedLevel - 1].prompt}&quot;
              </div>
            </div>
          </div>

          {/* AI Bubble */}
          <div style={{ display: 'flex', gap: '14px', marginBottom: '24px', alignItems: 'flex-start' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--color-brand-deep-slate)', color: 'var(--color-brand-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px', flexShrink: 0 }}>
              AI
            </div>
            <div style={{ backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)', padding: '16px 20px', borderRadius: '4px 16px 16px 16px', maxWidth: '85%', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-brand-gold-text)', letterSpacing: '0.05em' }}>
                  ✦ 知趣 AI 思考鷹架助推
                </span>
              </div>
              <div style={{ fontSize: '14px', color: 'var(--text-primary)', lineHeight: 1.7 }}>
                {guidanceLevels[selectedLevel - 1].aiReply}
              </div>
            </div>
          </div>

          {/* Educational Purpose Note */}
          <div style={{ padding: '12px 16px', backgroundColor: 'rgba(189, 167, 126, 0.12)', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--color-brand-gold-text)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <HelpCircle size={16} />
              教育設計目標：{guidanceLevels[selectedLevel - 1].benefit}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              目前運行模式：OFFLINE_RULES 規則引導引擎（無串接外部商業 LLM API）
            </span>
          </div>

        </div>

      </div>

      <style>{`
        @media (max-width: 840px) {
          .scaffolding-level-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
        @media (max-width: 540px) {
          .scaffolding-level-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </section>
  );
};
