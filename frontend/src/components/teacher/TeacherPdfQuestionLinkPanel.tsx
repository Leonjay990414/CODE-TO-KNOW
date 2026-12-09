import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  pdfIntelligenceApi,
  PdfLinkedQuestionDetail,
  PdfQuestionLinkItem,
  PdfResourceRecord,
  resolveResourceUrl,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import { useNavigation } from '../../context/NavigationContext';

type DragAction =
  | {
      kind: 'move';
      linkId: string;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | {
      kind: 'resize';
      linkId: string;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | {
      kind: 'draw';
      startNormX: number;
      startNormY: number;
    };

export const TeacherPdfQuestionLinkPanel: React.FC = () => {
  const { navigate } = useNavigation();

  const [resources, setResources] = useState<PdfResourceRecord[]>([]);
  const [selectedResourceId, setSelectedResourceId] = useState<string>('');
  const [links, setLinks] = useState<PdfQuestionLinkItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Filters & batch selection
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'NEEDS_REVIEW' | 'REJECTED'>('ALL');
  const [linkSearch, setLinkSearch] = useState('');
  const [selectedLinkIds, setSelectedLinkIds] = useState<Set<string>>(new Set());

  // Embedded PDF canvas editor state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [drawNewMode, setDrawNewMode] = useState(false);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [draftBoxRect, setDraftBoxRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pendingNewBox, setPendingNewBox] = useState<{
    pageNumber: number;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  // Undo stack for box position tweaks
  const [undoSnapshot, setUndoSnapshot] = useState<Record<string, { x: number; y: number; width: number; height: number }>>({});
  const dragRef = useRef<DragAction | null>(null);

  // Question search picker for creating / rebinding link
  const [questionQuery, setQuestionQuery] = useState('');
  const [questionCandidates, setQuestionCandidates] = useState<PdfLinkedQuestionDetail[]>([]);

  // Version bump form state
  const [bumpOpen, setBumpOpen] = useState(false);
  const [bumpTag, setBumpTag] = useState('');
  const [bumpReason, setBumpReason] = useState('官方新版修訂發佈');

  const selectedResource = useMemo(
    () => resources.find((r) => r.id === selectedResourceId) || null,
    [resources, selectedResourceId]
  );

  const loadResources = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await pdfIntelligenceApi.listResources();
      if (res.success && res.data) {
        setResources(res.data);
        if (!selectedResourceId && res.data.length > 0) {
          const preferred =
            res.data.find((i) => i.fileName.includes('173003A17')) || res.data[0];
          setSelectedResourceId(preferred.id);
        }
      }
    } finally {
      setLoadingList(false);
    }
  }, [selectedResourceId]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const loadLinks = useCallback(async (resId: string) => {
    if (!resId) return;
    setLoadingLinks(true);
    setSelectedLinkIds(new Set());
    try {
      const res = await pdfIntelligenceApi.getPdfQuestions(resId);
      if (res.success && res.data) {
        setLinks(res.data.links);
      }
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  useEffect(() => {
    if (selectedResourceId) {
      setPageNumber(1);
      setSelectedBoxId(null);
      setUndoSnapshot({});
      void loadLinks(selectedResourceId);
    }
  }, [selectedResourceId, loadLinks]);

  // Load actual PDF binary into PDF.js for interactive box editor
  useEffect(() => {
    if (!selectedResource) return;
    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadDoc() {
      setPdfLoading(true);
      try {
        const targetUrl = resolveResourceUrl(selectedResource!.contentUrl);
        const resp = await fetch(targetUrl, { credentials: 'include' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const buf = await resp.arrayBuffer();
        const task = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        activeDoc = await task.promise;
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        pdfDocRef.current = activeDoc;
        setNumPages(activeDoc.numPages);
      } catch {
        pdfDocRef.current = null;
        setNumPages(selectedResource?.pageCount || 0);
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    }

    void loadDoc();
    return () => {
      cancelled = true;
      if (activeDoc) {
        void (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
      }
      pdfDocRef.current = null;
    };
  }, [selectedResource]);

  // Render active page on canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || pdfLoading || pageNumber < 1 || pageNumber > doc.numPages) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      const page = await doc!.getPage(pageNumber);
      if (cancelled) return;
      const vp = page.getViewport({ scale: 1.05 });
      canvas!.width = Math.floor(vp.width);
      canvas!.height = Math.floor(vp.height);
      const ctx = canvas!.getContext('2d');
      if (!ctx) return;
      renderTask = page.render({ canvasContext: ctx, viewport: vp, canvas: canvas! });
      await renderTask.promise;
    }

    void renderPage().catch(() => {});
    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pageNumber, numPages, pdfLoading]);

  // Search questions for pending new box
  useEffect(() => {
    if (!pendingNewBox) return;
    let active = true;
    void (async () => {
      const res = await pdfIntelligenceApi.searchQuestions(
        questionQuery,
        selectedResource?.subjectCode || undefined,
        20
      );
      if (active && res.success && res.data) {
        setQuestionCandidates(res.data);
      }
    })();
    return () => {
      active = false;
    };
  }, [pendingNewBox, questionQuery, selectedResource?.subjectCode]);

  const pageLinks = useMemo(
    () => links.filter((l) => l.pageNumber === pageNumber),
    [links, pageNumber]
  );

  const filteredLinks = useMemo(() => {
    const kw = linkSearch.trim().toLowerCase();
    return links.filter((l) => {
      if (statusFilter === 'VERIFIED' && l.verificationStatus !== 'VERIFIED') {
        return false;
      }
      if (statusFilter === 'NEEDS_REVIEW' && l.verificationStatus !== 'NEEDS_REVIEW') {
        return false;
      }
      if (statusFilter === 'REJECTED' && l.verificationStatus !== 'REJECTED') {
        return false;
      }
      if (!kw) return true;
      return (
        String(l.officialNumber || '').toLowerCase().includes(kw) ||
        l.questionKey.toLowerCase().includes(kw) ||
        (l.question?.questionText || '').toLowerCase().includes(kw)
      );
    });
  }, [links, statusFilter, linkSearch]);

  const stats = useMemo(() => {
    let verified = 0;
    let review = 0;
    let rejected = 0;
    for (const l of links) {
      if (l.verificationStatus === 'VERIFIED') verified++;
      else if (l.verificationStatus === 'NEEDS_REVIEW') review++;
      else if (l.verificationStatus === 'REJECTED') rejected++;
    }
    return { total: links.length, verified, review, rejected };
  }, [links]);

  // Pointer handlers for interactive move / resize / draw box on stageRef
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawNewMode || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    dragRef.current = { kind: 'draw', startNormX: x, startNormY: y };
    setDraftBoxRect({ x, y, w: 0, h: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();

    if (d.kind === 'draw') {
      const curX = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const curY = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
      setDraftBoxRect({
        x: Math.min(d.startNormX, curX),
        y: Math.min(d.startNormY, curY),
        w: Math.abs(curX - d.startNormX),
        h: Math.abs(curY - d.startNormY),
      });
      return;
    }

    const dx = (e.clientX - d.startMouseX) / Math.max(1, rect.width);
    const dy = (e.clientY - d.startMouseY) / Math.max(1, rect.height);

    setLinks((prev) =>
      prev.map((l) => {
        if (l.id !== d.linkId) return l;
        if (d.kind === 'move') {
          return {
            ...l,
            x: Number(Math.min(1 - d.origW, Math.max(0, d.origX + dx)).toFixed(4)),
            y: Number(Math.min(1 - d.origH, Math.max(0, d.origY + dy)).toFixed(4)),
          };
        }
        return {
          ...l,
          width: Number(Math.min(1 - d.origX, Math.max(0.04, d.origW + dx)).toFixed(4)),
          height: Number(Math.min(1 - d.origY, Math.max(0.03, d.origH + dy)).toFixed(4)),
        };
      })
    );
  };

  const handleStagePointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;

    if (d.kind === 'draw') {
      if (draftBoxRect && draftBoxRect.w > 0.03 && draftBoxRect.h > 0.02) {
        setPendingNewBox({ pageNumber, ...draftBoxRect });
        setDrawNewMode(false);
      }
      setDraftBoxRect(null);
    }
  };

  const handleSaveSelectedGeometry = async (link: PdfQuestionLinkItem) => {
    setActionBusy(true);
    try {
      const res = await pdfIntelligenceApi.updateLink(link.id, {
        x: link.x,
        y: link.y,
        width: link.width,
        height: link.height,
        verificationStatus: 'VERIFIED',
      });
      if (res.success) {
        setStatusBanner({
          kind: 'ok',
          text: `已儲存第 ${link.pageNumber} 頁題號 #${link.officialNumber || link.questionKey} 框選座標。`,
        });
        setUndoSnapshot((prev) => {
          const next = { ...prev };
          delete next[link.id];
          return next;
        });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleUndoBoxChange = (linkId: string) => {
    const snap = undoSnapshot[linkId];
    if (!snap) return;
    setLinks((prev) => prev.map((l) => (l.id === linkId ? { ...l, ...snap } : l)));
    setUndoSnapshot((prev) => {
      const next = { ...prev };
      delete next[linkId];
      return next;
    });
  };

  const handleAutoDetect = async () => {
    if (!selectedResource) return;
    setActionBusy(true);
    setStatusBanner(null);
    try {
      const res = await pdfIntelligenceApi.autoDetect(selectedResource.id, true);
      if (res.success && res.data) {
        setStatusBanner({
          kind: 'ok',
          text: `${res.data.message || '自動偵測完成'}（辨識 ${res.data.detectedCount} 筆 · 寫入待複核 ${res.data.persistedCount || 0} 筆）`,
        });
        await loadLinks(selectedResource.id);
        await loadResources();
      } else {
        setStatusBanner({
          kind: 'err',
          text: res.error?.message || '自動對照執行失敗',
        });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleBatchConfirm = async (action: 'VERIFY' | 'REJECT') => {
    if (!selectedResource) return;
    const ids =
      selectedLinkIds.size > 0
        ? Array.from(selectedLinkIds)
        : links.filter((l) => l.verificationStatus === 'NEEDS_REVIEW').map((l) => l.id);
    if (ids.length === 0) {
      setStatusBanner({ kind: 'err', text: '沒有可批次處理的連結紀錄（請先勾選或切換至待複核項目）。' });
      return;
    }
    setActionBusy(true);
    try {
      const res = await pdfIntelligenceApi.batchConfirm(selectedResource.id, ids, action);
      if (res.success && res.data) {
        setStatusBanner({
          kind: 'ok',
          text: `已批次${action === 'VERIFY' ? '確認' : '退回'} ${res.data.updatedCount} 筆題目對照。`,
        });
        await loadLinks(selectedResource.id);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteLink = async (id: string) => {
    setActionBusy(true);
    try {
      const res = await pdfIntelligenceApi.deleteLink(id);
      if (res.success) {
        setLinks((prev) => prev.filter((l) => l.id !== id));
        setStatusBanner({ kind: 'ok', text: '已刪除該筆 PDF 題目定位框選。' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleBindNewBox = async (q: PdfLinkedQuestionDetail) => {
    if (!pendingNewBox || !selectedResource) return;
    setActionBusy(true);
    try {
      const res = await pdfIntelligenceApi.createLink({
        pdfResourceId: selectedResource.id,
        questionKey: q.questionKey,
        questionId: q.questionId,
        officialNumber: q.officialNumber,
        pageNumber: pendingNewBox.pageNumber,
        x: pendingNewBox.x,
        y: pendingNewBox.y,
        width: pendingNewBox.w,
        height: pendingNewBox.h,
        verificationStatus: 'VERIFIED',
      });
      if (res.success) {
        setPendingNewBox(null);
        setStatusBanner({ kind: 'ok', text: `已於第 ${pendingNewBox.pageNumber} 頁建立題目 #${q.officialNumber} 定位！` });
        await loadLinks(selectedResource.id);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleBumpVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResource) return;
    setActionBusy(true);
    try {
      const res = await pdfIntelligenceApi.bumpVersion(selectedResource.id, {
        versionTag: bumpTag.trim() || `v${selectedResource.versionNumber + 1}`,
        notes: bumpReason.trim() || '教材改版重新定位',
      });
      if (res.success && res.data) {
        setBumpOpen(false);
        setBumpTag('');
        setStatusBanner({
          kind: 'ok',
          text: `已升級至 v${res.data.resource.versionNumber}，${res.data.migratedLinksForReviewCount} 筆既有定位已標為待複核。`,
        });
        await loadResources();
        await loadLinks(selectedResource.id);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const selectedBoxObj = selectedBoxId ? links.find((l) => l.id === selectedBoxId) || null : null;

  return (
    <div data-testid="teacher-pdf-question-link-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header & Resource Selector */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#3D6B58', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Layers size={14} />
              <span>CTK-PDF-QUESTION-LINK-01｜PDF 題目定位與跨頁對照管理</span>
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#26343D', margin: '4px 0 0' }}>
              互動式題目框選、批次覆核與版本控管中心
            </h3>
          </div>

          {selectedResource && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                navigate(
                  `#resources/pdf/${encodeURIComponent(selectedResource.resourceKey || selectedResource.id)}?page=${pageNumber}`
                )
              }
            >
              <ExternalLink size={13} />
              <span style={{ marginLeft: '5px' }}>於全螢幕智慧閱讀器開啟</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <select
            aria-label="選擇 PDF 教材"
            value={selectedResourceId}
            onChange={(e) => setSelectedResourceId(e.target.value)}
            style={{
              flex: '1 1 300px',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              fontSize: '13px',
              backgroundColor: '#FFFFFF',
            }}
          >
            {loadingList ? (
              <option>載入教材列表中...</option>
            ) : (
              resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fileName} — {r.title}（{r.linkCount || 0} 題 · v{r.versionNumber}
                  {r.isScanned ? ' · 掃描版' : ''}）
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={actionBusy || !selectedResource}
            onClick={() => void handleAutoDetect()}
          >
            <Sparkles size={13} />
            <span style={{ marginLeft: '4px' }}>自動辨識題目頁碼</span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={actionBusy || !selectedResource}
            onClick={() => void handleBatchConfirm('VERIFY')}
          >
            <Check size={13} />
            <span style={{ marginLeft: '4px' }}>
              {selectedLinkIds.size > 0 ? `批次確認 (${selectedLinkIds.size})` : `全部確認待複核 (${stats.review})`}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={actionBusy || !selectedResource}
            onClick={() => setBumpOpen((v) => !v)}
          >
            <RefreshCw size={13} />
            <span style={{ marginLeft: '4px' }}>發佈新版 PDF 版本</span>
          </button>
        </div>

        {/* Summary Stats */}
        {selectedResource && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '12px', fontSize: '12px' }}>
            <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#F5F2EA', fontWeight: 700 }}>
              檔名：{selectedResource.fileName} ({formatBytes(selectedResource.fileSizeBytes)})
            </span>
            <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#E8F5E9', color: '#2F6F4E', fontWeight: 700 }}>
              已驗證：{stats.verified}
            </span>
            <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#FFFBEB', color: '#B45309', fontWeight: 700 }}>
              待複核：{stats.review}
            </span>
            <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#FEF2F2', color: '#991B1B', fontWeight: 700 }}>
              已拒絕：{stats.rejected}
            </span>
            {selectedResource.isScanned && (
              <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#FFF7ED', color: '#C2410C', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <AlertTriangle size={12} />
                掃描影像 PDF：請使用下方手動拖曳框選建立定位
              </span>
            )}
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            style={{
              marginTop: '10px',
              padding: '8px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: statusBanner.kind === 'ok' ? '#ECFDF5' : '#FEF2F2',
              color: statusBanner.kind === 'ok' ? '#065F46' : '#991B1B',
              border: `1px solid ${statusBanner.kind === 'ok' ? '#A7F3D0' : '#FECACA'}`,
            }}
          >
            {statusBanner.text}
          </div>
        )}

        {bumpOpen && (
          <form
            onSubmit={handleBumpVersion}
            style={{
              marginTop: '12px',
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: '#FFFBEB',
              border: '1px solid #FDE68A',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              value={bumpReason}
              onChange={(e) => setBumpReason(e.target.value)}
              placeholder="更新說明（例如：官方 2026 修訂版更新）"
              style={{ flex: '1 1 200px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
            />
            <input
              type="text"
              value={bumpTag}
              onChange={(e) => setBumpTag(e.target.value)}
              placeholder="版次標籤（例：A18，留空自動遞增）"
              style={{ flex: '1 1 180px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={actionBusy}>
              確認發佈並轉為待複核
            </button>
          </form>
        )}
      </div>

      {/* Main Split: Left Canvas Box Editor | Right Links Table */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '16px', alignItems: 'start' }}>
        {/* Left: Interactive Page Canvas Box Editor */}
        <div className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
              </button>
              <span style={{ fontSize: '12px', fontWeight: 700 }}>
                第 {pageNumber} / {numPages || '--'} 頁（本頁 {pageLinks.length} 框）
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={numPages > 0 && pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages || p + 1, p + 1))}
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                data-testid="teacher-draw-new-box-btn"
                className={`btn btn-sm ${drawNewMode ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setDrawNewMode((v) => !v)}
              >
                <Plus size={13} />
                <span style={{ marginLeft: '4px' }}>{drawNewMode ? '請在畫面拖曳框選...' : '新增題目框選'}</span>
              </button>
              {selectedBoxObj && (
                <>
                  {undoSnapshot[selectedBoxObj.id] && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleUndoBoxChange(selectedBoxObj.id)}
                    >
                      <Undo2 size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={actionBusy}
                    onClick={() => void handleSaveSelectedGeometry(selectedBoxObj)}
                  >
                    <Save size={13} />
                    <span style={{ marginLeft: '4px' }}>儲存框選座標</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#E2E8F0',
              borderRadius: '10px',
              padding: '12px',
              overflow: 'auto',
              maxHeight: '580px',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            {pdfLoading ? (
              <div style={{ padding: '40px', color: '#475569', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Loader2 size={16} className="animate-spin" />
                <span>渲染 PDF 畫面中...</span>
              </div>
            ) : (
              <div
                ref={stageRef}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  backgroundColor: '#FFFFFF',
                  cursor: drawNewMode ? 'crosshair' : 'default',
                  userSelect: 'none',
                }}
              >
                <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%' }} />

                {/* Interactive Draggable/Resizable Question Boxes */}
                {pageLinks.map((lnk) => {
                  const isSel = selectedBoxId === lnk.id;
                  const isConfirmed = lnk.verificationStatus === 'VERIFIED';
                  return (
                    <div
                      key={lnk.id}
                      onPointerDown={(e) => {
                        if (drawNewMode) return;
                        e.stopPropagation();
                        setSelectedBoxId(lnk.id);
                        setUndoSnapshot((prev) =>
                          prev[lnk.id]
                            ? prev
                            : {
                                ...prev,
                                [lnk.id]: {
                                  x: lnk.x,
                                  y: lnk.y,
                                  width: lnk.width,
                                  height: lnk.height,
                                },
                              }
                        );
                        dragRef.current = {
                          kind: 'move',
                          linkId: lnk.id,
                          startMouseX: e.clientX,
                          startMouseY: e.clientY,
                          origX: lnk.x,
                          origY: lnk.y,
                          origW: lnk.width,
                          origH: lnk.height,
                        };
                        stageRef.current?.setPointerCapture(e.pointerId);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${lnk.x * 100}%`,
                        top: `${lnk.y * 100}%`,
                        width: `${Math.max(4, lnk.width * 100)}%`,
                        height: `${Math.max(3, lnk.height * 100)}%`,
                        border: isSel
                          ? '2px solid #2563EB'
                          : isConfirmed
                            ? '2px solid #2F6F4E'
                            : '2px dashed #D97706',
                        backgroundColor: isSel
                          ? 'rgba(37, 99, 235, 0.16)'
                          : 'rgba(189, 167, 126, 0.14)',
                        cursor: drawNewMode ? 'crosshair' : 'move',
                        borderRadius: '3px',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          top: '-18px',
                          left: 0,
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '4px',
                          backgroundColor: isSel ? '#2563EB' : '#26343D',
                          color: '#FFFFFF',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        #{lnk.officialNumber || lnk.question?.officialNumber || '?'}
                      </span>

                      {/* Resize Handle (bottom-right) */}
                      <div
                        title="拖曳調整框選大小"
                        onPointerDown={(e) => {
                          if (drawNewMode) return;
                          e.stopPropagation();
                          setSelectedBoxId(lnk.id);
                          dragRef.current = {
                            kind: 'resize',
                            linkId: lnk.id,
                            startMouseX: e.clientX,
                            startMouseY: e.clientY,
                            origX: lnk.x,
                            origY: lnk.y,
                            origW: lnk.width,
                            origH: lnk.height,
                          };
                          stageRef.current?.setPointerCapture(e.pointerId);
                        }}
                        style={{
                          position: 'absolute',
                          right: '-5px',
                          bottom: '-5px',
                          width: '10px',
                          height: '10px',
                          backgroundColor: '#2563EB',
                          border: '1px solid #FFFFFF',
                          borderRadius: '2px',
                          cursor: 'nwse-resize',
                        }}
                      />
                    </div>
                  );
                })}

                {draftBoxRect && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${draftBoxRect.x * 100}%`,
                      top: `${draftBoxRect.y * 100}%`,
                      width: `${draftBoxRect.w * 100}%`,
                      height: `${draftBoxRect.h * 100}%`,
                      border: '2px solid #2563EB',
                      backgroundColor: 'rgba(37, 99, 235, 0.2)',
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Question Link List & Filter Table */}
        <div className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {(['ALL', 'VERIFIED', 'NEEDS_REVIEW', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'ALL' ? '全部' : st === 'VERIFIED' ? '已驗證' : st === 'NEEDS_REVIEW' ? '待複核' : '已拒絕'}
              </button>
            ))}
            <div style={{ position: 'relative', flex: '1 1 160px' }}>
              <Search size={13} style={{ position: 'absolute', left: '8px', top: '9px', color: '#64748B' }} />
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="搜尋題號或題幹..."
                style={{
                  width: '100%',
                  padding: '5px 8px 5px 26px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  fontSize: '12px',
                }}
              />
            </div>
          </div>

          <div style={{ maxHeight: '540px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {loadingLinks ? (
              <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: '#64748B' }}>
                載入題目定位清單中...
              </div>
            ) : filteredLinks.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: '#64748B' }}>
                目前無符合篩選條件的題目定位紀錄；可切換頁碼並點擊「新增題目框選」手動定位。
              </div>
            ) : (
              filteredLinks.slice(0, 120).map((lnk) => {
                const checked = selectedLinkIds.has(lnk.id);
                return (
                  <div
                    key={lnk.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: selectedBoxId === lnk.id ? '1px solid #2563EB' : '1px solid #E2E8F0',
                      backgroundColor: selectedBoxId === lnk.id ? '#EFF6FF' : '#FAF8F2',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSelectedLinkIds((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(lnk.id);
                          else next.delete(lnk.id);
                          return next;
                        });
                      }}
                      style={{ marginTop: '3px' }}
                    />
                    <div
                      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      onClick={() => {
                        setPageNumber(lnk.pageNumber);
                        setSelectedBoxId(lnk.id);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11px' }}>
                        <span style={{ fontWeight: 700, color: '#26343D' }}>
                          p.{lnk.pageNumber} · 題號 #{lnk.officialNumber || lnk.question?.officialNumber || '?'}
                        </span>
                        <span
                          style={{
                            padding: '1px 6px',
                            borderRadius: '999px',
                            fontWeight: 700,
                            backgroundColor:
                              lnk.verificationStatus === 'VERIFIED'
                                ? '#ECFDF5'
                                : lnk.verificationStatus === 'NEEDS_REVIEW'
                                  ? '#FFFBEB'
                                  : '#FEF2F2',
                            color:
                              lnk.verificationStatus === 'VERIFIED'
                                ? '#2F6F4E'
                                : lnk.verificationStatus === 'NEEDS_REVIEW'
                                  ? '#B45309'
                                  : '#991B1B',
                          }}
                        >
                          {lnk.verificationStatus}
                        </span>
                        <span style={{ color: '#64748B' }}>{lnk.matchMethod}</span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {lnk.question?.questionText || lnk.questionKey}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                      <button
                        type="button"
                        aria-label={`確認 ${lnk.officialNumber || lnk.questionKey}`}
                        title="確認"
                        onClick={() =>
                          void pdfIntelligenceApi
                            .updateLink(lnk.id, { verificationStatus: 'VERIFIED' })
                            .then(() => {
                              if (selectedResource) void loadLinks(selectedResource.id);
                            })
                        }
                        style={{ border: 'none', background: 'none', color: '#2F6F4E', cursor: 'pointer', padding: '2px' }}
                      >
                        <CheckCircle2 size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`刪除 ${lnk.officialNumber || lnk.questionKey}`}
                        title="刪除定位"
                        onClick={() => void handleDeleteLink(lnk.id)}
                        style={{ border: 'none', background: 'none', color: '#B91C1C', cursor: 'pointer', padding: '2px' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            {filteredLinks.length > 120 && (
              <div style={{ fontSize: '11px', color: '#64748B', textAlign: 'center', padding: '6px' }}>
                僅顯示前 120 筆（共 {filteredLinks.length} 筆），可使用上方關鍵字搜尋精確定位題號。
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bind New Drawn Box to Question Modal */}
      {pendingNewBox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="選擇此框選對應的題庫題目"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 90,
          }}
        >
          <div style={{ width: '100%', maxWidth: '520px', backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '85vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 800, margin: 0 }}>
                指定第 {pendingNewBox.pageNumber} 頁新框選對應的題庫題目
              </h4>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPendingNewBox(null)}>
                <X size={14} />
              </button>
            </div>
            <input
              type="text"
              value={questionQuery}
              onChange={(e) => setQuestionQuery(e.target.value)}
              placeholder="搜尋題號或關鍵字..."
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            />
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px' }}>
              {questionCandidates.map((q) => (
                <button
                  key={q.questionKey}
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleBindNewBox(q)}
                  style={{
                    textAlign: 'left',
                    padding: '9px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#2F6F4E' }}>
                    <FileText size={11} style={{ display: 'inline', marginRight: '4px' }} />
                    {q.subjectCode} · 第 {q.officialNumber} 題 · 正解 ({q.correctAnswer})
                  </div>
                  <div style={{ fontSize: '12px', color: '#1E293B', marginTop: '2px' }}>{q.questionText}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
