import React, { useState } from 'react';
import { GraduationCap, School, Check, ArrowRight, Gamepad2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface StudentTeacherDualProps {
  onOpenTeacherApply?: () => void;
}

export const StudentTeacherDual: React.FC<StudentTeacherDualProps> = ({ onOpenTeacherApply }) => {
  const [activeRole, setActiveRole] = useState<'student' | 'teacher'>('student');
  const { user, openAuth } = useAuth();

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveRole((prev) => (prev === 'student' ? 'teacher' : 'student'));
    }
  };

  const handleTeacherClick = () => {
    if (user) {
      if (onOpenTeacherApply) {
        onOpenTeacherApply();
      }
    } else {
      openAuth('login');
    }
  };

  return (
    <section id="dual-audience" className="section-padding" style={{ backgroundColor: 'var(--surface-base)' }}>
      <div className="container">

        {/* Section Header */}
        <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto var(--space-10) auto' }}>
          <span className="text-caption" style={{ color: 'var(--color-brand-deep-slate)', display: 'block', marginBottom: 'var(--space-2)' }}>
            DUAL AUDIENCE ECOSYSTEM // 師生雙端生態
          </span>
          <h2 className="text-h2" style={{ marginBottom: 'var(--space-4)' }}>
            兼顧學員自學節奏，也支援教師班級管理
          </h2>
          <p className="text-body" style={{ fontSize: 'var(--font-size-md)' }}>
            學生可依個人步調練習題庫與術科，認證教師則能透過班級邀請碼、錯題熱點統計與作業指派管理班級進度。
          </p>

          {/* Role Toggle Tabs */}
          <div
            role="tablist"
            aria-label="學生與教師雙端生態切換"
            onKeyDown={handleKeyDown}
            style={{
              display: 'inline-flex',
              padding: '4px',
              backgroundColor: 'var(--color-brand-ice-slate)',
              borderRadius: 'var(--radius-full)',
              marginTop: 'var(--space-6)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              role="tab"
              id="tab-role-student"
              aria-selected={activeRole === 'student'}
              aria-controls="panel-role-student"
              tabIndex={activeRole === 'student' ? 0 : -1}
              onClick={() => setActiveRole('student')}
              className={`role-toggle-tab ${activeRole === 'student' ? 'active' : ''}`}
              style={{
                padding: '8px 24px',
                borderRadius: 'var(--radius-full)',
                fontSize: '14px',
                fontWeight: activeRole === 'student' ? 700 : 500,
                backgroundColor: activeRole === 'student' ? 'var(--color-brand-deep-slate)' : 'transparent',
                color: activeRole === 'student' ? '#FFFFFF' : 'var(--color-brand-deep-slate)',
                boxShadow: activeRole === 'student' ? 'var(--shadow-sm)' : 'none',
                transition: 'background-color var(--dur-fast) var(--ease-standard), color var(--dur-fast) var(--ease-standard), box-shadow var(--dur-fast) var(--ease-standard), transform var(--dur-instant) var(--ease-standard)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <GraduationCap size={16} color={activeRole === 'student' ? 'var(--color-brand-gold)' : 'var(--color-brand-deep-slate)'} />
              <span>學生端學習體驗</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-role-teacher"
              aria-selected={activeRole === 'teacher'}
              aria-controls="panel-role-teacher"
              tabIndex={activeRole === 'teacher' ? 0 : -1}
              onClick={() => setActiveRole('teacher')}
              className={`role-toggle-tab ${activeRole === 'teacher' ? 'active' : ''}`}
              style={{
                padding: '8px 24px',
                borderRadius: 'var(--radius-full)',
                fontSize: '14px',
                fontWeight: activeRole === 'teacher' ? 700 : 500,
                backgroundColor: activeRole === 'teacher' ? 'var(--color-brand-deep-slate)' : 'transparent',
                color: activeRole === 'teacher' ? '#FFFFFF' : 'var(--color-brand-deep-slate)',
                boxShadow: activeRole === 'teacher' ? 'var(--shadow-sm)' : 'none',
                transition: 'background-color var(--dur-fast) var(--ease-standard), color var(--dur-fast) var(--ease-standard), box-shadow var(--dur-fast) var(--ease-standard), transform var(--dur-instant) var(--ease-standard)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <School size={16} color={activeRole === 'teacher' ? 'var(--color-brand-gold)' : 'var(--color-brand-deep-slate)'} />
              <span>教師端教學中心</span>
            </button>
          </div>
        </div>

        {/* Content Showcase */}
        {activeRole === 'student' ? (
          <div
            id="panel-role-student"
            role="tabpanel"
            aria-labelledby="tab-role-student"
            className="card"
            style={{ padding: 'var(--space-10)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-xl)' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-10)', alignItems: 'stretch' }} className="dual-grid">
              <div>
                <span className="badge badge-gold" style={{ marginBottom: 'var(--space-2)' }}>自主學習 × 個人化</span>
                <h3 className="text-h3" style={{ marginBottom: 'var(--space-4)' }}>
                  陪伴每一步思考的個人專屬智慧導師
                </h3>
                <p className="text-body" style={{ lineHeight: 1.8, marginBottom: 'var(--space-6)' }}>
                  為學習者打造專注無干擾的工作台，消除面對複雜題目的焦慮感。透過分階段提示、闖關測驗與歷程雷達，把每一次犯錯都化為最扎實的成長資產。
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: 'var(--space-8)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>沉浸式題庫工作區</strong>：支援語法高亮、即時測試與邊界用例驗證</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>4 階 AI 智能鷹架</strong>：按需啟發，嚴禁直接劇透答案</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>個人錯題複習本</strong>：根據遺忘曲線智慧推薦最需複習之節點</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>5 大互動教育遊戲</strong>：語意拼圖、版面調校、程式除錯，寓教於樂</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-mobile-full"
                    onClick={() => openAuth('register')}
                  >
                    <span>以學生身分開始學習</span>
                    <ArrowRight size={14} />
                  </button>
                  <a
                    href="#games"
                    className="btn btn-outline btn-mobile-full"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Gamepad2 size={15} />
                    <span>進入遊戲中心</span>
                  </a>
                </div>
              </div>

              {/* Student Workflow Visual Mockup */}
              <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '14px', color: 'var(--color-brand-deep-slate)' }}>
                  學生端工作區介面預覽
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600 }}>104301 術科版面：1024px 置中與無水平捲軸</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>今日目標 · 已完成 80%</div>
                    </div>
                    <span className="badge badge-success">進行中</span>
                  </div>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600 }}>核心實作：HTML5 框架目標與 CSS 置中排版</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>AI 助教已就緒 · 4 階提示待啟用</div>
                    </div>
                    <span className="badge badge-gold">可領取微光</span>
                  </div>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600 }}>學科全真模擬：17300 丙級 80 題限時檢定</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>限時 100 分鐘 · 及格門檻 60 分</div>
                    </div>
                    <span className="badge badge-neutral">待排程</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            id="panel-role-teacher"
            role="tabpanel"
            aria-labelledby="tab-role-teacher"
            className="card"
            style={{ padding: 'var(--space-10)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-xl)' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-10)', alignItems: 'stretch' }} className="dual-grid">
              <div>
                <span className="badge badge-gold" style={{ marginBottom: 'var(--space-2)' }}>班級數據追蹤 × 協作教學</span>
                <h3 className="text-h3" style={{ marginBottom: 'var(--space-4)' }}>
                  即時檢視全班學習狀況的教師控制台
                </h3>
                <p className="text-body" style={{ lineHeight: 1.8, marginBottom: 'var(--space-6)' }}>
                  認證教師建立教學班級後，可直接透過真實資料庫彙整學員模擬考及格率、各題組完成度與班級高頻錯題統計，省下繁瑣人工統整時間。
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: 'var(--space-8)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>班級錯題熱點追蹤</strong>：統計同班學員常見錯誤題號與及格預警名單</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>班級作業與模擬考指派</strong>：對所屬班級發布模擬測驗與術科任務並查核繳交</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'var(--status-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--status-success)', flexShrink: 0 }}>
                      <Check size={14} />
                    </span>
                    <span><strong>角色權限嚴格隔離</strong>：僅開放查看自己授課班級之學員紀錄</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-mobile-full"
                  onClick={handleTeacherClick}
                >
                  <span>申請教師專區演示</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {/* Teacher Analytics Visual Mockup */}
              <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '14px', color: 'var(--color-brand-deep-slate)' }}>
                  教師端班級數據概覽預覽 (展示版示範模型)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>全班及格率 (示範指標)</div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>89.2%</div>
                  </div>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>平均作業時長 (示範指標)</div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>38 分鐘</div>
                  </div>
                </div>
                <div style={{ backgroundColor: '#FFFFFF', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>高頻錯題診斷提醒 (示範情境)</div>
                  <div style={{ fontSize: '12px', color: 'var(--status-error)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>⚠ 題組 104301「HTML5 框架目標與 CSS 置中排版」答錯率達 46%，建議課堂示範覆盤。</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>

      <style>{`
        @media (max-width: 1023px) {
          .dual-grid {
            grid-template-columns: 1fr !important;
          }
        }
        .role-toggle-tab:hover:not(.active) {
          background-color: rgba(255, 255, 255, 0.45) !important;
          color: var(--color-brand-charcoal) !important;
        }
        .role-toggle-tab:focus-visible {
          outline: var(--focus-ring-width, 2px) solid var(--focus-ring-color, var(--color-brand-deep-slate)) !important;
          outline-offset: var(--focus-ring-offset, 2px);
        }
      `}</style>
    </section>
  );
};
