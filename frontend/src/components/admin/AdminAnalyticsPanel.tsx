import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw, ShieldAlert, Trash2, Volume2 } from 'lucide-react';
import { getCsrfToken } from '../../services/api';

interface AdminAnalyticsSummaryData {
  days: 1 | 7 | 30;
  policyVersion: string;
  retentionDays: number;
  windowTotals: {
    today: number;
    last7Days: number;
    last30Days: number;
    selectedWindowEvents: number;
  };
  topPages: Array<{ pagePath: string; count: number }>;
  topFeatures: Array<{ featureKey: string; total: number; success: number; failure: number }>;
  audioPlayback: {
    total: number;
    successCount: number;
    failureCount: number;
    successRate: number | null;
  };
  errorTrends: Array<{ date: string; count: number }>;
  deviceBreakdown: { desktop: number; mobile: number; tablet: number };
  learningTrends: Array<{ featureKey: string; count: number }>;
  consentStats: Array<{ status: string; count: number }>;
  retentionLogs: Array<{
    id: string;
    deletedEventsCount: number;
    cutoffDate: string;
    note: string | null;
    createdAt: string;
  }>;
}

const API_BASE = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export const AdminAnalyticsPanel: React.FC = () => {
  const [days, setDays] = useState<1 | 7 | 30>(7);
  const [data, setData] = useState<AdminAnalyticsSummaryData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [purgeMsg, setPurgeMsg] = useState<string>('');
  const [purging, setPurging] = useState<boolean>(false);

  const loadSummary = useCallback(async (targetDays: 1 | 7 | 30) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/admin/analytics/summary?days=${targetDays}`, {
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }
      setData(json.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法載入第一方網站分析資料');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary(days);
  }, [days, loadSummary]);

  const handlePurgeExpired = async () => {
    setPurging(true);
    setPurgeMsg('');
    try {
      const csrf = await getCsrfToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (csrf) headers['x-csrf-token'] = csrf;
      const res = await fetch(`${API_BASE}/admin/analytics/retention/purge`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }
      setPurgeMsg(`已完成保存期限清理，共移除 ${json.data?.deletedEventsCount ?? 0} 筆到期事件。`);
      await loadSummary(days);
    } catch (err) {
      setPurgeMsg(err instanceof Error ? err.message : '清理到期資料失敗');
    } finally {
      setPurging(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} data-testid="admin-analytics-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={20} color="#7C663D" />
            第一方 Cookie 與網站使用分析儀表板
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748B' }}>
            僅統計經使用者同意後之去識別化事件；不含密碼、驗證碼、完整作答內容或第三方廣告追蹤資料。
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {([1, 7, 30] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setDays(option)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: days === option ? '1px solid #1E293B' : '1px solid #CBD5E1',
                backgroundColor: days === option ? '#1E293B' : '#FFFFFF',
                color: days === option ? '#FFFFFF' : '#334155',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {option === 1 ? '今日' : option === 7 ? '近 7 日' : '近 30 日'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadSummary(days)}
            disabled={loading}
            style={{
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <RefreshCw size={13} />
            重新整理
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '13px' }}>
          無法取得統計資料：{errorMsg}
        </div>
      )}

      {data && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontSize: '12px', color: '#64748B' }}>今日事件總數</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>{data.windowTotals.today}</div>
            </div>
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontSize: '12px', color: '#64748B' }}>近 7 日事件總數</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>{data.windowTotals.last7Days}</div>
            </div>
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontSize: '12px', color: '#64748B' }}>近 30 日事件總數</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>{data.windowTotals.last30Days}</div>
            </div>
            <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ fontSize: '12px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Volume2 size={13} />
                音訊播放成功率
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>
                {data.audioPlayback.successRate === null ? '無紀錄' : `${data.audioPlayback.successRate}%`}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                成功 {data.audioPlayback.successCount} / 失敗 {data.audioPlayback.failureCount}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
            <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, color: '#1E293B' }}>頁面瀏覽排行</h3>
              {data.topPages.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>目前區間尚無已同意的頁面瀏覽事件。</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155' }}>
                  {data.topPages.map((row) => (
                    <li key={row.pagePath} style={{ marginBottom: '4px' }}>
                      <code>{row.pagePath}</code> — <strong>{row.count}</strong> 次
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, color: '#1E293B' }}>功能使用排行與裝置比例</h3>
              <p style={{ margin: '0 0 8px', fontSize: '12.5px', color: '#64748B' }}>
                桌面 {data.deviceBreakdown.desktop} ｜手機 {data.deviceBreakdown.mobile} ｜平板 {data.deviceBreakdown.tablet}
              </p>
              {data.topFeatures.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>目前區間尚無功能使用事件。</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155' }}>
                  {data.topFeatures.map((row) => (
                    <li key={row.featureKey} style={{ marginBottom: '4px' }}>
                      <code>{row.featureKey}</code> — {row.total} 次（成功 {row.success} / 失敗 {row.failure}）
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={15} color="#B45309" />
                系統錯誤趨勢與學習趨勢
              </h3>
              <div style={{ fontSize: '13px', color: '#334155', marginBottom: '8px' }}>
                <strong>錯誤日趨勢：</strong>
                {data.errorTrends.length === 0
                  ? '目前無錯誤紀錄'
                  : data.errorTrends.map((e) => `${e.date}: ${e.count}`).join('；')}
              </div>
              <div style={{ fontSize: '13px', color: '#334155', marginBottom: '8px' }}>
                <strong>學習功能趨勢：</strong>
                {data.learningTrends.length === 0
                  ? '目前無學習趨勢事件'
                  : data.learningTrends.map((l) => `${l.featureKey} (${l.count})`).join('、')}
              </div>
              <div style={{ fontSize: '13px', color: '#334155' }}>
                <strong>Cookie 同意狀態分布：</strong>
                {data.consentStats.length === 0
                  ? '尚無後端同意紀錄'
                  : data.consentStats.map((c) => `${c.status}: ${c.count}`).join('、')}
              </div>
            </div>
          </div>

          <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ fontSize: '13px', color: '#334155' }}>
              <strong>資料保存期限與清除機制：</strong>
              預設保留 {data.retentionDays} 天（<code>retentionUntil</code> 到期後可執行清理）。最近清理紀錄：{data.retentionLogs.length} 筆。
              {purgeMsg && <div style={{ color: '#0F766E', fontWeight: 600, marginTop: '4px' }}>{purgeMsg}</div>}
            </div>
            <button
              type="button"
              onClick={() => void handlePurgeExpired()}
              disabled={purging}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #DC2626',
                backgroundColor: '#FEF2F2',
                color: '#B91C1C',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Trash2 size={14} />
              {purging ? '清理中...' : '立即清理到期分析資料'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
