import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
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
import { BRAND_CONFIG } from '../../config/brand';
import { formatBytes } from '../../data/ctkResourceCatalog';
import { resourceApi, ResourceCatalogResponse } from '../../services/api';
import { GuestResourceMergeBanner } from '../../components/resources/GuestResourceMergeBanner';
import { GlassSurface, GlassCard, GlassPanel, GlassButton } from '../../components/common';
import { GenericQuestionBankWorkspace } from '../../components/generic/GenericQuestionBankWorkspace';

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
        // Fallback gracefully
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '92px', paddingBottom: '64px' }}>
        <div className="container-workspace">
          {/* Header Banner */}
          <GlassSurface
            variant="surface"
            style={{
              borderRadius: '20px',
              padding: 'clamp(22px, 3vw, 36px)',
              marginBottom: '20px',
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
                  <Layers size={14} color="var(--color-brand-gold-text)" />
                  <span>{BRAND_CONFIG.brandName}｜教材匯入與 AI 智慧題庫中心</span>
                </div>
                <h1 style={{ fontSize: 'clamp(24px, 3vw, 34px)', fontWeight: 800, color: '#26343D', marginBottom: '10px', lineHeight: 1.25 }}>
                  {BRAND_CONFIG.brandChineseName}｜教材匯入與 AI 智慧題庫中心
                </h1>
                <p style={{ fontSize: '15px', color: 'var(--text-secondary)', lineHeight: 1.75, maxWidth: '780px' }}>
                  依序提供「教材匯入 → AI 教材分析 → 我的教材庫與個人題庫 → 公開題庫 → Google Workspace 雲端來源 → 匯入任務管理」。個人題庫預設為 PRIVATE（私人隔離），AI 生成之候選題一律先進入 PENDING_REVIEW 人工審核。
                </p>
              </div>

              <GlassPanel
                style={{
                  padding: '14px 18px',
                  borderRadius: '14px',
                  minWidth: '240px',
                }}
              >
                <div style={{ fontSize: '12px', color: '#526B7B', fontWeight: 700, marginBottom: '4px' }}>
                  目前同步狀態
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
                  <Cloud size={16} color={isAuthenticated ? '#3D6B58' : '#7C663D'} />
                  <span>{isAuthenticated ? '已登入帳號（PostgreSQL／API 同步）' : '訪客暫存模式（TTL 隔離）'}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  已將教材匯入與題庫工作區置頂呈現
                </div>
              </GlassPanel>
            </div>

            <div style={{ marginTop: '18px' }}>
              <GuestResourceMergeBanner
                isAuthenticated={isAuthenticated}
                onRequireLogin={() => openAuth('login')}
                onMerged={() => setReloadTick((t) => t + 1)}
              />
            </div>
          </GlassSurface>

          {/* 1-3: 教材匯入中心 + AI 教材分析 + 我的教材庫（置頂） */}
          <div style={{ marginBottom: '28px' }}>
            <GenericQuestionBankWorkspace onRequireLogin={() => openAuth('login')} />
          </div>

          {/* 4-5: 公開題庫 & Google Workspace 雲端來源 */}
          <div className="ctk-dual-grid ctk-filterable-grid" style={{ marginBottom: '28px' }}>
            <GlassCard className="ctk-card-stretch ctk-hover-zoom-card" style={{ padding: 'clamp(22px, 2.5vw, 30px)' }}>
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
                    4. PUBLIC & CLASSROOM BANKS
                  </span>
                  <BookOpen size={22} color="#526B7B" />
                </div>

                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
                  公開題庫與班級共享中心
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px' }}>
                  依權限嚴格區分個人私人題庫、教師班級題庫與經授權發布的公開共享題庫：
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      公開題庫瀏覽與練習
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      支援跨學科搜尋、類別與難度篩選、題目預覽與詳解檢視，僅顯示擁有者明確授權發布之題庫
                    </div>
                  </div>

                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      班級題庫權限隔離
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      僅教師與已加入該班級之學生（ClassEnrollment）可存取，未加入者無法讀取
                    </div>
                  </div>
                </div>
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <GlassButton
                  tone="slate"
                  className="btn btn-primary"
                  style={{ flex: '1 1 200px' }}
                  onClick={() => navigate('#theory')}
                >
                  <span>瀏覽公開題庫練習</span>
                  <ArrowRight size={16} />
                </GlassButton>
                <GlassButton
                  tone="ivory"
                  className="btn btn-outline"
                  onClick={() => navigate('#resources/pdf')}
                >
                  智慧 PDF 閱讀工作台
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="ctk-card-stretch ctk-hover-zoom-card" style={{ padding: 'clamp(22px, 2.5vw, 30px)' }}>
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
                    5. GOOGLE WORKSPACE SOURCES
                  </span>
                  <Cloud size={22} color="#BDA77E" />
                </div>

                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
                  Google Workspace 雲端來源
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px' }}>
                  支援對接 Google Drive、Docs、Sheets 與 Classroom 契約；實際同步能力依環境 OAuth 授權狀態誠實顯示：
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      Google Sheets 題庫匯入驗證器（已實作）
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      可離線驗證欄位格式、題型與重複列；雲端 OAuth 讀取須於環境完成授權設定後啟用
                    </div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '2px' }}>
                      實作透明原則
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      未連接外部模型或 OAuth 憑證時，系統明確顯示 LOCAL_RAG_FALLBACK 或 NEEDS_USER_ACTION
                    </div>
                  </div>
                </div>
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <GlassButton
                  tone="ivory"
                  className="btn btn-outline"
                  onClick={() => navigate('#resources/pdf')}
                >
                  <span>開啟 PDF 閱讀與標註</span>
                  <ArrowRight size={16} />
                </GlassButton>
              </div>
            </GlassCard>
          </div>

          {/* 6: 支援格式、匯入任務與儲存安全說明 */}
          <div className="ctk-card-grid ctk-filterable-grid">
            <GlassCard className="ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <PenTool size={18} color="#3D6B58" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>PDF 閱讀與 Canvas 標註</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  支援 PDF 檔案線上檢視與畫筆、螢光筆、橡皮擦、文字註記與閱讀頁數紀錄。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                收錄檔案：{catalog ? `${catalog.summary.officialPdfCount + catalog.summary.handoutPdfCount} 份教材 PDF` : '支援個人上傳與教材檢視'}
              </div>
            </GlassCard>

            <GlassCard className="ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <Headphones size={18} color="#526B7B" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>實際解析支援矩陣</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  本機已完整實作 TXT、Markdown、CSV、JSON、HTML、DOCX、PPTX、XLSX 結構與文字解析；PDF 依檔案文字層狀況擷取；圖片 OCR 與影音轉錄目前標示為待整合／僅記錄中繼資料。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                <FileText size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px' }} />
                誠實標示解析狀態，不虛報未實作格式
              </div>
            </GlassCard>

            <GlassCard className="ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '22px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <FolderArchive size={18} color="var(--color-brand-gold-text)" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>題庫匯出與 SHA-256 驗證</h3>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  支援個人與班級題庫匯入／匯出 JSON 格式，並結合副檔名魔術位元組安全檢查與 SHA-256 完整性驗證。
                </p>
              </div>
              <div className="ctk-card-actions" style={{ fontSize: '12px', color: '#526B7B', fontWeight: 600 }}>
                {catalog?.starterDownloads?.length
                  ? `已就緒下載資源：${catalog.starterDownloads.length} 件（${formatBytes(
                      catalog.starterDownloads.reduce((s, a) => s + a.fileSizeBytes, 0)
                    )}）`
                  : '支援單檔與完整題庫 JSON 匯出'}
              </div>
            </GlassCard>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
