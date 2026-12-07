import React, { useState, useEffect, useCallback } from 'react';
import {
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Lock,
  Play,
  FileText,
  Save,
} from 'lucide-react';
import {
  adminEmailApi,
  AdminEmailStatusResponse,
  AdminEmailLogItem,
  AdminEmailTemplateItem,
  PaginationMeta,
} from '../../services/api';

interface AdminEmailManagementPanelProps {
  adminEmail?: string;
}

const LOG_STATUS_OPTIONS = [
  { value: '', label: '全部狀態' },
  { value: 'ACCEPTED_BY_GAS', label: '已送交郵件閘道' },
  { value: 'RETRY_SCHEDULED', label: '已排程重試' },
  { value: 'FAILED', label: '失敗' },
  { value: 'QUOTA_EXCEEDED', label: '配額保護延後' },
  { value: 'REJECTED_SIGNATURE', label: '驗證／授權失敗' },
  { value: 'SUPPRESSED', label: '已抑制（偏好／白名單）' },
  { value: 'MOCKED', label: '本機模擬' },
  { value: 'DISABLED', label: '已停用' },
];

const ONE_TIME_CATEGORIES = new Set(['EMAIL_VERIFICATION', 'PASSWORD_RESET']);

function getAttemptStatusBadge(status: string): { label: string; bg: string; color: string } {
  switch (status) {
    case 'ACCEPTED_BY_GAS':
      return { label: '已送交閘道', bg: '#EBF2EE', color: '#5A7D6C' };
    case 'MOCKED':
      return { label: '本機模擬', bg: '#EBF2F6', color: '#526B7B' };
    case 'RETRY_SCHEDULED':
    case 'QUOTA_EXCEEDED':
      return { label: status === 'QUOTA_EXCEEDED' ? '配額保留延後' : '等待重試', bg: '#FAF5EB', color: '#7C663D' };
    case 'SUPPRESSED':
      return { label: '已抑制', bg: '#EBE5D8', color: '#526B7B' };
    case 'DISABLED':
      return { label: '服務停用', bg: '#F1F5F9', color: '#64748B' };
    default:
      return { label: status === 'REJECTED_SIGNATURE' ? '驗證失敗' : '發送失敗', bg: '#F8EFEF', color: '#A24B46' };
  }
}

export const AdminEmailManagementPanel: React.FC<AdminEmailManagementPanelProps> = ({ adminEmail }) => {
  const [statusData, setStatusData] = useState<AdminEmailStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [probingProvider, setProbingProvider] = useState(false);

  const [logs, setLogs] = useState<AdminEmailLogItem[]>([]);
  const [logsPagination, setLogsPagination] = useState<PaginationMeta>({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [logStatusFilter, setLogStatusFilter] = useState<string>('');
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [templates, setTemplates] = useState<AdminEmailTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editPreview, setEditPreview] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  const [testRecipient, setTestRecipient] = useState(adminEmail || '');
  const [testNote, setTestNote] = useState('Staging 郵件通知系統受控測試');
  const [sendingTest, setSendingTest] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchStatus = useCallback(async (probeGas: boolean = false) => {
    if (probeGas) setProbingProvider(true);
    else setLoadingStatus(true);
    try {
      const res = await adminEmailApi.getStatus(probeGas);
      if (res.success && res.data) {
        setStatusData(res.data);
      } else {
        setFeedback({ type: 'error', text: res.error?.message || '無法取得郵件系統狀態' });
      }
    } finally {
      setLoadingStatus(false);
      setProbingProvider(false);
    }
  }, []);

  const fetchLogs = useCallback(async (page: number = 1, status: string = logStatusFilter) => {
    setLoadingLogs(true);
    try {
      const res = await adminEmailApi.getLogs({ page, limit: 15, status: status || undefined });
      if (res.success && res.data) {
        setLogs(res.data.logs);
        setLogsPagination(res.data.pagination);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [logStatusFilter]);

  const fetchTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const res = await adminEmailApi.listTemplates();
      if (res.success && res.data) {
        setTemplates(res.data.templates);
      }
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus(false);
    fetchLogs(1, '');
    fetchTemplates();
  }, [fetchStatus, fetchLogs, fetchTemplates]);

  const handleProcessQueue = async () => {
    setProcessingQueue(true);
    setFeedback(null);
    try {
      const res = await adminEmailApi.processQueue(10);
      if (res.success && res.data) {
        setFeedback({
          type: 'success',
          text: `佇列掃描完成：處理 ${res.data.processed} 筆（成功 ${res.data.succeeded}、延後／失敗 ${res.data.deferredOrFailed}、回收鎖定 ${res.data.recoveredLocks ?? 0}）。`,
        });
        fetchStatus(false);
        fetchLogs(1, logStatusFilter);
      } else {
        setFeedback({ type: 'error', text: res.error?.message || '佇列掃描失敗' });
      }
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testRecipient.trim()) return;
    setSendingTest(true);
    setFeedback(null);
    try {
      const res = await adminEmailApi.testSend({
        recipientEmail: testRecipient.trim(),
        note: testNote.trim() || undefined,
      });
      if (res.success && res.data) {
        setFeedback({
          type: 'success',
          text: `受控測試請求已記錄（收件人：${res.data.recipientMasked}，狀態：${res.data.status}${res.data.attemptStatus ? ` / ${res.data.attemptStatus}` : ''}）。實際寄達請以收件匣為準。`,
        });
        fetchStatus(false);
        fetchLogs(1, logStatusFilter);
      } else {
        setFeedback({ type: 'error', text: res.error?.message || '受控測試寄信失敗' });
      }
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetry = async (notificationId: string) => {
    setRetryingId(notificationId);
    setFeedback(null);
    try {
      const res = await adminEmailApi.retry(notificationId);
      if (res.success && res.data) {
        setFeedback({
          type: 'success',
          text: `已觸發手動重試（狀態：${res.data.status}${res.data.attemptStatus ? ` / ${res.data.attemptStatus}` : ''}）。`,
        });
        fetchStatus(false);
        fetchLogs(logsPagination.page, logStatusFilter);
      } else {
        setFeedback({ type: 'error', text: res.error?.message || '手動重試失敗' });
      }
    } finally {
      setRetryingId(null);
    }
  };

  const startEditTemplate = (tpl: AdminEmailTemplateItem) => {
    setEditingCode(tpl.code);
    setEditSubject(tpl.subjectTemplate);
    setEditPreview(tpl.previewText || '');
    setFeedback(null);
  };

  const handleSaveTemplate = async (code: string) => {
    setSavingTemplate(true);
    setFeedback(null);
    try {
      const res = await adminEmailApi.updateTemplate(code, {
        subjectTemplate: editSubject.trim(),
        previewText: editPreview.trim(),
      });
      if (res.success) {
        setEditingCode(null);
        setFeedback({ type: 'success', text: `郵件樣板 ${code} 已更新並寫入稽核日誌。` });
        fetchTemplates();
      } else {
        setFeedback({ type: 'error', text: res.error?.message || '更新樣板失敗' });
      }
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleToggleTemplateActive = async (tpl: AdminEmailTemplateItem) => {
    if (tpl.isMandatory) return;
    setFeedback(null);
    const res = await adminEmailApi.updateTemplate(tpl.code, { isActive: !tpl.isActive });
    if (res.success) {
      setFeedback({ type: 'success', text: `已${!tpl.isActive ? '啟用' : '停用'}選配樣板 ${tpl.code}。` });
      fetchTemplates();
    } else {
      setFeedback({ type: 'error', text: res.error?.message || '切換樣板狀態失敗' });
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px', minWidth: 0 }}>
      {/* Security & Feedback Banner */}
      <div
        className="card"
        style={{
          padding: '16px 20px',
          backgroundColor: '#F5F2EA',
          border: '1px solid #D9D2C4',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 260px', minWidth: 0 }}>
          <ShieldCheck size={20} color="#526B7B" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px', color: '#26343D' }}>
              CTK-EMAIL-01 郵件通知系統監控與維運控制台
            </div>
            <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '2px' }}>
              支援 GAS 簽章中繼與 Gmail API OAuth；所有密鑰僅存於後端與雲端環境變數，前端絕不暴露任何憑證。
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => fetchStatus(true)}
            disabled={probingProvider || loadingStatus}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={14} />
            <span>{probingProvider ? '探測中...' : '探測郵件閘道健康狀態'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handleProcessQueue}
            disabled={processingQueue}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Play size={14} />
            <span>{processingQueue ? '處理中...' : '立即掃描到期佇列'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            border: `1px solid ${feedback.type === 'success' ? '#5A7D6C' : '#A24B46'}`,
            backgroundColor: feedback.type === 'success' ? '#EBF2EE' : '#F8EFEF',
            color: feedback.type === 'success' ? '#264635' : '#8C2F2B',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Status & Quota Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '14px',
        }}
      >
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '6px' }}>目前寄信模式 (Provider)</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#26343D' }}>
            {statusData?.provider || (loadingStatus ? '載入中...' : 'UNKNOWN')}
          </div>
          <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '6px' }}>
            GAS：{statusData?.gasConfigured ? '已設定' : '未啟用'} ｜ Gmail OAuth：
            {statusData?.gmailOAuthConfigured ? '已設定' : '未啟用'}
          </div>
          <div style={{ fontSize: '11px', color: '#475569', marginTop: '4px', fontFamily: 'monospace' }}>
            寄件帳號：codetoknow.notification@gmail.com
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '6px' }}>今日送交／失敗統計</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#26343D' }}>
            {statusData?.quotaPolicy.sentToday ?? 0} / {statusData?.quotaPolicy.dailySoftLimit ?? 85}
          </div>
          <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '6px' }}>
            失敗：{statusData?.quotaPolicy.failedToday ?? 0} ｜ 必寄保留：{statusData?.quotaPolicy.mandatoryReserve ?? 15}
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '6px' }}>剩餘每日配額觀測</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#26343D' }}>
            {statusData?.quotaPolicy.latestRemainingDailyQuota ?? '尚未觀測'}
          </div>
          <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '6px' }}>
            {statusData?.gasHealth
              ? `探測結果：${statusData.gasHealth.ok ? '正常' : statusData.gasHealth.errorCode || '異常'} (${statusData.gasHealth.latencyMs}ms)`
              : '點擊「探測郵件閘道」以即時檢查'}
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '6px' }}>持久佇列狀態</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#26343D' }}>
            待發 {statusData?.queue.queued ?? 0} ｜ 重試 {statusData?.queue.retrying ?? 0}
          </div>
          <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '6px' }}>
            鎖定中：{statusData?.queue.locked ?? 0} ｜ 死信佇列：{statusData?.queue.deadLetter ?? 0}
          </div>
        </div>
      </div>

      {/* Controlled Staging Test Send */}
      <div className="card" style={{ padding: '20px' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 700, color: '#26343D', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Send size={16} color="#526B7B" />
          受控測試郵件發送（僅限白名單或管理員信箱）
        </h3>
        <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#64748B' }}>
          為防止誤寄外部使用者，後端嚴格限制僅能寄送至管理員本人信箱或 Staging <code>EMAIL_TEST_RECIPIENT_ALLOWLIST</code> 白名單信箱，並全程寫入稽核日誌。
        </p>
        <form
          onSubmit={handleTestSend}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px', alignItems: 'end' }}
        >
          <div>
            <label htmlFor="ctk-admin-test-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              測試收件人信箱
            </label>
            <input
              id="ctk-admin-test-email"
              type="email"
              required
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="admin@example.com"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label htmlFor="ctk-admin-test-note" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              測試備註（選填）
            </label>
            <input
              id="ctk-admin-test-note"
              type="text"
              maxLength={300}
              value={testNote}
              onChange={(e) => setTestNote(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>
          <button
            type="submit"
            className="btn btn-sm btn-primary"
            disabled={sendingTest}
            style={{ height: '36px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
          >
            <Mail size={14} />
            <span>{sendingTest ? '發送中...' : '送出受控測試信'}</span>
          </button>
        </form>
      </div>

      {/* Email Templates Management */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#26343D', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} color="#526B7B" />
            官方白名單郵件樣板管理（8 種核准樣板）
          </h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={fetchTemplates} disabled={loadingTemplates}>
            重新整理樣板
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '10px', minWidth: 0 }}>
          {templates.map((tpl) => {
            const isEditing = editingCode === tpl.code;
            return (
              <div
                key={tpl.code}
                style={{
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  backgroundColor: tpl.isActive ? '#FFFFFF' : '#F8FAFC',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <code style={{ fontSize: '12px', fontWeight: 700, color: '#526B7B', backgroundColor: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>
                        {tpl.code}
                      </code>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: '#1E293B' }}>{tpl.name}</span>
                      {tpl.isMandatory ? (
                        <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#FAF5EB', color: '#7C663D', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Lock size={11} /> 必寄（不可停用）
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: tpl.isActive ? '#EBF2EE' : '#F1F5F9', color: tpl.isActive ? '#5A7D6C' : '#64748B' }}>
                          {tpl.isActive ? '選配・啟用中' : '選配・已停用'}
                        </span>
                      )}
                      <span style={{ fontSize: '11px', color: '#94A3B8' }}>v{tpl.version}</span>
                    </div>
                    {!isEditing && (
                      <div style={{ marginTop: '6px', fontSize: '13px', color: '#334155' }}>
                        <div>主旨：{tpl.subjectTemplate}</div>
                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>{tpl.previewText}</div>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    {!tpl.isMandatory && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleToggleTemplateActive(tpl)}
                      >
                        {tpl.isActive ? '停用' : '啟用'}
                      </button>
                    )}
                    {!isEditing && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => startEditTemplate(tpl)}
                      >
                        編輯主旨
                      </button>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px', borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      maxLength={200}
                      placeholder="郵件主旨樣板"
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                    <input
                      type="text"
                      value={editPreview}
                      onChange={(e) => setEditPreview(e.target.value)}
                      maxLength={300}
                      placeholder="預覽摘要文字"
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={savingTemplate || !editSubject.trim()}
                        onClick={() => handleSaveTemplate(tpl.code)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <Save size={13} />
                        <span>{savingTemplate ? '儲存中...' : '儲存變更'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => setEditingCode(null)}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {!loadingTemplates && templates.length === 0 && (
            <div style={{ fontSize: '13px', color: '#64748B', textAlign: 'center', padding: '16px' }}>
              尚未載入樣板清單
            </div>
          )}
        </div>
      </div>

      {/* Append-Only Delivery Logs */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#26343D', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={16} color="#526B7B" />
            不可變郵件發送與錯誤紀錄（Append-Only Delivery Logs）
          </h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              aria-label="篩選郵件發送狀態"
              value={logStatusFilter}
              onChange={(e) => {
                setLogStatusFilter(e.target.value);
                fetchLogs(1, e.target.value);
              }}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            >
              {LOG_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => fetchLogs(logsPagination.page, logStatusFilter)}
              disabled={loadingLogs}
            >
              重新整理
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '8px' }}>時間</th>
                <th style={{ padding: '8px' }}>樣板 / 主旨</th>
                <th style={{ padding: '8px' }}>遮罩收件人</th>
                <th style={{ padding: '8px' }}>通道 / 次數</th>
                <th style={{ padding: '8px' }}>結果</th>
                <th style={{ padding: '8px' }}>錯誤碼／細節</th>
                <th style={{ padding: '8px' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const badge = getAttemptStatusBadge(log.status);
                const notif = log.notification;
                const canRetry =
                  Boolean(notif) &&
                  ['FAILED', 'DEAD_LETTER'].includes(notif!.status) &&
                  !ONE_TIME_CATEGORIES.has(notif!.category);

                return (
                  <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap', color: '#64748B', fontSize: '12px' }}>
                      {new Date(log.createdAt).toLocaleString('zh-TW')}
                    </td>
                    <td style={{ padding: '8px', maxWidth: '240px' }}>
                      <div style={{ fontWeight: 600, color: '#1E293B' }}>{notif?.templateCode || '-'}</div>
                      <div style={{ fontSize: '12px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {notif?.subject || '-'}
                      </div>
                    </td>
                    <td style={{ padding: '8px', fontFamily: 'monospace', fontSize: '12px' }}>
                      {notif?.recipientMasked || '***'}
                    </td>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap', fontSize: '12px' }}>
                      {log.provider} (#{log.attemptNumber})
                    </td>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          backgroundColor: badge.bg,
                          color: badge.color,
                        }}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: '8px', maxWidth: '220px', fontSize: '12px', color: '#64748B' }}>
                      {log.errorCode ? (
                        <div>
                          <strong style={{ color: '#A24B46' }}>{log.errorCode}</strong>
                          {log.errorMessage ? `：${log.errorMessage}` : ''}
                        </div>
                      ) : (
                        <span>{log.gasExecutionId ? `執行代碼 ${log.gasExecutionId}` : '—'}</span>
                      )}
                    </td>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                      {canRetry ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={retryingId === log.notificationId}
                          onClick={() => handleRetry(log.notificationId)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <RotateCcw size={12} />
                          <span>{retryingId === log.notificationId ? '重試中' : '重試'}</span>
                        </button>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#94A3B8' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loadingLogs && logs.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>
                    目前尚無郵件派送紀錄
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {logsPagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={logsPagination.page <= 1}
              onClick={() => fetchLogs(logsPagination.page - 1, logStatusFilter)}
            >
              上一頁
            </button>
            <span style={{ fontSize: '12px', color: '#64748B' }}>
              第 {logsPagination.page} / {logsPagination.totalPages} 頁（共 {logsPagination.total} 筆）
            </span>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={logsPagination.page >= logsPagination.totalPages}
              onClick={() => fetchLogs(logsPagination.page + 1, logStatusFilter)}
            >
              下一頁
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
