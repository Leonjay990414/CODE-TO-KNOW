import React, { useEffect, useState } from 'react';
import {
  Search,
  Eye,
  ShieldAlert,
  UserCheck,
  UserX,
  RefreshCw,
  X,
  GraduationCap,
} from 'lucide-react';
import {
  adminApi,
  AdminUserItem,
  AdminUserDetailResponse,
  AdminStudentItem,
  AdminStudentLearningDetailResponse,
  PaginationMeta,
} from '../../services/api';

interface AdminUsersAndStudentsPanelProps {
  mode: 'users' | 'students';
  currentUserId: string;
  currentUserRoles: string[];
}

export const AdminUsersAndStudentsPanel: React.FC<AdminUsersAndStudentsPanelProps> = ({
  mode,
  currentUserId,
  currentUserRoles,
}) => {
  const isPlatformAdmin = currentUserRoles.includes('PLATFORM_ADMIN');
  const canAssignRoles = isPlatformAdmin;

  // Users list state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [students, setStudents] = useState<AdminStudentItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // User Detail Modal & Student Learning Detail Modal
  const [detailUser, setDetailUser] = useState<AdminUserDetailResponse | null>(null);
  const [studentLearningDetail, setStudentLearningDetail] =
    useState<AdminStudentLearningDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  // Confirmation Modal for Status or Role mutation
  const [confirmState, setConfirmState] = useState<
    | null
    | {
        type: 'status';
        user: AdminUserItem;
        nextStatus: 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
      }
    | {
        type: 'role';
        user: AdminUserItem;
        role: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR';
        action: 'grant' | 'revoke';
      }
  >(null);
  const [roleReason, setRoleReason] = useState<string>('');

  const loadList = async (page = 1) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (mode === 'students') {
        const res = await adminApi.listStudents({ search, page, limit: 20 });
        if (res.success && res.data) {
          setStudents(res.data.students);
          setPagination(res.data.pagination);
        } else {
          setErrorMsg(res.error?.message || '無法讀取學生名單');
        }
      } else {
        const res = await adminApi.listUsers({
          search,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          page,
          limit: 20,
        });
        if (res.success && res.data) {
          setUsers(res.data.users);
          setPagination(res.data.pagination);
        } else {
          setErrorMsg(res.error?.message || '無法讀取使用者列表');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '連線失敗');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList(1);
  }, [mode, roleFilter, statusFilter]);

  const openDetail = async (userId: string) => {
    setLoadingDetail(true);
    setDetailUser(null);
    setStudentLearningDetail(null);
    setErrorMsg(null);
    try {
      if (mode === 'students') {
        const res = await adminApi.getStudentLearningDetail(userId);
        if (res.success && res.data) {
          setStudentLearningDetail(res.data);
        } else {
          setErrorMsg(res.error?.message || '無法讀取學生學習歷程詳情');
        }
      } else {
        const res = await adminApi.getUserDetail(userId);
        if (res.success && res.data) {
          setDetailUser(res.data);
        } else {
          setErrorMsg(res.error?.message || '無法讀取帳號詳情');
        }
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setActionMsg(null);
    setErrorMsg(null);
    try {
      if (confirmState.type === 'status') {
        const res = await adminApi.updateUserStatus(confirmState.user.id, confirmState.nextStatus);
        if (res.success) {
          setActionMsg(`已將 ${confirmState.user.displayName} 帳號狀態更新為 ${confirmState.nextStatus}`);
          setConfirmState(null);
          await loadList(pagination.page);
        } else {
          setErrorMsg(res.error?.message || '更新狀態失敗');
        }
      } else {
        const res = await adminApi.updateUserRole(
          confirmState.user.id,
          confirmState.role,
          confirmState.action,
          roleReason.trim() || undefined
        );
        if (res.success) {
          setActionMsg(
            `已${confirmState.action === 'grant' ? '授予' : '撤銷'} ${confirmState.user.displayName} 之 ${confirmState.role} 權限`
          );
          setConfirmState(null);
          setRoleReason('');
          await loadList(pagination.page);
        } else {
          setErrorMsg(res.error?.message || '權限調整失敗');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '操作失敗');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Filter Toolbar */}
      <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadList(1);
          }}
          style={{ display: 'flex', gap: '8px', flex: '1 1 260px' }}
        >
          <input
            type="text"
            placeholder="搜尋姓名或 Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            <Search size={14} />
          </button>
        </form>

        {mode === 'users' && (
          <>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            >
              <option value="">全部角色</option>
              <option value="STUDENT">STUDENT</option>
              <option value="TEACHER">TEACHER</option>
              <option value="ADMIN">ADMIN</option>
              <option value="PLATFORM_ADMIN">PLATFORM_ADMIN</option>
              <option value="SYSTEM_OPERATOR">SYSTEM_OPERATOR</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            >
              <option value="">全部狀態</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="DISABLED">DISABLED</option>
            </select>
          </>
        )}

        <button type="button" className="btn btn-outline btn-sm" onClick={() => loadList(pagination.page)}>
          <RefreshCw size={14} />
        </button>
      </div>

      {actionMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#ECFDF5', border: '1px solid #6EE7B7', color: '#065F46', fontSize: '13px' }}>
          {actionMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '13px' }}>
          {errorMsg}
        </div>
      )}

      {/* Main Data Table */}
      <div className="card" style={{ padding: 0, overflowX: 'auto', backgroundColor: '#FFFFFF' }}>
        {loading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>載入資料中...</div>
        ) : mode === 'students' ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#FAF8F2', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 14px' }}>學生姓名 / Email</th>
                <th style={{ padding: '10px 14px' }}>狀態</th>
                <th style={{ padding: '10px 14px' }}>加入班級</th>
                <th style={{ padding: '10px 14px' }}>模考完成／均分</th>
                <th style={{ padding: '10px 14px' }}>術科進度</th>
                <th style={{ padding: '10px 14px' }}>錯題累計</th>
                <th style={{ padding: '10px 14px' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {students.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>
                    查無符合條件之學生帳號
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <GraduationCap size={14} color="#5A7D6C" />
                        <span>{st.displayName}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{st.email}</div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>{st.status}</td>
                    <td style={{ padding: '10px 14px' }}>{st.enrolledClassCount} 個</td>
                    <td style={{ padding: '10px 14px' }}>
                      {st.completedExamsCount} 次（{st.averageExamScore !== null ? `${st.averageExamScore} 分` : '--'}）
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      進行 {st.practicalStartedCount} / 完成 {st.practicalCompletedCount}
                    </td>
                    <td style={{ padding: '10px 14px' }}>{st.wrongQuestionsCount} 題</td>
                    <td style={{ padding: '10px 14px' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openDetail(st.id)}>
                        <Eye size={13} /> <span style={{ marginLeft: '4px' }}>學習詳情</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#FAF8F2', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                <th style={{ padding: '10px 14px' }}>使用者 / Email</th>
                <th style={{ padding: '10px 14px' }}>角色權限</th>
                <th style={{ padding: '10px 14px' }}>帳號狀態</th>
                <th style={{ padding: '10px 14px' }}>建立 / 最後登入</th>
                <th style={{ padding: '10px 14px' }}>管理操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                const targetIsPrivileged = u.roles.some((r) =>
                  ['PLATFORM_ADMIN', 'ADMIN', 'SYSTEM_OPERATOR'].includes(r)
                );
                const canChangeStatus = !isSelf && (isPlatformAdmin || !targetIsPrivileged);
                return (
                  <tr key={u.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 700 }}>{u.displayName}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{u.email}</div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {u.roles.map((r) => (
                          <span key={r} className="badge badge-slate" style={{ fontSize: '11px' }}>
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: u.status === 'ACTIVE' ? '#2E7D32' : '#B91C1C',
                        }}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', fontSize: '11px', color: '#475569' }}>
                      <div>建：{new Date(u.createdAt).toLocaleDateString('zh-TW')}</div>
                      <div>登：{(u as any).lastLoginAt ? new Date((u as any).lastLoginAt).toLocaleString('zh-TW') : '尚無登入紀錄'}</div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openDetail(u.id)}>
                          <Eye size={13} /> 詳情
                        </button>
                        {canChangeStatus && u.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#B91C1C', borderColor: '#FCA5A5' }}
                            onClick={() => setConfirmState({ type: 'status', user: u, nextStatus: 'SUSPENDED' })}
                          >
                            <UserX size={13} /> 停用
                          </button>
                        )}
                        {canChangeStatus && u.status !== 'ACTIVE' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#15803D', borderColor: '#86EFAC' }}
                            onClick={() => setConfirmState({ type: 'status', user: u, nextStatus: 'ACTIVE' })}
                          >
                            <UserCheck size={13} /> 恢復
                          </button>
                        )}
                        {!isSelf && canAssignRoles && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() =>
                              setConfirmState({
                                type: 'role',
                                user: u,
                                role: u.roles.includes('TEACHER') ? 'TEACHER' : 'TEACHER',
                                action: u.roles.includes('TEACHER') ? 'revoke' : 'grant',
                              })
                            }
                          >
                            <ShieldAlert size={13} /> 角色調整
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748B' }}>
        <span>共 {pagination.total} 筆紀錄 · 第 {pagination.page} / {pagination.totalPages} 頁</span>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" className="btn btn-outline btn-sm" disabled={pagination.page <= 1} onClick={() => loadList(pagination.page - 1)}>
            上一頁
          </button>
          <button type="button" className="btn btn-outline btn-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => loadList(pagination.page + 1)}>
            下一頁
          </button>
        </div>
      </div>

      {/* User Account Detail Modal & Student Learning Detail Modal */}
      {(loadingDetail || detailUser || studentLearningDetail) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="card" style={{ maxWidth: '820px', width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: '22px', backgroundColor: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
                {studentLearningDetail ? '學生全方位學習歷程與紀錄詳情' : '使用者帳號與安全詳情'}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setDetailUser(null);
                  setStudentLearningDetail(null);
                }}
              >
                <X size={16} />
              </button>
            </div>
            {loadingDetail ? (
              <div>載入詳情中...</div>
            ) : studentLearningDetail ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                <div style={{ padding: '12px', backgroundColor: '#FAF8F2', borderRadius: '8px' }}>
                  <div><strong>學生：</strong>{studentLearningDetail.student.displayName} ({studentLearningDetail.student.email}) · 狀態：{studentLearningDetail.student.status}</div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                    所屬班級：{studentLearningDetail.enrolledClasses.length} 個 · 近期累積學習分鐘：{studentLearningDetail.studySummary.recentLoggedMinutes} 分鐘
                  </div>
                </div>

                <div>
                  <strong>學科單元進度 ({studentLearningDetail.unitProgresses.length})：</strong>
                  {studentLearningDetail.unitProgresses.length === 0 ? (
                    <span style={{ color: '#64748B', marginLeft: '6px' }}>尚無練習紀錄</span>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', marginTop: '6px' }}>
                      {studentLearningDetail.unitProgresses.map((u) => (
                        <div key={u.subjectCode} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                          <div style={{ fontWeight: 700 }}>{u.subjectCode} {u.subjectTitle}</div>
                          <div>已練 {u.completedQuestions} 題 · 正確率 {Math.round(u.accuracyRate * 100)}% ({u.status})</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <strong>術科 5 大題組實作進度 ({studentLearningDetail.practicalProgresses.length})：</strong>
                  {studentLearningDetail.practicalProgresses.length === 0 ? (
                    <span style={{ color: '#64748B', marginLeft: '6px' }}>尚無術科實作紀錄</span>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                      {studentLearningDetail.practicalProgresses.map((p) => (
                        <div key={p.id} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
                          題組 {p.taskNumber} ({p.taskTitle})：<strong>{p.status}</strong> · 練習 {p.practiceCount} 次
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <strong>模擬考紀錄 ({studentLearningDetail.examAttempts.length})：</strong>
                  {studentLearningDetail.examAttempts.length === 0 ? (
                    <span style={{ color: '#64748B', marginLeft: '6px' }}>尚無模考紀錄</span>
                  ) : (
                    <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '12px' }}>
                      {studentLearningDetail.examAttempts.map((e) => (
                        <li key={e.id}>
                          {e.paperTitle} — {e.status} · 分數：{e.score ?? '--'} ({e.correctCount ?? 0}/{e.totalQuestions ?? 80}) · {new Date(e.startedAt).toLocaleString('zh-TW')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <strong>個人錯題與題庫書籤：</strong>錯題 {studentLearningDetail.wrongQuestions.length} 筆 · 書籤 {studentLearningDetail.bookmarks.length} 筆 · PDF/教材註記與高亮 {studentLearningDetail.resourceAnnotations.length} 頁
                </div>
                {studentLearningDetail.resourceAnnotations.length > 0 && (
                  <div style={{ padding: '10px', backgroundColor: '#F8FAFC', borderRadius: '8px', fontSize: '12px' }}>
                    <strong>最近教材註記／書籤紀錄：</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                      {studentLearningDetail.resourceAnnotations.slice(0, 6).map((a) => (
                        <li key={a.id}>
                          {a.assetKey} (p.{a.pageNumber}) — 高亮 {a.highlightCount} 筆 {a.bookmarked ? '· ★已書籤' : ''} {a.personalNote ? `· 筆記：${a.personalNote.slice(0, 60)}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : detailUser ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                <div><strong>姓名 / Email：</strong>{detailUser.displayName} ({detailUser.email})</div>
                <div><strong>角色：</strong>{detailUser.roles.join(', ')} · <strong>狀態：</strong>{detailUser.status}</div>
                <div><strong>建立時間：</strong>{new Date(detailUser.createdAt).toLocaleString('zh-TW')} · <strong>最後登入：</strong>{detailUser.lastLoginAt ? new Date(detailUser.lastLoginAt).toLocaleString('zh-TW') : '尚無'}</div>
                {detailUser.teacherProfile && (
                  <div style={{ padding: '10px', backgroundColor: '#F2F7F4', borderRadius: '6px' }}>
                    <strong>認證教師資料：</strong>{detailUser.teacherProfile.schoolName} · {detailUser.teacherProfile.department}
                  </div>
                )}
                <div>
                  <strong>學習統計：</strong>錯題 {detailUser._count.wrongQuestions} · 書籤 {detailUser._count.questionBookmarks} · 模擬考 {detailUser.examAttempts.length} · 術科題組 {detailUser.practicalProgresses.length}
                </div>
                <div>
                  <strong>班級關聯：</strong>授課班級 {detailUser.createdClasses.length} 個 · 參與班級 {detailUser.classEnrollments.length} 個
                </div>
                <div>
                  <strong>最近稽核紀錄 ({detailUser.recentAuditLogs.length})：</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '12px', color: '#475569' }}>
                    {detailUser.recentAuditLogs.map((l) => (
                      <li key={l.id}>{l.action} · {new Date(l.createdAt).toLocaleString('zh-TW')}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Secondary Confirmation Modal */}
      {confirmState && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1150, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '22px', backgroundColor: '#FFFFFF' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 700 }}>
              {confirmState.type === 'status' ? '確認變更帳號狀態' : '確認權限角色調整'}
            </h3>
            <p style={{ fontSize: '13px', color: '#475569' }}>
              對象：<strong>{confirmState.user.displayName}</strong> ({confirmState.user.email})
            </p>
            {confirmState.type === 'role' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                <select
                  value={confirmState.role}
                  onChange={(e) => setConfirmState({ ...confirmState, role: e.target.value as any })}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                >
                  <option value="STUDENT">STUDENT (學員)</option>
                  <option value="TEACHER">TEACHER (教師)</option>
                  <option value="ADMIN">ADMIN (一般管理員)</option>
                  <option value="PLATFORM_ADMIN">PLATFORM_ADMIN (平台總管理員)</option>
                  <option value="SYSTEM_OPERATOR">SYSTEM_OPERATOR (系統維運操作員)</option>
                </select>
                <select
                  value={confirmState.action}
                  onChange={(e) => setConfirmState({ ...confirmState, action: e.target.value as any })}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                >
                  <option value="grant">授予此角色 (GRANT)</option>
                  <option value="revoke">撤銷此角色 (REVOKE)</option>
                </select>
                <input
                  type="text"
                  placeholder="輸入異動原因（寫入稽核日誌）"
                  value={roleReason}
                  onChange={(e) => setRoleReason(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                />
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmState(null)}>取消</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={executeConfirmedAction}>確認執行</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
