import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  adminApi,
  AdminQuestionExplanationListItem,
  PaginationMeta,
} from '../../services/api';

export const AdminExplanationGovernanceCard: React.FC = () => {
  const [items, setItems] = useState<AdminQuestionExplanationListItem[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    verifiedCount: number;
    needsReviewCount: number;
    draftCount: number;
  }>({ total: 605, verifiedCount: 590, needsReviewCount: 15, draftCount: 0 });
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT'>('ALL');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | '01' | '02' | '03' | '04'>('ALL');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editExamPoint, setEditExamPoint] = useState('');
  const [editCorrectAnalysis, setEditCorrectAnalysis] = useState('');
  const [editPracticalApp, setEditPracticalApp] = useState('');
  const [editMemoryTip, setEditMemoryTip] = useState('');
  const [editReviewReason, setEditReviewReason] = useState('');
  const [editStatus, setEditStatus] = useState<'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT'>('VERIFIED');
  const [saving, setSaving] = useState(false);

  const loadExplanations = useCallback(
    async (page = 1) => {
      setLoading(true);
      setErrMsg(null);
      try {
        const res = await adminApi.listQuestionExplanations({
          status: statusFilter,
          section: sectionFilter,
          search: search.trim() || undefined,
          page,
          limit: 8,
        });
        if (res.success && res.data) {
          setItems(res.data.items);
          setSummary(res.data.summary);
          setPagination(res.data.pagination);
        } else {
          setErrMsg(res.error?.message || '無法讀取 605 題深度解析治理清單');
        }
      } catch (err) {
        setErrMsg(err instanceof Error ? err.message : '載入解析列表失敗');
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, sectionFilter, search]
  );

  useEffect(() => {
    void loadExplanations(1);
  }, [loadExplanations]);

  const startEdit = (item: AdminQuestionExplanationListItem) => {
    setEditingKey(item.questionId);
    setEditExamPoint(item.explanation.examPoint);
    setEditCorrectAnalysis(item.explanation.correctAnalysis);
    setEditPracticalApp(item.explanation.practicalApplication);
    setEditMemoryTip(item.explanation.memoryTip);
    setEditReviewReason(item.explanation.reviewReason || '');
    setEditStatus(item.explanation.status);
  };

  const handleSave = async () => {
    if (!editingKey) return;
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const res = await adminApi.updateQuestionExplanation(editingKey, {
        examPoint: editExamPoint,
        correctAnalysis: editCorrectAnalysis,
        practicalApplication: editPracticalApp,
        memoryTip: editMemoryTip,
        status: editStatus,
        reviewReason: editReviewReason.trim() || null,
      });
      if (res.success && res.data) {
        setMsg(`已更新 ${editingKey}（狀態：${res.data.status}，版本 v${res.data.version}，已寫入 AuditLog）`);
        setEditingKey(null);
        await loadExplanations(pagination.page);
      } else {
        setErrMsg(res.error?.message || '儲存失敗');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickVerify = async (questionKey: string, nextStatus: 'VERIFIED' | 'NEEDS_REVIEW') => {
    setMsg(null);
    setErrMsg(null);
    const res = await adminApi.updateQuestionExplanation(questionKey, {
      status: nextStatus,
      ...(nextStatus === 'VERIFIED' ? { reviewReason: null } : {}),
    });
    if (res.success && res.data) {
      setMsg(`${questionKey} 已切換為 ${res.data.status}（v${res.data.version}）`);
      await loadExplanations(pagination.page);
    } else {
      setErrMsg(res.error?.message || '更新審核狀態失敗');
    }
  };

  const handleRegenerateDraft = async (questionKey: string) => {
    setMsg(null);
    setErrMsg(null);
    const res = await adminApi.regenerateExplanationDraft(questionKey);
    if (res.success && res.data) {
      setMsg(
        `${questionKey} 已重新產生草稿（狀態：${res.data.status} · 來源：${res.data.source} · v${res.data.version}），待人工複核確認。`
      );
      await loadExplanations(pagination.page);
    } else {
      setErrMsg(res.error?.message || '產生草稿失敗');
    }
  };

  return (
    <div className="card" style={{ padding: '24px', marginBottom: '24px', backgroundColor: '#FFFFFF' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', color: '#26343D' }}>
            <Sparkles size={18} color="#BDA77E" />
            <span>605 題深度教學解析審核與 AI 草稿治理系統</span>
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748B' }}>
            管理每題考點、正解原理、干擾項分析、解析版本、來源與 VERIFIED / NEEDS_REVIEW / DRAFT 驗證流程（嚴格記錄 AuditLog）。
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '12px', fontWeight: 700 }}>
          <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#F2F7F4', color: '#3D6B58' }}>
            已驗證：{summary.verifiedCount}
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#FFFBEB', color: '#92400E' }}>
            NEEDS REVIEW：{summary.needsReviewCount}
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#EEF2F6', color: '#26343D' }}>
            草稿未審：{summary.draftCount}
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadExplanations(pagination.page)}>
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void loadExplanations(1);
          }}
          placeholder="搜尋題號 (如 141)、ID 或觀念關鍵字..."
          style={{ flex: '1 1 200px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
        >
          <option value="ALL">全部審核狀態 ({summary.total})</option>
          <option value="NEEDS_REVIEW">NEEDS REVIEW 待複核 ({summary.needsReviewCount})</option>
          <option value="VERIFIED">VERIFIED 已驗證 ({summary.verifiedCount})</option>
          <option value="DRAFT">DRAFT 草稿待審 ({summary.draftCount})</option>
        </select>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as typeof sectionFilter)}
          style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
        >
          <option value="ALL">全部工作項目 (01–04)</option>
          <option value="01">01 作業準備</option>
          <option value="02">02 應用軟體安裝及使用</option>
          <option value="03">03 系統軟體安裝及使用</option>
          <option value="04">04 資訊及安全</option>
        </select>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadExplanations(1)}>
          篩選
        </button>
      </div>

      {msg && (
        <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#F2F7F4', border: '1px solid #B7D4C5', color: '#1E293B', fontSize: '12px', marginBottom: '12px' }}>
          {msg}
        </div>
      )}
      {errMsg && (
        <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '12px', marginBottom: '12px' }}>
          {errMsg}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>載入 605 題深度解析資料中...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {items.map((item) => {
            const isEditing = editingKey === item.questionId;
            return (
              <div key={item.questionId} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '12px', color: '#26343D' }}>
                      {item.questionId} (#{item.officialNumber})
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor:
                          item.explanation.status === 'VERIFIED'
                            ? '#DCFCE7'
                            : item.explanation.status === 'NEEDS_REVIEW'
                              ? '#FEF3C7'
                              : '#E2E8F0',
                        color:
                          item.explanation.status === 'VERIFIED'
                            ? '#166534'
                            : item.explanation.status === 'NEEDS_REVIEW'
                              ? '#92400E'
                              : '#334155',
                      }}
                    >
                      {item.explanation.status}
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748B' }}>
                      來源：{item.explanation.source} · v{item.explanation.version} · 正解：({item.correctAnswer})
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(item)}>
                      <Edit3 size={12} /> 編輯解析
                    </button>
                    {item.explanation.status !== 'VERIFIED' ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#166534', borderColor: '#86EFAC' }}
                        onClick={() => void handleQuickVerify(item.questionId, 'VERIFIED')}
                      >
                        <CheckCircle2 size={12} /> 標記已驗證
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: '#92400E', borderColor: '#FDE68A' }}
                        onClick={() => void handleQuickVerify(item.questionId, 'NEEDS_REVIEW')}
                      >
                        <AlertTriangle size={12} /> 標記待複核
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void handleRegenerateDraft(item.questionId)}
                    >
                      <RotateCcw size={12} /> 重產草稿
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '6px' }}>
                  {item.question}
                </div>

                {item.explanation.reviewReason && !isEditing && (
                  <div style={{ padding: '6px 10px', borderRadius: '6px', backgroundColor: '#FFFBEB', fontSize: '12px', color: '#92400E', marginBottom: '6px' }}>
                    <strong>複核備註：</strong>{item.explanation.reviewReason}
                  </div>
                )}

                {isEditing ? (
                  <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', display: 'grid', gap: '8px', marginTop: '8px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700 }}>
                      本題考點：
                      <textarea rows={2} value={editExamPoint} onChange={(e) => setEditExamPoint(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                    </label>
                    <label style={{ fontSize: '12px', fontWeight: 700 }}>
                      正確答案解析：
                      <textarea rows={3} value={editCorrectAnalysis} onChange={(e) => setEditCorrectAnalysis(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                    </label>
                    <label style={{ fontSize: '12px', fontWeight: 700 }}>
                      實際應用情境：
                      <textarea rows={2} value={editPracticalApp} onChange={(e) => setEditPracticalApp(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                    </label>
                    <label style={{ fontSize: '12px', fontWeight: 700 }}>
                      記憶重點：
                      <textarea rows={2} value={editMemoryTip} onChange={(e) => setEditMemoryTip(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                    </label>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700 }}>
                        審核狀態：
                        <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as typeof editStatus)} style={{ marginLeft: '6px', padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1' }}>
                          <option value="VERIFIED">VERIFIED</option>
                          <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
                          <option value="DRAFT">DRAFT</option>
                        </select>
                      </label>
                      <input
                        type="text"
                        value={editReviewReason}
                        onChange={(e) => setEditReviewReason(e.target.value)}
                        placeholder="若標記待審核／草稿請填寫原因..."
                        style={{ flex: 1, minWidth: '220px', padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingKey(null)} disabled={saving}>取消</button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleSave()} disabled={saving}>
                        {saving ? '儲存中...' : '儲存並遞增版本'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.6 }}>
                    <div><strong>考點：</strong>{item.explanation.examPoint}</div>
                    <div><strong>正解解析：</strong>{item.explanation.correctAnalysis}</div>
                  </div>
                )}
              </div>
            );
          })}

          {pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '8px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => void loadExplanations(pagination.page - 1)}
              >
                上一頁
              </button>
              <span style={{ fontSize: '12px', fontWeight: 700, alignSelf: 'center' }}>
                第 {pagination.page} / {pagination.totalPages} 頁（共 {pagination.total} 題）
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => void loadExplanations(pagination.page + 1)}
              >
                下一頁
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
