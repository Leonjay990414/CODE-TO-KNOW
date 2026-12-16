import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle, Database, Server, Mail, ShieldAlert, TrendingUp, Users, GraduationCap, ShieldCheck } from 'lucide-react';
import { adminApi, AdminDashboardMetricsResponse } from '../../services/api';
import { StatCard } from '../common/StatCard';
import { GlassCard, GlassPanel, GlassButton } from '../common';
import { DirectionalTabs, LineChartDraw } from '../motion';

interface AdminOverviewPanelProps {
  onNavigateSection: (section: any) => void;
  onTimestampChange?: (iso: string) => void;
}

const MiniBarTrend: React.FC<{
  title: string;
  hasData: boolean;
  points: Array<{ label: string; value: number }>;
  color: string;
}> = ({ title, hasData, points, color }) => {
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  return (
    <GlassCard interactive={false} style={{ padding: '10px' }}>
      <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF', height: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <TrendingUp size={15} color={color} />
            <span>{title}</span>
          </div>
          {!hasData && (
            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#F1F5F9', color: '#64748B' }}>
              資料不足
            </span>
          )}
        </div>

        {!hasData ? (
          <div style={{ height: '110px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '13px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>
            目前期間尚無真實事件資料（資料不足，系統絕不推估或補造數據）
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {points.length >= 2 && (
              <LineChartDraw
                points={points}
                height={130}
                strokeColor={color}
                title={title}
              />
            )}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '72px', paddingTop: '8px' }}>
              {points.map((pt) => {
                const hPct = pt.value > 0 ? Math.max(8, Math.round((pt.value / maxVal) * 100)) : 3;
                return (
                  <div
                    key={pt.label}
                    title={`${pt.label}: ${pt.value}`}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      height: '100%',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: `${hPct}%`,
                        backgroundColor: pt.value > 0 ? color : '#E2E8F0',
                        borderRadius: '3px 3px 0 0',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </GlassCard>
  );
};

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  onNavigateSection,
  onTimestampChange,
}) => {
  const [range, setRange] = useState<7 | 30>(7);
  const [data, setData] = useState<AdminDashboardMetricsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMetrics = async (r: 7 | 30 = range) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApi.getDashboardMetrics(r);
      if (res.success && res.data) {
        setData(res.data);
        onTimestampChange?.(res.data.generatedAt);
      } else {
        setErrorMsg(res.error?.message || '無法讀取總覽指標');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '連線失敗');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMetrics(range);
  }, [range]);

  if (loading && !data) {
    return (
      <div className="card" style={{ padding: '40px', textAlign: 'center', backgroundColor: '#FFFFFF' }}>
        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 10px' }} />
        <div>載入真實資料庫統計總覽...</div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="card" style={{ padding: '24px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B' }}>
        <AlertCircle size={18} /> {errorMsg || '無資料'}
      </div>
    );
  }

  const s = data.summary;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Date Range + Refresh Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ fontSize: '13px', color: '#475569' }}>
          全部數據直接聚合自即時資料庫，絕不顯示推估數字。
        </div>
        <GlassPanel style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', padding: '6px 10px' }}>
          <DirectionalTabs
            ariaLabel="總覽統計期間切換"
            items={[
              { id: '7', label: '近 7 日' },
              { id: '30', label: '近 30 日' },
            ]}
            activeId={String(range)}
            onChange={(nextId) => setRange(nextId === '30' ? 30 : 7)}
          />
          <GlassButton tone="ivory" className="btn btn-outline btn-sm" aria-label="重新整理總覽統計" onClick={() => loadMetrics(range)}>
            <RefreshCw size={14} />
          </GlassButton>
        </GlassPanel>
      </div>

      {/* Animated Real Stat Cards Highlight Trio (GSAP Count-up + Sparkline Draw + Immediate Warnings) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
        <StatCard
          index={0}
          className="ctk-glass-card"
          label="真實註冊學生人數"
          value={s.studentsTotal}
          unit="位"
          icon={Users}
          iconColor="#5A7D6C"
          sparkline={data.trends.hasUserGrowthData ? data.trends.userGrowth.map((d) => d.count) : undefined}
          sparklineColor="#5A7D6C"
          trendText={`今日新增 ${s.newUsersToday} 位 · 今日登入 ${s.dailyLoginsToday} 人`}
          trendType="positive"
          onClick={() => onNavigateSection('students')}
        />
        <StatCard
          index={1}
          className="ctk-glass-card"
          label="系統學習活動總次"
          value={s.mockExamsCompletedCount + s.practicalPracticesCount}
          unit="筆實測"
          icon={GraduationCap}
          iconColor="#526B7B"
          sparkline={
            data.trends.hasLearningTrendData
              ? data.trends.learningActivity.map((d) => d.exams + d.practicals)
              : undefined
          }
          sparklineColor="#526B7B"
          trendText={`模擬考 ${s.mockExamsCompletedCount} 次 · 術科 ${s.practicalPracticesCount} 筆`}
          trendType="neutral"
          onClick={() => onNavigateSection('learning')}
        />
        <StatCard
          index={2}
          className="ctk-glass-card"
          label="教師資格審查與認證數"
          value={s.teachersTotal}
          unit="位認證教師"
          icon={ShieldCheck}
          iconColor="#7C663D"
          sparkline={
            data.trends.hasTeacherTrendData
              ? data.trends.teacherApplications.map((d) => d.submitted)
              : undefined
          }
          sparklineColor="#BDA77E"
          trendText={
            s.pendingTeacherApplications > 0
              ? `待審核／待補件：${s.pendingTeacherApplications} 件`
              : `已核准申請總計 ${s.approvedTeacherApplications} 件`
          }
          trendType={s.pendingTeacherApplications > 0 ? 'subtle' : 'positive'}
          onClick={() => onNavigateSection('teachers')}
        />
      </div>

      {/* Role & Teacher Applications KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
        {[
          { label: '學生總數', value: s.studentsTotal, onClick: () => onNavigateSection('students') },
          { label: '認證教師總數', value: s.teachersTotal, onClick: () => onNavigateSection('users') },
          { label: '管理員總數', value: s.adminsTotal, onClick: () => onNavigateSection('roles') },
          { label: '待審／待補教師申請', value: s.pendingTeacherApplications, accent: '#B45309', onClick: () => onNavigateSection('teachers') },
          { label: '已核准教師申請', value: s.approvedTeacherApplications, accent: '#2E7D32', onClick: () => onNavigateSection('teachers') },
          { label: '已駁回教師申請', value: s.rejectedTeacherApplications, onClick: () => onNavigateSection('teachers') },
          { label: '今日新增帳號', value: s.newUsersToday },
          { label: '今日登入人數 (去重)', value: s.dailyLoginsToday },
          { label: '今日學習活動數', value: s.learningActivitiesToday },
          { label: '學科／單元／錯題紀錄', value: s.theoryPracticeEventsCount, onClick: () => onNavigateSection('learning') },
          { label: '模擬考完成次數', value: s.mockExamsCompletedCount, onClick: () => onNavigateSection('learning') },
          { label: '術科實作進度筆數', value: s.practicalPracticesCount, onClick: () => onNavigateSection('learning') },
        ].map((kpi) => (
          <GlassCard
            key={kpi.label}
            interactive={Boolean(kpi.onClick)}
            onClick={kpi.onClick}
            style={{
              padding: '14px 16px',
              cursor: kpi.onClick ? 'pointer' : 'default',
            }}
          >
            <div style={{ fontSize: '12px', color: '#64748B' }}>{kpi.label}</div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: kpi.accent || '#26343D', marginTop: '4px' }}>
              {kpi.value}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Infrastructure Health Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <button
          type="button"
          className="card interactive-card ctk-glass-card"
          style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onNavigateSection('system')}
        >
          <Server size={18} color={s.apiHealthStatus === 'healthy' ? '#2E7D32' : '#C62828'} aria-hidden="true" />
          <div>
            <div style={{ fontSize: '12px', color: '#566573' }}>系統 API 健康狀態</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D' }}>{s.apiHealthStatus.toUpperCase()}</div>
          </div>
        </button>
        <button
          type="button"
          className="card interactive-card ctk-glass-card"
          style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onNavigateSection('database')}
        >
          <Database size={18} color={s.databaseStatus === 'connected' ? '#2E7D32' : '#C62828'} aria-hidden="true" />
          <div>
            <div style={{ fontSize: '12px', color: '#566573' }}>PostgreSQL 連線</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D' }}>
              {s.databaseStatus} {s.databaseLatencyMs !== null ? `(${s.databaseLatencyMs} ms)` : ''}
            </div>
          </div>
        </button>
        <button
          type="button"
          className="card interactive-card ctk-glass-card"
          style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onNavigateSection('email')}
        >
          <Mail size={18} color="#7C663D" aria-hidden="true" />
          <div>
            <div style={{ fontSize: '12px', color: '#566573' }}>GAS 郵件服務狀態</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D' }}>{s.gasServiceState}</div>
          </div>
        </button>
        <button
          type="button"
          className="card interactive-card ctk-glass-card"
          style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onNavigateSection('system')}
        >
          <ShieldAlert size={18} color={s.pendingSystemAlertsCount > 0 ? '#D97706' : '#5A7D6C'} aria-hidden="true" />
          <div>
            <div style={{ fontSize: '12px', color: '#566573' }}>待處理系統警示</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D' }}>{s.pendingSystemAlertsCount} 筆</div>
          </div>
        </button>
      </div>

      {/* Real Data Charts (honest "資料不足" when empty) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
        <MiniBarTrend
          title={`近 ${range} 日使用者成長`}
          hasData={data.trends.hasUserGrowthData}
          points={data.trends.userGrowth.map((d) => ({ label: d.date, value: d.count }))}
          color="#5A7D6C"
        />
        <MiniBarTrend
          title={`近 ${range} 日學習活動（模擬考＋術科）`}
          hasData={data.trends.hasLearningTrendData}
          points={data.trends.learningActivity.map((d) => ({ label: d.date, value: d.exams + d.practicals }))}
          color="#526B7B"
        />
        <MiniBarTrend
          title={`近 ${range} 日教師資格申請量`}
          hasData={data.trends.hasTeacherTrendData}
          points={data.trends.teacherApplications.map((d) => ({ label: d.date, value: d.submitted }))}
          color="#BDA77E"
        />
        <MiniBarTrend
          title={`近 ${range} 日系統／資安警告事件`}
          hasData={data.trends.hasErrorTrendData}
          points={data.trends.systemErrors.map((d) => ({ label: d.date, value: d.count }))}
          color="#C62828"
        />
      </div>
    </div>
  );
};
