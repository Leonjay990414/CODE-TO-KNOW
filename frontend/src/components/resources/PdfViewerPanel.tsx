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
  deleteGuestAnnotationPage,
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

const EMPTY_PAGE_STATE: PageStudyState = {
  strokes: [],
  personalNote: '',
  bookmarked: false,
};

interface PdfPageCanvasProps {
  doc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  effectiveScale: number;
  activeTool: AnnotationTool;
  activeColor: string;
  pageState: PageStudyState;
  onActivatePage: (p: number) => void;
  onUpdatePageState: (p: number, updater: (prev: PageStudyState) => PageStudyState) => void;
  onDimensionsMeasured: (p: number, cssW: number, cssH: number) => void;
  onPageTextExtracted: (p: number, excerpt: string) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  doc,
  pageNum,
  effectiveScale,
  activeTool,
  activeColor,
  pageState,
  onActivatePage,
  onUpdatePageState,
  onDimensionsMeasured,
  onPageTextExtracted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<ResourceAnnotationStroke | null>(null);
  const [draftTick, setDraftTick] = useState(0);
  const [cssSize, setCssSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    setRendering(true);

    async function draw() {
      try {
        const page = await doc.getPage(pageNum);
        if (cancelled) return;

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.floor(viewport.width);
        const cssH = Math.floor(viewport.height);

        canvas!.width = Math.floor(viewport.width * dpr);
        canvas!.height = Math.floor(viewport.height * dpr);
        canvas!.style.width = `${cssW}px`;
        canvas!.style.height = `${cssH}px`;

        const ctx = canvas!.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas: canvas! });
        await renderTask.promise;
        if (cancelled) return;

        setCssSize({ width: cssW, height: cssH });
        setRendering(false);
        onDimensionsMeasured(pageNum, cssW, cssH);

        const tc = await page.getTextContent();
        if (!cancelled) {
          const joined = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          onPageTextExtracted(
            pageNum,
            joined ? joined.slice(0, 180) : '（此頁為影像掃描排版或純圖片頁，無內嵌文字層）'
          );
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && !err.message.includes('Rendering cancelled')) {
          setRendering(false);
        }
      }
    }

    void draw();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation
        }
      }
    };
  }, [doc, pageNum, effectiveScale, onDimensionsMeasured, onPageTextExtracted]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || cssSize.width === 0 || cssSize.height === 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    overlay.width = Math.floor(cssSize.width * dpr);
    overlay.height = Math.floor(cssSize.height * dpr);
    overlay.style.width = `${cssSize.width}px`;
    overlay.style.height = `${cssSize.height}px`;

    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize.width, cssSize.height);

    const drawStroke = (stroke: ResourceAnnotationStroke) => {
      if (stroke.tool === 'text' && stroke.text && stroke.x !== undefined && stroke.y !== undefined) {
        ctx.save();
        const px = stroke.x * cssSize.width;
        const py = stroke.y * cssSize.height;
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
      ctx.moveTo(pts[0].x * cssSize.width, pts[0].y * cssSize.height);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * cssSize.width, pts[i].y * cssSize.height);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of pageState.strokes) {
      drawStroke(s);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
  }, [cssSize, pageState.strokes, draftTick]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onActivatePage(pageNum);
    if (activeTool === 'view') return;
    const pt = getNormalizedPoint(e);

    if (activeTool === 'eraser') {
      const threshold = 0.045;
      onUpdatePageState(pageNum, (prev) => ({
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
      onUpdatePageState(pageNum, (prev) => ({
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

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    activeStrokeRef.current.points?.push(pt);
    setDraftTick((t) => t + 1);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    if (finished.points && finished.points.length > 0) {
      onUpdatePageState(pageNum, (prev) => ({
        ...prev,
        strokes: [...prev.strokes, finished],
      }));
    }
    setDraftTick((t) => t + 1);
  };

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        data-testid={`pdf-canvas-page-${pageNum}`}
        aria-label={`PDF 講義第 ${pageNum} 頁渲染畫面`}
        style={{
          display: 'block',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.14)',
        }}
      />
      <canvas
        ref={overlayRef}
        aria-label={`PDF 講義第 ${pageNum} 頁標註圖層`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          touchAction: activeTool === 'view' ? 'pan-x pan-y' : 'none',
          cursor:
            activeTool === 'view'
              ? 'default'
              : activeTool === 'text'
                ? 'text'
                : 'crosshair',
        }}
      />
      {rendering && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255,255,255,0.72)',
            fontSize: '12px',
            color: '#475569',
          }}
        >
          <Loader2 size={16} className="animate-spin" style={{ marginRight: '6px' }} />
          渲染第 {pageNum} 頁...
        </div>
      )}
    </div>
  );
};

export const PdfViewerPanel: React.FC<PdfViewerPanelProps> = ({
  asset,
  initialPage = 1,
  isAuthenticated,
  onClose,
  onRequireLogin,
  onStateUpdated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const pageSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const suppressScrollObserverRef = useRef<number>(0);

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [jumpValue, setJumpValue] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.15);
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [viewportWidth, setViewportWidth] = useState<number>(760);
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [measuredPageSizes, setMeasuredPageSizes] = useState<Record<number, { width: number; height: number }>>({});

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<Array<{ page: number; excerpt: string }>>([]);
  const [currentHitIdx, setCurrentHitIdx] = useState<number>(0);
  const [pageTextHints, setPageTextHints] = useState<Record<number, string>>({});

  // Annotation & Study State
  const [activeTool, setActiveTool] = useState<AnnotationTool>('view');
  const [activeColor, setActiveColor] = useState<string>('#B91C1C');
  const [showNoteDrawer, setShowNoteDrawer] = useState<boolean>(false);
  const [pageStates, setPageStates] = useState<Record<number, PageStudyState>>({});
  const [syncBadge, setSyncBadge] = useState<string>('準備就緒');
  const [restoredReadingPage, setRestoredReadingPage] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const saveTimersRef = useRef<Record<number, number>>({});

  const streamUrl = resolveResourceUrl(asset.contentUrl);
  const downloadUrl = resolveResourceUrl(asset.downloadUrl);

  const currentPageState: PageStudyState = useMemo(
    () => pageStates[pageNumber] || EMPTY_PAGE_STATE,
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

  const annotatedPagesCount = useMemo(
    () =>
      Object.values(pageStates).filter(
        (st) => st.strokes.length > 0 || st.personalNote.trim().length > 0 || st.bookmarked
      ).length,
    [pageStates]
  );

  // Measure available width inside scrollViewportRef responsively without letting PDF widen site
  useEffect(() => {
    const el = scrollViewportRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setViewportWidth(el.clientWidth);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const effectiveScale = useMemo(() => {
    if (fitWidth && basePageSize.width > 0) {
      const avail = Math.max(240, viewportWidth - 36);
      return Number(Math.min(2.2, Math.max(0.45, avail / basePageSize.width)).toFixed(3));
    }
    return scale;
  }, [fitWidth, basePageSize.width, viewportWidth, scale]);

  // Hydrate saved annotations / notes / reading progress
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

  const schedulePersistPage = useCallback(
    (targetPage: number, nextState: PageStudyState) => {
      if (saveTimersRef.current[targetPage]) {
        window.clearTimeout(saveTimersRef.current[targetPage]);
      }

      const isCompletelyEmpty =
        nextState.strokes.length === 0 &&
        nextState.personalNote.trim() === '' &&
        !nextState.bookmarked;

      setSyncBadge(isAuthenticated ? '正在同步資料庫...' : '正在暫存至本機 IndexedDB...');
      saveTimersRef.current[targetPage] = window.setTimeout(() => {
        void (async () => {
          try {
            if (isAuthenticated) {
              if (isCompletelyEmpty) {
                await resourceApi.clearAnnotation(asset.assetKey, targetPage);
                setSyncBadge(`已刪除第 ${targetPage} 頁資料庫註記`);
              } else {
                await resourceApi.saveAnnotation({
                  assetKey: asset.assetKey,
                  pageNumber: targetPage,
                  annotationsJson: nextState.strokes,
                  personalNote: nextState.personalNote || null,
                  readingPage: targetPage,
                  bookmarked: nextState.bookmarked,
                });
                setSyncBadge('已同步至雲端帳號');
              }
            } else {
              if (isCompletelyEmpty) {
                await deleteGuestAnnotationPage(asset.assetKey, targetPage);
                setSyncBadge(`已移除第 ${targetPage} 頁本機註記`);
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
            }
            onStateUpdated?.();
          } catch {
            setSyncBadge(isAuthenticated ? '雲端儲存重試失敗' : '本機暫存寫入失敗');
          }
        })();
      }, 380);
    },
    [asset.assetKey, isAuthenticated, onStateUpdated]
  );

  useEffect(() => {
    return () => {
      for (const timerId of Object.values(saveTimersRef.current)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  // Scroll smoothly inside scrollViewportRef to a target page
  const scrollToPage = useCallback(
    (target: number, smooth = true) => {
      if (numPages <= 0) return;
      const clamped = Math.min(numPages, Math.max(1, target));
      setPageNumber(clamped);
      setJumpValue(String(clamped));

      const vp = scrollViewportRef.current;
      const slot = pageSlotRefs.current[clamped];
      if (vp && slot) {
        suppressScrollObserverRef.current = Date.now() + 450;
        const offsetTop = slot.offsetTop - 12;
        vp.scrollTo({ top: Math.max(0, offsetTop), behavior: smooth ? 'smooth' : 'auto' });
      }
    },
    [numPages]
  );

  // Sync page when initialPage or restoredReadingPage arrives after load
  useEffect(() => {
    if (loading || numPages <= 0) return;
    const preferred = initialPage > 1 ? initialPage : restoredReadingPage || 1;
    const clamped = Math.min(numPages, Math.max(1, preferred));
    if (clamped > 1) {
      const id = window.setTimeout(() => scrollToPage(clamped, false), 60);
      return () => window.clearTimeout(id);
    }
    setPageNumber(1);
    setJumpValue('1');
  }, [initialPage, restoredReadingPage, numPages, loading, scrollToPage]);

  // Load PDF bytes through authenticated cookie session
  useEffect(() => {
    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadPdf() {
      setLoading(true);
      setErrorMsg(null);
      setAuthRequired(false);
      setSearchHits([]);
      setPageTextHints({});
      setMeasuredPageSizes({});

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
        const firstPage = await activeDoc.getPage(1);
        const vp1 = firstPage.getViewport({ scale: 1 });
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        pdfDocRef.current = activeDoc;
        setBasePageSize({ width: vp1.width, height: vp1.height });
        setNumPages(activeDoc.numPages);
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
  }, [streamUrl, isAuthenticated, reloadTick]);

  // Track visible page accurately during continuous vertical mouse-wheel scrolling
  useEffect(() => {
    const vp = scrollViewportRef.current;
    if (!vp || loading || authRequired || numPages <= 0) return;

    const handleScroll = () => {
      if (Date.now() < suppressScrollObserverRef.current) return;
      if (vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 24) {
        if (pageNumber !== numPages) {
          setPageNumber(numPages);
          setJumpValue(String(numPages));
        }
        return;
      }
      const vpMid = vp.scrollTop + vp.clientHeight * 0.35;
      let bestPage = pageNumber;
      let bestDist = Infinity;

      for (let p = 1; p <= numPages; p++) {
        const el = pageSlotRefs.current[p];
        if (!el) continue;
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        if (vpMid >= top && vpMid <= bottom) {
          bestPage = p;
          bestDist = 0;
          break;
        }
        const dist = Math.min(Math.abs(vpMid - top), Math.abs(vpMid - bottom));
        if (dist < bestDist) {
          bestDist = dist;
          bestPage = p;
        }
      }

      if (bestPage !== pageNumber) {
        setPageNumber(bestPage);
        setJumpValue(String(bestPage));
      }
    };

    vp.addEventListener('scroll', handleScroll, { passive: true });
    return () => vp.removeEventListener('scroll', handleScroll);
  }, [loading, authRequired, numPages, pageNumber]);

  const updatePageState = useCallback(
    (targetPage: number, updater: (prev: PageStudyState) => PageStudyState) => {
      setPageStates((prevAll) => {
        const current = prevAll[targetPage] || EMPTY_PAGE_STATE;
        const updated = updater(current);
        schedulePersistPage(targetPage, updated);
        return {
          ...prevAll,
          [targetPage]: updated,
        };
      });
    },
    [schedulePersistPage]
  );

  const handleDeleteCurrentPageRecord = useCallback(async () => {
    const target = pageNumber;
    if (saveTimersRef.current[target]) {
      window.clearTimeout(saveTimersRef.current[target]);
    }
    setPageStates((prevAll) => {
      const next = { ...prevAll };
      delete next[target];
      return next;
    });
    try {
      if (isAuthenticated) {
        await resourceApi.clearAnnotation(asset.assetKey, target);
        setSyncBadge(`已從資料庫刪除第 ${target} 頁全部註記`);
      } else {
        await deleteGuestAnnotationPage(asset.assetKey, target);
        setSyncBadge(`已清除第 ${target} 頁本機註記`);
      }
      onStateUpdated?.();
    } catch {
      setSyncBadge('刪除註記失敗，請重試');
    }
  }, [pageNumber, isAuthenticated, asset.assetKey, onStateUpdated]);

  const handleDimensionsMeasured = useCallback((p: number, cssW: number, cssH: number) => {
    setMeasuredPageSizes((prev) => {
      const existing = prev[p];
      if (existing && existing.width === cssW && existing.height === cssH) return prev;
      return { ...prev, [p]: { width: cssW, height: cssH } };
    });
  }, []);

  const handlePageTextExtracted = useCallback((p: number, excerpt: string) => {
    setPageTextHints((prev) => (prev[p] === excerpt ? prev : { ...prev, [p]: excerpt }));
  }, []);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpValue, 10);
    if (!Number.isNaN(n) && numPages > 0) {
      scrollToPage(n, true);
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
        scrollToPage(hits[0].page, true);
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

  // Keyboard ArrowLeft / ArrowRight navigation inside PDF panel
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollToPage(pageNumber - 1, true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollToPage(pageNumber + 1, true);
    }
  };

  // Virtual render window: active page +/- 2 pages so large multi-page PDFs stay fast and light in RAM
  const renderedPageSet = useMemo(() => {
    const set = new Set<number>();
    const start = Math.max(1, pageNumber - 2);
    const end = Math.min(numPages, pageNumber + 2);
    for (let p = start; p <= end; p++) set.add(p);
    return set;
  }, [pageNumber, numPages]);

  const activeDoc = pdfDocRef.current;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-testid="pdf-viewer-panel"
      style={{
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        border: '1px solid var(--border-default)',
        borderRadius: '12px',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        outline: 'none',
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 260px' }}>
          <FileText size={18} color="#BDA77E" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {asset.title}
            </div>
            <div style={{ fontSize: '11px', color: '#D9E2EA', overflowWrap: 'anywhere' }}>
              檔名：{asset.fileName} · 大小：{formatBytes(asset.fileSizeBytes)} ·{' '}
              {asset.category === 'HANDOUT_PDF' ? '教師講義' : asset.category === 'OTHER_CERT' ? '跨職類待複核參考檔' : '官方公告檔案'} ·{' '}
              <span style={{ color: '#FDE68A' }}>{syncBadge}</span>
              {annotatedPagesCount > 0 ? ` · 已標註 ${annotatedPagesCount} 頁` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pageNumber <= 1 || loading || authRequired}
            onClick={() => scrollToPage(pageNumber - 1, true)}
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
            <span style={{ fontSize: '12px', color: '#475569' }}>/ {numPages || '--'} 頁（連續捲動）</span>
          </form>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={numPages === 0 || pageNumber >= numPages || loading || authRequired}
            onClick={() => scrollToPage(pageNumber + 1, true)}
            aria-label="下一頁"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const base = fitWidth ? effectiveScale : scale;
              setFitWidth(false);
              setScale(Math.max(0.5, Number((base - 0.2).toFixed(2))));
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
              const base = fitWidth ? effectiveScale : scale;
              setFitWidth(false);
              setScale(Math.min(2.4, Number((base + 0.2).toFixed(2))));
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

        <form onSubmit={handlePdfSearch} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', maxWidth: '100%' }}>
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
              width: '150px',
              maxWidth: '100%',
            }}
          />
          <button type="submit" className="btn btn-outline btn-sm" disabled={searching || authRequired}>
            {searching ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
            <span style={{ marginLeft: '4px' }}>搜尋</span>
          </button>
          {searchHits.length > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                const nextIdx = (currentHitIdx + 1) % searchHits.length;
                setCurrentHitIdx(nextIdx);
                scrollToPage(searchHits[nextIdx].page, true);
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
            { id: 'view', label: '瀏覽捲動', icon: <MousePointer2 size={13} /> },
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
              updatePageState(pageNumber, (prev) => ({ ...prev, bookmarked: !prev.bookmarked }))
            }
          >
            <Bookmark size={13} />
            <span style={{ marginLeft: '4px' }}>
              {currentPageState.bookmarked ? `已書籤 p.${pageNumber}` : `書籤 p.${pageNumber}`}
            </span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${showNoteDrawer ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setShowNoteDrawer((v) => !v)}
          >
            <StickyNote size={13} />
            <span style={{ marginLeft: '4px' }}>
              筆記 p.{pageNumber}
              {currentPageState.personalNote ? '（已寫）' : ''}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={currentPageState.strokes.length === 0 || authRequired}
            onClick={() =>
              updatePageState(pageNumber, (prev) => ({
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
            disabled={
              (currentPageState.strokes.length === 0 &&
                !currentPageState.personalNote &&
                !currentPageState.bookmarked) ||
              authRequired
            }
            onClick={() => void handleDeleteCurrentPageRecord()}
            title="刪除目前頁碼的全部筆跡、文字筆記與書籤紀錄"
          >
            <Trash2 size={13} />
            <span style={{ marginLeft: '4px' }}>刪除本頁註記</span>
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
                  onClick={() => scrollToPage(p, true)}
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
                第 {pageNumber} 頁個人學習筆記（自動同步儲存至帳號資料庫）
              </label>
              <textarea
                id={`pdf-note-${asset.assetKey}-${pageNumber}`}
                rows={3}
                value={currentPageState.personalNote}
                onChange={(e) => {
                  const val = e.target.value;
                  updatePageState(pageNumber, (prev) => ({
                    ...prev,
                    personalNote: val,
                  }));
                }}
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

      {/* Continuous Scrollable Multi-Page Viewport (strictly contained width; horizontal pan stays inside) */}
      <div
        ref={scrollViewportRef}
        data-testid="pdf-continuous-scroll-viewport"
        style={{
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          padding: '16px',
          backgroundColor: '#E2E8F0',
          minHeight: '420px',
          maxHeight: isFullscreen ? 'calc(100vh - 190px)' : '680px',
          overflow: 'auto',
          boxSizing: 'border-box',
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
              margin: '40px auto',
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
              maxWidth: '480px',
              margin: '40px auto',
              textAlign: 'center',
            }}
          >
            <div style={{ marginBottom: '10px' }}>{errorMsg}</div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setReloadTick((t) => t + 1)}
            >
              重新載入 PDF
            </button>
          </div>
        ) : loading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: '#334155',
              fontSize: '14px',
              padding: '48px 16px',
            }}
          >
            <Loader2 size={18} className="animate-spin" />
            <span>載入 PDF 文件中...</span>
          </div>
        ) : (
          <div
            style={{
              width: 'max-content',
              minWidth: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
              const shouldRender = Boolean(activeDoc && renderedPageSet.has(p));
              const measured = measuredPageSizes[p];
              const estW = measured?.width || Math.floor(basePageSize.width * effectiveScale);
              const estH = measured?.height || Math.floor(basePageSize.height * effectiveScale);
              const pState = pageStates[p] || EMPTY_PAGE_STATE;
              const isCurrent = p === pageNumber;

              return (
                <div
                  key={p}
                  data-pdf-page={p}
                  ref={(el) => {
                    pageSlotRefs.current[p] = el;
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: isCurrent ? 700 : 500,
                      color: isCurrent ? '#1E293B' : '#64748B',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>第 {p} / {numPages} 頁</span>
                    {pState.bookmarked && <span style={{ color: '#B45309' }}>★ 已書籤</span>}
                    {pState.personalNote.trim() && <span style={{ color: '#2F6F4E' }}>• 含筆記</span>}
                    {pState.strokes.length > 0 && <span style={{ color: '#26343D' }}>• {pState.strokes.length} 筆標註</span>}
                  </div>

                  {shouldRender && activeDoc ? (
                    <PdfPageCanvas
                      doc={activeDoc}
                      pageNum={p}
                      effectiveScale={effectiveScale}
                      activeTool={activeTool}
                      activeColor={activeColor}
                      pageState={pState}
                      onActivatePage={(targetP) => {
                        if (targetP !== pageNumber) {
                          setPageNumber(targetP);
                          setJumpValue(String(targetP));
                        }
                      }}
                      onUpdatePageState={updatePageState}
                      onDimensionsMeasured={handleDimensionsMeasured}
                      onPageTextExtracted={handlePageTextExtracted}
                    />
                  ) : (
                    <div
                      onClick={() => scrollToPage(p, true)}
                      style={{
                        width: `${estW}px`,
                        height: `${estH}px`,
                        backgroundColor: '#FFFFFF',
                        border: '1px dashed #CBD5E1',
                        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#64748B',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      第 {p} 頁（捲動至此處自動渲染）
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Page Text Hint */}
      {!authRequired && !errorMsg && pageTextHints[pageNumber] && (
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
            minWidth: 0,
          }}
        >
          <ScanSearch size={13} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            第 {pageNumber} 頁文字預覽：{pageTextHints[pageNumber]}
          </span>
        </div>
      )}
    </div>
  );
};
