import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  UserCheck,
  RefreshCw,
  Users,
  Eye,
  BarChart3,
  AlertCircle,
  Compass,
} from 'lucide-react';
import {
  publicStatsApi,
  PublicStatsRange,
  PublicUsageStats,
  isDemoMode,
  isProductionApiMissing,
} from '../../services/api';
import { usePrefersReducedMotion } from '../../utils/motion';

interface OdometerNumberProps {
  value: number;
}

export const OdometerNumber: React.FC<OdometerNumberProps> = ({ value }) => {
  const prefersReduced = usePrefersReducedMotion();
  const safeTarget = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const previousRef = useRef<number>(safeTarget);

  useEffect(() => {
    if (prefersReduced || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      previousRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const from = previousRef.current;
    if (from === safeTarget) {
      setDisplayValue(safeTarget);
      return;
    }

    const durationMs = 520;
    const startMs = performance.now();
    let rafId = 0;

    const tick = (nowMs: number) => {
      const progress = Math.min(1, (nowMs - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(from + (safeTarget - from) * eased);
      setDisplayValue(nextVal);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        previousRef.current = safeTarget;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      previousRef.current = safeTarget;
    };
  }, [prefersReduced, safeTarget]);

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {displayValue.toLocaleString('zh-TW')}
    </span>
  );
};

type TimelineSeriesKey = 'learning' | 'visits' | 'logins' | 'newMembers';

const RANGE_OPTIONS: Array<{ value: PublicStatsRange; label: string }> = [
  { value: 'day', label: '日（近7日）' },
  { value: 'week', label: '週（近6週）' },
  { value: 'month', label: '月（近6月）' },
];

const SERIES_OPTIONS: Array<{ key: TimelineSeriesKey; label: string; color: string }> = [
  { key: 'learning', label: '學習使用', color: '#526B7B' },
  { key: 'visits', label: '訪問次數', color: '#BDA77E' },
  { key: 'logins', label: '成功登入', color: '#5A7D6C' },
  { key: 'newMembers', label: '新增會員', color: '#4F6D7A' },
];

interface HomeUsageStatsSectionProps {
  initialStats?: PublicUsageStats | null;
}

export const HomeUsageStatsSection: React.FC<HomeUsageStatsSectionProps> = ({
  initialStats = null,
}) => {
  const [range, setRange] = useState<PublicStatsRange>(initialStats?.range || 'day');
  const [seriesKey, setSeriesKey] = useState<TimelineSeriesKey>('learning');
  const [stats, setStats] = useState<PublicUsageStats | null>(initialStats);
  const [loading, setLoading] = useState<boolean>(!initialStats && !isDemoMode && !isProductionApiMissing);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hoveredBucketKey, setHoveredBucketKey] = useState<string | null>(null);
  const [hoveredBreakdownLabel, setHoveredBreakdownLabel] = useState<string | null>(null);

  const loadStats = useCallback(
    async (targetRange: PublicStatsRange, isManualRefresh = false) => {
      if (isDemoMode || isProductionApiMissing) {
        setLoading(false);
        return;
      }
      if (isManualRefresh) setRefreshing(true);
      else setLoading((prev) => (stats ? prev : true));
      setErrorMessage(null);

      try {
        const res = await publicStatsApi.getStats(targetRange);
        if (res.success && res.data) {
          setStats(res.data);
        } else {
          setErrorMessage(res.error?.message || '暫時無法讀取資料庫統計數據，請稍後重試。');
        }
      } catch {
        setErrorMessage('無法連線至統計服務，請確認網路與後端服務狀態。');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [stats]
  );

  useEffect(() => {
    if (initialStats && initialStats.range === range) {
      return;
    }
    void loadStats(range);
  }, [initialStats, loadStats, range]);

  const handleSpotlightMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  const activeSeriesMeta =
    SERIES_OPTIONS.find((item) => item.key === seriesKey) || SERIES_OPTIONS[0];

  const maxTimelineValue = useMemo(() => {
    if (!stats?.timeline?.length) return 0;
    return Math.max(...stats.timeline.map((pt) => pt[seriesKey] || 0));
  }, [stats, seriesKey]);

  const breakdownRows = useMemo(() => {
    if (!stats || !stats.learningBreakdown) return [];
    const total = Math.max(0, stats.totalLearningActionsCount || 0);
    const breakdown = stats.learningBreakdown;
    const items = [
      { label: '學科單題練習', value: breakdown.theoryUnits ?? 0, color: '#526B7B' },
      { label: '全真模擬測驗', value: breakdown.mockExams ?? 0, color: '#BDA77E' },
      { label: '術科題組實作', value: breakdown.practicalTasks ?? 0, color: '#5A7D6C' },
      { label: 'AI 學習助教對話', value: breakdown.aiSessions ?? 0, color: '#4F6D7A' },
      { label: '教材資源開啟', value: breakdown.resourceViews ?? 0, color: '#7C663D' },
    ];
    return items.map((item) => ({
      ...item,
      percent: total > 0 ? Math.round((item.value / total) * 100) : 0,
    }));
  }, [stats]);

  const topSharePercent = useMemo(() => {
    if (!breakdownRows.length || !stats || stats.totalLearningActionsCount <= 0) return 0;
    return Math.max(...breakdownRows.map((row) => row.percent));
  }, [breakdownRows, stats]);

  const ringRadius = 44;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const donutSegments = useMemo(() => {
    const total = breakdownRows.reduce((sum, r) => sum + Math.max(0, r.value), 0);
    if (total <= 0) return [];
    const gapLen = breakdownRows.filter((r) => r.value > 0).length > 1 ? 3 : 0;
    let cumulative = 0;
    return breakdownRows
      .filter((r) => r.value > 0)
      .map((row) => {
        const rawArc = (row.value / total) * ringCircumference;
        const arcLength = Math.max(2, rawArc - gapLen);
        const offset = -cumulative;
        cumulative += rawArc;
        return {
          ...row,
          arcLength,
          offset,
        };
      });
  }, [breakdownRows, ringCircumference]);

  const rangeIndex = Math.max(0, RANGE_OPTIONS.findIndex((opt) => opt.value === range));

  const metricCards = stats
    ? [
        {
          id: 'online',
          label: '目前在線人數',
          value: stats.onlineUsersCount,
          hint: `近 ${stats.windowMinutes} 分鐘活躍（在線會員 ${stats.onlineMembersCount ?? 0} 位）`,
          icon: <span className="ctk-online-dot" data-testid="online-pulse-dot" />,
          accent: '#5A7D6C',
        },
        {
          id: 'members',
          label: '累計註冊會員數',
          value: stats.registeredMembersCount,
          hint: '資料庫實有之啟用會員帳號',
          icon: <Users size={16} color="#526B7B" />,
          accent: '#526B7B',
        },
        {
          id: 'unique-visitors',
          label: '累計不重複訪客數',
          value: stats.uniqueVisitorsCount ?? stats.totalVisitsCount,
          hint: '依匿名識別去重計算（不與瀏覽次數混用）',
          icon: <Compass size={16} color="#4F6D7A" />,
          accent: '#4F6D7A',
        },
        {
          id: 'visits',
          label: '累計訪問次數',
          value: stats.totalVisitsCount,
          hint: `已過濾爬蟲與 ${stats.visitDedupeMinutes} 分鐘重複進入`,
          icon: <Eye size={16} color="#7C663D" />,
          accent: '#7C663D',
        },
        {
          id: 'learning-users',
          label: '實際使用學習人數',
          value: stats.uniqueLearningUsersCount ?? 0,
          hint: '實質產生練習、模擬考或教材互動之會員',
          icon: <UserCheck size={16} color="#5A7D6C" />,
          accent: '#5A7D6C',
        },
        {
          id: 'learning',
          label: '累計學習使用次數',
          value: stats.totalLearningActionsCount,
          hint: '學科、模擬考、術科、AI 與教材累計',
          icon: <BookOpen size={16} color="#526B7B" />,
          accent: '#526B7B',
        },
      ]
    : [];

  return (
    <section
      id="platform-usage-stats"
      className="ctk-stats-section"
      aria-labelledby="ctk-stats-heading"
      data-testid="home-usage-stats-section"
    >
      <div className="container" style={{ maxWidth: '1220px', margin: '0 auto', padding: '0 20px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '26px',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '5px 12px',
                borderRadius: '999px',
                backgroundColor: '#EBE5D8',
                color: '#526B7B',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                marginBottom: '10px',
              }}
            >
              <Activity size={14} />
              PostgreSQL 實時平台統計
            </div>
            <h2
              id="ctk-stats-heading"
              style={{
                margin: 0,
                fontSize: 'clamp(1.5rem, 2.5vw, 2.05rem)',
                fontWeight: 800,
                color: '#26343D',
                lineHeight: 1.25,
              }}
            >
              全站學習與使用實況
            </h2>
            <p style={{ margin: '8px 0 0', fontSize: '14px', color: '#526B7B', maxWidth: '640px' }}>
              所有數據均由後端資料庫即時查詢聚合，不寫死假數字、不採本地偽計數，並自動排除爬蟲與重複刷量。
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="ctk-segmented-control" role="tablist" aria-label="統計時間尺度切換">
              <div
                className="ctk-segmented-pill"
                style={{
                  width: `calc((100% - 8px) / ${RANGE_OPTIONS.length})`,
                  transform: `translateX(${rangeIndex * 100}%)`,
                }}
                aria-hidden="true"
              />
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={range === opt.value}
                  className={`ctk-segmented-btn ${range === opt.value ? 'is-active' : ''}`}
                  onClick={() => setRange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => void loadStats(range, true)}
              disabled={refreshing || isDemoMode || isProductionApiMissing}
              aria-label="重新整理全站使用統計"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '38px' }}
            >
              <RefreshCw size={14} className={refreshing ? 'ctk-spinner-head' : ''} />
              重新整理
            </button>
          </div>
        </div>

        {(isDemoMode || isProductionApiMissing) && (
          <div
            role="status"
            style={{
              padding: '18px 20px',
              borderRadius: '14px',
              backgroundColor: '#FAF8F2',
              border: '1px solid rgba(189, 167, 126, 0.45)',
              color: '#526B7B',
              fontSize: '14px',
            }}
          >
            目前為靜態展示模式或尚未設定正式 API 連線，因此不顯示模擬數據。連接正式後端資料庫後將自動載入真實統計。
          </div>
        )}

        {!isDemoMode && !isProductionApiMissing && loading && !stats && (
          <div
            role="status"
            aria-live="polite"
            data-testid="home-stats-loading"
            className="ctk-stats-metric-grid"
          >
            {Array.from({ length: 6 }, (_, idx) => (
              <div
                key={idx}
                style={{
                  padding: '20px',
                  borderRadius: '16px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid rgba(217, 210, 196, 0.7)',
                  minHeight: '118px',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#526B7B' }}>載入真實統計中…</div>
              </div>
            ))}
          </div>
        )}

        {!isDemoMode && !isProductionApiMissing && errorMessage && !stats && (
          <div
            role="alert"
            data-testid="home-stats-error"
            style={{
              padding: '18px 20px',
              borderRadius: '14px',
              backgroundColor: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              fontSize: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => void loadStats(range, true)}
            >
              重新讀取
            </button>
          </div>
        )}

        {stats && (
          <>
            <div className="ctk-stats-metric-grid">
              {metricCards.map((item) => (
                <div
                  key={item.id}
                  onMouseMove={handleSpotlightMove}
                  className="ctk-spotlight-card"
                  data-testid={`stat-card-${item.id}`}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '18px 20px',
                    border: '1px solid rgba(189, 167, 126, 0.3)',
                    boxShadow: '0 6px 20px rgba(38, 52, 61, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#526B7B' }}>
                      {item.label}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center' }}>{item.icon}</span>
                  </div>
                  <div
                    style={{
                      fontSize: 'clamp(1.65rem, 2.3vw, 2.15rem)',
                      fontWeight: 800,
                      color: '#26343D',
                      lineHeight: 1.15,
                    }}
                  >
                    <OdometerNumber value={item.value} />
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#566573', lineHeight: 1.45 }}>
                    {item.hint}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '18px',
                marginTop: '20px',
              }}
            >
              {/* Time-Series Bar Chart */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '18px',
                  border: '1px solid rgba(189, 167, 126, 0.3)',
                  padding: '20px 22px',
                  boxShadow: '0 8px 24px rgba(38, 52, 61, 0.04)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginBottom: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BarChart3 size={17} color="#526B7B" />
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#26343D' }}>
                      趨勢分佈（{activeSeriesMeta.label}）
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {SERIES_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSeriesKey(opt.key)}
                        aria-pressed={seriesKey === opt.key}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border:
                            seriesKey === opt.key
                              ? `1.5px solid ${opt.color}`
                              : '1px solid rgba(217, 210, 196, 0.85)',
                          backgroundColor: seriesKey === opt.key ? '#FAF8F2' : '#FFFFFF',
                          color: seriesKey === opt.key ? '#26343D' : '#526B7B',
                          fontSize: '12px',
                          fontWeight: seriesKey === opt.key ? 700 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className="ctk-bar-chart-grid"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, stats.timeline.length)}, minmax(0, 1fr))`,
                  }}
                  role="img"
                  aria-label={`${activeSeriesMeta.label}時序長條圖`}
                >
                  {stats.timeline.map((pt) => {
                    const val = pt[seriesKey] || 0;
                    const ratio = maxTimelineValue > 0 ? val / maxTimelineValue : 0;
                    const barScale = val > 0 ? Math.max(0.08, ratio) : 0.03;
                    const isHovered = hoveredBucketKey === pt.key;
                    return (
                      <div
                        key={pt.key}
                        onMouseEnter={() => setHoveredBucketKey(pt.key)}
                        onMouseLeave={() => setHoveredBucketKey(null)}
                        style={{
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: '6px',
                          position: 'relative',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: isHovered ? '#26343D' : '#526B7B',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {val}
                        </span>
                        <div style={{ width: '100%', maxWidth: '34px', height: '122px', display: 'flex', alignItems: 'flex-end' }}>
                          <div
                            className="ctk-bar-chart-bar"
                            style={
                              {
                                '--bar-scale': String(barScale),
                                backgroundColor: val > 0 ? activeSeriesMeta.color : '#E5E7EB',
                                opacity: isHovered ? 1 : val > 0 ? 0.88 : 0.7,
                              } as React.CSSProperties
                            }
                            title={`${pt.label}：${val} 次`}
                          />
                        </div>
                        <span style={{ fontSize: '11px', color: '#526B7B', whiteSpace: 'nowrap' }}>
                          {pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {maxTimelineValue === 0 && (
                  <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#566573' }}>
                    此時間區間目前尚無{activeSeriesMeta.label}紀錄（顯示真實 0 值）。
                  </p>
                )}
              </div>

              {/* Circular Learning Breakdown */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '18px',
                  border: '1px solid rgba(189, 167, 126, 0.3)',
                  padding: '20px 22px',
                  boxShadow: '0 8px 24px rgba(38, 52, 61, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#26343D' }}>
                    學習模組實務使用分佈
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#566573' }}>
                    僅計算真實練習、考試、AI 問答與教材閱讀次數，純開啟首頁不計入。
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '116px', height: '116px', flexShrink: 0 }}>
                    <svg viewBox="0 0 116 116" width="116" height="116" aria-label={`學習模組分段圓餅圖，主力佔比 ${topSharePercent}%`}>
                      <circle
                        cx="58"
                        cy="58"
                        r={ringRadius}
                        fill="none"
                        stroke="#EBE5D8"
                        strokeWidth="12"
                      />
                      {donutSegments.map((seg) => {
                        const isFocused = hoveredBreakdownLabel === null || hoveredBreakdownLabel === seg.label;
                        return (
                          <circle
                            key={seg.label}
                            cx="58"
                            cy="58"
                            r={ringRadius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={hoveredBreakdownLabel === seg.label ? '14' : '11.5'}
                            strokeLinecap="round"
                            strokeDasharray={`${seg.arcLength} ${ringCircumference}`}
                            strokeDashoffset={seg.offset}
                            transform="rotate(-90 58 58)"
                            style={{ opacity: isFocused ? 1 : 0.35 }}
                            className="ctk-circle-progress-ring ctk-donut-segment"
                          />
                        );
                      })}
                    </svg>
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#26343D', fontVariantNumeric: 'tabular-nums' }}>
                        {topSharePercent}%
                      </span>
                      <span style={{ fontSize: '10.5px', color: '#526B7B' }}>主力佔比</span>
                    </div>
                  </div>

                  <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {breakdownRows.map((row) => (
                      <div
                        key={row.label}
                        onMouseEnter={() => setHoveredBreakdownLabel(row.label)}
                        onMouseLeave={() => setHoveredBreakdownLabel(null)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '12.5px',
                          color: '#26343D',
                          padding: '2px 6px',
                          borderRadius: '6px',
                          backgroundColor: hoveredBreakdownLabel === row.label ? '#FAF8F2' : 'transparent',
                          transition: 'background-color 180ms ease',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <span
                            style={{
                              width: '9px',
                              height: '9px',
                              borderRadius: '3px',
                              backgroundColor: row.color,
                              display: 'inline-block',
                            }}
                          />
                          {row.label}
                        </span>
                        <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#526B7B' }}>
                          {row.value.toLocaleString('zh-TW')} 次（{row.percent}%）
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '11.5px', color: '#566573' }}>
                  <span>
                    累計成功登入次數：<strong style={{ color: '#26343D' }}>{stats.totalSuccessfulLoginsCount.toLocaleString('zh-TW')}</strong> 次
                  </span>
                  <span>
                    統計時間：{new Date(stats.updatedAt).toLocaleString('zh-TW')}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
