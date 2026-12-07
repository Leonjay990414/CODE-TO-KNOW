import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Cloud,
  FileText,
  FolderArchive,
  Headphones,
  Layers,
  PenTool,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { PRACTICAL_GROUP_METAS, formatBytes } from '../../data/ctkResourceCatalog';
import { getChecklistItemsForTask } from '../../data/practicalChecklistCatalog';
import { resourceApi, ResourceCatalogResponse } from '../../services/api';
import { listGuestChecklistItems } from '../../utils/resourceLearningIdb';
import { GuestResourceMergeBanner } from '../../components/resources/GuestResourceMergeBanner';

interface ResourceCenterHubPageProps {
  onOpenTeacherApply?: () => void;
}

export const ResourceCenterHubPage: React.FC<ResourceCenterHubPageProps> = ({
  onOpenTeacherApply,
}) => {
  const { user, isDemoMode, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && !isDemoMode);
  const { navigate } = useNavigation();

  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [checkedCountByTask, setCheckedCountByTask] = useState<Record<number, number>>({});
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    resourceApi
      .getCatalog()
      .then((res) => {
        if (active && res.success && res.data) {
          setCatalog(res.data);
        }
      })
      .catch(() => {
        // Fallback gracefully using static catalog summaries
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    let active = true;
    async function loadChecklistSummary() {
      try {
        const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        if (isAuthenticated) {
          const stRes = await resourceApi.getState();
          for (const c of stRes.data?.checklists || []) {
            if (c.isChecked && c.taskNumber >= 1 && c.taskNumber <= 5) {
              counts[c.taskNumber] = (counts[c.taskNumber] || 0) + 1;
            }
          }
        } else {
          const rows = await listGuestChecklistItems();
          for (const c of rows) {
            if (c.isChecked && c.taskNumber >= 1 && c.taskNumber <= 5) {
              counts[c.taskNumber] = (counts[c.taskNumber] || 0) + 1;
            }
          }
        }
        if (active) setCheckedCountByTask(counts);
      } catch {
        // ignore fallback
      }
    }
    void loadChecklistSummary();
    return () => {
      active = false;
    };
  }, [isAuthenticated, reloadTick]);

  const totalChecklistStats = useMemo(() => {
    let total = 0;
    let checked = 0;
    for (const m of PRACTICAL_GROUP_METAS) {
      const items = getChecklistItemsForTask(m.taskNumber);
      total += items.length;
      checked += Math.min(items.length, checkedCountByTask[m.taskNumber] || 0);
    }
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
    return { total, checked, pct };
  }, [checkedCountByTask]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '92px', paddingBottom: '64px' }}>
        <div className="container">
          {/* Header Banner */}
          <div
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              borderRadius: '20px',
              padding: 'clamp(22px, 3vw, 36px)',
              marginBottom: '20px',
              boxShadow: '0 8px 28px rgba(38, 52, 61, 0.05)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
              <div style={{ flex: '1 1 420px' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    borderRadius: '999px',
                    backgroundColor: '#F5F2EA',
                    border: '1px solid #D9D2C4',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#526B7B',
                    marginBottom: '12px',
                  }}
                >
                  <Layers size={14} color="#BDA77E" />
                  <span>學科 × 術科 整合式數位教材中心</span>
                </div>
                <h1 style={{ fontSize: 'clamp(24px, 3vw, 34px)', fontWeight: 800, color: '#26343D', marginBottom: '10px', lineHeight: 1.25 }}>
                  網頁設計丙級（17300）完整數位教材與檢核中心
                </h1>
                <p style={{ fontSize: '15px', color: 'var(--text-secondary)', lineHeight: 1.75, maxWidth: '780px' }}>
                  將勞動部官方題庫、共用科目（90011）、共同科目（90006–90009）、線上 PDF 畫筆／螢光筆／文字標註、音檔配對與術科「題組一～題組五」分步驟互動教學、真實 `.zip` 素材包下載及獨立檢核清單整合於同一學習體系。
                </p>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '14px',
                  backgroundColor: '#F5F2EA',
                  border: '1px solid #D9D2C4',
                  minWidth: '240px',
                }}
              >
                <div style={{ fontSize: '12px', color: '#526B7B', fontWeight: 700, marginBottom: '4px' }}>
                  目前同步狀態
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
                  <Cloud size={16} color={isAuthenticated ? '#3D6B58' : '#9A783F'} />
                  <span>{isAuthenticated ? 'PostgreSQL 雲端帳號同步中' : '訪客本機 IndexedDB 模式'}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  術科檢核總進度：{totalChecklistStats.checked} / {totalChecklistStats.total} 項（{totalChecklistStats.pct}%）
                </div>
              </div>
            </div>

            <div style={{ marginTop: '18px' }}>
              <GuestResourceMergeBanner
                isAuthenticated={isAuthenticated}
                onRequireLogin={() => openAuth('login')}
                onMerged={() => setReloadTick((t) => t + 1)}
              />
            </div>
          </div>

          {/* Primary Dual Sub-Centers (Equal Height) */}
          <div className="ctk-dual-grid" style={{ marginBottom: '28px' }}>
            {/* Card 1: 學科資源中心 */}
            <section className="card ctk-card-stretch" style={{ padding: 'clamp(22px, 2.5vw, 30px)' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <span
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      backgroundColor: '#EEF2F6',
                      color: '#26343D',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    THEORY RESOURCE CENTER
                  </span>
                  <BookOpen size={22} color="#526B7B" />
                </div>

                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
                  學科資源中心
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px' }}>
                  嚴格區分官方三大學科體系，整合題庫詳解、PDF 畫筆／螢光筆標註閱讀與有聲複習播放器：
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      1. 專業學科 173003（網頁設計丙級 · 605 題）
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      工作項目 01 作業準備～04 資訊及安全（173003A17，A17 為版本流水號；音檔註記官方尚未匯入）
                    </div>
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      2. 共用科目 90011（資訊相關職類共用工作項目 · 120 題）
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      電腦硬體架構／網路概論應用／作業系統處理／資訊運算／人工智慧應用／資訊安全防護（900110A11）
                    </div>
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      3. 共同科目 90006–90009（399 題 ＋ 語音複習）
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      職業安全衛生／工作倫理／環境保護／節能減碳，附實證比對工作項目 MP3 與 PDF 同步複習
                    </div>
                  </div>
                </div>
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: '1 1 200px' }}
                  onClick={() => navigate('#resources/theory')}
                >
                  <span>進入學科資源中心</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate('#theory')}
                >
                  純題庫模式 (#theory)
                </button>
              </div>
            </section>

            {/* Card 2: 術科資源中心 */}
            <section className="card ctk-card-stretch" style={{ padding: 'clamp(22px, 2.5vw, 30px)' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <span
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      backgroundColor: '#F5F2EA',
                      border: '1px solid #D9D2C4',
                      color: '#526B7B',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    PRACTICAL RESOURCE CENTER
                  </span>
                  <FolderArchive size={22} color="#BDA77E" />
                </div>

                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
                  術科資源中心
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px' }}>
                  全站統一命名「<strong>題組一～題組五</strong>」（17300-104301 ～ 17300-104305），整合分步互動教學、圖示縮放、單檔／完整 ZIP 素材下載與獨立檢核頁：
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px', marginBottom: '16px' }}>
                  {PRACTICAL_GROUP_METAS.map((g) => {
                    const items = getChecklistItemsForTask(g.taskNumber);
                    const done = Math.min(items.length, checkedCountByTask[g.taskNumber] || 0);
                    return (
                      <button
                        key={g.taskNumber}
                        type="button"
                        onClick={() => navigate(`#resources/practical/${g.taskNumber}`)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D' }}>
                          {g.groupLabel} · {g.title}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          {g.taskCode} · 檢核 {done}/{items.length}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: '1 1 200px' }}
                  onClick={() => navigate('#resources/practical')}
                >
                  <span>進入術科資源中心</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate('#resources/practical/1/checklist')}
                >
                  <CheckSquare size={15} />
                  <span>題組一獨立檢核清單</span>
                </button>
              </div>
            </section>
          </div>

          {/* 3 Equal-Height Supporting Feature Cards */}
          <div className="ctk-card-grid">
            <article className="card ctk-card-stretch" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <PenTool size={18} color="#3D6B58" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>PDF Canvas 畫筆與螢光筆標註</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  線上檢視官方 PDF（173003A17、900110A11、173003B12）與 11 份教師講義 PDF，支援畫筆、螢光筆、橡皮擦、文字註記與閱讀頁數紀錄。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                收錄檔案：{catalog ? `${catalog.summary.officialPdfCount} 份官方 PDF / ${catalog.summary.handoutPdfCount} 份講義` : '18 份以上實證 PDF'}
              </div>
            </article>

            <article className="card ctk-card-stretch" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Headphones size={18} color="#526B7B" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>實證音檔配對與狀態透明</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  共同科目 90006–90009 與術科題組三（park）、題組四（0401）、題組五（0501）皆具備實際可播音檔；173003 與 90011 誠實標註尚未匯入。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                <FileText size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px' }} />
                配對清單：{catalog ? `${catalog.audioPairings.length} 組實證記錄` : '9 組已建立配對狀態'}
              </div>
            </article>

            <article className="card ctk-card-stretch" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <FolderArchive size={18} color="#9A783F" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>題組素材 ZIP 與單檔下載</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  五個題組皆提供官方原始資料夾結構完整打包的 `.zip` 素材包（含圖檔、文字檔與範例媒體），亦可逐檔下載核對 SHA-256。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                {catalog?.starterDownloads?.length
                  ? `已就緒壓縮包：${catalog.starterDownloads.length} 件（總計 ${formatBytes(
                      catalog.starterDownloads.reduce((s, a) => s + a.fileSizeBytes, 0)
                    )}）`
                  : '支援單檔與完整題組 .zip 下載'}
              </div>
            </article>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
