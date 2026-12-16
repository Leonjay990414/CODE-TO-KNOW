import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  Eye,
  FileText,
  FolderArchive,
  Headphones,
  Layers,
  LayoutGrid,
  StickyNote,
  X,
  ZoomIn,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { PRACTICAL_GROUP_METAS, formatBytes } from '../../data/ctkResourceCatalog';
import { getTaskCurriculum } from '../../data/unifiedPracticalCurriculumData';
import {
  getCanonicalGroupMeta,
  getChecklistItemsForTask,
  PRACTICAL_BLUEPRINT_ZONES,
} from '../../data/practicalChecklistCatalog';
import {
  CuratedResourceAsset,
  resolveResourceUrl,
  resourceApi,
  ResourceCatalogResponse,
} from '../../services/api';
import { PdfViewerPanel } from '../../components/resources/PdfViewerPanel';
import { GuestResourceMergeBanner } from '../../components/resources/GuestResourceMergeBanner';
import { MasonryAssetGallery, AudioWaveformPlayer, LongPressQuickMenu } from '../../components/motion';
import { PracticalAnswerPreviewPanel } from '../../components/resources/PracticalAnswerPreviewPanel';
import { PracticalHotspotDiagram } from '../../components/resources/PracticalHotspotDiagram';
import { PracticalAssetComparisonPanel } from '../../components/resources/PracticalAssetComparisonPanel';
import { PracticalCodeExplorerPanel } from '../../components/resources/PracticalCodeExplorerPanel';
import {
  listGuestAnnotations,
  listGuestChecklistItems,
  saveGuestAnnotation,
} from '../../utils/resourceLearningIdb';

interface PracticalResourcesCenterPageProps {
  taskNumber?: number;
  onOpenTeacherApply?: () => void;
}

type RightPanelTab = 'materials' | 'pdfs' | 'audio';
type WorkspaceMode = 'lesson' | 'preview' | 'diagram' | 'assets' | 'code';

export const PracticalResourcesCenterPage: React.FC<PracticalResourcesCenterPageProps> = ({
  taskNumber,
  onOpenTeacherApply,
}) => {
  const { user, isDemoMode, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && !isDemoMode);
  const { navigate } = useNavigation();

  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [checkedCountByTask, setCheckedCountByTask] = useState<Record<number, number>>({});
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('lesson');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [showDetails, setShowDetails] = useState<boolean>(true);
  const [showErrors, setShowErrors] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<RightPanelTab>('materials');
  const [zoomBlueprintOpen, setZoomBlueprintOpen] = useState<boolean>(false);
  const [activePdfAsset, setActivePdfAsset] = useState<CuratedResourceAsset | null>(null);

  // Step bookmarks & notes keyed by `practical-step::task-<n>::step-<k>`
  const [stepBookmarks, setStepBookmarks] = useState<Record<string, boolean>>({});
  const [stepNotes, setStepNotes] = useState<Record<string, string>>({});
  const [reloadTick, setReloadTick] = useState(0);

  const selectedTask = taskNumber && taskNumber >= 1 && taskNumber <= 5 ? taskNumber : undefined;

  useEffect(() => {
    setActiveStepIdx(0);
    setActivePdfAsset(null);
    setRightTab('materials');
    setWorkspaceMode('lesson');
  }, [selectedTask]);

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
        // fallback cleanly
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    let active = true;
    async function hydratePracticalState() {
      try {
        const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        const bm: Record<string, boolean> = {};
        const nt: Record<string, string> = {};

        if (isAuthenticated) {
          const stRes = await resourceApi.getState();
          for (const c of stRes.data?.checklists || []) {
            if (c.isChecked && c.taskNumber >= 1 && c.taskNumber <= 5) {
              counts[c.taskNumber] = (counts[c.taskNumber] || 0) + 1;
            }
          }
          for (const a of stRes.data?.annotations || []) {
            if (!a.assetKey.startsWith('practical-step::')) continue;
            if (a.bookmarked) bm[a.assetKey] = true;
            if (a.personalNote) nt[a.assetKey] = a.personalNote;
          }
        } else {
          const [chkRows, annRows] = await Promise.all([
            listGuestChecklistItems(),
            listGuestAnnotations(),
          ]);
          for (const c of chkRows) {
            if (c.isChecked && c.taskNumber >= 1 && c.taskNumber <= 5) {
              counts[c.taskNumber] = (counts[c.taskNumber] || 0) + 1;
            }
          }
          for (const a of annRows) {
            if (!a.assetKey.startsWith('practical-step::')) continue;
            if (a.bookmarked) bm[a.assetKey] = true;
            if (a.personalNote) nt[a.assetKey] = a.personalNote;
          }
        }

        if (active) {
          setCheckedCountByTask(counts);
          setStepBookmarks(bm);
          setStepNotes(nt);
        }
      } catch {
        // ignore fallback
      }
    }
    void hydratePracticalState();
    return () => {
      active = false;
    };
  }, [isAuthenticated, reloadTick]);

  const persistStepNoteOrBookmark = async (
    key: string,
    stepNum: number,
    nextBookmarked: boolean,
    nextNote: string
  ) => {
    try {
      if (isAuthenticated) {
        await resourceApi.saveAnnotation({
          assetKey: key,
          pageNumber: 1,
          annotationsJson: [],
          personalNote: nextNote || null,
          readingPage: stepNum,
          bookmarked: nextBookmarked,
        });
      } else {
        await saveGuestAnnotation({
          assetKey: key,
          pageNumber: 1,
          annotationsJson: [],
          personalNote: nextNote || null,
          readingPage: stepNum,
          bookmarked: nextBookmarked,
        });
      }
    } catch {
      // ignore transient error
    }
  };

  // ==========================================================
  // VIEW A: Overview Grid of All 5 Task Groups (Equal Height)
  // ==========================================================
  if (!selectedTask) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
        <Navbar onOpenTeacherApply={onOpenTeacherApply} />

        <main style={{ flex: 1, paddingTop: '90px', paddingBottom: '64px' }}>
          <div className="container-workspace">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#526B7B' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources')}>
                  <ArrowLeft size={14} />
                  <span>返回教材中心首頁</span>
                </button>
                <span>/</span>
                <strong style={{ color: '#26343D' }}>術科資源中心（題組一～題組五）</strong>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#practical')}>
                前往術科規格總覽 (#practical)
              </button>
            </div>

            <div style={{ marginBottom: '18px' }}>
              <GuestResourceMergeBanner
                isAuthenticated={isAuthenticated}
                onRequireLogin={() => openAuth('login')}
                onMerged={() => setReloadTick((t) => t + 1)}
              />
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: '18px',
                padding: '24px',
                marginBottom: '24px',
              }}
            >
              <h1 style={{ fontSize: 'clamp(22px, 2.8vw, 30px)', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
                網頁設計丙級（17300）術科五大題組數位教材中心
              </h1>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                全站統一採用「<strong>題組一～題組五</strong>」標準名稱與官方試題編號（<code>17300-104301</code> 至 <code>17300-104305</code>）。每個題組均設有<strong>單一步驟互動教學頁</strong>與獨立分離的<strong>專屬檢核清單頁</strong>，避免教學步驟與檢核表格混擠。
              </p>
            </div>

            <div className="ctk-card-grid ctk-filterable-grid">
              {PRACTICAL_GROUP_METAS.map((meta) => {
                const curriculum = getTaskCurriculum(meta.taskNumber);
                const checklistDefs = getChecklistItemsForTask(meta.taskNumber);
                const checkedCount = Math.min(checklistDefs.length, checkedCountByTask[meta.taskNumber] || 0);
                const pct = checklistDefs.length > 0 ? Math.round((checkedCount / checklistDefs.length) * 100) : 0;
                const starterZip = (catalog?.starterDownloads || []).find(
                  (d) => d.taskNumber === meta.taskNumber && d.fileName.endsWith('.zip')
                );

                return (
                  <article key={meta.taskNumber} className="card ctk-glass-card ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '22px' }}>
                    <div className="ctk-card-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, padding: '4px 10px', borderRadius: '999px', backgroundColor: '#26343D', color: '#FFFFFF' }}>
                          {meta.groupLabel}
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#526B7B', fontFamily: 'monospace' }}>
                          {meta.taskCode}
                        </span>
                      </div>

                      <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
                        {meta.title}
                      </h2>
                      <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.65, marginBottom: '14px' }}>
                        {curriculum.officialDocReference}｜共 {curriculum.versionA.steps.length} 個分段教學步驟、{curriculum.totalAssetsCount} 個官方素材檔。
                      </p>

                      {/* Checklist Progress Bar */}
                      <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F5F2EA', border: '1px solid #D9D2C4' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '6px' }}>
                          <span>檢核完成度</span>
                          <span>{checkedCount} / {checklistDefs.length}（{pct}%）</span>
                        </div>
                        <div style={{ height: '7px', borderRadius: '999px', backgroundColor: '#E5DFD3', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              backgroundColor: '#3D6B58',
                              transition: 'width 200ms ease',
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="ctk-card-actions" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%' }}
                        onClick={() => navigate(`#resources/practical/${meta.taskNumber}`)}
                      >
                        <span>進入 {meta.groupLabel} 互動教學</span>
                        <ArrowRight size={14} />
                      </button>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ flex: 1 }}
                          onClick={() => navigate(`#resources/practical/${meta.taskNumber}/checklist`)}
                        >
                          <CheckSquare size={14} />
                          <span style={{ marginLeft: '4px' }}>獨立檢核清單</span>
                        </button>

                        {starterZip && isAuthenticated ? (
                          <a
                            href={resolveResourceUrl(starterZip.downloadUrl)}
                            download={starterZip.fileName}
                            className="btn btn-outline btn-sm"
                            style={{ flex: 1 }}
                          >
                            <Download size={14} />
                            <span style={{ marginLeft: '4px' }}>下載 ZIP</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ flex: 1 }}
                            onClick={() =>
                              isAuthenticated
                                ? navigate(`#resources/practical/${meta.taskNumber}`)
                                : openAuth('login')
                            }
                          >
                            <FolderArchive size={14} />
                            <span style={{ marginLeft: '4px' }}>
                              {isAuthenticated ? '查看素材包' : '登入下載 ZIP'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* 04｜Masonry Cascade & 10｜Swipe Down to Dismiss Official T1-T5 Visual Asset Gallery */}
            <section
              className="card ctk-glass-surface"
              style={{
                marginTop: '28px',
                padding: '24px',
                borderRadius: 'var(--radius-glass-lg, 26px)',
              }}
              aria-label="五大術科實作官方圖文素材瀑布流預覽"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <div>
                  <span className="badge badge-gold" style={{ fontSize: '11px', marginBottom: '6px' }}>
                    MASONRY GALLERY × SWIPE LIGHTBOX
                  </span>
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#26343D', margin: 0 }}>
                    五大題組官方圖文素材總覽（點擊圖片可全螢幕檢視並向下拖曳關閉）
                  </h2>
                </div>
              </div>

              <MasonryAssetGallery
                items={[
                  {
                    id: 'mas-t1-0101',
                    title: '題組一 · 校園社團橫幅與活動攝影 (0101.jpg)',
                    subtitle: '17300-104301/answer/images/0101.jpg · 點擊放大預覽',
                    badge: '題組一 104301',
                    imageUrl: './practical/104301/answer/images/0101.jpg',
                    aspectHint: 'wide',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/1'),
                  },
                  {
                    id: 'mas-t3-park',
                    title: '題組三 · 台灣國家公園導覽地圖 (national_park.jpg)',
                    subtitle: '17300-104303/answer/images/national_park.jpg · 影像地圖熱點主圖',
                    badge: '題組三 104303',
                    imageUrl: './practical/104303/answer/images/national_park.jpg',
                    aspectHint: 'tall',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/3'),
                  },
                  {
                    id: 'mas-t5-0511',
                    title: '題組五 · 書曼的旅遊相簿主圖 (0511a.jpg)',
                    subtitle: '17300-104305/answer/album5/0511a.jpg · JS 點擊縮圖切換大圖',
                    badge: '題組五 104305',
                    imageUrl: './practical/104305/answer/album5/0511a.jpg',
                    aspectHint: 'square',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/5'),
                  },
                  {
                    id: 'mas-t4-0401',
                    title: '題組四 · 網路行銷流行皮件展示 (0401.jpg)',
                    subtitle: '17300-104304/answer/images/0401.jpg · 3×3 商品區圖檔',
                    badge: '題組四 104304',
                    imageUrl: './practical/104304/answer/images/0401.jpg',
                    aspectHint: 'square',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/4'),
                  },
                  {
                    id: 'mas-t2-0201',
                    title: '題組二 · 運動廣場主頁圖檔 (0201.png)',
                    subtitle: '17300-104302/answer/images/0201.png · 版面導覽圖資',
                    badge: '題組二 104302',
                    imageUrl: './practical/104302/answer/images/0201.png',
                    aspectHint: 'wide',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/2'),
                  },
                  {
                    id: 'mas-t3-yangming',
                    title: '題組三 · 陽明山國家公園主題照 (park0301.jpg)',
                    subtitle: '17300-104303/answer/images/park0301.jpg · 子頁面圖文內容',
                    badge: '題組三 104303',
                    imageUrl: './practical/104303/answer/images/park0301.jpg',
                    aspectHint: 'square',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/3'),
                  },
                  {
                    id: 'mas-t4-0402',
                    title: '題組四 · 真皮休閒鞋商品圖 (0402.jpg)',
                    subtitle: '17300-104304/answer/images/0402.jpg · 雙視窗詳情頁素材',
                    badge: '題組四 104304',
                    imageUrl: './practical/104304/answer/images/0402.jpg',
                    aspectHint: 'tall',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/4'),
                  },
                  {
                    id: 'mas-t5-0521',
                    title: '題組五 · 雪霸旅遊攝影相簿 (0521a.jpg)',
                    subtitle: '17300-104305/answer/album5/0521a.jpg · album5 官方素材',
                    badge: '題組五 104305',
                    imageUrl: './practical/104305/answer/album5/0521a.jpg',
                    aspectHint: 'square',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/5'),
                  },
                  {
                    id: 'mas-t5-0531',
                    title: '題組五 · 太魯閣風景攝影相簿 (0531a.jpg)',
                    subtitle: '17300-104305/answer/album5/0531a.jpg · album5 官方素材',
                    badge: '題組五 104305',
                    imageUrl: './practical/104305/answer/album5/0531a.jpg',
                    aspectHint: 'wide',
                    actionLabel: '進入教學',
                    onAction: () => navigate('#resources/practical/5'),
                  },
                ]}
              />
            </section>
          </div>
        </main>

        <div className="container-workspace" style={{ marginBottom: '20px' }}>
        <LongPressQuickMenu
          actions={[
            { label: '前往術科練習', onClick: () => navigate('#student/practical') },
            { label: '開啟教材中心總覽', onClick: () => navigate('#resources') },
          ]}
        >
          <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', fontSize: '13px', color: '#334155' }}>
            長按此區（或點擊右側「快速選單」）可快速切換至術科練習或教材中心總覽。
          </div>
        </LongPressQuickMenu>
      </div>

      <Footer />
      </div>
    );
  }

  // =========================================================================
  // VIEW B: Focused Interactive Step-by-Step Lesson Page for `selectedTask`
  // =========================================================================
  const groupMeta = getCanonicalGroupMeta(selectedTask);
  const curriculum = getTaskCurriculum(selectedTask);
  const steps = curriculum.versionA.steps;
  const clampedStepIdx = Math.min(steps.length - 1, Math.max(0, activeStepIdx));
  const currentStep = steps[clampedStepIdx];
  const stepNoteKey = `practical-step::task-${selectedTask}::step-${currentStep.stepNumber}`;
  const isStepBookmarked = Boolean(stepBookmarks[stepNoteKey]);
  const currentStepNote = stepNotes[stepNoteKey] || '';
  const stepPct = steps.length > 0 ? Math.round(((clampedStepIdx + 1) / steps.length) * 100) : 0;

  const taskStarterZip = (catalog?.starterDownloads || []).find(
    (d) => d.taskNumber === selectedTask && d.fileName.endsWith('.zip')
  );
  const taskFiles = catalog?.starterFilesByTask?.[selectedTask] || [];
  const taskPdfs = [
    ...(catalog?.handouts || []).filter((h) => h.taskNumber === selectedTask),
    ...(catalog?.officialPdfs || []).filter((p) => p.fileName.includes('173003B12') || p.fileName.includes('appendix') || p.fileName.includes('verify')),
  ];
  const taskAudio = (catalog?.audioTracks || []).filter(
    (a) => a.category === 'PRACTICAL_AUDIO' && a.taskNumber === selectedTask
  );
  const blueprint = PRACTICAL_BLUEPRINT_ZONES[selectedTask] || PRACTICAL_BLUEPRINT_ZONES[1];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '90px', paddingBottom: '64px' }}>
        <div className="container-workspace">
          {/* Breadcrumb & Group Switcher */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px', color: '#526B7B' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources/practical')}>
                <ArrowLeft size={14} />
                <span>返回五大題組總覽</span>
              </button>
              <span>/</span>
              <strong style={{ color: '#26343D' }}>
                {groupMeta.groupLabel}（{groupMeta.taskCode}）— {groupMeta.title}
              </strong>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {PRACTICAL_GROUP_METAS.map((g) => (
                <button
                  key={g.taskNumber}
                  type="button"
                  className={`btn btn-sm ${g.taskNumber === selectedTask ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => navigate(`#resources/practical/${g.taskNumber}`)}
                >
                  {g.groupLabel}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ borderColor: '#3D6B58', color: '#3D6B58', fontWeight: 700 }}
                onClick={() => navigate(`#resources/practical/${selectedTask}/checklist`)}
              >
                <CheckSquare size={14} />
                <span style={{ marginLeft: '4px' }}>開啟獨立檢核清單</span>
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <GuestResourceMergeBanner
              isAuthenticated={isAuthenticated}
              onRequireLogin={() => openAuth('login')}
              onMerged={() => setReloadTick((t) => t + 1)}
            />
          </div>

          {/* Integrated Answer & Teaching Mode Navigation Tabs */}
          <nav
            aria-label={`${groupMeta.groupLabel} 數位教材整合模式切換`}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '12px 14px',
              borderRadius: '14px',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--border-default)',
              marginBottom: '18px',
            }}
          >
            <button
              type="button"
              data-testid="practical-mode-lesson"
              className={`btn btn-sm ${workspaceMode === 'lesson' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setWorkspaceMode('lesson')}
            >
              <FileText size={14} />
              <span style={{ marginLeft: '5px' }}>分步驟互動教學</span>
            </button>
            <button
              type="button"
              data-testid="practical-mode-preview"
              className={`btn btn-sm ${workspaceMode === 'preview' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setWorkspaceMode('preview')}
            >
              <Eye size={14} />
              <span style={{ marginLeft: '5px' }}>標準答案即時預覽（唯讀）</span>
            </button>
            <button
              type="button"
              data-testid="practical-mode-diagram"
              className={`btn btn-sm ${workspaceMode === 'diagram' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setWorkspaceMode('diagram')}
            >
              <LayoutGrid size={14} />
              <span style={{ marginLeft: '5px' }}>互動版面區塊圖解</span>
            </button>
            <button
              type="button"
              data-testid="practical-mode-assets"
              className={`btn btn-sm ${workspaceMode === 'assets' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setWorkspaceMode('assets')}
            >
              <Layers size={14} />
              <span style={{ marginLeft: '5px' }}>影像合成與素材對照</span>
            </button>
            <button
              type="button"
              data-testid="practical-mode-code"
              className={`btn btn-sm ${workspaceMode === 'code' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setWorkspaceMode('code')}
            >
              <Code2 size={14} />
              <span style={{ marginLeft: '5px' }}>完整程式碼與地雷解析</span>
            </button>
          </nav>

          {workspaceMode === 'preview' && (
            <section style={{ marginBottom: '22px' }}>
              <PracticalAnswerPreviewPanel
                taskNumber={selectedTask}
                onBackToMaterials={() => setWorkspaceMode('lesson')}
              />
            </section>
          )}

          {workspaceMode === 'diagram' && (
            <section className="card ctk-glass-surface" style={{ padding: '22px', marginBottom: '22px' }}>
              <PracticalHotspotDiagram
                taskNumber={selectedTask}
                onJumpToStep={(stepNum) => {
                  const targetIdx = Math.max(0, Math.min(steps.length - 1, stepNum - 1));
                  setActiveStepIdx(targetIdx);
                  setWorkspaceMode('lesson');
                }}
              />
            </section>
          )}

          {workspaceMode === 'assets' && (
            <section style={{ marginBottom: '22px' }}>
              <PracticalAssetComparisonPanel taskNumber={selectedTask} />
            </section>
          )}

          {workspaceMode === 'code' && (
            <section style={{ marginBottom: '22px' }}>
              <PracticalCodeExplorerPanel
                taskNumber={selectedTask}
                onJumpToZoneDiagram={() => setWorkspaceMode('diagram')}
              />
            </section>
          )}

          {workspaceMode === 'lesson' && (
            <>
          {/* Step Focus Header + Progress Bar */}
          <section
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              borderRadius: '16px',
              padding: '18px 22px',
              marginBottom: '18px',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#526B7B' }}>
                  目前聚焦單一步驟教學（Step {currentStep.stepNumber} / {steps.length}）
                </span>
                <h1 style={{ fontSize: 'clamp(20px, 2.5vw, 26px)', fontWeight: 800, color: '#26343D', marginTop: '2px' }}>
                  步驟 {currentStep.stepNumber}：{currentStep.title}
                </h1>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isStepBookmarked ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    const next = !isStepBookmarked;
                    setStepBookmarks((prev) => ({ ...prev, [stepNoteKey]: next }));
                    void persistStepNoteOrBookmark(stepNoteKey, currentStep.stepNumber, next, currentStepNote);
                  }}
                >
                  <Bookmark size={14} />
                  <span style={{ marginLeft: '4px' }}>{isStepBookmarked ? '已加入步驟書籤' : '書籤此步驟'}</span>
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoomBlueprintOpen(true)}>
                  <ZoomIn size={14} />
                  <span style={{ marginLeft: '4px' }}>放大檢視版型架構圖</span>
                </button>
              </div>
            </div>

            {/* Step Selector Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
              {steps.map((s, idx) => (
                <button
                  key={s.stepNumber}
                  type="button"
                  className={`btn btn-sm ${idx === clampedStepIdx ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setActiveStepIdx(idx)}
                >
                  Step {s.stepNumber}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#526B7B' }}>
              <div style={{ flex: 1, height: '7px', borderRadius: '999px', backgroundColor: '#E5DFD3', overflow: 'hidden' }}>
                <div style={{ width: `${stepPct}%`, height: '100%', backgroundColor: '#26343D', transition: 'width 200ms ease' }} />
              </div>
              <strong>{stepPct}%</strong>
            </div>
          </section>

          {/* Main Dual-Column Workspace (Equal Height) */}
          <div className="ctk-dual-grid" style={{ marginBottom: '22px' }}>
            {/* Left Column: Current Step Detailed Teaching + Collapsible Sections + Step Note */}
            <section className="card ctk-glass-card ctk-card-stretch" style={{ padding: '24px' }}>
              <div className="ctk-card-body">
                <div style={{ padding: '14px 16px', borderRadius: '12px', backgroundColor: '#F5F2EA', border: '1px solid #D9D2C4', marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#526B7B', marginBottom: '4px' }}>
                    本步驟目標與考場檢核點
                  </div>
                  <p style={{ fontSize: '14px', fontWeight: 600, color: '#26343D', lineHeight: 1.65 }}>
                    {currentStep.purpose}
                  </p>
                  <div style={{ fontSize: '12px', color: '#3D6B58', marginTop: '6px', fontWeight: 700 }}>
                    驗收標準：{currentStep.verificationPoint}
                  </div>
                </div>

                {/* Expand / Collapse Official Instructions */}
                <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', marginBottom: '14px', overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: '#F8FAFC',
                      border: 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#26343D',
                    }}
                  >
                    <span>展開／收合 實作語法、CSS 與路徑規範</span>
                    {showDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showDetails && (
                    <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
                      <div>
                        <strong style={{ color: '#26343D' }}>HTML 結構與頁面配置：</strong>
                        <div>{currentStep.htmlExplanation}</div>
                      </div>
                      <div>
                        <strong style={{ color: '#26343D' }}>CSS 樣式與版面重點：</strong>
                        <div>{currentStep.cssExplanation}</div>
                      </div>
                      <div>
                        <strong style={{ color: '#26343D' }}>相對路徑與素材對照：</strong>
                        <div>{currentStep.pathUsage}</div>
                      </div>
                      {currentStep.associatedAssets.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                          <strong style={{ color: '#26343D' }}>本步相關素材：</strong>
                          {currentStep.associatedAssets.map((file) => (
                            <span key={file} style={{ padding: '2px 8px', borderRadius: '6px', backgroundColor: '#EEF2F6', fontFamily: 'monospace', fontSize: '12px' }}>
                              {file}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Collapsible Common Errors & Troubleshooting */}
                <div style={{ border: '1px solid #FDE68A', borderRadius: '12px', marginBottom: '16px', overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={() => setShowErrors((v) => !v)}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      backgroundColor: '#FFFBEB',
                      border: 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#92400E',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AlertTriangle size={15} />
                      <span>考場常見錯誤與即時排錯建議</span>
                    </span>
                    {showErrors ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showErrors && (
                    <div style={{ padding: '14px 16px', backgroundColor: '#FFFFFF', fontSize: '13px', color: '#334155', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div>
                        <strong style={{ color: '#991B1B' }}>常見扣分錯誤：</strong>
                        <div>{currentStep.commonMistakes}</div>
                      </div>
                      <div>
                        <strong style={{ color: '#3D6B58' }}>排錯檢查方式：</strong>
                        <div>{currentStep.troubleshooting}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Per-Step Personal Note */}
                <div>
                  <label
                    htmlFor={`step-note-${selectedTask}-${currentStep.stepNumber}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '6px' }}
                  >
                    <StickyNote size={14} color="#BDA77E" />
                    <span>步驟 {currentStep.stepNumber} 個人筆記（自動保存）</span>
                  </label>
                  <textarea
                    id={`step-note-${selectedTask}-${currentStep.stepNumber}`}
                    rows={3}
                    value={currentStepNote}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStepNotes((prev) => ({ ...prev, [stepNoteKey]: val }));
                    }}
                    onBlur={(e) =>
                      void persistStepNoteOrBookmark(
                        stepNoteKey,
                        currentStep.stepNumber,
                        isStepBookmarked,
                        e.target.value
                      )
                    }
                    placeholder="記下這個步驟容易寫錯的尺寸、CSS 屬性或考場檢查重點..."
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={clampedStepIdx <= 0}
                  onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft size={14} /> 上一步
                </button>

                {clampedStepIdx < steps.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                  >
                    下一步（Step {clampedStepIdx + 2}） <ArrowRight size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`#resources/practical/${selectedTask}/checklist`)}
                  >
                    完成教學，前往 {groupMeta.groupLabel} 獨立檢核清單 <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </section>

            {/* Right Column: Official Materials, Single-File & Full ZIP Download, PDF Viewer, Task Audio */}
            <aside className="card ctk-glass-panel ctk-card-stretch" style={{ padding: '24px' }}>
              <div className="ctk-card-body">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--border-default)' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${rightTab === 'materials' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setRightTab('materials')}
                  >
                    <FolderArchive size={13} />
                    <span style={{ marginLeft: '4px' }}>題組素材／ZIP 下載</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${rightTab === 'pdfs' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setRightTab('pdfs')}
                  >
                    <FileText size={13} />
                    <span style={{ marginLeft: '4px' }}>講義與官方 PDF ({taskPdfs.length})</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${rightTab === 'audio' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setRightTab('audio')}
                  >
                    <Headphones size={13} />
                    <span style={{ marginLeft: '4px' }}>題組音檔 ({taskAudio.length})</span>
                  </button>
                </div>

                {rightTab === 'materials' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#F5F2EA', border: '1px solid #D9D2C4' }}>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                        {groupMeta.groupLabel} 完整題組素材壓縮包 (.zip)
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
                        完整保留官方原始目錄結構（{curriculum.totalAssetsCount} 個官方規範檔），可一次打包下載練習。
                      </div>
                      {taskStarterZip && isAuthenticated ? (
                        <a
                          href={resolveResourceUrl(taskStarterZip.downloadUrl)}
                          download={taskStarterZip.fileName}
                          className="btn btn-primary btn-sm"
                        >
                          <Download size={14} />
                          <span style={{ marginLeft: '5px' }}>
                            下載 {taskStarterZip.fileName}（{formatBytes(taskStarterZip.fileSizeBytes)}）
                          </span>
                        </a>
                      ) : (
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openAuth('login')}>
                          登入後下載完整題組 .zip
                        </button>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>
                        單檔素材瀏覽與逐檔下載（保留原始路徑）：
                      </div>
                      <div style={{ maxHeight: '320px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                        {taskFiles.length > 0 ? (
                          taskFiles.map((f) => (
                            <div
                              key={f.assetKey}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '8px 12px',
                                borderBottom: '1px solid #F1F5F9',
                                fontSize: '12px',
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#26343D', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {f.originalRelPath || f.fileName}
                                </div>
                                <div style={{ color: '#64748B', fontSize: '11px' }}>
                                  {formatBytes(f.fileSizeBytes)}
                                </div>
                              </div>
                              {isAuthenticated ? (
                                <a
                                  href={resolveResourceUrl(f.downloadUrl)}
                                  download={f.fileName}
                                  className="btn btn-outline btn-sm"
                                >
                                  <Download size={12} />
                                </a>
                              ) : (
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => openAuth('login')}>
                                  登入
                                </button>
                              )}
                            </div>
                          ))
                        ) : (
                          curriculum.assetsIndex.map((item) => (
                            <div
                              key={item.filename}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                borderBottom: '1px solid #F1F5F9',
                                fontSize: '12px',
                              }}
                            >
                              <span>
                                <strong style={{ fontFamily: 'monospace' }}>{item.filename}</strong> · {item.purpose}
                              </span>
                              <span style={{ color: '#64748B' }}>Step {item.associatedStep}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {rightTab === 'pdfs' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {taskPdfs.map((pdf) => (
                      <div
                        key={pdf.assetKey}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FFFFFF',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D' }}>{pdf.title}</div>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>
                            {pdf.fileName} · {formatBytes(pdf.fileSizeBytes)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setActivePdfAsset(pdf)}
                        >
                          開啟閱讀與畫筆標註
                        </button>
                      </div>
                    ))}
                    {taskPdfs.length === 0 && (
                      <div style={{ fontSize: '13px', color: '#64748B', padding: '12px' }}>
                        正在載入教材目錄清單...
                      </div>
                    )}
                  </div>
                )}

                {rightTab === 'audio' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {taskAudio.length > 0 ? (
                      taskAudio.map((aud) => (
                        <div key={aud.assetKey} style={{ padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D', marginBottom: '4px' }}>
                            {aud.title}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px' }}>
                            檔案：{aud.fileName}（考場指定背景音樂／網頁音效素材）
                          </div>
                          <AudioWaveformPlayer
                            src={resolveResourceUrl(aud.contentUrl)}
                            downloadUrl={resolveResourceUrl(aud.downloadUrl)}
                            downloadFileName={aud.fileName}
                            title={aud.title}
                            subtitle={`檔案：${aud.fileName}`}
                          />
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '16px', borderRadius: '12px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0', fontSize: '13px', color: '#475569' }}>
                        {groupMeta.groupLabel}（{groupMeta.taskCode}）官方素材包本身無內附 MP3 音檔需求（僅題組三、題組四、題組五含官方背景音檔）。
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="ctk-card-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => navigate(`#student/practical/sandbox?task=${selectedTask}`)}
                >
                  開啟實作沙盒與評測
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate(`#resources/practical/${selectedTask}/checklist`)}
                >
                  檢核清單頁
                </button>
              </div>
            </aside>
          </div>
            </>
          )}

          {/* Inline Expanded PDF Annotation Drawer */}
          {activePdfAsset && (
            <div style={{ marginTop: '18px' }}>
              <PdfViewerPanel
                asset={activePdfAsset}
                isAuthenticated={isAuthenticated}
                onClose={() => setActivePdfAsset(null)}
                onRequireLogin={() => openAuth('login')}
                onStateUpdated={() => setReloadTick((t) => t + 1)}
              />
            </div>
          )}
        </div>
      </main>

      {/* Interactive Zoomable Layout Architecture Modal */}
      {zoomBlueprintOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${groupMeta.groupLabel} 版型架構圖放大檢視`}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              maxWidth: '920px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#26343D' }}>
                  {groupMeta.groupLabel}（{groupMeta.taskCode}）版型架構示意圖
                </h2>
                <div style={{ fontSize: '12px', color: '#64748B' }}>
                  官方基準尺寸：{blueprint.canvasSize}
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoomBlueprintOpen(false)}>
                <X size={16} /> 關閉
              </button>
            </div>

            <PracticalHotspotDiagram
              taskNumber={selectedTask}
              onJumpToStep={(stepNum) => {
                const targetIdx = Math.max(0, Math.min(steps.length - 1, stepNum - 1));
                setActiveStepIdx(targetIdx);
                setWorkspaceMode('lesson');
                setZoomBlueprintOpen(false);
              }}
            />

            <div style={{ display: 'grid', gap: '8px', backgroundColor: '#F5F2EA', padding: '14px', borderRadius: '12px', border: '1px solid #D9D2C4', marginTop: '14px' }}>
              {blueprint.zones.map((z) => (
                <div
                  key={z.label}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: z.area === 'main' ? '#FFFFFF' : '#EEF2F6',
                    border: '1px dashed #526B7B',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <strong style={{ fontSize: '13px', color: '#26343D' }}>{z.label}</strong>
                    <span style={{ fontSize: '12px', fontFamily: 'monospace', fontWeight: 700, color: '#3D6B58' }}>
                      {z.dimensions}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>{z.hint}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="container-workspace" style={{ marginBottom: '20px' }}>
        <LongPressQuickMenu
          actions={[
            { label: '前往術科練習', onClick: () => navigate('#student/practical') },
            { label: '開啟教材中心總覽', onClick: () => navigate('#resources') },
          ]}
        >
          <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', fontSize: '13px', color: '#334155' }}>
            長按此區（或點擊右側「快速選單」）可快速切換至術科練習或教材中心總覽。
          </div>
        </LongPressQuickMenu>
      </div>

      <Footer />
    </div>
  );
};
