import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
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

export const PracticalAnswerPreviewPanel: React.FC<PracticalAnswerPreviewPanelProps> = ({
  taskNumber,
  initialEdition = 'answer',
  compact = false,
  onBackToMaterials,
}) => {
  const spec = getPracticalAnswerSpec(taskNumber);
  const [edition, setEdition] = useState<'answer' | 'teaching'>(initialEdition);
  const [viewportMode, setViewportMode] = useState<PreviewViewportMode>('full');
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadErrorMsg, setLoadErrorMsg] = useState<string>('');

  const previewUrl = resolveResourceUrl(
    `/api/resources/preview/${edition}/${taskNumber}/${spec.entryFile}`
  );
  const iframeSrc = `${previewUrl}${reloadTick > 0 ? `?v=${reloadTick}` : ''}`;

  const verifyEntryEndpoint = useCallback(async () => {
    setLoadStatus('loading');
    setLoadErrorMsg('');
    try {
      const resp = await fetch(previewUrl, { method: 'GET', cache: 'no-store' });
      if (!resp.ok) {
        setLoadStatus('error');
        setLoadErrorMsg(`預覽端點回應異常（HTTP ${resp.status}），請確認後端靜態資源服務是否啟動。`);
        return;
      }
      setLoadStatus('ready');
    } catch (err) {
      setLoadStatus('error');
      setLoadErrorMsg(
        err instanceof Error ? `無法連線預覽服務：${err.message}` : '無法載入預覽頁面，請稍後重試。'
      );
    }
  }, [previewUrl]);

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
            來源為 <code>{spec.sourceAnswerFolder}</code>（首頁實測為 <code>{spec.entryFile}</code>，共{' '}
            {spec.fileSummary.htmlCount} 頁 HTML / {spec.fileSummary.imageCount} 張圖）。
            內嵌預覽與新分頁皆套用 <code>CSP sandbox</code>（不含 <code>allow-same-origin</code>），完全無法讀取平台 Cookie、登入身分、後台 API 或覆寫您的實作沙盒。
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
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
        </div>
      </div>

      {/* Unified Isolated HTML Preview Component */}
      <IsolatedHtmlPreviewPane
        title={`${spec.groupLabel}（${spec.taskCode}）標準答案預覽`}
        src={iframeSrc}
        frameKey={`${edition}-${taskNumber}-${reloadTick}`}
        viewportMode={viewportMode}
        onViewportChange={setViewportMode}
        onReload={handleReload}
        fullPageUrl={previewUrl}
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
        modalSubtitle={`目前顯示：${edition === 'answer' ? '官方原版答案 (唯讀)' : '教學勘誤對照版'} · 已啟用 null-origin CSP 隔離`}
      />

      {/* Interactive Sub-Pages Quick Reference Strip */}
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '12px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
          可直接於上方預覽畫面互動或獨立開頁的子頁面清單（共 {spec.subPages.length} 個 HTML 檔）：
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {spec.subPages.map((p) => {
            const subUrl = resolveResourceUrl(
              `/api/resources/preview/${edition}/${taskNumber}/${p.relPath}`
            );
            return (
              <a
                key={p.relPath}
                href={subUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  backgroundColor: '#F5F2EA',
                  border: '1px solid #D9D2C4',
                  fontSize: '12px',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <code style={{ fontWeight: 700, color: '#26343D' }}>{p.relPath}</code>
                <span style={{ color: '#475569' }}>— {p.role}</span>
                <ExternalLink size={11} color="#526B7B" />
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
};
