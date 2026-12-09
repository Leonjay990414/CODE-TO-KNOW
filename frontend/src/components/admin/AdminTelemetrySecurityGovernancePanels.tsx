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
  AdminAiGovernanceResponse,
  AdminSystemHealthTelemetryResponse,
  AdminSystemAlertItem,
  AdminSecurityEventItem,
  AdminRoleMatrixItem,
  AdminSystemSettingItem,
  AdminBackupRecordItem,
  AdminDeploymentLogItem,
} from '../../services/api';

// 08. AI 服務管理（誠實區分 OFFLINE_RULES 與 Disabled，絕不顯示偽造 Token/費用）
export const AdminAiGovernancePanel: React.FC = () => {
  const [data, setData] = useState<AdminAiGovernanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadAiTelemetry = async () => {
    setLoading(true);
    setErrMsg(null);
    const r = await adminApi.getAiServiceGovernance();
    if (r.success && r.data) {
      setData(r.data);
    } else {
      setErrMsg(r.error?.message || '無法取得 AI 服務治理遙測狀態');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadAiTelemetry();
  }, []);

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF', border: '1px solid #E2D9C5' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <Bot size={20} color="#5A7D6C" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>AI 服務真實狀態與用量監控</h3>
          <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: data.providerMode === 'OFFLINE_RULES' ? '#EBF2EE' : '#FEF2F2', color: data.providerMode === 'OFFLINE_RULES' ? '#2E4C3E' : '#991B1B' }}>
            {data.providerMode}
          </span>
        </div>
        <div style={{ padding: '10px 12px', backgroundColor: '#FAF8F2', borderRadius: '8px', fontSize: '12px', color: '#475569', display: 'flex', gap: '8px' }}>
          <Info size={16} color="#8D6E63" style={{ flexShrink: 0 }} />
          <span>{data.transparencyNotice}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: '#64748B' }}>外部雲端 AI Provider</div>
          <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '4px' }}>未串接 (OFFLINE_RULES)</div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: '#64748B' }}>AI 教練對話 Session</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{data.usage.aiCoachSessions}</div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: '#64748B' }}>AI 鷹架訊息數</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>{data.usage.aiCoachMessages}</div>
        </div>
        <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
          <div style={{ fontSize: '12px', color: '#64748B' }}>Token 用量 / 預估費用</div>
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#64748B', marginTop: '4px' }}>不適用（無外部 LLM API）</div>
        </div>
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
    if (aRes.success && aRes.data) setAlerts(aRes.data.alerts);
    if (bRes.success && bRes.data) setBackups(bRes.data.backups);
    if (dRes.success && dRes.data) setDeployments(dRes.data.logs);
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
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.api.status}</strong> ({health.api.environment})</div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                P50：{health.apm?.p50LatencyMs ?? '--'} ms · P95：{health.apm?.p95LatencyMs ?? '--'} ms
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                近15分請求 {health.apm?.recentRequests ?? 0} ({health.apm?.requestsPerMinute ?? 0}/min) · 錯誤率 {health.apm?.errorRatePct ?? 0}% · 429限流 {health.api.rateLimited24h ?? 0}
              </div>
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>Render 部署來源資訊</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>SHA：<strong>{health.render.deployedGitSha || '本機/未綁定 Render ENV'}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.render.note}</div>
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>Storage Bucket 狀態</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.storage.status}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.storage.note}</div>
              {health.storage.buckets.map((b) => (
                <div key={b.name} style={{ fontSize: '11px' }}>
                  {b.name}: {b.exists === null ? '未知' : b.exists ? (b.public ? '存在(誤公開!)' : '存在(Private)') : '未建立'}
                </div>
              ))}
            </div>

            <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontWeight: 700 }}>GAS Webhook 實測</div>
              <div style={{ fontSize: '13px', marginTop: '6px' }}>狀態：<strong>{health.gas.status}</strong></div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{health.gas.detail}</div>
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
          <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Database size={16} color="#526B7B" />
            <span>
              PostgreSQL 健康與 Schema（資料表 {health.database.totalTablesCount} 張 · 延遲 {health.database.latencyMs ?? '--'} ms
              {health.database.sizeBytes ? ` · 容量 ${(health.database.sizeBytes / (1024 * 1024)).toFixed(2)} MB` : ''}
              {health.database.activeConnections !== null && health.database.activeConnections !== undefined ? ` · 連線 ${health.database.activeConnections}` : ''}）
            </span>
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
            {health.database.requiredTablesStatus.map((t) => (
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
            {health.database.migrationsApplied.length === 0
              ? '（查無 Migration 紀錄或資料庫未連線）'
              : health.database.migrationsApplied.map((m, idx) => (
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
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTriggerBackupSnapshot('QUESTION_BANK_SNAPSHOT')}>
              校驗題庫快照
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTriggerBackupSnapshot('CURRICULUM_SNAPSHOT')}>
              校驗教材快照
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTriggerBackupSnapshot('CONFIG_SNAPSHOT')}>
              校驗平台組態
            </button>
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
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => toggleAiMode((st.valueJson as { mode?: string })?.mode || 'OFFLINE_RULES')}
                >
                  切換 OFFLINE_RULES / DISABLED
                </button>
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
