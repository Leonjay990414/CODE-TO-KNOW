import React from 'react';
import {
  Check,
  Sparkles,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { GlassCard, GlassSurface, GlassButton } from './common';

export interface MembershipComparisonProps {
  onOpenAuth?: (mode?: 'login' | 'register') => void;
}

type AccessMode = boolean | 'partial';

interface ComparisonEntry {
  id: string;
  title: string;
  desc: string;
  guest: { access: AccessMode; text: string; note: string };
  member: { access: AccessMode; text: string; note: string };
  status: { label: string; type: 'success' | 'warning' };
}

export const MembershipComparison: React.FC<MembershipComparisonProps> = ({ onOpenAuth }) => {
  const { openAuth } = useAuth();
  const { goToCertifications } = useNavigation();

  const handleRegisterClick = () => {
    if (onOpenAuth) {
      onOpenAuth('register');
    } else {
      openAuth('register');
    }
  };

  const handleLoginClick = () => {
    if (onOpenAuth) {
      onOpenAuth('login');
    } else {
      openAuth('login');
    }
  };

  const comparisonItems: ComparisonEntry[] = [
    {
      id: 'cert-info',
      title: '1. 瀏覽證照資訊',
      desc: '檢定大綱、科目規範與題庫結構',
      guest: {
        access: true,
        text: '完整開放瀏覽',
        note: '全站各類證照與科目詳細大綱公開查閱',
      },
      member: {
        access: true,
        text: '完整開放瀏覽',
        note: '可直接前往 17300 數位教材與題庫頁面',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'theory-practice',
      title: '2. 學科題庫（1,124 題）',
      desc: '專業 605 題與共同 519 題練習解析',
      guest: {
        access: true,
        text: '開放練習與深度解析檢視',
        note: '免登入自測，作答暫存於目前瀏覽器',
      },
      member: {
        access: true,
        text: '開放練習＋跨裝置進度同步',
        note: '登入後作答、錯題與個人筆記同步寫入 PostgreSQL',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'mock-exam',
      title: '3. 全真模擬考',
      desc: '80 題計時模擬測驗與成績診斷',
      guest: {
        access: true,
        text: '支援單次全真模擬測驗',
        note: '即時計時與成績結算（本地紀錄）',
      },
      member: {
        access: true,
        text: '模擬測驗＋歷次成績雲端存檔',
        note: '保存歷次分數趨勢與弱點錯題追蹤',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'practical-tasks',
      title: '4. 術科實作（五大題組）',
      desc: '104301～104305 素材、步驟與代碼沙盒',
      guest: {
        access: 'partial',
        text: '開放規格總覽與參考答案預覽',
        note: '互動工作區與個人副本保存需登入帳號',
      },
      member: {
        access: true,
        text: '完整互動沙盒與 35 項初檢存檔',
        note: '支援個人檔案雲端存檔與考場自我檢核清單同步',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'learning-progress',
      title: '5. 學習進度追蹤',
      desc: '單元完成率、模擬考統計與遊戲紀錄',
      guest: {
        access: 'partial',
        text: '僅限當前瀏覽器本地暫存',
        note: '清除快取或更換設備不會同步',
      },
      member: {
        access: true,
        text: '跨裝置個人學習歷程保存',
        note: '登入後即時匯整學生中心與進度儀表板數據',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'bookmarks-errors',
      title: '6. 錯題本與題目收藏',
      desc: '錯題重練狀態與重點題目標籤',
      guest: {
        access: 'partial',
        text: '僅存於當前瀏覽器本地空間',
        note: '未登入跨裝置不保存',
      },
      member: {
        access: true,
        text: '專屬錯題本自動收錄與雲端同步',
        note: '錯題答對複習狀態自動寫入資料庫追蹤',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'notes',
      title: '7. PDF 標註與個人筆記',
      desc: 'PDF 畫筆、螢光筆、文字備忘與題目筆記',
      guest: {
        access: 'partial',
        text: '支援本機 IndexedDB 暫存',
        note: '登入後可透過合併引導匯入至雲端帳號',
      },
      member: {
        access: true,
        text: '跨裝置雲端同步與嚴格帳號隔離',
        note: '個人畫筆與筆記永久安全存回個人帳號',
      },
      status: {
        label: '已實作',
        type: 'success',
      },
    },
    {
      id: 'ai-coach',
      title: '8. AI 學習教練',
      desc: '4 階蘇格拉底式規則引導對話',
      guest: {
        access: 'partial',
        text: '開放規則引導情境互動體驗',
        note: '提供題組排查與 4 階思考引導範例',
      },
      member: {
        access: true,
        text: '對話紀錄保存＋OFFLINE_RULES 引導',
        note: '目前採規則引擎運行並保存對話（未串接外部商業 LLM API）',
      },
      status: {
        label: 'OFFLINE_RULES',
        type: 'warning',
      },
    },
  ];

  return (
    <section
      id="learning-options"
      className="section-padding"
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'radial-gradient(circle at 18% 15%, rgba(143, 169, 184, 0.14) 0%, transparent 48%), radial-gradient(circle at 82% 85%, rgba(189, 167, 126, 0.14) 0%, transparent 50%), var(--surface-sunken)',
        borderTop: '1px solid var(--border-subtle)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div className="container">
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto var(--space-10) auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-3)' }}>
            <span className="badge badge-gold">✦ FLEXIBLE LEARNING MODES // 選擇你的學習方式</span>
          </div>
          <h2 className="text-h2" style={{ marginBottom: 'var(--space-4)' }}>
            無論是否登入，都能使用核心教材與題庫
          </h2>
          <p
            className="text-body"
            style={{
              fontSize: 'var(--font-size-md)',
              color: 'var(--text-secondary)',
              maxWidth: '640px',
              margin: '0 auto',
            }}
          >
            訪客即可閱讀教材與練習試題；登入帳號後，所有模擬考、錯題本、PDF 標註與術科進度皆會跨裝置保存。
          </p>
        </div>

        {/* Two Comparison Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            gap: '28px',
            marginBottom: '48px',
          }}
        >
          {/* 1. Guest Card */}
          <GlassCard
            interactive={false}
            spotlight={true}
            style={{
              borderRadius: 'var(--radius-glass-lg, 26px)',
              padding: '36px 32px',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ marginBottom: '16px' }}>
                <span className="badge badge-neutral">免登入體驗 · 本機暫存模式</span>
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '8px' }}>
                未登入訪客 (Guest)
              </h3>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '24px' }}>
                零門檻即刻體驗核心題庫與代碼工具。適合快速瀏覽試題大綱、單次自測演練與工具操作。
              </p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 32px 0', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>自由瀏覽全站公開內容</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      完整瀏覽證照中心、各科考試大綱與官方規範
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>學科題庫本機自主練習</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      可直接練習 17300 專業（605 題）＋共同科目（519 題）與檢視解析
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>全真單次模擬測驗</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      支援 80 題／100 分鐘倒數計時、交卷評分與成績檢視
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>術科五大題組與參考答案預覽</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      瀏覽 104301～104305 題組架構與單頁程式碼快速演練
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>4 階規則引導示範體驗</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      依循 OFFLINE_RULES 四階思路提示，不直接給予完整程式碼
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55, color: 'var(--text-muted)' }}>
                  <AlertCircle size={18} color="var(--status-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <span>暫存限制：紀錄僅保存在當前瀏覽器</span>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      更換設備或清除快取後不會跨裝置同步
                    </div>
                  </div>
                </li>
              </ul>

              <div style={{ marginTop: 'auto' }}>
                <GlassButton
                  tone="ivory"
                  style={{ width: '100%', minHeight: '46px', justifyContent: 'center', fontSize: '15px' }}
                  onClick={() => goToCertifications()}
                >
                  <span>瀏覽證照學習中心</span>
                  <ArrowRight size={16} />
                </GlassButton>
              </div>
            </div>
          </GlassCard>

          {/* 2. Member Card (Highlighted Plan) */}
          <GlassCard
            interactive={true}
            spotlight={true}
            style={{
              border: '1px solid rgba(189, 167, 126, 0.58)',
              background: 'linear-gradient(165deg, rgba(255, 255, 255, 0.9) 0%, rgba(250, 245, 234, 0.84) 100%)',
              borderRadius: 'var(--radius-glass-lg, 26px)',
              padding: '36px 32px',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span className="badge badge-gold">專屬學習帳號 · PostgreSQL 持久化</span>
                <span className="badge badge-slate" style={{ fontSize: '11px' }}>推薦方案</span>
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '8px' }}>
                已登入會員 (Member)
              </h3>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '24px' }}>
                跨裝置保存學科錯題、模擬考歷程、PDF 筆記與術科工作區檔案，隨時接續進度。
              </p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 32px 0', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Sparkles size={18} color="var(--color-brand-gold)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>包含訪客所有開放內容</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      完整瀏覽教材、PDF 與五大題組資源
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong>個人學習中心 (Student Hub)</strong>
                      <span className="badge badge-success" style={{ fontSize: '11px', padding: '1px 6px' }}>已實作</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      個人儀表板即時彙整學科與術科進度
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong>模擬考成績與錯題本雲端同步</strong>
                      <span className="badge badge-success" style={{ fontSize: '11px', padding: '1px 6px' }}>已實作</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      自動收錄錯題、追蹤答對覆核次數並記錄歷次測驗分數
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong>PDF 標註筆記與術科副本保存</strong>
                      <span className="badge badge-success" style={{ fontSize: '11px', padding: '1px 6px' }}>已實作</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      PDF 畫筆／筆記、檢核清單與五大題組程式碼跨裝置寫入帳號
                    </div>
                  </div>
                </li>

                <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', lineHeight: 1.55 }}>
                  <Check size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong>AI 教練對話留存 (OFFLINE_RULES)</strong>
                      <span className="badge badge-warning" style={{ fontSize: '11px', padding: '1px 6px' }}>規則引擎</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      對話紀錄保存於資料庫（目前為離線規則引擎，未串接外部 LLM API）
                    </div>
                  </div>
                </li>
              </ul>

              <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <GlassButton
                  tone="slate"
                  style={{ width: '100%', minHeight: '46px', justifyContent: 'center', fontSize: '15px' }}
                  onClick={handleRegisterClick}
                >
                  <span>免費註冊會員</span>
                  <ArrowRight size={16} />
                </GlassButton>
                <div
                  style={{
                    textAlign: 'center',
                    fontSize: '13px',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <span>已有帳號？</span>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{
                      padding: '2px 6px',
                      fontSize: '13px',
                      textDecoration: 'underline',
                      color: 'var(--color-brand-deep-slate)',
                    }}
                    onClick={handleLoginClick}
                  >
                    會員登入
                  </button>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Detailed Comparison Table Container */}
        <GlassSurface
          variant="panel"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.86)',
            borderRadius: 'var(--radius-glass-lg, 26px)',
            overflow: 'hidden',
          }}
        >
          {/* Table Header / Subtitle */}
          <div
            style={{
              padding: '24px 28px',
              borderBottom: '1px solid var(--border-subtle)',
              backgroundColor: '#FAFAF8',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <h4 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '4px' }}>
                功能詳細比較與開放狀態
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                透明公開每項服務的實際開放狀況，依真實系統能力如實呈現。
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span className="badge badge-success">✓ 已實作</span>
              <span className="badge badge-warning">◐ 規則引擎／部分模式</span>
            </div>
          </div>

          {/* Table Scroll Wrapper */}
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '14px',
                minWidth: '660px',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-sunken)', borderBottom: '1px solid var(--border-default)' }}>
                  <th style={{ padding: '16px 24px', width: '22%', color: 'var(--color-brand-deep-slate)', fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap' }}>
                    學習功能
                  </th>
                  <th style={{ padding: '16px 24px', width: '33%', color: 'var(--color-brand-deep-slate)', fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap' }}>
                    未登入訪客 (Guest)
                  </th>
                  <th style={{ padding: '16px 24px', width: '33%', color: 'var(--color-brand-deep-slate)', fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap' }}>
                    已登入會員 (Member)
                  </th>
                  <th style={{ padding: '16px 24px', width: '12%', color: 'var(--color-brand-deep-slate)', fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap' }}>
                    實作狀態
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparisonItems.map((item, idx) => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: idx === comparisonItems.length - 1 ? 'none' : '1px solid var(--border-subtle)',
                      backgroundColor: idx % 2 === 0 ? 'transparent' : 'rgba(245, 242, 234, 0.2)',
                    }}
                  >
                    <td style={{ padding: '18px 24px', verticalAlign: 'top' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{item.title}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        {item.desc}
                      </div>
                    </td>

                    <td style={{ padding: '18px 24px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                        {item.guest.access === true ? (
                          <span style={{ color: 'var(--status-success)', fontWeight: 700 }}>✓</span>
                        ) : item.guest.access === 'partial' ? (
                          <span style={{ color: 'var(--status-warning)', fontWeight: 700 }}>◐</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>—</span>
                        )}
                        <span>{item.guest.text}</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.4 }}>
                        {item.guest.note}
                      </div>
                    </td>

                    <td style={{ padding: '18px 24px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                        {item.member.access === true ? (
                          <span style={{ color: 'var(--status-success)', fontWeight: 700 }}>✓</span>
                        ) : (
                          <span style={{ color: 'var(--status-warning)', fontWeight: 700 }}>◐</span>
                        )}
                        <span>{item.member.text}</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.4 }}>
                        {item.member.note}
                      </div>
                    </td>

                    <td style={{ padding: '18px 24px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      {item.status.type === 'success' && (
                        <span className="badge badge-success">{item.status.label}</span>
                      )}
                      {item.status.type === 'warning' && (
                        <span className="badge badge-warning">{item.status.label}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassSurface>
      </div>
    </section>
  );
};
