import React, { useState } from 'react';
import {
  FileText,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ExamHistoryResponseDto } from '../../types/database-contracts';

interface ExamHistoryListProps {
  data: ExamHistoryResponseDto | null;
  loading: boolean;
  error: string | null;
  currentPage: number;
  selectedStatus: string;
  onPageChange: (newPage: number) => void;
  onStatusChange: (status: string) => void;
  onRetry?: () => void;
  onTakeExam?: () => void;
}

export const ExamHistoryList: React.FC<ExamHistoryListProps> = ({
  data,
  loading,
  error,
  currentPage,
  selectedStatus,
  onPageChange,
  onStatusChange,
  onRetry,
  onTakeExam,
}) => {
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);

  const toggleExpand = (attemptId: string) => {
    setExpandedAttemptId((prev) => (prev === attemptId ? null : attemptId));
  };

  const formatDuration = (seconds: number | null) => {
    if (seconds === null || seconds === undefined) return '--';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m} 分 ${s < 10 ? '0' : ''}${s} 秒`;
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return '--';
    const d = new Date(isoString);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <section
      className="card"
      style={{
        padding: '24px',
        backgroundColor: '#FFFFFF',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-default)',
        marginBottom: '32px',
      }}
      aria-label="模考歷程紀錄專區"
    >
      {/* Header and Filter */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              backgroundColor: 'rgba(189, 167, 126, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FileText size={18} color="var(--color-brand-gold)" />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              全真模擬考歷史作答紀錄
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              依交卷時間倒序排列 · 支援分頁與單卷四大考科掌握度拆解
            </span>
          </div>
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: '6px' }}>
          {[
            { key: 'SUBMITTED', label: '已完成模考' },
            { key: 'ALL', label: '全部紀錄' },
            { key: 'IN_PROGRESS', label: '進行中' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onStatusChange(tab.key)}
              style={{
                padding: '6px 12px',
                borderRadius: '16px',
                fontSize: '12px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: selectedStatus === tab.key ? 'var(--color-brand-deep-slate)' : 'var(--surface-sunken)',
                color: selectedStatus === tab.key ? '#FFFFFF' : 'var(--text-secondary)',
                transition: 'all 0.2s ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overall KPI Bar (when data present) */}
      {data && data.kpiSummary && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '12px',
            padding: '14px',
            borderRadius: '6px',
            backgroundColor: 'var(--surface-sunken)',
            marginBottom: '20px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>累計交卷</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {data.kpiSummary.submittedAttempts} 次
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>及格次數</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#2E7D32' }}>
              {data.kpiSummary.passedAttempts} 次
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>最高成績</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>
              {data.kpiSummary.bestScore !== null ? `${data.kpiSummary.bestScore} 分` : '--'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>最新成績</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {data.kpiSummary.latestScore !== null ? `${data.kpiSummary.latestScore} 分` : '--'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>平均成績</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {data.kpiSummary.averageScore} 分
            </div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>平均費時</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {formatDuration(data.kpiSummary.averageDurationSeconds)}
            </div>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px 0' }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ width: '100%', height: '80px', borderRadius: '6px' }} />
          ))}
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div style={{ padding: '24px', textAlign: 'center', backgroundColor: '#FFF8F8', borderRadius: '6px' }}>
          <AlertCircle size={24} color="#C62828" style={{ margin: '0 auto 8px', display: 'block' }} />
          <p style={{ fontSize: '13px', color: '#C62828', marginBottom: '12px' }}>{error}</p>
          {onRetry && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
              <RefreshCw size={14} style={{ marginRight: '6px' }} />
              重試載入
            </button>
          )}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && (!data || data.records.length === 0) && (
        <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)' }}>
          <Award size={36} color="var(--border-default)" style={{ margin: '0 auto 10px', display: 'block' }} />
          <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-secondary)', margin: '0 0 6px' }}>
            查無模考歷史紀錄
          </h4>
          <p style={{ fontSize: '13px', maxWidth: '380px', margin: '0 auto 16px' }}>
            目前此篩選條件下尚無紀錄。建議前往全真模擬考進行 80 題正式計時測驗！
          </p>
          {onTakeExam && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onTakeExam}>
              前往全真模考
            </button>
          )}
        </div>
      )}

      {/* Records List */}
      {!loading && !error && data && data.records.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {data.records.map((rec) => {
            const isExpanded = expandedAttemptId === rec.attemptId;
            const isSubmitted = rec.status === 'SUBMITTED';

            return (
              <div
                key={rec.attemptId}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  backgroundColor: '#FFFFFF',
                  overflow: 'hidden',
                  transition: 'box-shadow 0.2s ease',
                }}
              >
                {/* Main Row / Card */}
                <div
                  style={{
                    padding: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                    backgroundColor: isExpanded ? 'rgba(143, 169, 184, 0.04)' : '#FFFFFF',
                  }}
                >
                  {/* Left: Title, Date, Duration */}
                  <div style={{ minWidth: '220px', flex: '1 1 240px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {rec.paperTitle}
                      </span>
                      {rec.status === 'SUBMITTED' ? (
                        rec.isPassed ? (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '10px',
                              backgroundColor: 'rgba(46, 125, 50, 0.1)',
                              color: '#2E7D32',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <CheckCircle size={12} />
                            及格
                          </span>
                        ) : (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '10px',
                              backgroundColor: 'rgba(198, 40, 40, 0.1)',
                              color: '#C62828',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <XCircle size={12} />
                            未達標
                          </span>
                        )
                      ) : (
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            backgroundColor: 'rgba(143, 169, 184, 0.15)',
                            color: 'var(--text-muted)',
                            fontSize: '11px',
                            fontWeight: 600,
                          }}
                        >
                          未交卷 (進行中)
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <span>交卷時間：{formatDate(rec.submittedAt || rec.startedAt)}</span>
                      <span>費時：{formatDuration(rec.durationSeconds)}</span>
                    </div>
                  </div>

                  {/* Middle: Score, Delta, Stats */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                    {isSubmitted ? (
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '22px',
                              fontWeight: 800,
                              color: rec.isPassed ? '#2E7D32' : '#C62828',
                              fontFamily: 'Inter, sans-serif',
                            }}
                          >
                            {rec.score}
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>分</span>

                          {/* Delta */}
                          {rec.scoreDelta !== null && (
                            <span
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                color: rec.scoreDelta > 0 ? '#2E7D32' : rec.scoreDelta < 0 ? '#C62828' : 'var(--text-muted)',
                              }}
                            >
                              {rec.scoreDelta > 0 ? `+${rec.scoreDelta}` : `${rec.scoreDelta}`}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          答對 {rec.correctCount} / 錯 {rec.wrongCount} / 未答 {rec.unansweredCount}
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        作答中尚未核分
                      </div>
                    )}

                    {/* Expand Breakdown Button */}
                    <button
                      type="button"
                      onClick={() => toggleExpand(rec.attemptId)}
                      style={{
                        background: 'none',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '4px',
                        padding: '6px 10px',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        minHeight: '44px',
                      }}
                      aria-expanded={isExpanded}
                    >
                      <span>考科拆解</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>

                {/* Expanded Section Breakdown */}
                {isExpanded && (
                  <div
                    style={{
                      padding: '14px 16px',
                      borderTop: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--surface-sunken)',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                      四大考科作答正確率拆解：
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: '8px',
                      }}
                    >
                      {rec.sectionBreakdown.map((sec) => {
                        const pct = Math.round(sec.accuracyRate * 100);
                        return (
                          <div
                            key={sec.sectionCode}
                            style={{
                              padding: '8px 10px',
                              backgroundColor: '#FFFFFF',
                              borderRadius: '4px',
                              border: '1px solid var(--border-subtle)',
                              fontSize: '12px',
                            }}
                          >
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                              {sec.sectionTitle}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '11px' }}>
                              <span>{sec.correctCount} / {sec.totalQuestions} 題</span>
                              <span style={{ fontWeight: 700, color: pct >= 80 ? '#2E7D32' : pct >= 60 ? 'var(--color-brand-gold-text)' : '#C62828' }}>
                                {pct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {data && data.pagination && data.pagination.totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '20px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '16px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            第 {data.pagination.currentPage} / {data.pagination.totalPages} 頁 · 共 {data.pagination.totalRecords} 筆紀錄
          </span>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!data.pagination.hasPrevPage}
              onClick={() => onPageChange(currentPage - 1)}
              style={{ minHeight: '44px', minWidth: '44px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <ChevronLeft size={16} />
              上一頁
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!data.pagination.hasNextPage}
              onClick={() => onPageChange(currentPage + 1)}
              style={{ minHeight: '44px', minWidth: '44px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              下一頁
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
