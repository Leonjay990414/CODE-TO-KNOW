import React, { useEffect, useState } from 'react';
import { School, Eye, X, Flame, Award, Code2, BookOpen, Plus, Trash2, UserPlus, Megaphone } from 'lucide-react';
import { AdminDigitalResourcesGovernanceCard } from './AdminDigitalResourcesGovernanceCard';
import {
  adminApi,
  AdminClassroomItem,
  AdminClassroomDetailResponse,
  AdminLearningAnalyticsResponse,
  AdminTeacherItem,
  AnnouncementItem,
  PaginationMeta,
} from '../../services/api';

interface AdminClassesAndLearningPanelProps {
  mode: 'classes' | 'learning';
}

export const AdminClassesAndLearningPanel: React.FC<AdminClassesAndLearningPanelProps> = ({ mode }) => {
  const [classes, setClasses] = useState<AdminClassroomItem[]>([]);
  const [teachers, setTeachers] = useState<AdminTeacherItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [classDetail, setClassDetail] = useState<AdminClassroomDetailResponse | null>(null);
  const [classAnnouncements, setClassAnnouncements] = useState<AnnouncementItem[]>([]);
  const [analytics, setAnalytics] = useState<AdminLearningAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Create Classroom Form State
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassDesc, setNewClassDesc] = useState('');
  const [newClassTeacherId, setNewClassTeacherId] = useState('');

  // Detail Modal Mutations
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [classAnnTitle, setClassAnnTitle] = useState('');
  const [classAnnContent, setClassAnnContent] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignType, setAssignType] = useState<'MOCK_EXAM' | 'PRACTICAL_TASK'>('PRACTICAL_TASK');

  const reloadClasses = async () => {
    const [cRes, tRes] = await Promise.all([
      adminApi.listClassrooms({ page: 1, limit: 20 }),
      adminApi.listTeachers(),
    ]);
    if (cRes.success && cRes.data) {
      setClasses(cRes.data.classrooms);
      setPagination(cRes.data.pagination);
    } else {
      setErrorMsg(cRes.error?.message || '無法讀取班級清單');
    }
    if (tRes.success && tRes.data) {
      setTeachers(tRes.data.teachers);
      if (!newClassTeacherId && tRes.data.teachers[0]) {
        setNewClassTeacherId(tRes.data.teachers[0].id);
      }
    }
  };

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg(null);
    if (mode === 'classes') {
      reloadClasses().finally(() => mounted && setLoading(false));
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
    setErrorMsg(null);
    const [detailRes, annRes] = await Promise.all([
      adminApi.getClassroomDetail(id),
      adminApi.listClassroomAnnouncements(id),
    ]);
    if (detailRes.success && detailRes.data) setClassDetail(detailRes.data);
    if (annRes.success && annRes.data) setClassAnnouncements(annRes.data.announcements);
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !newClassTeacherId) return;
    setErrorMsg(null);
    const res = await adminApi.createClassroom({
      name: newClassName.trim(),
      description: newClassDesc.trim() || null,
      teacherId: newClassTeacherId,
    });
    if (res.success) {
      setActionMsg(`已建立班級「${newClassName}」`);
      setNewClassName('');
      setNewClassDesc('');
      setShowCreateClass(false);
      await reloadClasses();
    } else {
      setErrorMsg(res.error?.message || '建立班級失敗');
    }
  };

  const handleToggleClassStatus = async (c: AdminClassroomItem) => {
    const nextStatus = c.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    const res = await adminApi.updateClassroom(c.id, { status: nextStatus });
    if (res.success) {
      setActionMsg(`班級「${c.name}」狀態已更新為 ${nextStatus}`);
      await reloadClasses();
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classDetail || !memberEmailInput.trim()) return;
    const res = await adminApi.addClassroomMember(classDetail.id, {
      studentEmail: memberEmailInput.trim(),
    });
    if (res.success) {
      setActionMsg(`已將學生 ${memberEmailInput.trim()} 加入班級`);
      setMemberEmailInput('');
      await openClassDetail(classDetail.id);
      await reloadClasses();
    } else {
      setErrorMsg(res.error?.message || '加入學生失敗');
    }
  };

  const handleRemoveMember = async (studentId: string) => {
    if (!classDetail) return;
    const res = await adminApi.removeClassroomMember(classDetail.id, studentId);
    if (res.success) {
      setActionMsg('已移除班級成員');
      await openClassDetail(classDetail.id);
      await reloadClasses();
    }
  };

  const handleCreateClassAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classDetail || !classAnnTitle.trim() || !classAnnContent.trim()) return;
    const res = await adminApi.createClassroomAnnouncement(classDetail.id, {
      title: classAnnTitle.trim(),
      content: classAnnContent.trim(),
    });
    if (res.success) {
      setClassAnnTitle('');
      setClassAnnContent('');
      setActionMsg('班級公告已發布');
      await openClassDetail(classDetail.id);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classDetail || !assignTitle.trim()) return;
    const deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const res = await adminApi.createClassroomAssignment(classDetail.id, {
      title: assignTitle.trim(),
      type: assignType,
      deadline,
      passingScore: 60,
    });
    if (res.success) {
      setAssignTitle('');
      setActionMsg('已指派班級作業');
      await openClassDetail(classDetail.id);
      await reloadClasses();
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    if (!classDetail) return;
    const res = await adminApi.deleteClassroomAssignment(classDetail.id, assignmentId);
    if (res.success) {
      setActionMsg('已刪除班級作業');
      await openClassDetail(classDetail.id);
      await reloadClasses();
    }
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
        <div className="card" style={{ padding: '16px 18px', backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>全平台班級與教學指派治理</h3>
            <div style={{ fontSize: '12px', color: '#64748B' }}>支援管理員建立班級、指派授課教師、調整班級成員、發布班級公告與管理指派作業。</div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreateClass((p) => !p)}>
            <Plus size={14} /> {showCreateClass ? '收合表單' : '建立新班級'}
          </button>
        </div>

        {actionMsg && (
          <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#ECFDF5', border: '1px solid #6EE7B7', color: '#065F46', fontSize: '13px' }}>
            {actionMsg}
          </div>
        )}

        {showCreateClass && (
          <form onSubmit={handleCreateClassroom} className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF', display: 'grid', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="班級名稱（例：115 資訊二甲丙級實戰班）"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                required
                style={{ flex: '1 1 220px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              />
              <select
                value={newClassTeacherId}
                onChange={(e) => setNewClassTeacherId(e.target.value)}
                required
                style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              >
                {teachers.length === 0 ? (
                  <option value="">尚無已核准教師帳號</option>
                ) : (
                  teachers.map((t) => (
                    <option key={t.id} value={t.id}>{t.displayName} ({t.email})</option>
                  ))
                )}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                placeholder="班級描述 / 授課時段說明（選填）"
                value={newClassDesc}
                onChange={(e) => setNewClassDesc(e.target.value)}
                style={{ flex: 1, padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={!newClassTeacherId}>確認建立班級</button>
            </div>
          </form>
        )}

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
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openClassDetail(c.id)}>
                          <Eye size={13} /> 管理成員與作業
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleClassStatus(c)}>
                          {c.status === 'ACTIVE' ? '封存' : '啟用'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {classDetail && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1100, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div className="card" style={{ maxWidth: '820px', width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: '22px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{classDetail.name}（加入碼：{classDetail.joinCode}）</h3>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>目前授課教師：{classDetail.teacher.displayName} ({classDetail.teacher.email})</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setClassDetail(null)}><X size={16} /></button>
              </div>

              {/* Add Student Member Form */}
              <form onSubmit={handleAddMember} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '10px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>
                <input
                  type="email"
                  required
                  placeholder="輸入學生 Email 直接加入此班級..."
                  value={memberEmailInput}
                  onChange={(e) => setMemberEmailInput(e.target.value)}
                  style={{ flex: 1, minWidth: '200px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <UserPlus size={13} /> 新增學生
                </button>
              </form>

              {classDetail.hotspots.length > 0 && (
                <div style={{ padding: '12px', backgroundColor: '#FFF8E1', borderRadius: '8px' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>班級高頻錯誤熱區</div>
                  {classDetail.hotspots.map((h) => (
                    <div key={h.questionId} style={{ fontSize: '12px', marginBottom: '4px' }}>
                      [{h.wrongCount} 人錯] {h.question?.questionText?.slice(0, 60)}...
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>班級成員名單 ({classDetail.students.length} 人)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {classDetail.students.map((st) => (
                    <div key={st.id} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span><strong>{st.displayName}</strong> ({st.email})</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>模考 {st.examsCompleted} 次 (均 {st.averageScore ?? '--'}) · 術科完成 {st.practicalCompletedCount} · 錯題 {st.wrongQuestionsCount}</span>
                        <button type="button" className="btn btn-outline btn-sm" style={{ color: '#DC2626', borderColor: '#FCA5A5', padding: '2px 8px' }} onClick={() => handleRemoveMember(st.id)}>
                          <Trash2 size={12} /> 移除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Class Assignments Management */}
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
                <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>指派作業管理 ({classDetail.assignments.length} 項)</div>
                <form onSubmit={handleCreateAssignment} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <input type="text" placeholder="新作業名稱..." value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} required style={{ flex: 1, minWidth: '180px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                  <select value={assignType} onChange={(e) => setAssignType(e.target.value as any)} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
                    <option value="PRACTICAL_TASK">術科作業</option>
                    <option value="MOCK_EXAM">模擬測驗</option>
                  </select>
                  <button type="submit" className="btn btn-outline btn-sm">新增指派</button>
                </form>
                {classDetail.assignments.map((a) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '6px 8px', borderBottom: '1px solid #F1F5F9' }}>
                    <span>{a.title} ({a.type}) · 截止 {new Date(a.deadline).toLocaleDateString('zh-TW')}</span>
                    <button type="button" className="btn btn-ghost btn-sm" style={{ color: '#DC2626' }} onClick={() => handleDeleteAssignment(a.id)}>刪除</button>
                  </div>
                ))}
              </div>

              {/* Class Announcements Management */}
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
                <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Megaphone size={14} color="#526B7B" /> 班級專屬公告 ({classAnnouncements.length} 則)
                </div>
                <form onSubmit={handleCreateClassAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                  <input type="text" placeholder="班級公告標題" value={classAnnTitle} onChange={(e) => setClassAnnTitle(e.target.value)} required style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="text" placeholder="班級公告內容" value={classAnnContent} onChange={(e) => setClassAnnContent(e.target.value)} required style={{ flex: 1, padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                    <button type="submit" className="btn btn-outline btn-sm">發布班級公告</button>
                  </div>
                </form>
                {classAnnouncements.map((an) => (
                  <div key={an.id} style={{ fontSize: '12px', padding: '6px 8px', backgroundColor: '#F8FAFC', borderRadius: '6px', marginBottom: '4px' }}>
                    <strong>{an.title}</strong>：{an.content}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="card" style={{ padding: '24px', backgroundColor: '#FFFFFF', color: '#64748B', fontSize: '13px' }}>
        尚無足夠的班級或學習歷程聚合紀錄可供分析，待學員開始進行模擬測驗與題庫練習後將即時顯示。
      </div>
    );
  }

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
