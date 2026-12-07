import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  FolderArchive,
  StickyNote,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { PRACTICAL_GROUP_METAS } from '../../data/ctkResourceCatalog';
import {
  getCanonicalGroupMeta,
  getChecklistItemsForTask,
} from '../../data/practicalChecklistCatalog';
import { resolveResourceUrl, resourceApi, ResourceCatalogResponse } from '../../services/api';
import {
  listGuestChecklistItems,
  saveGuestChecklistItem,
} from '../../utils/resourceLearningIdb';
import { GuestResourceMergeBanner } from '../../components/resources/GuestResourceMergeBanner';
import { PracticalTimerWidget } from '../../components/resources/PracticalTimerWidget';

interface PracticalChecklistPageProps {
  taskNumber: number;
  onOpenTeacherApply?: () => void;
}

interface LocalCheckItemState {
  isChecked: boolean;
  note: string;
  updatedAt?: string;
}

export const PracticalChecklistPage: React.FC<PracticalChecklistPageProps> = ({
  taskNumber,
  onOpenTeacherApply,
}) => {
  const safeTask = taskNumber >= 1 && taskNumber <= 5 ? taskNumber : 1;
  const { user, isDemoMode, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && !isDemoMode);
  const { navigate } = useNavigation();

  const groupMeta = getCanonicalGroupMeta(safeTask);
  const checklistDefs = useMemo(() => getChecklistItemsForTask(safeTask), [safeTask]);

  const [itemStates, setItemStates] = useState<Record<string, LocalCheckItemState>>({});
  const [onlyIncomplete, setOnlyIncomplete] = useState<boolean>(false);
  const [onlyCoreFatal, setOnlyCoreFatal] = useState<boolean>(false);
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>('載入檢核進度中...');
  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    resourceApi
      .getCatalog()
      .then((res) => {
        if (active && res.success && res.data) {
          setCatalog(res.data);
        }
      })
      .catch(() => {
        // ignore offline fallback
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrateTaskChecklist() {
      try {
        const nextMap: Record<string, LocalCheckItemState> = {};
        if (isAuthenticated) {
          const stateRes = await resourceApi.getState();
          for (const rec of stateRes.data?.checklists || []) {
            if (rec.taskNumber !== safeTask) continue;
            nextMap[rec.itemKey] = {
              isChecked: rec.isChecked,
              note: rec.note || '',
              updatedAt: rec.updatedAt,
            };
          }
          if (active) setSyncStatus('已連結 PostgreSQL 雲端同步');
        } else {
          const rows = await listGuestChecklistItems(safeTask);
          for (const rec of rows) {
            nextMap[rec.itemKey] = {
              isChecked: rec.isChecked,
              note: rec.note || '',
              updatedAt: rec.updatedAt,
            };
          }
          if (active) setSyncStatus('訪客本機 IndexedDB 儲存模式');
        }
        if (active) setItemStates(nextMap);
      } catch {
        if (active) setSyncStatus('暫時離線檢視模式');
      }
    }
    void hydrateTaskChecklist();
    return () => {
      active = false;
    };
  }, [safeTask, isAuthenticated, reloadTick]);

  const persistChecklistItem = async (
    itemKey: string,
    nextChecked: boolean,
    nextNote: string
  ) => {
    const nowIso = new Date().toISOString();
    setItemStates((prev) => ({
      ...prev,
      [itemKey]: {
        isChecked: nextChecked,
        note: nextNote,
        updatedAt: nowIso,
      },
    }));
    setSyncStatus(isAuthenticated ? '儲存至雲端帳號中...' : '儲存至本機 IndexedDB...');

    try {
      if (isAuthenticated) {
        const res = await resourceApi.saveChecklistItem({
          taskNumber: safeTask,
          itemKey,
          isChecked: nextChecked,
          note: nextNote || null,
        });
        if (!res.success || !res.data) {
          throw new Error(res.error?.message || '儲存失敗');
        }
        const saved = res.data;
        setItemStates((prev) => ({
          ...prev,
          [itemKey]: {
            isChecked: saved.isChecked,
            note: saved.note || '',
            updatedAt: saved.updatedAt,
          },
        }));
        setSyncStatus('已同步至雲端帳號');
      } else {
        const saved = await saveGuestChecklistItem({
          taskNumber: safeTask,
          itemKey,
          isChecked: nextChecked,
          note: nextNote || null,
        });
        setItemStates((prev) => ({
          ...prev,
          [itemKey]: {
            isChecked: saved.isChecked,
            note: saved.note || '',
            updatedAt: saved.updatedAt,
          },
        }));
        setSyncStatus('已存至本機 IndexedDB（僅限本裝置）');
      }
    } catch {
      setSyncStatus('儲存失敗，請檢查連線或重試');
    }
  };

  const completedCount = useMemo(
    () => checklistDefs.filter((def) => itemStates[def.itemKey]?.isChecked).length,
    [checklistDefs, itemStates]
  );

  const completionPct = useMemo(
    () => (checklistDefs.length > 0 ? Math.round((completedCount / checklistDefs.length) * 100) : 0),
    [completedCount, checklistDefs.length]
  );

  const lastUpdatedAt = useMemo(() => {
    let latestMs = 0;
    for (const st of Object.values(itemStates)) {
      if (!st.updatedAt) continue;
      const ms = Date.parse(st.updatedAt);
      if (!Number.isNaN(ms) && ms > latestMs) latestMs = ms;
    }
    return latestMs > 0 ? new Date(latestMs).toLocaleString('zh-TW') : '尚未更新紀錄';
  }, [itemStates]);

  const filteredItems = useMemo(() => {
    return checklistDefs.filter((item) => {
      if (onlyIncomplete && itemStates[item.itemKey]?.isChecked) return false;
      if (onlyCoreFatal && item.priority === 'MUST') return false;
      return true;
    });
  }, [checklistDefs, itemStates, onlyIncomplete, onlyCoreFatal]);

  const starterZip = (catalog?.starterDownloads || []).find(
    (d) => d.taskNumber === safeTask && d.fileName.endsWith('.zip')
  );

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '90px', paddingBottom: '64px' }}>
        <div className="container">
          {/* Top Breadcrumb & Cross-Group Switcher */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px', color: '#526B7B' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate(`#resources/practical/${safeTask}`)}
              >
                <ArrowLeft size={14} />
                <span>返回 {groupMeta.groupLabel} 互動教學</span>
              </button>
              <span>/</span>
              <strong style={{ color: '#26343D' }}>
                {groupMeta.groupLabel} 獨立考前檢核清單頁
              </strong>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {PRACTICAL_GROUP_METAS.map((g) => (
                <button
                  key={g.taskNumber}
                  type="button"
                  className={`btn btn-sm ${g.taskNumber === safeTask ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => navigate(`#resources/practical/${g.taskNumber}/checklist`)}
                >
                  {g.groupLabel}檢核
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <GuestResourceMergeBanner
              isAuthenticated={isAuthenticated}
              onRequireLogin={() => openAuth('login')}
              onMerged={() => setReloadTick((t) => t + 1)}
            />
          </div>

          {/* Checklist Summary Dashboard */}
          <section
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              borderRadius: '18px',
              padding: '22px 26px',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#3D6B58', marginBottom: '4px' }}>
                  STANDALONE PRACTICAL CHECKLIST · {groupMeta.taskCode}
                </div>
                <h1 style={{ fontSize: 'clamp(22px, 2.6vw, 28px)', fontWeight: 800, color: '#26343D' }}>
                  {groupMeta.groupLabel}：{groupMeta.title} — 考前實作獨立檢核清單
                </h1>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate(`#resources/practical/${safeTask}`)}
                >
                  <BookOpen size={14} />
                  <span style={{ marginLeft: '5px' }}>對照互動步驟教學</span>
                </button>
                {starterZip && isAuthenticated ? (
                  <a
                    href={resolveResourceUrl(starterZip.downloadUrl)}
                    download={starterZip.fileName}
                    className="btn btn-primary btn-sm"
                  >
                    <Download size={14} />
                    <span style={{ marginLeft: '5px' }}>下載完整題組 ZIP</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => navigate(`#resources/practical/${safeTask}`)}
                  >
                    <FolderArchive size={14} />
                    <span style={{ marginLeft: '5px' }}>檢視素材下載頁</span>
                  </button>
                )}
              </div>
            </div>

            <div className="ctk-card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '14px' }}>
              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#F5F2EA', border: '1px solid #D9D2C4' }}>
                <div style={{ fontSize: '12px', color: '#526B7B', fontWeight: 700 }}>已完成項目／總項目</div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: '#26343D', marginTop: '2px' }}>
                  {completedCount} / {checklistDefs.length} 項（{completionPct}%）
                </div>
                <div style={{ fontSize: '11px', color: '#475569', marginTop: '4px' }}>
                  尚未完成：{checklistDefs.length - completedCount} 項 · 含個人備註：
                  {checklistDefs.filter((d) => Boolean(itemStates[d.itemKey]?.note?.trim())).length} 項
                </div>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '12px', color: '#526B7B', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={13} /> 最後更新時間
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D', marginTop: '6px' }}>
                  {lastUpdatedAt}
                </div>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#F9FAFB', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '12px', color: '#526B7B', fontWeight: 700 }}>同步儲存引擎</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#3D6B58', marginTop: '6px' }}>
                  {syncStatus}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: '#FFFDF6',
                border: '1px solid #F3E3B8',
                fontSize: '12px',
                color: '#78350F',
                marginBottom: '12px',
              }}
            >
              考前檢核總結說明：此清單為自主實作盤點輔助，即使全數勾選完成仍<strong>不保證考場零扣分</strong>；請務必搭配「標準答案即時預覽」逐一人工驗證瀏覽器畫面、相對路徑與功能互動。
            </div>

            {/* Filter Strip */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '12px', borderTop: '1px solid var(--border-default)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#526B7B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Filter size={14} /> 檢視篩選：
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${onlyIncomplete ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setOnlyIncomplete((v) => !v)}
                >
                  只顯示未完成項目 ({checklistDefs.length - completedCount})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${onlyCoreFatal ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setOnlyCoreFatal((v) => !v)}
                >
                  只看高風險扣分規準
                </button>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate(`#student/practical/sandbox?task=${safeTask}`)}
              >
                前往沙盒自動評測頁面
              </button>
            </div>
          </section>

          {/* Practice & Exam Simulation Timer */}
          <PracticalTimerWidget groupLabel={groupMeta.groupLabel} taskCode={groupMeta.taskCode} />

          {/* Checklist Items List */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredItems.map((item, idx) => {
              const st = itemStates[item.itemKey] || { isChecked: false, note: '' };
              const isEditing = editingNoteKey === item.itemKey;

              return (
                <div
                  key={item.itemKey}
                  style={{
                    backgroundColor: st.isChecked ? '#F2F7F4' : '#FFFFFF',
                    border: st.isChecked ? '1px solid #B7D4C5' : '1px solid var(--border-default)',
                    borderRadius: '14px',
                    padding: '14px 18px',
                    transition: 'background-color 150ms ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <input
                      id={`chk-${item.itemKey}`}
                      type="checkbox"
                      checked={st.isChecked}
                      onChange={(e) => void persistChecklistItem(item.itemKey, e.target.checked, st.note)}
                      style={{
                        width: '20px',
                        height: '20px',
                        marginTop: '3px',
                        accentColor: '#3D6B58',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <label
                          htmlFor={`chk-${item.itemKey}`}
                          style={{
                            fontSize: '15px',
                            fontWeight: 700,
                            color: st.isChecked ? '#3D6B58' : '#26343D',
                            textDecoration: st.isChecked ? 'line-through' : 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {idx + 1}. {item.title}
                        </label>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor:
                                item.priority === 'FATAL'
                                  ? '#FEE2E2'
                                  : item.priority === 'CRITICAL'
                                    ? '#FEF3C7'
                                    : '#EEF2F6',
                              color:
                                item.priority === 'FATAL'
                                  ? '#991B1B'
                                  : item.priority === 'CRITICAL'
                                    ? '#92400E'
                                    : '#26343D',
                            }}
                          >
                            {item.priority === 'FATAL' ? '致命零分風險' : item.priority === 'CRITICAL' ? '重大扣分點' : '官方必檢點'}
                          </span>
                          <button
                            type="button"
                            className={`btn btn-sm ${isEditing || st.note ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => setEditingNoteKey(isEditing ? null : item.itemKey)}
                          >
                            <StickyNote size={12} />
                            <span style={{ marginLeft: '4px' }}>備註</span>
                          </button>
                        </div>
                      </div>

                      <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, marginBottom: '4px' }}>
                        {item.detail}
                      </p>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        規範出處：{item.sourceRef}
                        {st.updatedAt ? ` · 上次變更：${new Date(st.updatedAt).toLocaleString('zh-TW')}` : ''}
                      </div>

                      {st.note && !isEditing && (
                        <div style={{ marginTop: '8px', padding: '7px 10px', borderRadius: '8px', backgroundColor: '#FBF7EE', border: '1px solid #E5D6B8', fontSize: '12px', color: '#26343D' }}>
                          <strong>個人備註：</strong>{st.note}
                        </div>
                      )}

                      {isEditing && (
                        <div style={{ marginTop: '8px' }}>
                          <textarea
                            rows={2}
                            value={st.note}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItemStates((prev) => ({
                                ...prev,
                                [item.itemKey]: { ...st, note: val },
                              }));
                            }}
                            onBlur={(e) => void persistChecklistItem(item.itemKey, st.isChecked, e.target.value)}
                            placeholder="寫下自檢備註或需要補修改的檔案位置（離開欄位即自動保存）..."
                            style={{
                              width: '100%',
                              padding: '7px 10px',
                              borderRadius: '8px',
                              border: '1px solid #CBD5E1',
                              fontSize: '12px',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredItems.length === 0 && (
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid var(--border-default)', padding: '28px', textAlign: 'center' }}>
                <CheckCircle2 size={28} color="#3D6B58" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#26343D' }}>
                  目前篩選條件下沒有未完成項目！
                </div>
                <div style={{ fontSize: '13px', color: '#64748B', marginTop: '4px' }}>
                  可取消「只顯示未完成項目」篩選，或直接前往下一題組檢核清單。
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
};
