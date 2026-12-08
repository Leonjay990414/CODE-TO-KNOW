import React, { useCallback, useEffect, useState } from 'react';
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
    isDemoMode ? 'static-mirror' : 'api'
  );

  useEffect(() => {
    setSelectedSubPage(spec.entryFile);
  }, [taskNumber, spec.entryFile]);

  const apiPreviewUrl = resolveResourceUrl(
    `/api/resources/preview/${edition}/${taskNumber}/${selectedSubPage}`
  );
  const staticMirrorUrl = normalizeStaticMirrorPath(spec.staticMirrorBasePath, selectedSubPage);
  const activePreviewUrl = sourceMode === 'static-mirror' ? staticMirrorUrl : apiPreviewUrl;
  const iframeSrc = `${activePreviewUrl}${reloadTick > 0 ? `?v=${reloadTick}` : ''}`;

  const verifyEntryEndpoint = useCallback(async () => {
    setLoadStatus('loading');
    setLoadErrorMsg('');

    const tryStaticMirror = async (): Promise<boolean> => {
      try {
        const staticResp = await fetch(staticMirrorUrl, { method: 'GET', cache: 'no-store' });
        if (!staticResp.ok) return false;
        const body = await staticResp.text();
        // Guard against Vite SPA fallback returning main React app HTML
        if (body.includes('<div id="root">')) return false;
        setSourceMode('static-mirror');
        setLoadStatus('ready');
        return true;
      } catch {
        return false;
      }
    };

    if (isDemoMode) {
      const ok = await tryStaticMirror();
      if (!ok) {
        setLoadStatus('error');
        setLoadErrorMsg('無法讀取本機靜態標準答案鏡像，請點擊「重新載入」。');
      }
      return;
    }

    try {
      const resp = await fetch(apiPreviewUrl, { method: 'GET', cache: 'no-store' });
      if (resp.ok) {
        setSourceMode('api');
        setLoadStatus('ready');
        return;
      }
      if (await tryStaticMirror()) return;
      setLoadStatus('error');
      setLoadErrorMsg(`預覽端點回應異常（HTTP ${resp.status}），請確認後端靜態資源服務是否啟動。`);
    } catch (err) {
      if (await tryStaticMirror()) return;
      setLoadStatus('error');
      setLoadErrorMsg(
        err instanceof Error ? `無法連線預覽服務：${err.message}` : '無法載入預覽頁面，請稍後重試。'
      );
    }
  }, [apiPreviewUrl, staticMirrorUrl, isDemoMode]);

  useEffect(() => {
    void verifyEntryEndpoint();
  }, [verifyEntryEndpoint, reloadTick]);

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
                同源靜態標準答案鏡像模式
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
        src={iframeSrc}
        frameKey={`${sourceMode}-${edition}-${taskNumber}-${selectedSubPage}-${reloadTick}`}
        viewportMode={viewportMode}
        onViewportChange={setViewportMode}
        onReload={handleReload}
        fullPageUrl={activePreviewUrl}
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
        minHeight={compact ? 'clamp(560px, 68vh, 800px)' : 'clamp(640px, 76vh, 920px)'}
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
