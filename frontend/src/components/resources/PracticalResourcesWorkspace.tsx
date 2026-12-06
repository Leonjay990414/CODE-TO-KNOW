import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  Download,
  Code2,
  Eye,
  ExternalLink,
  Copy,
  Check,
  ShieldAlert,
  Archive,
  Layers,
  GitCompare,
  Lock,
  Info,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  resourceApi,
  ResourceCatalogResponse,
  PracticalCodeBundleResponse,
  CuratedResourceAsset,
  resolveResourceUrl,
} from '../../services/api';
import { PRACTICAL_GROUP_METAS, formatBytes, getAssetsForTask } from '../../data/ctkResourceCatalog';
import { PdfViewerPanel } from './PdfViewerPanel';
import { AudioPairingPlayer } from './AudioPairingPlayer';
import { PracticalHotspotDiagram } from './PracticalHotspotDiagram';

interface PracticalResourcesWorkspaceProps {
  initialTaskNumber?: number;
  onOpenSandbox?: (taskId: number) => void;
  onOpenLesson?: (taskId: number, stepNumber?: number) => void;
}

export const PracticalResourcesWorkspace: React.FC<PracticalResourcesWorkspaceProps> = ({
  initialTaskNumber = 1,
  onOpenSandbox,
  onOpenLesson,
}) => {
  const { user, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && user.id !== 'demo-student' && user.id !== 'demo-teacher');

  const [selectedTask, setSelectedTask] = useState<number>(
    initialTaskNumber >= 1 && initialTaskNumber <= 5 ? initialTaskNumber : 1
  );
  const [subTab, setSubTab] = useState<'overview' | 'handouts' | 'diagram' | 'code' | 'starter'>('overview');

  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [activePdfAsset, setActivePdfAsset] = useState<CuratedResourceAsset | null>(null);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);

  const [edition, setEdition] = useState<'teaching' | 'original'>('teaching');
  const [codeBundle, setCodeBundle] = useState<PracticalCodeBundleResponse | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('index.html');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  useEffect(() => {
    if (initialTaskNumber >= 1 && initialTaskNumber <= 5) {
      setSelectedTask(initialTaskNumber);
    }
  }, [initialTaskNumber]);

  // Fetch resource catalog once
  useEffect(() => {
    let mounted = true;
    resourceApi
      .getCatalog()
      .then((res) => {
        if (!mounted) return;
        if (res.success && res.data) {
          setCatalog(res.data);
          setCatalogError(null);
        } else {
          setCatalogError(res.error?.message || '無法載入教材資源目錄');
        }
      })
      .catch((err) => {
        if (mounted) {
          setCatalogError(err instanceof Error ? err.message : '無法連線教材資源目錄');
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch code bundle when task/edition/auth changes
  useEffect(() => {
    let mounted = true;
    if (!isAuthenticated) {
      setCodeBundle(null);
      setCodeError('AUTH_REQUIRED');
      return;
    }
    setCodeError(null);
    resourceApi
      .getPracticalCode(selectedTask, edition)
      .then((res) => {
        if (!mounted) return;
        if (res.success && res.data) {
          setCodeBundle(res.data);
          const firstCode = res.data.files.find((f) => f.path === 'index.html') || res.data.files.find((f) => f.isCode);
          setSelectedFilePath(firstCode?.path || res.data.files[0]?.path || 'index.html');
        } else {
          setCodeError(res.error?.message || '無法載入參考程式碼');
        }
      })
      .catch((err) => {
        if (mounted) setCodeError(err instanceof Error ? err.message : '載入程式碼失敗');
      });
    return () => {
      mounted = false;
    };
  }, [selectedTask, edition, isAuthenticated]);

  const groupMeta = PRACTICAL_GROUP_METAS.find((g) => g.taskNumber === selectedTask) || PRACTICAL_GROUP_METAS[0];
  const taskAssets = getAssetsForTask(catalog, selectedTask);
  const fullB13Archive = catalog?.starterDownloads.find((d) => d.category === 'OFFICIAL_7Z') || null;
  const officialB12Pdf = catalog?.officialPdfs.find((p) => p.fileName === '173003B12.pdf') || null;
  const officialOtherPdfs = catalog?.officialPdfs.filter((p) => p.fileName !== '173003B12.pdf') || [];
  const taskChanges = catalog?.editionChanges.filter((c) => c.taskNumber === selectedTask) || [];

  const activeCodeFile = codeBundle?.files.find((f) => f.path === selectedFilePath) || null;
  const previewFrameUrl = resolveResourceUrl(`/api/resources/preview/${edition}/${selectedTask}/index.html`);

  const handleCopyCode = async (text: string, path: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', paddingBottom: '40px' }}>
      {/* Unified Group Switcher: 題組一 ~ 題組五 */}
      <div
        className="card"
        style={{
          padding: '16px',
          backgroundColor: '#FFFFFF',
          border: '1px solid var(--border-default)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
              17300 網頁設計丙級｜老師原始教材與成品整合中心
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
              統一收錄題組一、題組二、題組三、題組四、題組五之講師 PDF、173003B13 原始試作包、互動圖解與雙版本網頁程式碼。
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {onOpenLesson && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onOpenLesson(selectedTask, 1)}>
                分步教學
              </button>
            )}
            {onOpenSandbox && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenSandbox(selectedTask)}>
                開啟線上實作沙盒
              </button>
            )}
          </div>
        </div>

        {/* 5 Task Group Buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {PRACTICAL_GROUP_METAS.map((g) => {
            const active = g.taskNumber === selectedTask;
            return (
              <button
                key={g.taskNumber}
                type="button"
                data-testid={`resource-group-tab-${g.taskNumber}`}
                onClick={() => {
                  setSelectedTask(g.taskNumber);
                  setActivePdfAsset(null);
                }}
                style={{
                  flex: '1 1 160px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: active ? '2px solid #5A7D6C' : '1px solid #CBD5E1',
                  backgroundColor: active ? '#F2F7F4' : '#FFFFFF',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 700, color: active ? '#2E4C3E' : '#5A7D6C' }}>
                  {g.groupLabel} · {g.taskCode}
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B', marginTop: '2px' }}>
                  {g.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Truthful Directory & 3D Scan Notice */}
      {catalog?.directoryDiscovery && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: '#FAF8F2',
            border: '1px solid #E2D9C5',
            fontSize: '12px',
            color: '#475569',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Info size={16} color="#8D6E63" />
            <span>
              <strong>盤點實況：</strong>
              已索引原始檔案 <strong>{catalog.summary.totalIndexedOriginalFiles}</strong> 筆（含 173003B13 內部 95 檔、無漏缺）；
              實測不存在名為「3D」資料夾或 3D 模型檔。
            </span>
          </div>
          {officialB12Pdf && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setActivePdfAsset(officialB12Pdf);
                setActivePdfPage(1);
                setSubTab('handouts');
              }}
            >
              <FileText size={14} />
              <span style={{ marginLeft: '4px' }}>查閱 173003B12 官方術科題本</span>
            </button>
          )}
        </div>
      )}

      {catalogError && (
        <div style={{ padding: '12px 16px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', color: '#991B1B', fontSize: '13px' }}>
          {catalogError}
        </div>
      )}

      {/* Workspace Navigation Subtabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
        {[
          { id: 'overview', label: `${groupMeta.groupLabel} 教材總覽`, icon: Layers },
          { id: 'handouts', label: `老師講義與 PDF (${taskAssets.handouts.length} 冊)`, icon: BookOpen },
          { id: 'diagram', label: '互動架構圖解', icon: GitCompare },
          { id: 'code', label: '程式碼與雙版本預覽', icon: Code2 },
          { id: 'starter', label: `素材下載與音訊 (${groupMeta.starterCount} 檔)`, icon: Archive },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`resource-subtab-${tab.id}`}
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Inline / Expanded PDF Viewer when selected */}
      {activePdfAsset && (
        <PdfViewerPanel
          asset={activePdfAsset}
          initialPage={activePdfPage}
          isAuthenticated={isAuthenticated}
          onClose={() => setActivePdfAsset(null)}
          onRequireLogin={() => openAuth('login')}
        />
      )}

      {/* TAB 1: Overview */}
      {subTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
          <div className="card" style={{ padding: '18px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#5A7D6C' }}>{groupMeta.groupLabel} 規格與核心考點</div>
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '6px 0 8px' }}>{groupMeta.title}</h3>
            <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, margin: '0 0 10px' }}>
              {groupMeta.layoutSpec}
            </p>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.6, margin: 0 }}>
              {groupMeta.highlightNote}
            </p>
          </div>

          <div className="card" style={{ padding: '18px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#8D6E63', marginBottom: '8px' }}>
              老師教學講義 PDF ({taskAssets.handouts.length} 份)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {taskAssets.handouts.map((pdf) => (
                <div
                  key={pdf.assetKey}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pdf.title}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>{formatBytes(pdf.fileSizeBytes)}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setActivePdfAsset(pdf);
                      setActivePdfPage(1);
                    }}
                  >
                    線上閱讀
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '18px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>
              快速操作與修正紀錄
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSubTab('diagram')}>
                開啟 {groupMeta.groupLabel} 互動版面圖解
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSubTab('code')}>
                開啟原始版 vs 修正教學版預覽與程式碼
              </button>
              {taskAssets.starterZip && isAuthenticated && (
                <a
                  href={resolveResourceUrl(taskAssets.starterZip.downloadUrl)}
                  download={taskAssets.starterZip.fileName}
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: 'none', justifyContent: 'center' }}
                >
                  <Download size={14} />
                  <span style={{ marginLeft: '4px' }}>
                    下載 {groupMeta.groupLabel} 官方試作素材包 ({formatBytes(taskAssets.starterZip.fileSizeBytes)})
                  </span>
                </a>
              )}
              {taskChanges.length > 0 && (
                <div style={{ fontSize: '12px', padding: '8px 10px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '6px', color: '#92400E' }}>
                  本題組提供 {taskChanges.length} 項「修正教學版」修復項目，完整對比於程式碼分頁檢視。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Handouts & Official PDFs */}
      {subTab === 'handouts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card" style={{ padding: '18px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>
              {groupMeta.groupLabel} 老師操作講義
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {taskAssets.handouts.map((pdf) => (
                <div key={pdf.assetKey} style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontWeight: 700, fontSize: '14px' }}>{pdf.title}</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>
                    原始檔名：{pdf.fileName} · {formatBytes(pdf.fileSizeBytes)}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setActivePdfAsset(pdf);
                        setActivePdfPage(1);
                      }}
                    >
                      開啟閱讀器
                    </button>
                    {isAuthenticated && (
                      <a
                        href={resolveResourceUrl(pdf.downloadUrl)}
                        download={pdf.fileName}
                        className="btn btn-outline btn-sm"
                        style={{ textDecoration: 'none' }}
                      >
                        下載
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '18px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>
              勞動部官方參考文件與流程手冊
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {[...(officialB12Pdf ? [officialB12Pdf] : []), ...officialOtherPdfs].map((pdf) => (
                <div key={pdf.assetKey} style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px' }}>{pdf.title}</span>
                    {pdf.category === 'OTHER_CERT' && (
                      <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '999px', backgroundColor: '#FFF3E0', color: '#C2410C', fontWeight: 700 }}>
                        跨職類
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>{pdf.description}</div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setActivePdfAsset(pdf);
                        setActivePdfPage(1);
                      }}
                    >
                      檢視 PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Interactive Hotspot Layout Diagram */}
      {subTab === 'diagram' && (
        <div className="card" style={{ padding: '18px' }}>
          <PracticalHotspotDiagram taskNumber={selectedTask} />
        </div>
      )}

      {/* TAB 4: Dual-Edition Source Code + Isolated Sandboxed Preview */}
      {subTab === 'code' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Edition Selector & Security Explanation */}
          <div className="card" style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>雙版本參考解答對比與安全隔離預覽</span>
                <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#EBF2EE', color: '#2E4C3E', fontWeight: 700 }}>
                  Null-Origin Sandbox 隔離
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                原始參考版完整保留老師解答；修正教學版修復了試題規格遺漏項（含標楷體字樣、背景圖與除錯清理）。
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                data-testid="edition-switch-teaching"
                className={`btn btn-sm ${edition === 'teaching' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setEdition('teaching')}
              >
                修正教學版（推薦學習）
              </button>
              <button
                type="button"
                data-testid="edition-switch-original"
                className={`btn btn-sm ${edition === 'original' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setEdition('original')}
              >
                原版參考解答（逐字保留）
              </button>
              <a
                href={previewFrameUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <ExternalLink size={14} />
                <span>新分頁開啟隔離預覽</span>
              </a>
            </div>
          </div>

          {/* Changelog Cards for this Task */}
          {taskChanges.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {taskChanges.map((ch) => (
                <div
                  key={`${ch.taskNumber}-${ch.filePath}`}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#FFFDF6',
                    border: '1px solid #F3E3B8',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#92400E', marginBottom: '4px' }}>
                    [{ch.changeCategory}] {ch.filePath} {ch.specRef ? `（依據：${ch.specRef}）` : ''}
                  </div>
                  <div style={{ color: '#475569' }}>
                    <strong>原版：</strong>{ch.beforeSummary} → <strong>教學修正版：</strong>{ch.afterSummary}
                  </div>
                  <div style={{ color: '#64748B', marginTop: '2px' }}>說明：{ch.reason}</div>
                </div>
              ))}
            </div>
          )}

          {/* Code Viewer & Live Sandboxed iframe */}
          {!isAuthenticated || codeError === 'AUTH_REQUIRED' ? (
            <div className="card" style={{ padding: '28px', textAlign: 'center' }}>
              <Lock size={28} color="#5A7D6C" style={{ margin: '0 auto 10px' }} />
              <h4 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
                參考解答原始碼檢視需登入學員／教師帳號
              </h4>
              <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '12px' }}>
                登入後即可檢視並複製 HTML / CSS / JavaScript 完整程式碼與檔案樹。
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth('login')}>
                登入解鎖程式碼檢視
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(220px, 260px) minmax(0, 1fr)',
                gap: '16px',
                alignItems: 'start',
              }}
              className="responsive-code-grid"
            >
              {/* File Tree */}
              <div className="card" style={{ padding: '12px', maxHeight: '540px', overflowY: 'auto' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px', color: '#475569' }}>
                  檔案清單 ({codeBundle?.fileCount || 0})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {codeBundle?.files.map((f) => {
                    const active = f.path === selectedFilePath;
                    return (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => setSelectedFilePath(f.path)}
                        style={{
                          textAlign: 'left',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: active ? '1px solid #5A7D6C' : '1px solid transparent',
                          backgroundColor: active ? '#EBF2EE' : 'transparent',
                          fontSize: '12px',
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '4px',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {f.path}
                        </span>
                        {f.isOverriddenInTeaching && (
                          <span style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', backgroundColor: '#FEF3C7', color: '#92400E' }}>
                            已修正
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active File Content */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '10px 14px',
                    backgroundColor: '#1E293B',
                    color: '#F8FAFC',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '12px', fontFamily: 'monospace' }}>
                    {selectedFilePath} {activeCodeFile ? `(${formatBytes(activeCodeFile.sizeBytes)})` : ''}
                  </span>
                  {activeCodeFile?.content && (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeCodeFile.content!, activeCodeFile.path)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        backgroundColor: '#334155',
                        border: '1px solid #475569',
                        color: '#FFFFFF',
                        fontSize: '11px',
                        cursor: 'pointer',
                      }}
                    >
                      {copiedPath === activeCodeFile.path ? <Check size={13} color="#4ADE80" /> : <Copy size={13} />}
                      <span>{copiedPath === activeCodeFile.path ? '已複製' : '複製程式碼'}</span>
                    </button>
                  )}
                </div>

                {activeCodeFile?.isCode ? (
                  <pre
                    style={{
                      margin: 0,
                      padding: '14px',
                      backgroundColor: '#0F172A',
                      color: '#E2E8F0',
                      fontSize: '12px',
                      lineHeight: 1.55,
                      overflow: 'auto',
                      maxHeight: '480px',
                    }}
                  >
                    <code>{activeCodeFile.content}</code>
                  </pre>
                ) : (
                  <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
                    此檔案為圖片或二進位媒體素材（{activeCodeFile?.extension}），SHA-256：<code>{activeCodeFile?.sha256.slice(0, 16)}...</code>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Sandboxed Preview Iframe (NEVER includes allow-same-origin) */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '10px 14px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                <Eye size={15} color="#5A7D6C" />
                <span>即時隔離成品預覽 ({edition === 'teaching' ? '修正教學版' : '原版參考解答'}) — 1024×768 響應式縮放框</span>
              </div>
              <span style={{ fontSize: '11px', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldAlert size={13} color="#D97706" />
                <span>已啟用 CSP + iframe sandbox 隔離（禁止存取主站 Cookie/Token）</span>
              </span>
            </div>
            <div style={{ backgroundColor: '#E2E8F0', padding: '12px', overflowX: 'auto' }}>
              <iframe
                key={`${edition}-${selectedTask}`}
                title={`${groupMeta.groupLabel} 隔離成品預覽`}
                src={previewFrameUrl}
                sandbox="allow-scripts allow-forms allow-modals allow-popups"
                style={{
                  width: '100%',
                  minWidth: '320px',
                  height: '620px',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  backgroundColor: '#FFFFFF',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Starter Kits (173003B13) + Task Audio Track */}
      {subTab === 'starter' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Full B13 + Per-Task Zip */}
          <div className="card" style={{ padding: '18px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '10px' }}>
              勞動部官方 173003B13 原始檢定試作檔案與分組下載
            </h3>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '14px' }}>
              提供完整官方壓縮包 <code>173003B13.7z</code>（共 95 檔）及依題組拆分之快速下載 ZIP。
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {taskAssets.starterZip && (
                isAuthenticated ? (
                  <a
                    href={resolveResourceUrl(taskAssets.starterZip.downloadUrl)}
                    download={taskAssets.starterZip.fileName}
                    className="btn btn-primary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={14} />
                    <span style={{ marginLeft: '6px' }}>
                      下載 {groupMeta.groupLabel} 專屬素材包 ({formatBytes(taskAssets.starterZip.fileSizeBytes)})
                    </span>
                  </a>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth('login')}>
                    登入下載 {groupMeta.groupLabel} 素材包
                  </button>
                )
              )}

              {fullB13Archive && (
                isAuthenticated ? (
                  <a
                    href={resolveResourceUrl(fullB13Archive.downloadUrl)}
                    download={fullB13Archive.fileName}
                    className="btn btn-outline btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Archive size={14} />
                    <span style={{ marginLeft: '6px' }}>
                      下載完整 173003B13.7z 官方壓縮檔 ({formatBytes(fullB13Archive.fileSizeBytes)})
                    </span>
                  </a>
                ) : (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openAuth('login')}>
                    登入下載完整 173003B13.7z
                  </button>
                )
              )}
            </div>
          </div>

          {/* Task Audio Pairing Player (Set 3/4/5) */}
          {taskAssets.audioPairing && (
            <AudioPairingPlayer
              pairing={taskAssets.audioPairing}
              audioAsset={taskAssets.audioAsset}
              isAuthenticated={isAuthenticated}
              onRequireLogin={() => openAuth('login')}
            />
          )}

          {/* Individual Starter File List */}
          <div className="card" style={{ padding: '18px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '10px' }}>
              {groupMeta.groupLabel} ({groupMeta.taskCode}) 官方原始試作素材明細（共 {taskAssets.starterFiles.length} 檔）
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '8px' }}>
              {taskAssets.starterFiles.map((sf) => (
                <div
                  key={sf.assetKey}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {sf.fileName}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748B' }}>
                      {sf.mimeType} · {formatBytes(sf.fileSizeBytes)}
                      {sf.mimeMismatchDetected ? ' (已偵測封裝差異)' : ''}
                    </div>
                  </div>
                  {isAuthenticated && (
                    <a
                      href={resolveResourceUrl(sf.downloadUrl)}
                      download={sf.fileName}
                      style={{ color: '#26343D', padding: '4px', flexShrink: 0 }}
                      title={`下載 ${sf.fileName}`}
                    >
                      <Download size={14} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .responsive-code-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};
