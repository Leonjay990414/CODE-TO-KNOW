import React, { useEffect, useState } from 'react';
import {
  Bot,
  Activity,
  Database,
  Settings,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  adminApi,
  authApi,
  AdminAiGovernanceResponse,
  AdminSystemHealthTelemetryResponse,
  AdminSystemAlertItem,
  AdminSecurityEventItem,
  AdminRoleMatrixItem,
  AdminSystemSettingItem,
  AdminBackupRecordItem,
  AdminDeploymentLogItem,
} from '../../services/api';
import { CircularProgressRing, DonutChartSegments, HoldToConfirmButton } from '../motion';

// 08. AI 服務管理（誠實區分 OFFLINE_RULES / OLLAMA_QWEN_RAG / LOCAL_RAG_SOCRATIC 與 Disabled，絕不顯示偽造 Token/費用）
export const AdminAiGovernancePanel: React.FC<{ userRoles?: string[] }> = ({ userRoles }) => {
  const [data, setData] = useState<AdminAiGovernanceResponse | null>(null);
  const [imageStatus, setImageStatus] = useState<{
    provider: string;
    modelId: string;
    status: string;
    configured: boolean;
    activeConcurrency: number;
    totalArtworks: number;
    recentGenerations: Array<{ id: string; taskType: string; status: string; latencyMs: number; createdAt: string }>;
    recentErrors: Array<{ code: string; message: string; createdAt: string }>;
    notice: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [resolvedRoles, setResolvedRoles] = useState<string[]>(userRoles || []);

  const [aiEnabledDraft, setAiEnabledDraft] = useState<boolean>(true);
  const [rateLimitDraft, setRateLimitDraft] = useState<string>('30');
  const [maxPromptDraft, setMaxPromptDraft] = useState<string>('2000');
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (userRoles) {
      setResolvedRoles(userRoles);
    }
  }, [userRoles]);

  const isPlatformAdmin = resolvedRoles.includes('PLATFORM_ADMIN');

  const syncDraftsFromData = (gov: AdminAiGovernanceResponse) => {
    const enabled =
      gov.config?.aiEnabled ??
      gov.localLlm?.enabled ??
      gov.providerMode !== 'DISABLED';
    const rate = gov.config?.rateLimitPerMinute ?? gov.localLlm?.rateLimitPerMinute ?? 30;
    const maxLen = gov.config?.maxPromptLength ?? gov.localLlm?.maxPromptLength ?? 2000;
    setAiEnabledDraft(Boolean(enabled));
    setRateLimitDraft(String(rate));
    setMaxPromptDraft(String(maxLen));
  };

  const loadAiTelemetry = async () => {
    setLoading(true);
    setErrMsg(null);
    const [r, meRes, imgRes] = await Promise.all([
      adminApi.getAiServiceGovernance(),
      userRoles ? Promise.resolve(null) : authApi.getMe().catch(() => null),
      fetch('/api/ai-image/admin/status', { credentials: 'include' }).then((res) => res.json()).catch(() => null),
    ]);
    if (imgRes?.success && imgRes.data) {
      setImageStatus(imgRes.data);
    }
    if (!userRoles && meRes?.success && meRes.data?.user?.roles) {
      setResolvedRoles(meRes.data.user.roles);
    }
    if (r.success && r.data) {
      setData(r.data);
      syncDraftsFromData(r.data);
    } else {
      setErrMsg(r.error?.message || '無法取得 AI 服務治理遙測狀態');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAiTelemetry();
  }, []);

  const handleToggleAiEnabled = async () => {
    if (!isPlatformAdmin || savingConfig) return;
    const nextEnabled = !aiEnabledDraft;
    setSavingConfig(true);
    setConfigFeedback(null);
    const res = await adminApi.updateAiConfig({ aiEnabled: nextEnabled });
    if (res.success) {
      setAiEnabledDraft(nextEnabled);
      setConfigFeedback({
        type: 'success',
        text: `已${nextEnabled ? '啟用' : '停用'}全站 AI 助教服務並寫入稽核紀錄`,
      });
      await loadAiTelemetry();
    } else {
      setConfigFeedback({
        type: 'error',
        text: res.error?.message || '更新 AI 啟停狀態失敗（需 PLATFORM_ADMIN 權限）',
      });
    }
    setSavingConfig(false);
  };

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPlatformAdmin || savingConfig) return;
    const rateLimitPerMinute = Number(rateLimitDraft);
    const maxPromptLength = Number(maxPromptDraft);

    if (!Number.isInteger(rateLimitPerMinute) || rateLimitPerMinute < 1 || rateLimitPerMinute > 600) {
      setConfigFeedback({ type: 'error', text: '每分鐘頻率限制需為 1 至 600 之整數' });
      return;
    }
    if (!Number.isInteger(maxPromptLength) || maxPromptLength < 100 || maxPromptLength > 10000) {
      setConfigFeedback({ type: 'error', text: '最大提問字數需為 100 至 10000 之整數' });
      return;
    }

    setSavingConfig(true);
    setConfigFeedback(null);
    const res = await adminApi.updateAiConfig({
      aiEnabled: aiEnabledDraft,
      rateLimitPerMinute,
      maxPromptLength,
    });
    if (res.success) {
      setConfigFeedback({
        type: 'success',
        text: `已更新 AI 治理組態（${aiEnabledDraft ? '啟用' : '停用'} · ${rateLimitPerMinute} 次/分 · 上限 ${maxPromptLength} 字）`,
      });
      await loadAiTelemetry();
    } else {
      setConfigFeedback({
        type: 'error',
        text: res.error?.message || '儲存 AI 治理組態失敗',
      });
    }
    setSavingConfig(false);
  };

  if (loading) return <div className="card" style={{ padding: '32px', backgroundColor: '#FFFFFF' }}>載入 AI 服務真實遙測...</div>;
  if (errMsg || !data) {
    return (
      <div className="card" style={{ padding: '24px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span>{errMsg || '目前無法讀取 AI 服務遙測資料'}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadAiTelemetry()}>
          <RefreshCw size={14} /> 重新載入
        </button>
      </div>
    );
  }

  const localLlm = data.localLlm;
  const ollamaConnected = Boolean(localLlm?.ollamaReachable ?? localLlm?.ollamaConnected);
  const activeModel = localLlm?.activeModel || localLlm?.ollamaModel || 'qwen2.5:7b';
  const modelLicense = localLlm?.license || 'Apache-2.0';
  const langflowConnected = Boolean(localLlm?.langflowConnected ?? localLlm?.langflowConfigured);
  const ragIndexCount = localLlm?.ragIndexCount ?? localLlm?.ragCorpusCount ?? 0;
  const requestsTotal = localLlm?.requestsTotal ?? 0;
  const errorsTotal = localLlm?.errorsTotal ?? 0;
  const isDisabledMode = data.providerMode === 'DISABLED' || data.config?.aiEnabled === false;
  const aiSuccessPct = requestsTotal > 0 ? Math.round((Math.max(0, requestsTotal - errorsTotal) / requestsTotal) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF', border: '1px solid #E2D9C5' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <Bot size={20} color="#5A7D6C" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>AI 服務真實狀態與用量監控</h3>
            <span
              data-testid="admin-ai-provider-mode"
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                backgroundColor: isDisabledMode ? '#FEF2F2' : '#EBF2EE',
                color: isDisabledMode ? '#991B1B' : '#2E4C3E',
              }}
            >
              {data.providerMode}
            </span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadAiTelemetry()}>
            <RefreshCw size={14} /> 重新整理
          </button>
        </div>
        <div style={{ padding: '10px 12px', backgroundColor: '#FAF8F2', borderRadius: '8px', fontSize: '12px', color: 'var(--color-brand-deep-slate, #526B7B)', display: 'flex', gap: '8px' }}>
          <Info size={16} color="#7C663D" style={{ flexShrink: 0 }} />
          <span>{data.transparencyNotice}</span>
        </div>
      </div>

      {imageStatus && (
        <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default, #D9E2EA)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <strong style={{ fontSize: '14px', color: 'var(--text-primary, #26343D)' }}>
              AI 圖像服務狀態（{imageStatus.provider} / {imageStatus.modelId}）
            </strong>
            <span
              data-testid="admin-ai-image-status"
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                backgroundColor: imageStatus.status === 'READY' ? '#EBF2EE' : '#FAF5EB',
                color: imageStatus.status === 'READY' ? '#3E7B62' : '#8A6216',
              }}
            >
              {imageStatus.status}
            </span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary, #526B7B)', marginBottom: '6px' }}>
            {imageStatus.notice}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <span>使用中併發：{imageStatus.activeConcurrency}</span>
            <span>累計作品：{imageStatus.totalArtworks}</span>
            <span>近期生成：{imageStatus.recentGenerations.length}</span>
            <span>近期錯誤：{imageStatus.recentErrors.length}</span>
          </div>
        </div>
      )}

      {/* Existing Usage & Fallback Transparency Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)' }}>外部雲端 AI Provider</div>
          <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand-charcoal)' }}>
            {data.externalProviderConnected ? '已連線' : `未串接 (${data.providerMode})`}
          </div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)' }}>AI 教練對話 Session</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--color-brand-charcoal)' }}>{data.usage.aiCoachSessions}</div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)' }}>AI 鷹架訊息數</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--color-brand-charcoal)' }}>{data.usage.aiCoachMessages}</div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)' }}>Token 用量 / 預估費用</div>
          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-muted, #566875)', marginTop: '4px' }}>
            {data.usage.tokenUsage !== null ? `${data.usage.tokenUsage} tokens` : '不適用（無外部 LLM API）'}
          </div>
        </div>
      </div>

      {/* Live Local LLM, Qwen + Apache-2.0, Langflow & RAG Telemetry Cards */}
      <div
        data-testid="admin-ai-local-llm-cards"
        className="ctk-grid-3-responsive"
        style={{ gap: '12px' }}
      >
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)', marginBottom: '6px' }}>
            Ollama 本地模型狀態
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              data-testid="admin-ai-ollama-status"
              className={`badge ${ollamaConnected ? 'badge-sage' : 'badge-neutral'}`}
            >
              {ollamaConnected ? 'Ollama 已連線' : 'Ollama 離線備援'}
            </span>
            <span className="badge badge-gold" style={{ fontSize: '11px' }}>
              {modelLicense}
            </span>
          </div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginTop: '8px' }}>
            模型：{activeModel}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--color-brand-deep-slate)', marginTop: '2px' }}>
            {localLlm?.qwenModelReady ? 'Qwen 權重已就緒' : '尚未偵測到本地 Qwen 權重（使用 RAG 規則引導）'}
          </div>
        </div>

        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)', marginBottom: '6px' }}>
            Langflow 編排連線與 RAG 索引
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              data-testid="admin-ai-langflow-status"
              className={`badge ${langflowConnected ? 'badge-sage' : 'badge-neutral'}`}
            >
              Langflow：{langflowConnected ? '已連線' : '未連線 / 停用'}
            </span>
          </div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginTop: '8px' }}>
            RAG 知識庫索引：{ragIndexCount} 筆
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--color-brand-deep-slate)', marginTop: '2px' }}>
            涵蓋通用學科題庫、跨科知識點與自訂評分規則
          </div>
        </div>

        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted, #566875)', marginBottom: '6px' }}>
            推論請求與異常累計
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-brand-charcoal)' }}>
                總請求 {requestsTotal} 次
              </div>
              <div style={{ fontSize: '12px', color: errorsTotal > 0 ? '#A24B46' : 'var(--color-brand-deep-slate)', marginTop: '6px', fontWeight: 600 }}>
                異常／失敗次數：{errorsTotal} 次
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted, #566875)', marginTop: '2px' }}>
                限流：{rateLimitDraft} 次/分 · Prompt 上限：{maxPromptDraft} 字
              </div>
            </div>
            <CircularProgressRing
              percent={aiSuccessPct}
              size={76}
              strokeWidth={7}
              label={requestsTotal > 0 ? '推論成功率' : '尚無請求'}
            />
          </div>
        </div>
      </div>

      {/* Real Usage Distribution Donut */}
      <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }}>
        <DonutChartSegments
          title="AI 服務真實互動分佈（PostgreSQL 累計）"
          totalLabel="累計紀錄"
          size={132}
          segments={[
            { label: 'AI 對話 Session', value: data.usage.aiCoachSessions, color: '#526B7B' },
            { label: 'AI 鷹架訊息數', value: data.usage.aiCoachMessages, color: '#5A7D6C' },
            { label: '弱點診斷次數', value: data.usage.weaknessDiagnosesCount, color: '#BDA77E' },
          ]}
        />
      </div>

      {/* PLATFORM_ADMIN AI Governance Controls */}
      <div
        data-testid="admin-ai-config-controls"
        className="card"
        style={{ padding: '18px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Settings size={17} color="#526B7B" />
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
              AI 服務治理與配額控制 (PLATFORM_ADMIN)
            </h4>
            {!isPlatformAdmin && (
              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                唯讀模式（僅 PLATFORM_ADMIN 可異動 AI 組態）
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="admin-ai-toggle-btn"
            disabled={!isPlatformAdmin || savingConfig}
            className={`btn btn-sm ${aiEnabledDraft ? 'btn-outline' : 'btn-primary'}`}
            onClick={() => void handleToggleAiEnabled()}
          >
            {aiEnabledDraft ? '停用 AI 服務' : '啟用 AI 服務'}
          </button>
        </div>

        <form onSubmit={handleSaveAiConfig} style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--color-brand-deep-slate)', fontWeight: 600 }}>
            <span>目前 AI 服務狀態</span>
            <select
              data-testid="admin-ai-enabled-select"
              disabled={!isPlatformAdmin || savingConfig}
              value={aiEnabledDraft ? 'enabled' : 'disabled'}
              onChange={(e) => setAiEnabledDraft(e.target.value === 'enabled')}
              style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', backgroundColor: '#FFFFFF' }}
            >
              <option value="enabled">已啟用 (Enabled)</option>
              <option value="disabled">已停用 (Disabled)</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--color-brand-deep-slate)', fontWeight: 600 }}>
            <span>每分鐘請求上限 (Rate Limit / min)</span>
            <input
              type="number"
              min={1}
              max={600}
              data-testid="admin-ai-rate-limit-input"
              disabled={!isPlatformAdmin || savingConfig}
              value={rateLimitDraft}
              onChange={(e) => setRateLimitDraft(e.target.value)}
              style={{ width: '150px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--color-brand-deep-slate)', fontWeight: 600 }}>
            <span>最大提問長度 (Max Prompt Length)</span>
            <input
              type="number"
              min={100}
              max={10000}
              data-testid="admin-ai-max-prompt-input"
              disabled={!isPlatformAdmin || savingConfig}
              value={maxPromptDraft}
              onChange={(e) => setMaxPromptDraft(e.target.value)}
              style={{ width: '170px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
            />
          </label>

          <button
            type="submit"
            data-testid="admin-ai-save-config-btn"
            disabled={!isPlatformAdmin || savingConfig}
            className="btn btn-primary btn-sm"
          >
            {savingConfig ? '儲存中...' : '儲存 AI 治理組態'}
          </button>
        </form>

        {configFeedback && (
          <div
            role={configFeedback.type === 'error' ? 'alert' : 'status'}
            data-testid="admin-ai-config-feedback"
            style={{
              padding: '9px 12px',
              borderRadius: '6px',
              fontSize: '12.5px',
              backgroundColor: configFeedback.type === 'success' ? '#ECFDF5' : '#FEF2F2',
              color: configFeedback.type === 'success' ? '#065F46' : '#991B1B',
              border: `1px solid ${configFeedback.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
            }}
          >
            {configFeedback.text}
          </div>
        )}
      </div>
    </div>
  );
};

// 10 & 11. 系統健康監控、資料庫監控與系統警示管理 (OPEN / ACKNOWLEDGED / RESOLVED)
export const AdminSystemAndDatabasePanel: React.FC<{ focusDb?: boolean }> = ({ focusDb }) => {
  const [health, setHealth] = useState<AdminSystemHealthTelemetryResponse | null>(null);
  const [alerts, setAlerts] = useState<AdminSystemAlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [backups, setBackups] = useState<AdminBackupRecordItem[]>([]);
  const [deployments, setDeployments] = useState<AdminDeploymentLogItem[]>([]);
  const [depService, setDepService] = useState('code-to-know-api');
  const [depEnv, setDepEnv] = useState<'local' | 'staging' | 'production'>('staging');
  const [depNotes, setDepNotes] = useState('');

  const loadAll = async () => {
    setLoading(true);
    const [hRes, aRes, bRes, dRes] = await Promise.all([
      adminApi.getSystemHealthTelemetry(),
      adminApi.listSystemAlerts({ page: 1, limit: 20 }),
      adminApi.listBackups(),
      adminApi.listDeploymentLogs(),
    ]);
    if (hRes.success && hRes.data) setHealth(hRes.data);
    if (aRes.success && aRes.data) setAlerts(Array.isArray(aRes.data.alerts) ? aRes.data.alerts : []);
    if (bRes.success && bRes.data) setBackups(Array.isArray(bRes.data.backups) ? bRes.data.backups : []);
    if (dRes.success && dRes.data) setDeployments(Array.isArray(dRes.data.logs) ? dRes.data.logs : []);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleAlertStatus = async (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    setErrMsg(null);
    const res = await adminApi.updateSystemAlert(id, { status, resolutionNote: noteById[id] });
    if (res.success) {
      setMsg(`警示狀態已更新為 ${status} 並寫入稽核日誌`);
      await loadAll();
    } else {
      setErrMsg(res.error?.message || '警示更新失敗');
    }
  };

  const handleTriggerBackupSnapshot = async (
    backupType: 'CURRICULUM_SNAPSHOT' | 'QUESTION_BANK_SNAPSHOT' | 'CONFIG_SNAPSHOT'
  ) => {
    setErrMsg(null);
    const res = await adminApi.createBackupRecord({ backupType });
    if (res.success) {
      setMsg(`已完成「${backupType}」雜湊快照校驗並登記至資料庫`);
      await loadAll();
    } else {
      setErrMsg(res.error?.message || '建立快照紀錄失敗（需 PLATFORM_ADMIN 或 SYSTEM_OPERATOR 權限）');
    }
  };

  const handleCreateDeploymentLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    const res = await adminApi.createDeploymentLog({
      environment: depEnv,
      serviceName: depService.trim() || 'code-to-know',
      status: 'RECORDED',
      notes: depNotes.trim() || undefined,
    });
    if (res.success) {
      setMsg('已登記部署／維運驗證紀錄');
      setDepNotes('');
      await loadAll();
    } else {
      setErrMsg(res.error?.message || '登記部署紀錄失敗');
    }
  };

  if (loading && !health) {
    return <div className="card" style={{ padding: '32px', backgroundColor: '#FFFFFF' }}>即時探測 API、Database、Storage 與 GAS 狀態中...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: '12px', color: '#64748B' }}>最後探測時間：{health?.checkedAt ? new Date(health.checkedAt).toLocaleString('zh-TW') : '--'}</div>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadAll}>
          <RefreshCw size={14} /> 重新探測
        </button>
      </div>

      {msg && <div style={{ padding: '10px', backgroundColor: '#ECFDF5', borderRadius: '6px', color: '#065F46', fontSize: '13px' }}>{msg}</div>}
      {errMsg && <div style={{ padding: '10px', backgroundColor: '#FEF2F2', borderRadius: '6px', color: '#991B1B', fontSize: '13px' }}>{errMsg}</div>}

      {health && !focusDb && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}><Activity size={16} color="#5A7D6C" /> API 執行與 APM 延遲</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.api?.status ?? 'UNKNOWN'}</strong> ({health.api?.environment ?? 'local'})</div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                P50：{health.apm?.p50LatencyMs ?? '--'} ms · P95：{health.apm?.p95LatencyMs ?? '--'} ms
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                近15分請求 {health.apm?.recentRequests ?? 0} ({health.apm?.requestsPerMinute ?? 0}/min) · 錯誤率 {health.apm?.errorRatePct ?? 0}% · 429限流 {health.api?.rateLimited24h ?? 0}
              </div>
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>Render 部署來源資訊</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>SHA：<strong>{health.render?.deployedGitSha || '本機/未綁定 Render ENV'}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.render?.note ?? ''}</div>
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>Storage Bucket 狀態</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.storage?.status ?? 'UNKNOWN'}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.storage?.note ?? ''}</div>
              {(health.storage?.buckets || []).map((b) => (
                <div key={b.name} style={{ fontSize: '11px' }}>
                  {b.name}: {b.exists === null ? '未知' : b.exists ? (b.public ? '存在(誤公開!)' : '存在(Private)') : '未建立'}
                </div>
              ))}
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>GAS Webhook 實測</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.gas?.status ?? 'UNKNOWN'}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.gas?.detail ?? ''}</div>
            </div>
          </div>

          {health.apm && health.apm.hotspots.length > 0 && (
            <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '14px', fontWeight: 700 }}>即時 API 端點延遲與異常統計（近 15 分鐘）</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px', fontSize: '12px' }}>
                {health.apm.hotspots.map((h) => (
                  <div key={`${h.method}-${h.route}`} style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontWeight: 700 }}>{h.method} {h.route}</div>
                    <div style={{ color: '#475569' }}>呼叫 {h.count} 次 · 均 {h.avgLatencyMs} ms · 最大 {h.maxLatencyMs} ms · 錯誤 {h.errors}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {health && (
        <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF' }}>
          {(() => {
            const reqTables = health.database.requiredTablesStatus || [];
            const okTables = reqTables.filter((t) => t.exists).length;
            const tableIntegrityPct = reqTables.length > 0 ? Math.round((okTables / reqTables.length) * 100) : 0;
            return (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Database size={16} color="#526B7B" />
                  <span>
                    PostgreSQL 健康與 Schema（資料表 {health.database.totalTablesCount} 張 · 延遲 {health.database.latencyMs ?? '--'} ms
                    {health.database.sizeBytes ? ` · 容量 ${(health.database.sizeBytes / (1024 * 1024)).toFixed(2)} MB` : ''}
                    {health.database.activeConnections !== null && health.database.activeConnections !== undefined ? ` · 連線 ${health.database.activeConnections}` : ''}）
                  </span>
                </h3>
                {reqTables.length > 0 && (
                  <CircularProgressRing
                    percent={tableIntegrityPct}
                    size={72}
                    strokeWidth={7}
                    label="必要表完整"
                  />
                )}
              </div>
            );
          })()}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
            {(health.database?.requiredTablesStatus || []).map((t) => (
              <span
                key={t.tableName}
                style={{
                  fontSize: '11px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  backgroundColor: t.exists ? '#ECFDF5' : '#FEF2F2',
                  color: t.exists ? '#065F46' : '#991B1B',
                  border: `1px solid ${t.exists ? '#A7F3D0' : '#FECACA'}`,
                }}
              >
                {t.tableName}: {t.exists ? 'OK' : 'MISSING'}
              </span>
            ))}
          </div>
          <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>已套用 Prisma Migrations：</div>
          <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '11px', fontFamily: 'monospace', backgroundColor: '#F8FAFC', padding: '8px', borderRadius: '6px' }}>
            {(health.database?.migrationsApplied || []).length === 0
              ? '（查無 Migration 紀錄或資料庫未連線）'
              : (health.database?.migrationsApplied || []).map((m, idx) => (
                  <div key={`${m.migration_name}-${idx}`}>{m.migration_name} — {m.finished_at || 'pending'}</div>
                ))}
          </div>
        </div>
      )}

      {/* System Alerts Queue */}
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700 }}>系統警示處理追蹤 (OPEN / ACKNOWLEDGED / RESOLVED)</h3>
        {alerts.length === 0 ? (
          <div style={{ fontSize: '13px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={15} color="#2E7D32" /> 目前無待處理系統警示
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {alerts.map((al) => (
              <div key={al.id} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <strong>[{al.category}/{al.severity}] {al.title}</strong>
                  <span>狀態：{al.status}</span>
                </div>
                <div style={{ color: '#475569', marginBottom: '8px' }}>{al.message}</div>
                {al.status !== 'RESOLVED' && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      placeholder="輸入處理／排除備註..."
                      value={noteById[al.id] || ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [al.id]: e.target.value }))}
                      style={{ flex: '1 1 200px', padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1' }}
                    />
                    {al.status === 'OPEN' && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAlertStatus(al.id, 'ACKNOWLEDGED')}>
                        確認已接手 (ACKNOWLEDGE)
                      </button>
                    )}
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAlertStatus(al.id, 'RESOLVED')}>
                      標記已解決 (RESOLVE)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backup Snapshots Metadata & Deployment Log */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px' }}>
        <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700 }}>資料快照校驗與備份紀錄（嚴格限制不提供原始個資下載）</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            <HoldToConfirmButton
              label="長按校驗題庫快照"
              holdingLabel="校驗確認中..."
              completedLabel="已觸發 ✓"
              onConfirm={() => void handleTriggerBackupSnapshot('QUESTION_BANK_SNAPSHOT')}
              testId="admin-backup-question-bank-btn"
            />
            <HoldToConfirmButton
              label="長按校驗教材快照"
              holdingLabel="校驗確認中..."
              completedLabel="已觸發 ✓"
              onConfirm={() => void handleTriggerBackupSnapshot('CURRICULUM_SNAPSHOT')}
              testId="admin-backup-curriculum-btn"
            />
            <HoldToConfirmButton
              label="長按校驗平台組態"
              holdingLabel="校驗確認中..."
              completedLabel="已觸發 ✓"
              onConfirm={() => void handleTriggerBackupSnapshot('CONFIG_SNAPSHOT')}
              testId="admin-backup-config-btn"
            />
          </div>
          {backups.length === 0 ? (
            <div style={{ fontSize: '12px', color: '#64748B' }}>尚無備份快照紀錄</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
              {backups.map((b) => (
                <div key={b.id} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                  <div style={{ fontWeight: 700 }}>{b.backupType} · {b.status} ({b.sizeBytes} bytes)</div>
                  <div style={{ color: '#64748B', fontSize: '11px' }}>SHA-256：{b.checksumSha256?.slice(0, 20)}... · {new Date(b.createdAt).toLocaleString('zh-TW')}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700 }}>部署歷史與環境紀錄 (DeploymentLog)</h3>
          <form onSubmit={handleCreateDeploymentLog} style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            <select value={depEnv} onChange={(e) => setDepEnv(e.target.value as any)} style={{ padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
              <option value="local">local</option>
              <option value="staging">staging</option>
              <option value="production">production</option>
            </select>
            <input type="text" value={depService} onChange={(e) => setDepService(e.target.value)} placeholder="服務名稱" style={{ width: '130px', padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
            <input type="text" value={depNotes} onChange={(e) => setDepNotes(e.target.value)} placeholder="備註 / SHA..." style={{ flex: 1, minWidth: '120px', padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
            <button type="submit" className="btn btn-primary btn-sm">登記紀錄</button>
          </form>
          {deployments.length === 0 ? (
            <div style={{ fontSize: '12px', color: '#64748B' }}>尚無部署異動紀錄</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
              {deployments.map((d) => (
                <div key={d.id} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                  <div style={{ fontWeight: 700 }}>[{d.environment}] {d.serviceName} — {d.status}</div>
                  <div style={{ color: '#64748B', fontSize: '11px' }}>{d.notes || '--'} · {new Date(d.createdAt).toLocaleString('zh-TW')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 12. 資安監控中心
export const AdminSecurityMonitorPanel: React.FC = () => {
  const [events, setEvents] = useState<AdminSecurityEventItem[]>([]);
  const [eventType, setEventType] = useState('');
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadEvents = async () => {
    setLoading(true);
    const res = await adminApi.listSecurityEvents({
      eventType: eventType || undefined,
      severity: severity || undefined,
      search: search || undefined,
      page: 1,
      limit: 30,
    });
    if (res.success && res.data) setEvents(res.data.events);
    setLoading(false);
  };

  useEffect(() => {
    void loadEvents();
  }, [eventType, severity]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <select value={eventType} onChange={(e) => setEventType(e.target.value)} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
          <option value="">全部事件類型</option>
          <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
          <option value="LOGIN_FAILED">LOGIN_FAILED</option>
          <option value="CSRF_FAILED">CSRF_FAILED</option>
          <option value="RBAC_FORBIDDEN">RBAC_FORBIDDEN</option>
          <option value="RATE_LIMITED">RATE_LIMITED</option>
          <option value="SENSITIVE_ADMIN_ACTION">SENSITIVE_ADMIN_ACTION</option>
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
          <option value="">全部嚴重度</option>
          <option value="INFO">INFO</option>
          <option value="WARNING">WARNING</option>
          <option value="HIGH">HIGH</option>
          <option value="CRITICAL">CRITICAL</option>
        </select>
        <input
          type="text"
          placeholder="搜尋遮罩帳號 / 路徑 / IP..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', flex: '1 1 180px' }}
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={loadEvents}>查詢</button>
        <span style={{ fontSize: '11px', color: '#64748B' }}>已啟用去識別遮罩，嚴禁記錄密碼、Cookie 或 Secret</span>
      </div>

      <div className="card" style={{ padding: 0, overflowX: 'auto', backgroundColor: '#FFFFFF' }}>
        {loading ? (
          <div style={{ padding: '28px', textAlign: 'center' }}>載入資安事件軌跡...</div>
        ) : events.length === 0 ? (
          <div style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
            尚無符合條件之資安監控事件（Append-Only 保護中）
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ backgroundColor: '#FAF8F2', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px' }}>時間</th>
                <th style={{ padding: '10px 12px' }}>事件類型</th>
                <th style={{ padding: '10px 12px' }}>嚴重度</th>
                <th style={{ padding: '10px 12px' }}>遮罩帳號</th>
                <th style={{ padding: '10px 12px' }}>請求路徑</th>
                <th style={{ padding: '10px 12px' }}>Request ID / IP</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '8px 12px' }}>{new Date(ev.createdAt).toLocaleString('zh-TW')}</td>
                  <td style={{ padding: '8px 12px', fontWeight: 700 }}>{ev.eventType}</td>
                  <td style={{ padding: '8px 12px' }}>{ev.severity}</td>
                  <td style={{ padding: '8px 12px' }}>{ev.actorEmailMasked || '-'}</td>
                  <td style={{ padding: '8px 12px' }}>{ev.requestMethod} {ev.requestPath || '-'}</td>
                  <td style={{ padding: '8px 12px', fontSize: '11px', color: '#64748B' }}>{ev.ipAddress || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// 14 & 15. 系統設定與角色權限矩陣
export const AdminRolesAndSettingsPanel: React.FC<{ mode: 'roles' | 'settings'; userRoles: string[] }> = ({
  mode,
  userRoles,
}) => {
  const [roles, setRoles] = useState<AdminRoleMatrixItem[]>([]);
  const [settings, setSettings] = useState<AdminSystemSettingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [maintenanceDraftMsg, setMaintenanceDraftMsg] = useState<string>('');

  const isPlatformAdmin = userRoles.includes('PLATFORM_ADMIN');

  const load = async () => {
    setLoading(true);
    setErr(null);
    if (mode === 'roles') {
      const r = await adminApi.listRolesMatrix();
      if (r.success && r.data) setRoles(r.data.roles);
      else setErr(r.error?.message || '權限矩陣讀取失敗');
    } else {
      const s = await adminApi.getSystemSettings();
      if (s.success && s.data) {
        setSettings(s.data.settings);
        const maint = s.data.settings.find((item) => item.key === 'maintenance_notice');
        const mVal = maint?.valueJson as { enabled?: boolean; message?: string } | undefined;
        setMaintenanceDraftMsg(typeof mVal?.message === 'string' ? mVal.message : '');
      }
      else setErr(s.error?.message || '設定讀取失敗');
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [mode]);

  const toggleAiMode = async (curMode: string) => {
    const next = curMode === 'OFFLINE_RULES' ? 'DISABLED' : 'OFFLINE_RULES';
    const r = await adminApi.updateSystemSetting('ai_service_mode', { mode: next });
    if (r.success) {
      setMsg(`已將 AI 引擎模式切換為 ${next} 並寫入稽核紀錄`);
      await load();
    } else {
      setErr(r.error?.message || '更新失敗');
    }
  };

  const updateMaintenanceSetting = async (enabled: boolean, message: string) => {
    setErr(null);
    setMsg(null);
    const r = await adminApi.updateSystemSetting('maintenance_notice', {
      enabled,
      message: message.trim() || '平台例行系統維護作業中，部分功能暫停服務，請稍後再試。',
    });
    if (r.success) {
      setMsg(`已${enabled ? '啟用' : '關閉'}全站維護模式並記錄至 AuditLog`);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ctk:maintenance-updated'));
      }
      await load();
    } else {
      setErr(r.error?.message || '更新維護模式失敗');
    }
  };

  if (loading) return <div className="card" style={{ padding: '28px', backgroundColor: '#FFFFFF' }}>載入權限矩陣與平台設定...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {msg && <div style={{ padding: '10px', backgroundColor: '#ECFDF5', color: '#065F46', borderRadius: '6px', fontSize: '13px' }}>{msg}</div>}
      {err && <div style={{ padding: '10px', backgroundColor: '#FEF2F2', color: '#991B1B', borderRadius: '6px', fontSize: '13px' }}><AlertTriangle size={14} /> {err}</div>}

      {mode === 'roles' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
          {roles.map((r) => (
            <div key={r.role} className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><KeyRound size={15} color="#7C663D" /> {r.label} ({r.role})</strong>
                <span className="badge badge-slate">{r.memberCount} 人</span>
              </div>
              <div style={{ fontSize: '12px', color: '#15803D', marginBottom: '6px' }}>
                <strong>授權範圍：</strong>{r.permissions.join('；')}
              </div>
              <div style={{ fontSize: '12px', color: '#991B1B' }}>
                <strong>安全限制：</strong>{r.restrictions.join('；')}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Settings size={17} color="#526B7B" /> <span>平台安全與營運組態（不含 Secret／金鑰）</span>
            {!isPlatformAdmin && (
              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                唯讀模式（僅 PLATFORM_ADMIN 可異動敏感組態）
              </span>
            )}
          </h3>
          {settings.map((st) => (
            <div key={st.key} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px' }}>{st.key} <span style={{ fontSize: '11px', color: '#64748B' }}>({st.category})</span></div>
                <div style={{ fontSize: '12px', color: '#475569' }}>{st.description}</div>
                <code style={{ fontSize: '11px' }}>{JSON.stringify(st.valueJson)}</code>
              </div>
              {st.key === 'ai_service_mode' && isPlatformAdmin && (
                <HoldToConfirmButton
                  label="長按切換 OFFLINE_RULES / DISABLED"
                  holdingLabel="切換確認中..."
                  completedLabel="已送出 ✓"
                  onConfirm={() => void toggleAiMode((st.valueJson as { mode?: string })?.mode || 'OFFLINE_RULES')}
                  testId="admin-setting-ai-mode-hold-btn"
                />
              )}
              {st.key === 'maintenance_notice' && isPlatformAdmin && (() => {
                const isMaintEnabled = Boolean((st.valueJson as { enabled?: boolean })?.enabled);
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={maintenanceDraftMsg}
                      onChange={(e) => setMaintenanceDraftMsg(e.target.value)}
                      placeholder="輸入維護公告說明..."
                      data-testid="admin-maintenance-message-input"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid #CBD5E1',
                        fontSize: '12px',
                        minWidth: '220px',
                      }}
                    />
                    <button
                      type="button"
                      data-testid="admin-maintenance-toggle-btn"
                      className={`btn btn-sm ${isMaintEnabled ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => void updateMaintenanceSetting(!isMaintEnabled, maintenanceDraftMsg)}
                    >
                      {isMaintEnabled ? '關閉維護模式' : '啟用維護模式'}
                    </button>
                  </div>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
