import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { PdfViewerPanel } from '../../components/resources/PdfViewerPanel';
import { TiltSpotlightCard } from '../../components/motion';
import { GlassSurface, GlassPanel, GlassButton } from '../../components/common';
import {
  CuratedResourceAsset,
  pdfIntelligenceApi,
  PdfResourceRecord,
  resourceApi,
  uploadUserPdfWithProgress,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import {
  deleteGuestUploadedPdfBlob,
  getGuestUploadedPdfBlob,
  listGuestUploadedPdfBlobs,
  listRecentPdfs,
  LocalRecentPdfEntry,
  LocalUploadedPdfDraft,
  saveGuestUploadedPdfBlob,
} from '../../utils/resourceLearningIdb';

interface CloudUploadRecord {
  id: string;
  pdfResourceId: string;
  assetKey: string;
  originalFileName: string;
  fileSizeBytes: number;
  visibility: string;
  createdAt: string;
  contentUrl: string;
  downloadUrl: string;
  pdfResource: PdfResourceRecord;
}

interface PdfReaderHubPageProps {
  resourceId?: string;
  initialPage?: number;
  initialQuestionId?: string;
  returnToHash?: string;
  returnLabel?: string;
  onOpenTeacherApply?: () => void;
}

export const PdfReaderHubPage: React.FC<PdfReaderHubPageProps> = ({
  resourceId,
  initialPage = 1,
  initialQuestionId,
  returnToHash,
  returnLabel,
  onOpenTeacherApply,
}) => {
  const { user, isDemoMode, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && !isDemoMode);
  const { navigate } = useNavigation();

  const primaryRole = useMemo(() => {
    const roles = user?.roles || [];
    if (roles.includes('ADMIN') || roles.includes('PLATFORM_ADMIN')) return 'ADMIN';
    if (roles.includes('TEACHER')) return 'TEACHER';
    return roles[0] || undefined;
  }, [user?.roles]);

  const [curatedPdfs, setCuratedPdfs] = useState<CuratedResourceAsset[]>([]);
  const [pdfRecords, setPdfRecords] = useState<PdfResourceRecord[]>([]);
  const [cloudUploads, setCloudUploads] = useState<CloudUploadRecord[]>([]);
  const [guestUploads, setGuestUploads] = useState<LocalUploadedPdfDraft[]>([]);
  const [recentPdfs, setRecentPdfs] = useState<LocalRecentPdfEntry[]>([]);

  const [activeAsset, setActiveAsset] = useState<CuratedResourceAsset | null>(null);
  const [activeLocalBlob, setActiveLocalBlob] = useState<Blob | null>(null);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Upload UI state
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadVisibility, setUploadVisibility] = useState<'PRIVATE' | 'AUTHENTICATED' | 'PUBLIC'>('PRIVATE');
  const [uploadMsg, setUploadMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadAllCatalogs = useCallback(async () => {
    setLoadingList(true);
    try {
      const [catRes, recRes, localRecent, localBlobs] = await Promise.all([
        resourceApi.getCatalog(),
        pdfIntelligenceApi.listResources(),
        listRecentPdfs(),
        listGuestUploadedPdfBlobs(),
      ]);

      const curated =
        catRes.success && catRes.data
          ? [...(catRes.data.officialPdfs || []), ...(catRes.data.handouts || [])]
          : [];
      const records = recRes.success && recRes.data ? recRes.data : [];
      setCuratedPdfs(curated);
      setPdfRecords(records);
      setRecentPdfs(localRecent);
      setGuestUploads(localBlobs);

      if (isAuthenticated) {
        try {
          const upRes = await pdfIntelligenceApi.listUploads();
          if (upRes.success && upRes.data) {
            setCloudUploads(upRes.data);
          }
        } catch {
          setCloudUploads([]);
        }
      } else {
        setCloudUploads([]);
      }
    } finally {
      setLoadingList(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadAllCatalogs();
  }, [loadAllCatalogs]);

  // Resolve requested resourceId cleanly
  useEffect(() => {
    if (loadingList) return;
    setRouteError(null);

    const resolveTarget = async () => {
      if (!resourceId) {
        if (!activeAsset && curatedPdfs.length > 0) {
          const defaultPdf =
            curatedPdfs.find((p) => p.assetKey.includes('173003') || p.fileName.includes('173003')) ||
            curatedPdfs[0];
          setActiveAsset(defaultPdf);
          setActiveLocalBlob(null);
        }
        return;
      }

      // 1) Check curated PDFs by assetKey or fileName
      const curatedMatch = curatedPdfs.find(
        (p) => p.assetKey === resourceId || p.fileName === resourceId
      );
      if (curatedMatch) {
        setActiveAsset(curatedMatch);
        setActiveLocalBlob(null);
        return;
      }

      // 2) Check PdfResource records (Curated or Uploaded in DB)
      const recMatch = pdfRecords.find(
        (r) => r.id === resourceId || r.resourceKey === resourceId || r.fileName === resourceId
      );
      if (recMatch) {
        setActiveAsset({
          assetKey: recMatch.resourceKey || recMatch.id,
          category: recMatch.domain === 'PRACTICAL' ? 'HANDOUT_PDF' : 'OFFICIAL_PDF',
          taskNumber: recMatch.taskNumber,
          subjectCode: recMatch.subjectCode,
          title: recMatch.title,
          fileName: recMatch.fileName,
          fileSizeBytes: recMatch.fileSizeBytes,
          mimeType: recMatch.mimeType || 'application/pdf',
          sha256: recMatch.sha256 || '',
          description: '',
          storageKey: recMatch.resourceKey || recMatch.id,
          originalRelPath: recMatch.fileName,
          mimeMismatchDetected: false,
          contentUrl: recMatch.contentUrl,
          downloadUrl: recMatch.downloadUrl,
        });
        setActiveLocalBlob(null);
        return;
      }

      // 3) Check Cloud Uploads directly by upload id or pdfResourceId
      const uploadMatch = cloudUploads.find(
        (u) => u.id === resourceId || u.pdfResourceId === resourceId || u.assetKey === resourceId
      );
      if (uploadMatch) {
        setActiveAsset({
          assetKey: uploadMatch.pdfResource.resourceKey || uploadMatch.pdfResourceId || uploadMatch.id,
          category: 'OFFICIAL_PDF',
          taskNumber: null,
          subjectCode: null,
          title: uploadMatch.pdfResource.title || uploadMatch.originalFileName,
          fileName: uploadMatch.originalFileName,
          fileSizeBytes: uploadMatch.fileSizeBytes,
          mimeType: 'application/pdf',
          sha256: uploadMatch.pdfResource.sha256 || '',
          description: '',
          storageKey: uploadMatch.assetKey,
          originalRelPath: uploadMatch.originalFileName,
          mimeMismatchDetected: false,
          contentUrl: uploadMatch.contentUrl,
          downloadUrl: uploadMatch.downloadUrl,
        });
        setActiveLocalBlob(null);
        return;
      }

      // 4) Check Guest Local Uploaded IndexedDB PDFs
      const guestMatch = await getGuestUploadedPdfBlob(resourceId);
      if (guestMatch) {
        setActiveAsset({
          assetKey: guestMatch.assetKey,
          category: 'OFFICIAL_PDF',
          taskNumber: null,
          subjectCode: null,
          title: guestMatch.title,
          fileName: guestMatch.fileName,
          fileSizeBytes: guestMatch.fileSizeBytes,
          mimeType: 'application/pdf',
          sha256: '',
          description: '本機暫存開啟檔案',
          storageKey: guestMatch.assetKey,
          originalRelPath: guestMatch.fileName,
          mimeMismatchDetected: false,
          contentUrl: '',
          downloadUrl: '',
        });
        setActiveLocalBlob(new Blob([guestMatch.bytes], { type: 'application/pdf' }));
        return;
      }

      setRouteError(`找不到指定的 PDF 教材（識別碼：${resourceId}），可能尚未上傳或沒有存取權限。`);
    };

    void resolveTarget();
  }, [loadingList, resourceId, curatedPdfs, pdfRecords, cloudUploads, activeAsset]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadMsg(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadMsg({ kind: 'err', text: '僅支援 .pdf 格式檔案。' });
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadMsg({ kind: 'err', text: '檔案大小不可超過 25 MB。' });
      return;
    }

    const titleClean = uploadTitle.trim() || file.name.replace(/\.pdf$/i, '');

    if (!isAuthenticated) {
      const localKey = `local:${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const ab = await file.arrayBuffer();
      await saveGuestUploadedPdfBlob({
        assetKey: localKey,
        title: titleClean,
        fileName: file.name,
        fileSizeBytes: file.size,
        bytes: ab,
      });
      setUploadMsg({ kind: 'ok', text: `已載入本機 PDF「${titleClean}」並暫存於瀏覽器 IndexedDB。` });
      setUploadTitle('');
      await loadAllCatalogs();
      navigate(`#resources/pdf/${encodeURIComponent(localKey)}`);
      return;
    }

    setUploading(true);
    setUploadPct(0);
    try {
      const res = await uploadUserPdfWithProgress(
        file,
        {
          title: titleClean,
          domain: primaryRole === 'ADMIN' || primaryRole === 'TEACHER' ? 'TEACHER' : 'USER_UPLOAD',
          visibility:
            primaryRole === 'ADMIN' || primaryRole === 'TEACHER'
              ? uploadVisibility
              : 'PRIVATE',
        },
        (pct) => setUploadPct(pct)
      );
      if (res.success && res.data) {
        const targetId = res.data.resource?.id || res.data.pdfResource?.id || res.data.id;
        setUploadMsg({ kind: 'ok', text: `已成功上傳「${titleClean}」！` });
        setUploadTitle('');
        await loadAllCatalogs();
        if (targetId) {
          navigate(`#resources/pdf/${encodeURIComponent(targetId)}`);
        }
      } else {
        setUploadMsg({
          kind: 'err',
          text: res.error?.message || 'PDF 上傳失敗，請確認檔案為有效 PDF。',
        });
      }
    } catch {
      setUploadMsg({ kind: 'err', text: 'PDF 上傳過程中發生網路錯誤。' });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCloudUpload = async (id: string) => {
    const res = await pdfIntelligenceApi.deleteUpload(id);
    if (res.success) {
      if (activeAsset?.assetKey === id) {
        setActiveAsset(null);
      }
      await loadAllCatalogs();
    }
  };

  const handleDeleteGuestUpload = async (assetKey: string) => {
    await deleteGuestUploadedPdfBlob(assetKey);
    if (activeAsset?.assetKey === assetKey) {
      setActiveAsset(null);
      setActiveLocalBlob(null);
    }
    await loadAllCatalogs();
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '92px', paddingBottom: '64px' }}>
        <div className="container-workspace">
          {/* Header + Upload Strip */}
          <GlassSurface
            variant="surface"
            style={{
              borderRadius: '18px',
              padding: '22px',
              marginBottom: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#3D6B58', marginBottom: '4px' }}>
                  CTK 智慧 PDF 閱讀與雙向題庫工作台
                </div>
                <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#26343D', margin: 0 }}>
                  全站 PDF 智慧閱讀、批註匯出與題庫定位中心
                </h1>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <GlassButton tone="ivory" className="btn btn-outline btn-sm" onClick={() => navigate('#resources/theory')}>
                  學科數位教材
                </GlassButton>
                <GlassButton tone="ivory" className="btn btn-outline btn-sm" onClick={() => navigate('#resources/practical')}>
                  術科數位教材
                </GlassButton>
              </div>
            </div>

            {/* Upload Private / Teaching / Local PDF Control */}
            <GlassPanel
              style={{
                padding: '14px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <Upload size={16} color="#9A783F" />
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="自訂檔案標題（選填）"
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                  minWidth: '180px',
                  backgroundColor: '#FFFFFF',
                }}
              />
              {isAuthenticated && (primaryRole === 'ADMIN' || primaryRole === 'TEACHER') && (
                <select
                  value={uploadVisibility}
                  onChange={(e) =>
                    setUploadVisibility(e.target.value as 'PRIVATE' | 'AUTHENTICATED' | 'PUBLIC')
                  }
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <option value="PRIVATE">僅限本人（私人筆記）</option>
                  <option value="AUTHENTICATED">已登入會員共享</option>
                  <option value="PUBLIC">全站公開講義</option>
                </select>
              )}

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#26343D',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: uploading ? 'wait' : 'pointer',
                }}
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <FolderOpen size={14} />}
                <span>
                  {uploading
                    ? `上傳中 ${uploadPct}%...`
                    : isAuthenticated
                      ? '上傳 PDF 至帳號空間 (上限 25MB)'
                      : '開啟本機 PDF（IndexedDB 暫存）'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={uploading}
                  onChange={(e) => void handleFileSelected(e)}
                  style={{ display: 'none' }}
                />
              </label>

              {uploadMsg && (
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: uploadMsg.kind === 'ok' ? '#2F6F4E' : '#B91C1C',
                  }}
                >
                  {uploadMsg.text}
                </span>
              )}
            </GlassPanel>
          </GlassSurface>

          {routeError && (
            <div
              role="alert"
              style={{
                padding: '16px',
                borderRadius: '12px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={18} />
              <span>{routeError}</span>
            </div>
          )}

          {/* Main Grid: Selector Sidebar + Unified PdfViewerPanel */}
          <style>{`
            .ctk-pdf-hub-grid {
              display: grid;
              grid-template-columns: 280px minmax(0, 1fr);
              gap: 18px;
              align-items: start;
            }
            @media (max-width: 960px) {
              .ctk-pdf-hub-grid {
                grid-template-columns: minmax(0, 1fr);
              }
            }
          `}</style>
          <div className="ctk-pdf-hub-grid">
            {/* Left Catalog / Uploaded / Recent Sidebar */}
            <aside
              className="ctk-glass-panel"
              style={{
                borderRadius: '14px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                maxHeight: '760px',
                overflowY: 'auto',
              }}
            >
              {recentPdfs.length > 0 && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
                    <Clock size={13} color="#BDA77E" />
                    <span>最近閱讀紀錄</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {recentPdfs.slice(0, 5).map((r) => (
                      <button
                        key={r.assetKey}
                        type="button"
                        onClick={() =>
                          navigate(`#resources/pdf/${encodeURIComponent(r.assetKey)}?page=${r.lastPage}`)
                        }
                        style={{
                          textAlign: 'left',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: '1px solid #E2E8F0',
                          backgroundColor: '#FAF8F2',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.title}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--color-brand-deep-slate)' }}>
                          上次閱讀：第 {r.lastPage} / {r.totalPages || '--'} 頁
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* User Cloud Uploads + Guest Local PDFs */}
              {(cloudUploads.length > 0 || guestUploads.length > 0) && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#3D6B58', marginBottom: '6px' }}>
                    我的上傳／本機開啟 PDF
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {cloudUploads.map((up) => {
                      const targetKey = up.pdfResourceId || up.id;
                      return (
                        <div
                          key={up.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            border: activeAsset?.assetKey === up.assetKey ? '1px solid #26343D' : '1px solid #E2E8F0',
                            backgroundColor: activeAsset?.assetKey === up.assetKey ? '#F5F2EA' : '#FFFFFF',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => navigate(`#resources/pdf/${encodeURIComponent(targetKey)}`)}
                            style={{ flex: 1, textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', minWidth: 0, padding: 0 }}
                          >
                            <div style={{ fontSize: '12px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {up.pdfResource?.title || up.originalFileName}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--color-brand-deep-slate)' }}>
                              {formatBytes(up.fileSizeBytes)} · {up.visibility}
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={`刪除 ${up.originalFileName}`}
                            onClick={() => void handleDeleteCloudUpload(targetKey)}
                            style={{ border: 'none', background: 'none', color: '#B91C1C', cursor: 'pointer', padding: '2px' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                    {guestUploads.map((g) => (
                      <div
                        key={g.assetKey}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: activeAsset?.assetKey === g.assetKey ? '1px solid #26343D' : '1px solid #E2E8F0',
                          backgroundColor: activeAsset?.assetKey === g.assetKey ? '#F5F2EA' : '#FFFFFF',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => navigate(`#resources/pdf/${encodeURIComponent(g.assetKey)}`)}
                          style={{ flex: 1, textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', minWidth: 0, padding: 0 }}
                        >
                          <div style={{ fontSize: '12px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {g.title}
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--color-brand-deep-slate)' }}>
                            本機檔 · {formatBytes(g.fileSizeBytes)}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`刪除 ${g.title}`}
                          onClick={() => void handleDeleteGuestUpload(g.assetKey)}
                          style={{ border: 'none', background: 'none', color: '#B91C1C', cursor: 'pointer', padding: '2px' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Curated Official & Handout PDFs */}
              <div>
                {activeAsset && (
                  <TiltSpotlightCard
                    className="ctk-hover-zoom-card"
                    style={{
                      marginBottom: '12px',
                      padding: '12px',
                      borderRadius: '12px',
                      border: '1px solid #D9D2C4',
                      background: 'linear-gradient(145deg, #FAF8F2 0%, #FFFFFF 100%)',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-brand-gold-text)', marginBottom: '4px' }}>
                      目前開啟教材預覽
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                      {activeAsset.title}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--color-brand-deep-slate)' }}>
                      {activeAsset.fileName} · {formatBytes(activeAsset.fileSizeBytes)}
                    </div>
                  </TiltSpotlightCard>
                )}
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
                  <BookOpen size={13} color="#3D6B58" />
                  <span>平台精選教材與官方 PDF ({curatedPdfs.length})</span>
                </div>
                <div className="ctk-filterable-grid" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {curatedPdfs.map((pdf) => {
                    const active = activeAsset?.assetKey === pdf.assetKey;
                    const rec = pdfRecords.find((r) => r.resourceKey === pdf.assetKey);
                    return (
                      <button
                        key={pdf.assetKey}
                        type="button"
                        className="ctk-hover-zoom-card"
                        onClick={() => navigate(`#resources/pdf/${encodeURIComponent(pdf.assetKey)}`)}
                        style={{
                          textAlign: 'left',
                          padding: '7px 9px',
                          borderRadius: '8px',
                          border: active ? '1px solid #26343D' : '1px solid #E2E8F0',
                          backgroundColor: active ? '#26343D' : '#FFFFFF',
                          color: active ? '#FFFFFF' : '#1E293B',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {pdf.title}
                        </div>
                        <div style={{ fontSize: '10px', opacity: active ? 0.85 : 0.7 }}>
                          {pdf.fileName}
                          {rec && (rec.linkCount || 0) > 0 ? ` · ${rec.linkCount} 題對照` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Right Active PDF Viewer */}
            <GlassSurface variant="surface" padding="10px" style={{ minWidth: 0 }}>
              {loadingList && !activeAsset ? (
                <div style={{ padding: '48px', textAlign: 'center', backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid var(--border-default)' }}>
                  <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 10px' }} />
                  <div style={{ fontSize: '14px', color: '#475569' }}>正在載入智慧 PDF 閱讀器...</div>
                </div>
              ) : activeAsset ? (
                <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px' }}>
                  <PdfViewerPanel
                    asset={activeAsset}
                    initialPage={initialPage}
                    initialQuestionId={initialQuestionId}
                    returnHref={returnToHash}
                    returnLabel={returnLabel || (returnToHash ? '返回題目解析' : undefined)}
                    onNavigateBack={
                      returnToHash ? () => navigate(returnToHash) : undefined
                    }
                    isAuthenticated={isAuthenticated}
                    userRole={primaryRole}
                    localBlob={activeLocalBlob}
                    onRequireLogin={() => openAuth('login')}
                    onStateUpdated={() => void loadAllCatalogs()}
                  />
                </div>
              ) : (
                <div style={{ padding: '48px', textAlign: 'center', backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid var(--border-default)', color: '#64748B' }}>
                  <FileText size={32} style={{ margin: '0 auto 8px' }} />
                  請從左側選擇一份 PDF 教材，或於上方開啟您的私人 PDF 檔案。
                </div>
              )}
            </GlassSurface>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
