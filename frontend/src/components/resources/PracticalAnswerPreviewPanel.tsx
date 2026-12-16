import React, { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getPracticalAnswerSpec } from '../../data/practicalAnswerCatalog';
import { resolveResourceUrl } from '../../services/api';
import {
  IsolatedHtmlPreviewPane,
  PreviewViewportMode,
} from '../common/IsolatedHtmlPreviewPane';

interface PracticalAnswerPreviewPanelProps {
  taskNumber: number;
  initialEdition?: 'answer' | 'teaching';
  compact?: boolean;
  onBackToMaterials?: () => void;
}

function normalizeStaticMirrorPath(staticMirrorBasePath: string, relPath: string): string {
  const cleanBase = staticMirrorBasePath.replace(/^\/+/, '');
  const cleanRel = relPath.replace(/^\/+/, '');
  return `./${cleanBase}/${cleanRel}`;
}

export const PracticalAnswerPreviewPanel: React.FC<PracticalAnswerPreviewPanelProps> = ({
  taskNumber,
  initialEdition = 'answer',
  compact = false,
  onBackToMaterials,
}) => {
  const { isDemoMode } = useAuth();
  const spec = getPracticalAnswerSpec(taskNumber);
  const [edition, setEdition] = useState<'answer' | 'teaching'>(initialEdition);
  const [selectedSubPage, setSelectedSubPage] = useState<string>(spec.entryFile);
  const [viewportMode, setViewportMode] = useState<PreviewViewportMode>('full');
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadErrorMsg, setLoadErrorMsg] = useState<string>('');
  const [sourceMode, setSourceMode] = useState<'api' | 'static-mirror'>(
    isDemoMode || edition === 'answer' ? 'static-mirror' : 'api'
  );

  useEffect(() => {
    setSelectedSubPage(spec.entryFile);
  }, [taskNumber, spec.entryFile]);

  const apiPreviewUrl = resolveResourceUrl(
    `/api/resources/preview/${edition}/${taskNumber}/${selectedSubPage}`
  );
  const staticMirrorUrl = normalizeStaticMirrorPath(spec.staticMirrorBasePath, selectedSubPage);
  const activePreviewUrl = sourceMode === 'static-mirror' ? staticMirrorUrl : apiPreviewUrl;
  const buildSha = typeof __CTK_BUILD_SHA__ !== 'undefined' ? __CTK_BUILD_SHA__ : '';
  const cacheVersion = buildSha ? `${buildSha}${reloadTick > 0 ? `-${reloadTick}` : ''}` : reloadTick > 0 ? String(reloadTick) : '';
  const versionedPreviewUrl = cacheVersion
    ? `${activePreviewUrl}${activePreviewUrl.includes('?') ? '&' : '?'}v=${encodeURIComponent(cacheVersion)}`
    : activePreviewUrl;
  const iframeSrc = loadStatus === 'ready' ? versionedPreviewUrl : '';
  const [fallbackNotice, setFallbackNotice] = useState<string>('');

  const isRenderOrSpaFallbackHtml = (contentType: string | null, body: string): boolean => {
    const normalizedCt = (contentType || '').toLowerCase();
    if (!normalizedCt.includes('text/html')) return true;
    if (body.includes('<div id="root">')) return true;
    if (/INCOMING HTTP REQUEST DETECTED|SERVICE WAKING UP|RENDER\.COM/i.test(body)) return true;
    return false;
  };

  useEffect(() => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let active = true;

    const verifyEntryEndpoint = async () => {
      setLoadStatus('loading');
      setLoadErrorMsg('');
      setFallbackNotice('');

      const fetchHtmlSafely = async (targetUrl: string, timeoutMs: number) => {
        const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
          const bustUrl = cacheVersion
            ? `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}v=${encodeURIComponent(cacheVersion)}`
            : targetUrl;
          const resp = await fetch(bustUrl, {
            method: 'GET',
            cache: 'no-store',
            signal: controller?.signal,
          });
          if (!resp.ok) {
            return { ok: false as const, status: resp.status };
          }
          const body = await resp.text();
          if (isRenderOrSpaFallbackHtml(resp.headers.get('content-type'), body)) {
            return { ok: false as const, status: 503, invalidHtml: true };
          }
          return { ok: true as const };
        } finally {
          if (timer) window.clearTimeout(timer);
        }
      };

      const tryStaticMirror = async (): Promise<boolean> => {
        try {
          const check = await fetchHtmlSafely(staticMirrorUrl, 5000);
          if (!active || !check.ok) return false;
          setSourceMode('static-mirror');
          setLoadStatus('ready');
          return true;
        } catch {
          return false;
        }
      };

      const tryApiPreview = async (): Promise<{ ok: boolean; status?: number; errMsg?: string }> => {
        try {
          const check = await fetchHtmlSafely(apiPreviewUrl, 4000);
          if (!active) return { ok: false };
          if (check.ok) {
            setSourceMode('api');
            setLoadStatus('ready');
            return { ok: true };
          }
          return { ok: false, status: check.status };
        } catch (err) {
          return {
            ok: false,
            errMsg: err instanceof Error ? err.message : '無法載入預覽頁面，請稍後重試。',
          };
        }
      };

      if (isDemoMode || edition === 'answer') {
        if (await tryStaticMirror()) return;
        if (!isDemoMode && edition === 'answer') {
          const apiRes = await tryApiPreview();
          if (apiRes.ok || !active) return;
        }
        if (active) {
          setLoadStatus('error');
          setLoadErrorMsg('無法讀取本機靜態標準答案鏡像，請點擊「重新載入」。');
        }
        return;
      }

      // teaching edition: probe backend first with strict 4s timeout and Render-splash rejection,
      // then fall back seamlessly to verified same-origin static mirror if API is cold/unavailable.
      const apiRes = await tryApiPreview();
      if (apiRes.ok || !active) return;

      if (await tryStaticMirror()) {
        if (active) {
          setFallbackNotice('雲端勘誤預覽服務目前暫時無回應，已自動切換為同源官方原版安全隔離鏡像。');
        }
        return;
      }

      if (active) {
        setLoadStatus('error');
        setLoadErrorMsg(
          apiRes.status
            ? `預覽端點回應異常（HTTP ${apiRes.status}），請確認後端靜態資源服務是否啟動。`
            : apiRes.errMsg || '無法載入預覽頁面，請稍後重試。'
        );
      }
    };

    void verifyEntryEndpoint();

    return () => {
      active = false;
      controller?.abort();
    };
  }, [apiPreviewUrl, staticMirrorUrl, isDemoMode, edition, reloadTick]);

  const handleReload = () => {
    setReloadTick((t) => t + 1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Security & Edition Switcher Card */}
      <div
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          backgroundColor: '#EEF5F0',
          border: '1px solid #B7D4C3',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 340px' }}>
          <ShieldCheck size={18} color="#2E5B45" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '12px', color: '#1F3D2E', lineHeight: 1.6 }}>
            <strong>唯讀參考答案安全隔離預覽：</strong>
            來源為 <code>{spec.sourceAnswerFolder}</code>（目前預覽：<code>{selectedSubPage}</code>，全組共{' '}
            {spec.fileSummary.htmlCount} 頁 HTML / {spec.fileSummary.imageCount} 張圖）。
            {sourceMode === 'static-mirror' ? (
              <span
                data-testid={`preview-source-fallback-${taskNumber}`}
                style={{ marginLeft: '6px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#FEF3C7', color: '#92400E', fontWeight: 700 }}
              >
                {fallbackNotice || '同源靜態標準答案鏡像模式（CSP sandbox 隔離）'}
              </span>
            ) : (
              <span>
                {' '}內嵌預覽與新分頁皆套用 <code>CSP sandbox</code>（不含 <code>allow-same-origin</code>），完全無法讀取平台 Cookie、登入身分或後台 API。
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'answer' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('answer')}
            data-testid="preview-edition-answer"
          >
            官方原版答案 (唯讀)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'teaching' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('teaching')}
            data-testid="preview-edition-teaching"
          >
            教學勘誤對照版
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleReload}
            title="重新檢查預覽服務連線"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Unified Isolated HTML Preview Component */}
      <IsolatedHtmlPreviewPane
        title={`${spec.groupLabel}（${spec.taskCode}）標準答案預覽 — ${selectedSubPage}`}
        src={iframeSrc || undefined}
        frameKey={`${sourceMode}-${edition}-${taskNumber}-${selectedSubPage}-${reloadTick}`}
        viewportMode={viewportMode}
        onViewportChange={setViewportMode}
        onReload={handleReload}
        fullPageUrl={loadStatus === 'ready' ? versionedPreviewUrl : undefined}
        openFullPageTestId={`open-answer-new-tab-${taskNumber}`}
        onBackToMaterials={onBackToMaterials}
        backLabel="返回步驟教學"
        loadStatus={loadStatus}
        errorMessage={loadErrorMsg || null}
        onLoadSuccess={() => setLoadStatus('ready')}
        onLoadError={() => {
          setLoadStatus('error');
          setLoadErrorMsg('預覽框架觸發載入錯誤，請點擊「重新載入」。');
        }}
        iframeTestId={`practical-answer-iframe-${taskNumber}`}
        minHeight={compact ? 'clamp(600px, 70vh, 840px)' : 'clamp(680px, 78vh, 920px)'}
        minContentWidth="1024px"
        modalTitle={`${spec.groupLabel}（${spec.taskCode}）— ${spec.homepageTitle}`}
        modalSubtitle={`目前頁面：${selectedSubPage} · 版本：${edition === 'answer' ? '官方原版答案 (唯讀)' : '教學勘誤對照版'} · ${sourceMode === 'static-mirror' ? '同源鏡像模式' : 'null-origin CSP 隔離'}`}
      />

      {/* Interactive Sub-Pages Direct Switcher + New Tab Launcher */}
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '12px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
          子頁面直接切換與獨立開頁清單（共 {spec.subPages.length} 個 HTML 檔）：
        </div>
        <p style={{ fontSize: '11px', color: '#64748B', margin: '0 0 10px' }}>
          點選頁面名稱可直接在上方預覽區切換檢視；因沙盒安全隔離不允許子框架覆蓋整個平台視窗（<code>target="_top"</code>），若需完整測試回首頁跨頁跳轉或下載檔，可點各頁右側外連圖示於獨立分頁開啟。
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {spec.subPages.map((p) => {
            const isCurrent = selectedSubPage === p.relPath;
            const subUrl =
              sourceMode === 'static-mirror'
                ? normalizeStaticMirrorPath(spec.staticMirrorBasePath, p.relPath)
                : resolveResourceUrl(`/api/resources/preview/${edition}/${taskNumber}/${p.relPath}`);
            return (
              <div
                key={p.relPath}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  border: isCurrent ? '1.5px solid #3D6B58' : '1px solid #D9D2C4',
                  backgroundColor: isCurrent ? '#EBF2EE' : '#F5F2EA',
                }}
              >
                <button
                  type="button"
                  data-testid={`preview-subpage-${taskNumber}-${p.relPath}`}
                  onClick={() => setSelectedSubPage(p.relPath)}
                  style={{
                    padding: '6px 10px',
                    border: 'none',
                    backgroundColor: 'transparent',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <code style={{ fontWeight: 700, color: isCurrent ? '#214435' : '#26343D' }}>{p.relPath}</code>
                  <span style={{ color: '#475569' }}>— {p.role}</span>
                </button>
                <a
                  href={subUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`於新分頁獨立開啟 ${p.relPath}`}
                  aria-label={`於新分頁獨立開啟 ${p.relPath}`}
                  data-testid={`open-subpage-tab-${taskNumber}-${p.relPath}`}
                  style={{
                    padding: '6px 8px',
                    borderLeft: isCurrent ? '1px solid #B7D4C3' : '1px solid #D9D2C4',
                    display: 'inline-flex',
                    alignItems: 'center',
                    color: '#526B7B',
                    textDecoration: 'none',
                  }}
                >
                  <ExternalLink size={12} />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
