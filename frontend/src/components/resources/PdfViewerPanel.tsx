import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  FileText,
  Highlighter,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  MousePointer2,
  PenTool,
  RotateCcw,
  ScanSearch,
  Search,
  StickyNote,
  Trash2,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CuratedResourceAsset,
  resolveResourceUrl,
  resourceApi,
  ResourceAnnotationStroke,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import {
  listGuestAnnotations,
  LocalResourceAnnotation,
  saveGuestAnnotation,
} from '../../utils/resourceLearningIdb';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type AnnotationTool = 'view' | 'pen' | 'highlighter' | 'text' | 'eraser';

interface PageStudyState {
  strokes: ResourceAnnotationStroke[];
  personalNote: string;
  bookmarked: boolean;
}

interface PdfViewerPanelProps {
  asset: CuratedResourceAsset;
  initialPage?: number;
  isAuthenticated: boolean;
  onClose?: () => void;
  onRequireLogin?: () => void;
  onStateUpdated?: () => void;
}

const TOOL_COLORS = [
  { label: '沉穩石板', value: '#26343D' },
  { label: '重點紅標', value: '#B91C1C' },
  { label: '金黃螢光', value: '#F59E0B' },
  { label: '學科松綠', value: '#2F6F4E' },
];

export const PdfViewerPanel: React.FC<PdfViewerPanelProps> = ({
  asset,
  initialPage = 1,
  isAuthenticated,
  onClose,
  onRequireLogin,
  onStateUpdated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [jumpValue, setJumpValue] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.2);
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [renderedCssSize, setRenderedCssSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<Array<{ page: number; excerpt: string }>>([]);
  const [currentHitIdx, setCurrentHitIdx] = useState<number>(0);
  const [pageTextHint, setPageTextHint] = useState<string>('');

  // Annotation & Study State
  const [activeTool, setActiveTool] = useState<AnnotationTool>('view');
  const [activeColor, setActiveColor] = useState<string>('#B91C1C');
  const [showNoteDrawer, setShowNoteDrawer] = useState<boolean>(false);
  const [pageStates, setPageStates] = useState<Record<number, PageStudyState>>({});
  const [syncBadge, setSyncBadge] = useState<string>('準備就緒');
  const [restoredReadingPage, setRestoredReadingPage] = useState<number | null>(null);

  // Live drawing state
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<ResourceAnnotationStroke | null>(null);
  const [draftTick, setDraftTick] = useState(0);
  const saveTimerRef = useRef<number | null>(null);

  const streamUrl = resolveResourceUrl(asset.contentUrl);
  const downloadUrl = resolveResourceUrl(asset.downloadUrl);

  const currentPageState: PageStudyState = useMemo(
    () =>
      pageStates[pageNumber] || {
        strokes: [],
        personalNote: '',
        bookmarked: false,
      },
    [pageStates, pageNumber]
  );

  const bookmarkedPages = useMemo(
    () =>
      Object.entries(pageStates)
        .filter(([, st]) => st.bookmarked)
        .map(([p]) => Number(p))
        .sort((a, b) => a - b),
    [pageStates]
  );

  // Load saved annotations / notes / reading progress (Cloud for logged-in, IndexedDB for Guest)
  useEffect(() => {
    let active = true;
    setPageStates({});
    setRestoredReadingPage(null);

    async function hydrateStudyState() {
      try {
        const nextMap: Record<number, PageStudyState> = {};
        let maxReadingPage = 1;

        if (isAuthenticated) {
          const stateRes = await resourceApi.getState();
          if (!active) return;
          for (const rec of stateRes.data?.annotations || []) {
            if (rec.assetKey !== asset.assetKey) continue;
            nextMap[rec.pageNumber] = {
              strokes: Array.isArray(rec.annotationsJson) ? rec.annotationsJson : [],
              personalNote: rec.personalNote || '',
              bookmarked: Boolean(rec.bookmarked),
            };
            if (rec.readingPage > maxReadingPage) maxReadingPage = rec.readingPage;
          }
          setSyncBadge('已載入雲端標註與閱讀進度');
        } else {
          const localRows: LocalResourceAnnotation[] = await listGuestAnnotations();
          if (!active) return;
          for (const rec of localRows) {
            if (rec.assetKey !== asset.assetKey) continue;
            nextMap[rec.pageNumber] = {
              strokes: Array.isArray(rec.annotationsJson) ? rec.annotationsJson : [],
              personalNote: rec.personalNote || '',
              bookmarked: Boolean(rec.bookmarked),
            };
            if (rec.readingPage > maxReadingPage) maxReadingPage = rec.readingPage;
          }
          setSyncBadge('訪客本機 IndexedDB 模式');
        }

        setPageStates(nextMap);
        if (initialPage <= 1 && maxReadingPage > 1) {
          setRestoredReadingPage(maxReadingPage);
        }
      } catch {
        if (active) {
          setSyncBadge(isAuthenticated ? '雲端紀錄暫時無法取得' : '本機暫存已啟用');
        }
      }
    }

    void hydrateStudyState();
    return () => {
      active = false;
    };
  }, [asset.assetKey, isAuthenticated, initialPage]);

  // Persist helper (debounced for text / rapid strokes)
  const schedulePersistPage = useCallback(
    (targetPage: number, nextState: PageStudyState) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      setSyncBadge(isAuthenticated ? '正在儲存至雲端...' : '正在暫存至本機 IndexedDB...');
      saveTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            if (isAuthenticated) {
              await resourceApi.saveAnnotation({
                assetKey: asset.assetKey,
                pageNumber: targetPage,
                annotationsJson: nextState.strokes,
                personalNote: nextState.personalNote || null,
                readingPage: targetPage,
                bookmarked: nextState.bookmarked,
              });
              setSyncBadge('已同步至雲端帳號');
            } else {
              await saveGuestAnnotation({
                assetKey: asset.assetKey,
                pageNumber: targetPage,
                annotationsJson: nextState.strokes,
                personalNote: nextState.personalNote || null,
                readingPage: targetPage,
                bookmarked: nextState.bookmarked,
              });
              setSyncBadge('已儲存在本機 IndexedDB（僅限本裝置）');
            }
            onStateUpdated?.();
          } catch {
            setSyncBadge(isAuthenticated ? '雲端儲存重試失敗' : '本機暫存寫入失敗');
          }
        })();
      }, 420);
    },
    [asset.assetKey, isAuthenticated, onStateUpdated]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // Update page when caller requests a different initialPage or restored readingPage becomes available
  useEffect(() => {
    const preferred = initialPage > 1 ? initialPage : restoredReadingPage || 1;
    if (numPages > 0) {
      const clamped = Math.min(numPages, Math.max(1, preferred));
      setPageNumber(clamped);
      setJumpValue(String(clamped));
    } else {
      setPageNumber(Math.max(1, preferred));
      setJumpValue(String(Math.max(1, preferred)));
    }
  }, [initialPage, restoredReadingPage, numPages]);

  // Load PDF bytes through authenticated cookie session
  useEffect(() => {
    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadPdf() {
      setLoading(true);
      setErrorMsg(null);
      setAuthRequired(false);
      setSearchHits([]);
      setPageTextHint('');

      try {
        const resp = await fetch(streamUrl, {
          method: 'GET',
          credentials: 'include',
        });

        if (resp.status === 401) {
          if (!cancelled) {
            setAuthRequired(true);
            setLoading(false);
          }
          return;
        }
        if (!resp.ok) {
          throw new Error(`無法載入 PDF（HTTP ${resp.status}）`);
        }

        const buffer = await resp.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        activeDoc = await loadingTask.promise;
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        pdfDocRef.current = activeDoc;
        setNumPages(activeDoc.numPages);
        const target = initialPage > 1 ? initialPage : restoredReadingPage || 1;
        const startPage = Math.min(activeDoc.numPages, Math.max(1, target));
        setPageNumber(startPage);
        setJumpValue(String(startPage));
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'PDF 載入失敗');
          setLoading(false);
        }
      }
    }

    if (!isAuthenticated) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeDoc) {
        void (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
      }
      pdfDocRef.current = null;
    };
  }, [streamUrl, isAuthenticated]);

  // Render active page to base canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || loading || authRequired || errorMsg) return;

    let renderCancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      try {
        const page = await doc!.getPage(pageNumber);
        if (renderCancelled) return;

        let effectiveScale = scale;
        if (fitWidth && containerRef.current) {
          const baseVp = page.getViewport({ scale: 1 });
          const avail = Math.max(280, containerRef.current.clientWidth - 48);
          effectiveScale = Math.min(2.2, Math.max(0.5, avail / baseVp.width));
        }

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.floor(viewport.width);
        const cssH = Math.floor(viewport.height);

        canvas!.width = Math.floor(viewport.width * dpr);
        canvas!.height = Math.floor(viewport.height * dpr);
        canvas!.style.width = `${cssW}px`;
        canvas!.style.height = `${cssH}px`;
        setRenderedCssSize({ width: cssW, height: cssH });

        const ctx = canvas!.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas: canvas! });
        await renderTask.promise;

        const tc = await page.getTextContent();
        if (!renderCancelled) {
          const joined = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          setPageTextHint(joined ? joined.slice(0, 180) : '（此頁為影像掃描排版或純圖片頁，無內嵌文字層）');
        }
      } catch (err) {
        if (!renderCancelled && err instanceof Error && !err.message.includes('Rendering cancelled')) {
          setErrorMsg(err.message);
        }
      }
    }

    void renderPage();

    return () => {
      renderCancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pageNumber, scale, fitWidth, loading, authRequired, errorMsg, numPages]);

  // Draw persisted strokes + active in-flight stroke onto overlay canvas
  useEffect(() => {
    const overlay = overlayCanvasRef.current;
    if (!overlay || renderedCssSize.width === 0 || renderedCssSize.height === 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    overlay.width = Math.floor(renderedCssSize.width * dpr);
    overlay.height = Math.floor(renderedCssSize.height * dpr);
    overlay.style.width = `${renderedCssSize.width}px`;
    overlay.style.height = `${renderedCssSize.height}px`;

    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, renderedCssSize.width, renderedCssSize.height);

    const drawStroke = (stroke: ResourceAnnotationStroke) => {
      if (stroke.tool === 'text' && stroke.text && stroke.x !== undefined && stroke.y !== undefined) {
        ctx.save();
        const px = stroke.x * renderedCssSize.width;
        const py = stroke.y * renderedCssSize.height;
        ctx.font = '600 13px "Noto Sans TC", sans-serif';
        const metrics = ctx.measureText(stroke.text);
        ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = 1.25;
        ctx.fillRect(px - 4, py - 15, metrics.width + 10, 22);
        ctx.strokeRect(px - 4, py - 15, metrics.width + 10, 22);
        ctx.fillStyle = stroke.color;
        ctx.fillText(stroke.text, px + 1, py + 1);
        ctx.restore();
        return;
      }

      const pts = stroke.points;
      if (!pts || pts.length === 0) return;
      ctx.save();
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (stroke.tool === 'highlighter') {
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = Math.max(12, stroke.size * 3.5);
      } else {
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = Math.max(2, stroke.size);
      }
      ctx.moveTo(pts[0].x * renderedCssSize.width, pts[0].y * renderedCssSize.height);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * renderedCssSize.width, pts[i].y * renderedCssSize.height);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of currentPageState.strokes) {
      drawStroke(s);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
  }, [renderedCssSize, currentPageState.strokes, draftTick]);

  const updateCurrentPageState = useCallback(
    (updater: (prev: PageStudyState) => PageStudyState) => {
      setPageStates((prevAll) => {
        const current = prevAll[pageNumber] || {
          strokes: [],
          personalNote: '',
          bookmarked: false,
        };
        const updated = updater(current);
        schedulePersistPage(pageNumber, updated);
        return {
          ...prevAll,
          [pageNumber]: updated,
        };
      });
    },
    [pageNumber, schedulePersistPage]
  );

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === 'view') return;
    const pt = getNormalizedPoint(e);

    if (activeTool === 'eraser') {
      const threshold = 0.045;
      updateCurrentPageState((prev) => ({
        ...prev,
        strokes: prev.strokes.filter((s) => {
          if (s.tool === 'text' && s.x !== undefined && s.y !== undefined) {
            return Math.hypot(s.x - pt.x, s.y - pt.y) > threshold;
          }
          if (!s.points) return true;
          return !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= threshold);
        }),
      }));
      return;
    }

    if (activeTool === 'text') {
      const noteText = window.prompt('輸入此頁 PDF 文字註記內容（最多 200 字）：');
      if (!noteText || !noteText.trim()) return;
      const stroke: ResourceAnnotationStroke = {
        id: `txt-${Date.now()}`,
        tool: 'text',
        color: activeColor,
        size: 13,
        x: pt.x,
        y: pt.y,
        text: noteText.trim().slice(0, 200),
        createdAt: new Date().toISOString(),
      };
      updateCurrentPageState((prev) => ({
        ...prev,
        strokes: [...prev.strokes, stroke],
      }));
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      id: `stk-${Date.now()}`,
      tool: activeTool === 'highlighter' ? 'highlighter' : 'pen',
      color: activeColor,
      size: activeTool === 'highlighter' ? 4 : 2.5,
      points: [pt],
      createdAt: new Date().toISOString(),
    };
    setDraftTick((t) => t + 1);
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    activeStrokeRef.current.points?.push(pt);
    setDraftTick((t) => t + 1);
  };

  const handleOverlayPointerUp = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    if (finished.points && finished.points.length > 0) {
      updateCurrentPageState((prev) => ({
        ...prev,
        strokes: [...prev.strokes, finished],
      }));
    }
    setDraftTick((t) => t + 1);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpValue, 10);
    if (!Number.isNaN(n) && numPages > 0) {
      const clamped = Math.min(numPages, Math.max(1, n));
      setPageNumber(clamped);
      setJumpValue(String(clamped));
    }
  };

  const handlePdfSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = pdfDocRef.current;
    const q = searchTerm.trim().toLowerCase();
    if (!doc || !q) {
      setSearchHits([]);
      return;
    }

    setSearching(true);
    const hits: Array<{ page: number; excerpt: string }> = [];
    try {
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const text = tc.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ');
        const idx = text.toLowerCase().indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 20);
          const end = Math.min(text.length, idx + q.length + 40);
          hits.push({ page: p, excerpt: text.slice(start, end) });
        }
      }
      setSearchHits(hits);
      setCurrentHitIdx(0);
      if (hits.length > 0) {
        setPageNumber(hits[0].page);
        setJumpValue(String(hits[0].page));
      }
    } finally {
      setSearching(false);
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      try {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } catch {
        setIsFullscreen(false);
      }
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="pdf-viewer-panel"
      style={{
        border: '1px solid var(--border-default)',
        borderRadius: '12px',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Metadata Header */}
      <div
        style={{
          padding: '12px 16px',
          backgroundColor: '#26343D',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <FileText size={18} color="#BDA77E" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {asset.title}
            </div>
            <div style={{ fontSize: '11px', color: '#D9E2EA' }}>
              檔名：{asset.fileName} · 大小：{formatBytes(asset.fileSizeBytes)} ·{' '}
              {asset.category === 'HANDOUT_PDF' ? '教師講義' : asset.category === 'OTHER_CERT' ? '跨職類待複核參考檔' : '官方公告檔案'} ·{' '}
              <span style={{ color: '#FDE68A' }}>{syncBadge}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isAuthenticated && (
            <a
              href={downloadUrl}
              download={asset.fileName}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: '#BDA77E',
                color: '#1E293B',
                fontSize: '12px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Download size={14} />
              <span>下載 PDF</span>
            </a>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉 PDF 檢視器"
              style={{
                padding: '6px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                border: 'none',
                color: '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Navigation + Zoom + Search Toolbar */}
      <div
        style={{
          padding: '10px 14px',
          backgroundColor: '#F8FAFC',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        {/* Page Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pageNumber <= 1 || loading || authRequired}
            onClick={() => {
              const next = Math.max(1, pageNumber - 1);
              setPageNumber(next);
              setJumpValue(String(next));
            }}
            aria-label="上一頁"
          >
            <ChevronLeft size={15} />
          </button>

          <form onSubmit={handleJumpSubmit} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <input
              type="number"
              min={1}
              max={Math.max(1, numPages)}
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              aria-label="頁碼跳轉"
              style={{
                width: '54px',
                padding: '4px 6px',
                fontSize: '12px',
                borderRadius: '4px',
                border: '1px solid #CBD5E1',
                textAlign: 'center',
              }}
            />
            <span style={{ fontSize: '12px', color: '#475569' }}>/ {numPages || '--'} 頁</span>
          </form>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={numPages === 0 || pageNumber >= numPages || loading || authRequired}
            onClick={() => {
              const next = Math.min(numPages, pageNumber + 1);
              setPageNumber(next);
              setJumpValue(String(next));
            }}
            aria-label="下一頁"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Zoom + Fit Width */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(2))));
            }}
            aria-label="縮小"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: '12px', fontWeight: 600, minWidth: '58px', textAlign: 'center' }}>
            {fitWidth ? '符合寬度' : `${Math.round(scale * 100)}%`}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(2))));
            }}
            aria-label="放大"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={`btn btn-sm ${fitWidth ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFitWidth((prev) => !prev)}
          >
            適應寬度
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? '離開全螢幕' : '全螢幕檢視'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        {/* In-PDF Text Search */}
        <form onSubmit={handlePdfSearch} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            type="text"
            placeholder="搜尋 PDF 文字內容..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '5px 8px',
              fontSize: '12px',
              borderRadius: '4px',
              border: '1px solid #CBD5E1',
              width: '160px',
            }}
          />
          <button type="submit" className="btn btn-outline btn-sm" disabled={searching || authRequired}>
            {searching ? <Loader2 size={13} /> : <Search size={13} />}
            <span style={{ marginLeft: '4px' }}>搜尋</span>
          </button>
          {searchHits.length > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                const nextIdx = (currentHitIdx + 1) % searchHits.length;
                setCurrentHitIdx(nextIdx);
                const p = searchHits[nextIdx].page;
                setPageNumber(p);
                setJumpValue(String(p));
              }}
            >
              下一筆 ({currentHitIdx + 1}/{searchHits.length})
            </button>
          )}
        </form>
      </div>

      {/* Annotation & Study Tools Toolbar */}
      <div
        style={{
          padding: '8px 14px',
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'view', label: '瀏覽', icon: <MousePointer2 size={13} /> },
            { id: 'pen', label: '畫筆', icon: <PenTool size={13} /> },
            { id: 'highlighter', label: '螢光筆', icon: <Highlighter size={13} /> },
            { id: 'text', label: '文字註記', icon: <Type size={13} /> },
            { id: 'eraser', label: '橡皮擦', icon: <Eraser size={13} /> },
          ].map((tool) => (
            <button
              key={tool.id}
              type="button"
              disabled={authRequired}
              className={`btn btn-sm ${activeTool === tool.id ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTool(tool.id as AnnotationTool)}
            >
              {tool.icon}
              <span style={{ marginLeft: '4px' }}>{tool.label}</span>
            </button>
          ))}

          <span style={{ width: '1px', height: '18px', backgroundColor: '#CBD5E1', margin: '0 4px' }} />

          {TOOL_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-label={`標註顏色：${c.label}`}
              title={c.label}
              onClick={() => setActiveColor(c.value)}
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '999px',
                backgroundColor: c.value,
                border: activeColor === c.value ? '2px solid #0F172A' : '1px solid #CBD5E1',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${currentPageState.bookmarked ? 'btn-primary' : 'btn-outline'}`}
            onClick={() =>
              updateCurrentPageState((prev) => ({ ...prev, bookmarked: !prev.bookmarked }))
            }
          >
            <Bookmark size={13} />
            <span style={{ marginLeft: '4px' }}>
              {currentPageState.bookmarked ? '已加入書籤' : '書籤此頁'}
            </span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${showNoteDrawer ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setShowNoteDrawer((v) => !v)}
          >
            <StickyNote size={13} />
            <span style={{ marginLeft: '4px' }}>
              個人筆記{currentPageState.personalNote ? '（已寫）' : ''}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={currentPageState.strokes.length === 0 || authRequired}
            onClick={() =>
              updateCurrentPageState((prev) => ({
                ...prev,
                strokes: prev.strokes.slice(0, -1),
              }))
            }
          >
            <RotateCcw size={13} />
            <span style={{ marginLeft: '4px' }}>復原上一筆</span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={currentPageState.strokes.length === 0 || authRequired}
            onClick={() =>
              updateCurrentPageState((prev) => ({
                ...prev,
                strokes: [],
              }))
            }
          >
            <Trash2 size={13} />
            <span style={{ marginLeft: '4px' }}>清除本頁筆跡</span>
          </button>
        </div>
      </div>

      {/* Bookmarks Bar + Personal Page Note Drawer */}
      {(bookmarkedPages.length > 0 || showNoteDrawer) && (
        <div
          style={{
            padding: '10px 14px',
            backgroundColor: '#FBF7EE',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {bookmarkedPages.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '12px' }}>
              <strong style={{ color: '#26343D' }}>書籤頁碼：</strong>
              {bookmarkedPages.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn-sm ${p === pageNumber ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setPageNumber(p);
                    setJumpValue(String(p));
                  }}
                >
                  第 {p} 頁
                </button>
              ))}
            </div>
          )}

          {showNoteDrawer && (
            <div>
              <label
                htmlFor={`pdf-note-${asset.assetKey}-${pageNumber}`}
                style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px', color: '#26343D' }}
              >
                第 {pageNumber} 頁個人學習筆記（自動同步儲存）
              </label>
              <textarea
                id={`pdf-note-${asset.assetKey}-${pageNumber}`}
                rows={3}
                value={currentPageState.personalNote}
                onChange={(e) =>
                  updateCurrentPageState((prev) => ({
                    ...prev,
                    personalNote: e.target.value,
                  }))
                }
                placeholder="記錄本頁重點觀念、常錯題陷阱或實作提醒..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  resize: 'vertical',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Canvas Viewport with Stacked Annotation Layer */}
      <div
        style={{
          padding: '20px',
          backgroundColor: '#E2E8F0',
          minHeight: '420px',
          maxHeight: isFullscreen ? 'calc(100vh - 180px)' : '680px',
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: loading || authRequired || errorMsg ? 'center' : 'flex-start',
        }}
      >
        {authRequired ? (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              padding: '28px',
              borderRadius: '10px',
              textAlign: 'center',
              maxWidth: '440px',
              border: '1px solid #CBD5E1',
            }}
          >
            <Lock size={32} color="#5A7D6C" style={{ margin: '0 auto 10px' }} />
            <h4 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
              講義與官方試題 PDF 需登入檢視
            </h4>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '14px' }}>
              為保障官方試題與老師教學講義授權安全，PDF 原始串流僅開放已登入學員／教師存取；訪客模式仍可使用上方「書籤與個人筆記」暫存於本機 IndexedDB。
            </p>
            {onRequireLogin && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onRequireLogin}>
                立即登入帳號
              </button>
            )}
          </div>
        ) : errorMsg ? (
          <div
            style={{
              backgroundColor: '#FEF2F2',
              color: '#991B1B',
              padding: '16px 20px',
              borderRadius: '8px',
              border: '1px solid #FECACA',
              fontSize: '13px',
            }}
          >
            {errorMsg}
          </div>
        ) : (
          <>
            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#334155', fontSize: '14px', padding: '24px' }}>
                <Loader2 size={18} />
                <span>載入 PDF 文件中...</span>
              </div>
            )}
            <div style={{ position: 'relative', display: loading ? 'none' : 'inline-block' }}>
              <canvas
                ref={canvasRef}
                style={{
                  display: 'block',
                  backgroundColor: '#FFFFFF',
                  boxShadow: '0 4px 16px rgba(15, 23, 42, 0.16)',
                }}
              />
              <canvas
                ref={overlayCanvasRef}
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                onPointerCancel={handleOverlayPointerUp}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  touchAction: activeTool === 'view' ? 'auto' : 'none',
                  cursor:
                    activeTool === 'view'
                      ? 'default'
                      : activeTool === 'text'
                        ? 'text'
                        : 'crosshair',
                }}
              />
            </div>
          </>
        )}
      </div>

      {/* Footer Page Text Hint */}
      {!authRequired && !errorMsg && pageTextHint && (
        <div
          style={{
            padding: '8px 14px',
            backgroundColor: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            fontSize: '11px',
            color: '#64748B',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <ScanSearch size={13} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            第 {pageNumber} 頁文字預覽：{pageTextHint}
          </span>
        </div>
      )}
    </div>
  );
};
