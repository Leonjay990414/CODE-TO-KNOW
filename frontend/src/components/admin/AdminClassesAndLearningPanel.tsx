import React, { useEffect, useState } from 'react';
import { School, Eye, X, Flame, Award, Code2, BookOpen } from 'lucide-react';
import { AdminDigitalResourcesGovernanceCard } from './AdminDigitalResourcesGovernanceCard';
import {
  adminApi,
  AdminClassroomItem,
  AdminClassroomDetailResponse,
  AdminLearningAnalyticsResponse,
  PaginationMeta,
} from '../../services/api';

interface AdminClassesAndLearningPanelProps {
  mode: 'classes' | 'learning';
}

export const AdminClassesAndLearningPanel: React.FC<AdminClassesAndLearningPanelProps> = ({ mode }) => {
  const [classes, setClasses] = useState<AdminClassroomItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [classDetail, setClassDetail] = useState<AdminClassroomDetailResponse | null>(null);
  const [analytics, setAnalytics] = useState<AdminLearningAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg(null);
    if (mode === 'classes') {
      adminApi
        .listClassrooms({ page: 1, limit: 20 })
        .then((res) => {
          if (!mounted) return;
          if (res.success && res.data) {
            setClasses(res.data.classrooms);
            setPagination(res.data.pagination);
          } else {
            setErrorMsg(res.error?.message || '無法讀取班級清單');
          }
        })
        .finally(() => mounted && setLoading(false));
    } else {
      adminApi
        .getLearningAnalytics()
        .then((res) => {
          if (!mounted) return;
          if (res.success && res.data) {
            setAnalytics(res.data);
          } else {
            setErrorMsg(res.error?.message || '無法讀取學習監控聚合資料');
          }
        })
        .finally(() => mounted && setLoading(false));
    }
    return () => {
      mounted = false;
    };
  }, [mode]);

  const openClassDetail = async (id: string) => {
    const res = await adminApi.getClassroomDetail(id);
    if (res.success && res.data) setClassDetail(res.data);
  };

  if (loading) {
    return <div className="card" style={{ padding: '36px', textAlign: 'center', backgroundColor: '#FFFFFF' }}>載入真實教學與學習監控數據...</div>;
  }
  if (errorMsg) {
    return <div className="card" style={{ padding: '24px', backgroundColor: '#FEF2F2', color: '#991B1B' }}>{errorMsg}</div>;
  }

  if (mode === 'classes') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="card" style={{ padding: 0, overflowX: 'auto', backgroundColor: '#FFFFFF' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#FAF8F2', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 14px' }}>班級名稱 / 加入碼</th>
                <th style={{ padding: '10px 14px' }}>授課教師</th>
                <th style={{ padding: '10px 14px' }}>學生人數</th>
                <th style={{ padding: '10px 14px' }}>作業數</th>
                <th style={{ padding: '10px 14px' }}>狀態</th>
                <th style={{ padding: '10px 14px' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {classes.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>
                    目前尚無建立任何班級（共 {pagination.total} 個）
                  </td>
                </tr>
              ) : (
                classes.map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <School size={14} color="#5A7D6C" />
                        <span>{c.name}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>代碼：{c.joinCode} · {c.certification.name}</div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>{c.teacher.displayName} ({c.teacher.email})</td>
                    <td style={{ padding: '10px 14px' }}>{c.studentCount} 人</td>
                    <td style={{ padding: '10px 14px' }}>{c.assignmentCount} 項</td>
                    <td style={{ padding: '10px 14px' }}>{c.status}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openClassDetail(c.id)}>
                        <Eye size={13} /> 檢視進度與卡點
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {classDetail && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1100, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div className="card" style={{ maxWidth: '720px', width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: '22px', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <h3 style={{ margin: 0 }}>{classDetail.name}（教師：{classDetail.teacher.displayName}）</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setClassDetail(null)}><X size={16} /></button>
              </div>
              <div style={{ marginBottom: '14px', fontSize: '13px', color: '#475569' }}>
                班級學生 {classDetail.students.length} 人 · 指派作業 {classDetail.assignments.length} 項（管理員輔助檢視，維持教師原班級管理權）
              </div>
              {classDetail.hotspots.length > 0 && (
                <div style={{ marginBottom: '14px', padding: '12px', backgroundColor: '#FFF8E1', borderRadius: '8px' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>班級高頻錯誤熱區</div>
                  {classDetail.hotspots.map((h) => (
                    <div key={h.questionId} style={{ fontSize: '12px', marginBottom: '4px' }}>
                      [{h.wrongCount} 人錯] {h.question?.questionText?.slice(0, 60)}...
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {classDetail.students.map((st) => (
                  <div key={st.id} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <span><strong>{st.displayName}</strong> ({st.email})</span>
                    <span>模考 {st.examsCompleted} 次 (均 {st.averageScore ?? '--'}) · 術科完成 {st.practicalCompletedCount} · 錯題 {st.wrongQuestionsCount}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!analytics) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Mock Exam Analytics */}
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Award size={17} color="#BDA77E" /> <span>模擬考真實統計分析</span>
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '12px' }}>
          <div style={{ padding: '10px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>發起作答：{analytics.mockExam.totalAttemptsStarted} 次</div>
          <div style={{ padding: '10px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>完成交卷：{analytics.mockExam.totalCompleted} 次</div>
          <div style={{ padding: '10px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>完考率：{analytics.mockExam.completionRatePct ?? '--'}%</div>
          <div style={{ padding: '10px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>平均成績：{analytics.mockExam.averageScore ?? '資料不足'}</div>
        </div>
        <div style={{ fontSize: '12px', color: '#475569' }}>
          成績分布：{'<60'} ({analytics.mockExam.scoreBands.under60}) · 60-69 ({analytics.mockExam.scoreBands.s60to69}) · 70-79 ({analytics.mockExam.scoreBands.s70to79}) · 80-89 ({analytics.mockExam.scoreBands.s80to89}) · 90+ ({analytics.mockExam.scoreBands.s90to100})
        </div>
      </div>

      {/* Practical Groups */}
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Code2 size={17} color="#5A7D6C" /> <span>術科題組一～題組五實作進度與學習時數</span>
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '14px' }}>
          {analytics.practical.groups.map((g) => (
            <div key={g.taskNumber} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontWeight: 700 }}>{g.groupLabel}</div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                進行中/啟動：{g.startedCount} · 已完成：{g.completedCount}
              </div>
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                完成率：{g.averageCompletionPct !== null ? `${g.averageCompletionPct}%` : '資料不足'}
              </div>
            </div>
          ))}
        </div>
        {analytics.practical.bottleneckSteps.length > 0 && (
          <div style={{ padding: '10px 12px', backgroundColor: '#FFFBEB', borderRadius: '8px', fontSize: '12px' }}>
            <strong>術科步驟卡點排行：</strong>
            {analytics.practical.bottleneckSteps.map((b) => (
              <div key={b.stepId}>
                題組 {b.step?.task.taskNumber} Step {b.step?.stepNumber} ({b.step?.title})：{b.incompleteUsersCount} 人停滯未完成
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Theory Subject Breakdown & Hotspots */}
      <div className="card" style={{ padding: '18px', backgroundColor: '#FFFFFF' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BookOpen size={17} color="#526B7B" /> <span>學科知識單元狀態與全平台錯題熱區</span>
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', marginBottom: '14px' }}>
          {analytics.theory.subjects.map((sub) => (
            <div key={sub.code} style={{ padding: '10px', borderRadius: '6px', backgroundColor: '#F8FAFC', fontSize: '12px' }}>
              <div style={{ fontWeight: 700 }}>{sub.title}</div>
              <div style={{ color: '#64748B' }}>題數 {sub.questionCount} · 累計練習 {sub.practicedEvents} · 正確率 {sub.averageAccuracy !== null ? `${sub.averageAccuracy}%` : '--'}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
          <Flame size={15} color="#C62828" /> <span>平台高頻錯題熱區 Top 10</span>
        </div>
        {analytics.theory.topWrongHotspots.length === 0 ? (
          <div style={{ fontSize: '12px', color: '#64748B' }}>尚無錯題累積資料（資料不足）</div>
        ) : (
          analytics.theory.topWrongHotspots.map((hw) => (
            <div key={hw.questionId} style={{ fontSize: '12px', padding: '6px 0', borderBottom: '1px solid #F1F5F9' }}>
              <strong>[{hw.wrongCount} 次錯誤]</strong> #{hw.question?.officialNumber ?? '--'} {hw.question?.questionText?.slice(0, 80)}...
            </div>
          ))
        )}
      </div>

      {/* Digital Resources & Pairing Governance */}
      <AdminDigitalResourcesGovernanceCard />
    </div>
  );
};
