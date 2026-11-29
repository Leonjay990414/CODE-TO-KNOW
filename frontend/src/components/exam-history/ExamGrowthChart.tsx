import React from 'react';
import { TrendingUp, TrendingDown, Minus, AlertCircle, RefreshCw, Award, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { ExamGrowthAnalyticsDto, SectionDynamicSummary } from '../../types/database-contracts';

interface ExamGrowthChartProps {
  data: ExamGrowthAnalyticsDto | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onPracticeSection?: (sectionCode: string) => void;
  onTakeMockExam?: () => void;
}

export const ExamGrowthChart: React.FC<ExamGrowthChartProps> = ({
  data,
  loading,
  error,
  onRetry,
  onPracticeSection,
  onTakeMockExam,
}) => {
  if (loading) {
    return (
      <div
        className="card"
        style={{
          padding: '28px',
          backgroundColor: '#FFFFFF',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-default)',
          marginBottom: '24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
          <div className="skeleton" style={{ width: '24px', height: '24px', borderRadius: '50%' }} />
          <div className="skeleton" style={{ width: '220px', height: '20px', borderRadius: '4px' }} />
        </div>
        <div className="skeleton" style={{ width: '100%', height: '180px', borderRadius: '8px' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="card"
        style={{
          padding: '24px',
          backgroundColor: '#FFF8F8',
          border: '1px solid #FFCDD2',
          borderRadius: 'var(--radius-sm)',
          marginBottom: '24px',
          textAlign: 'center',
        }}
      >
        <AlertCircle size={28} color="#C62828" style={{ margin: '0 auto 8px', display: 'block' }} />
        <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#C62828', margin: '0 0 6px' }}>
          無法載入模考成長趨勢
        </h4>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 16px' }}>{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
            <RefreshCw size={14} style={{ marginRight: '6px' }} />
            重試連線
          </button>
        )}
      </div>
    );
  }

  if (!data || data.sampleCount === 0) {
    return (
      <div
        className="card"
        style={{
          padding: '32px 24px',
          backgroundColor: '#FFFFFF',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-default)',
          marginBottom: '24px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            backgroundColor: 'rgba(189, 167, 126, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
          }}
        >
          <Award size={24} color="var(--color-brand-gold)" />
        </div>
        <h4 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 6px' }}>
          尚未參加全真模擬考
        </h4>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '460px', margin: '0 auto 18px', lineHeight: 1.6 }}>
          完成 80 題全真模擬考後，系統將自動為您繪製歷次成績成長趨勢折線圖，並追蹤四大考科的掌握度消長。
        </p>
        {onTakeMockExam && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onTakeMockExam}>
            立即參加 80 題全真模考
          </button>
        )}
      </div>
    );
  }

  const { timeline, sectionDynamics, overallTrend, scoreDeltaFromBaseline, evaluationMessage, sampleCount } = data;

  // Chart coordinate mapping
  const chartWidth = 500;
  const chartHeight = 180;
  const paddingLeft = 35;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 30;

  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;

  const getY = (score: number) => {
    const clamped = Math.max(0, Math.min(100, score));
    return paddingTop + innerHeight - (clamped / 100) * innerHeight;
  };

  const getX = (index: number) => {
    if (timeline.length <= 1) return paddingLeft + innerWidth / 2;
    return paddingLeft + (index / (timeline.length - 1)) * innerWidth;
  };

  const pointsString = timeline.map((pt, idx) => `${getX(idx)},${getY(pt.totalScore)}`).join(' ');

  return (
    <section
      className="card"
      style={{
        padding: '24px',
        backgroundColor: '#FFFFFF',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-default)',
        marginBottom: '28px',
      }}
      aria-label="模考成長趨勢與考科消長專區"
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              backgroundColor: 'rgba(143, 169, 184, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TrendingUp size={18} color="var(--color-brand-deep-slate)" />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              全真模考成長趨勢與四大考科掌握度推移
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              基於 {sampleCount} 次已交卷作答快照聚合 · 客觀量化學習進步軌跡
            </span>
          </div>
        </div>

        {/* Overall trend badge */}
        <div>
          {overallTrend === 'UPWARD' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '12px',
                backgroundColor: 'rgba(46, 125, 50, 0.1)',
                color: '#2E7D32',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <TrendingUp size={14} />
              上升趨勢 (+{scoreDeltaFromBaseline} 分)
            </span>
          )}
          {overallTrend === 'DOWNWARD' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '12px',
                backgroundColor: 'rgba(198, 40, 40, 0.1)',
                color: '#C62828',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <TrendingDown size={14} />
              成績下滑 ({scoreDeltaFromBaseline} 分)
            </span>
          )}
          {overallTrend === 'STABLE' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '12px',
                backgroundColor: 'rgba(143, 169, 184, 0.15)',
                color: 'var(--color-brand-deep-slate)',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <Minus size={14} />
              表現穩定 ({scoreDeltaFromBaseline >= 0 ? `+${scoreDeltaFromBaseline}` : scoreDeltaFromBaseline} 分)
            </span>
          )}
          {overallTrend === 'INSUFFICIENT_DATA' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '12px',
                backgroundColor: 'rgba(189, 167, 126, 0.15)',
                color: 'var(--color-brand-gold-text)',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              基準建立中 (1 次模考)
            </span>
          )}
        </div>
      </div>

      {/* Summary message */}
      <div
        style={{
          padding: '10px 14px',
          borderRadius: '6px',
          backgroundColor: 'var(--surface-sunken)',
          fontSize: '13px',
          color: 'var(--text-secondary)',
          marginBottom: '20px',
          lineHeight: 1.5,
        }}
      >
        {evaluationMessage}
      </div>

      {/* Dual Grid: Score Timeline Line Chart + 4 Sections Dynamics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.9fr)',
          gap: '20px',
          alignItems: 'stretch',
        }}
        className="exam-growth-dual-grid"
      >
        {/* Left: Native SVG Timeline Chart */}
        <div
          style={{
            padding: '16px',
            borderRadius: '6px',
            backgroundColor: '#FAFAFA',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              歷次模考分數推移折線圖
            </span>
            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-muted)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '2px', backgroundColor: '#C62828', display: 'inline-block' }} />
                60 及格線
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '2px', backgroundColor: '#2E7D32', display: 'inline-block' }} />
                80 精熟線
              </span>
            </div>
          </div>

          {/* SVG Chart Container */}
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
              role="img"
              aria-label="歷次模考成績折線圖"
            >
              {/* Grid Lines */}
              {[0, 20, 40, 60, 80, 100].map((level) => {
                const y = getY(level);
                const isPassLine = level === 60;
                const isMasterLine = level === 80;
                const strokeColor = isPassLine ? '#EF9A9A' : isMasterLine ? '#A5D6A7' : '#E0E0E0';
                const strokeDasharray = isPassLine || isMasterLine ? '4 3' : undefined;

                return (
                  <g key={level}>
                    <line
                      x1={paddingLeft}
                      y1={y}
                      x2={chartWidth - paddingRight}
                      y2={y}
                      stroke={strokeColor}
                      strokeWidth="1"
                      strokeDasharray={strokeDasharray}
                    />
                    <text
                      x={paddingLeft - 6}
                      y={y + 3}
                      fontSize="10"
                      fill="#9E9E9E"
                      textAnchor="end"
                      fontFamily="Inter, sans-serif"
                    >
                      {level}
                    </text>
                  </g>
                );
              })}

              {/* Trend Polyline */}
              {timeline.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--color-brand-deep-slate)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pointsString}
                />
              )}

              {/* Data points & Labels */}
              {timeline.map((pt, idx) => {
                const cx = getX(idx);
                const cy = getY(pt.totalScore);
                const isPassed = pt.totalScore >= 60;

                return (
                  <g key={pt.attemptId}>
                    {/* Vertical guideline */}
                    <line
                      x1={cx}
                      y1={paddingTop + innerHeight}
                      x2={cx}
                      y2={cy}
                      stroke="#EAEAEA"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />

                    {/* Point Circle */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="4.5"
                      fill={isPassed ? 'var(--color-brand-gold)' : '#C62828'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />

                    {/* Score Label above dot */}
                    <text
                      x={cx}
                      y={cy - 8}
                      fontSize="10"
                      fontWeight="700"
                      fill="var(--text-primary)"
                      textAnchor="middle"
                      fontFamily="Inter, sans-serif"
                    >
                      {pt.totalScore}
                    </text>

                    {/* X-axis attempt label */}
                    <text
                      x={cx}
                      y={paddingTop + innerHeight + 16}
                      fontSize="10"
                      fill="var(--text-secondary)"
                      textAnchor="middle"
                      fontFamily="Inter, sans-serif"
                    >
                      第{pt.attemptOrder}次
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'center' }}>
            顯示最近 {timeline.length} 次全真模考實測分數（及格標準 60 分）
          </div>
        </div>

        {/* Right: Section Dynamics 4 Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              四大考科掌握度消長對比
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              基準 vs 最新模考
            </span>
          </div>

          {sectionDynamics.map((sec) => (
            <SectionDynamicCard
              key={sec.sectionCode}
              section={sec}
              onPractice={onPracticeSection ? () => onPracticeSection(sec.sectionCode) : undefined}
            />
          ))}
        </div>
      </div>

      {/* Note footer */}
      <div
        style={{
          marginTop: '18px',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '12px',
          fontSize: '11px',
          color: 'var(--text-muted)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <span>
          ※ 演算法版本：ACCURACY_TREND_V1（零 Schema 變更模式）· 考科消長以歷次全真模考答對率為準
        </span>
        <span style={{ color: 'var(--color-brand-gold-text)' }}>
          弱點指標為當前水線參考，無造假歷史雷達快照
        </span>
      </div>
    </section>
  );
};

interface SectionDynamicCardProps {
  section: SectionDynamicSummary;
  onPractice?: () => void;
}

const SectionDynamicCard: React.FC<SectionDynamicCardProps> = ({ section, onPractice }) => {
  const { sectionTitle, baselineAccuracy, latestAccuracy, netChange, evolutionState, stateLabelZh, suggestedAction } = section;

  const basePct = Math.round(baselineAccuracy * 100);
  const latestPct = Math.round(latestAccuracy * 100);
  const netPct = Math.round(netChange * 100);

  const isImproved = evolutionState === 'IMPROVED';
  const isRegressed = evolutionState === 'REGRESSED';
  // Note: if neither improved nor regressed, state is STEADY

  const badgeColor = isImproved ? '#2E7D32' : isRegressed ? '#C62828' : 'var(--color-brand-deep-slate)';
  const badgeBg = isImproved
    ? 'rgba(46, 125, 50, 0.08)'
    : isRegressed
      ? 'rgba(198, 40, 40, 0.08)'
      : 'rgba(143, 169, 184, 0.12)';

  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: '6px',
        border: '1px solid var(--border-subtle)',
        backgroundColor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
          {sectionTitle}
        </span>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '10px',
            backgroundColor: badgeBg,
            color: badgeColor,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          {isImproved && <ArrowUpRight size={12} />}
          {isRegressed && <ArrowDownRight size={12} />}
          {stateLabelZh}
        </span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
        <div style={{ color: 'var(--text-secondary)' }}>
          基準 <strong>{basePct}%</strong> → 最新 <strong>{latestPct}%</strong>
        </div>
        <div
          style={{
            fontWeight: 700,
            color: netPct > 0 ? '#2E7D32' : netPct < 0 ? '#C62828' : 'var(--text-muted)',
          }}
        >
          {netPct > 0 ? `+${netPct}%` : `${netPct}%`}
        </div>
      </div>

      {suggestedAction && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '11px',
            color: 'var(--text-muted)',
            borderTop: '1px dashed var(--border-subtle)',
            paddingTop: '6px',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '210px' }}>
            {suggestedAction.rationaleZh}
          </span>
          {onPractice && (
            <button
              type="button"
              onClick={onPractice}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--color-brand-gold-text)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '11px',
                whiteSpace: 'nowrap',
              }}
            >
              針對性刷題 →
            </button>
          )}
        </div>
      )}
    </div>
  );
};
