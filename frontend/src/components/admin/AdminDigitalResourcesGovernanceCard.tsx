import React, { useCallback, useEffect, useState } from 'react';
import { FolderPlus, Headphones, Layers, Power, RefreshCw } from 'lucide-react';
import {
  AdminManagedResourceItem,
  ResourceAudioPairingItem,
  resourceApi,
} from '../../services/api';

export const AdminDigitalResourcesGovernanceCard: React.FC = () => {
  const [items, setItems] = useState<AdminManagedResourceItem[]>([]);
  const [pairings, setPairings] = useState<ResourceAudioPairingItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [resourceKey, setResourceKey] = useState('');
  const [domain, setDomain] = useState<'THEORY' | 'PRACTICAL'>('THEORY');
  const [subjectCode, setSubjectCode] = useState('173003');
  const [taskNumber, setTaskNumber] = useState<string>('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<
    | 'OFFICIAL_PDF'
    | 'HANDOUT_PDF'
    | 'THEORY_AUDIO'
    | 'PRACTICAL_AUDIO'
    | 'STARTER_ZIP'
    | 'GUIDE_IMAGE'
    | 'CHECKLIST_ITEM'
  >('HANDOUT_PDF');
  const [fileName, setFileName] = useState('');
  const [versionTag, setVersionTag] = useState('V1');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    try {
      const [itemsRes, catRes] = await Promise.all([
        resourceApi.listAdminResources(),
        resourceApi.getCatalog(),
      ]);
      if (itemsRes.success && itemsRes.data) {
        setItems(itemsRes.data);
      } else {
        setErrMsg(itemsRes.error?.message || '無法載入管理員數位教材治理清單');
      }
      if (catRes.success && catRes.data) {
        setPairings(catRes.data.audioPairings);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : '載入數位教材管理資料失敗');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    const res = await resourceApi.createAdminResource({
      resourceKey: resourceKey.trim(),
      domain,
      subjectCode: subjectCode.trim() || null,
      taskNumber: taskNumber ? Number(taskNumber) : null,
      title: title.trim(),
      category,
      fileName: fileName.trim(),
      versionTag: versionTag.trim() || null,
      notes: notes.trim() || null,
      isActive: true,
    });
    if (res.success && res.data) {
      setStatusMsg(`已新增數位教材治理項目：${res.data.title}`);
      setResourceKey('');
      setTitle('');
      setFileName('');
      setNotes('');
      setShowAddForm(false);
      await loadData();
    } else {
      setErrMsg(res.error?.message || '建立失敗，請確認欄位格式與管理員權限');
    }
  };

  const handleToggleActive = async (item: AdminManagedResourceItem) => {
    setStatusMsg(null);
    const res = await resourceApi.updateAdminResource(item.id, {
      isActive: !item.isActive,
    });
    if (res.success && res.data) {
      setStatusMsg(`已將「${item.title}」更新為 ${res.data.isActive ? '啟用公開' : '停用下架'}`);
      await loadData();
    } else {
      setErrMsg(res.error?.message || '更新資源狀態失敗');
    }
  };

  const handleReviewPairing = async (
    pairingKey: string,
    status: 'CONFIRMED' | 'PROBABLE' | 'UNMATCHED' | 'MANUAL_REVIEW'
  ) => {
    setStatusMsg(null);
    const res = await resourceApi.reviewPairing(pairingKey, {
      status,
      reviewNote: `Admin Console 更新配對狀態為 ${status}`,
    });
    if (res.success) {
      setStatusMsg(`已更新音檔配對 ${pairingKey} 為 ${status}`);
      await loadData();
    } else {
      setErrMsg(res.error?.message || '配對審核更新失敗');
    }
  };

  return (
    <div className="card" style={{ padding: '20px', backgroundColor: '#FFFFFF' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', color: '#26343D' }}>
            <Layers size={18} color="#BDA77E" />
            <span>數位教材治理（PDF／音檔配對／題組素材／版本切換）</span>
          </h3>
          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
            嚴格驗證 ADMIN RBAC 權限，所有異動皆寫入 AuditLog 不可竄改稽核軌跡。
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadData()}>
            <RefreshCw size={13} /> 重新整理
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <FolderPlus size={13} />
            <span style={{ marginLeft: '5px' }}>{showAddForm ? '收合新增表單' : '新增納管教材'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#F2F7F4', border: '1px solid #B7D4C5', color: '#1E293B', fontSize: '12px', marginBottom: '12px' }}>
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '12px', marginBottom: '12px' }}>
          {errMsg}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          style={{
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: '#FAF8F2',
            border: '1px solid #D9D2C4',
            marginBottom: '16px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '10px',
          }}
        >
          <input
            required
            placeholder="資源代碼 (例: handout-task1-v2)"
            value={resourceKey}
            onChange={(e) => setResourceKey(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <input
            required
            placeholder="教材顯示標題"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value as 'THEORY' | 'PRACTICAL')}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          >
            <option value="THEORY">學科領域 (THEORY)</option>
            <option value="PRACTICAL">術科領域 (PRACTICAL)</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          >
            <option value="OFFICIAL_PDF">官方 PDF</option>
            <option value="HANDOUT_PDF">教師講義 PDF</option>
            <option value="THEORY_AUDIO">學科 MP3 音檔</option>
            <option value="PRACTICAL_AUDIO">術科實作音檔</option>
            <option value="STARTER_ZIP">題組素材 ZIP</option>
            <option value="GUIDE_IMAGE">版型指引圖</option>
          </select>
          <input
            required
            placeholder="檔案名稱 (例: sample-material.pdf)"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <input
            placeholder="科目代碼 (SUBJECT-01 / SUBJECT-02)"
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <input
            type="number"
            min={1}
            max={5}
            placeholder="術科題組 (1~5，可留空)"
            value={taskNumber}
            onChange={(e) => setTaskNumber(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <input
            placeholder="版本標記 (例: A17 / V1)"
            value={versionTag}
            onChange={(e) => setVersionTag(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }}
          />
          <input
            placeholder="補充管理備註"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', gridColumn: '1 / -1' }}
          />
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm">
              儲存並建立資源項目
            </button>
          </div>
        </form>
      )}

      {/* Managed Resources Table */}
      <div style={{ marginBottom: '18px' }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>
          資料庫納管教材項目（共 {items.length} 筆）
        </div>
        {loading ? (
          <div style={{ fontSize: '12px', color: '#64748B' }}>載入中...</div>
        ) : items.length === 0 ? (
          <div style={{ fontSize: '12px', color: '#64748B', padding: '10px 12px', backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
            尚未額外建立資料庫動態納管教材；目前系統預設直接讀取實證驗證後之 Catalog 清單，可按右上角「新增納管教材」進行發布或版本控管。
          </div>
        ) : (
          <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                  <th style={{ padding: '8px 10px' }}>代碼 / 領域</th>
                  <th style={{ padding: '8px 10px' }}>標題 / 檔名</th>
                  <th style={{ padding: '8px 10px' }}>版本</th>
                  <th style={{ padding: '8px 10px' }}>狀態</th>
                  <th style={{ padding: '8px 10px' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '8px 10px', fontFamily: 'monospace' }}>
                      {item.resourceKey} ({item.domain})
                    </td>
                    <td style={{ padding: '8px 10px' }}>
                      <strong>{item.title}</strong>
                      <div style={{ color: '#64748B' }}>{item.fileName}</div>
                    </td>
                    <td style={{ padding: '8px 10px' }}>{item.versionTag || '--'}</td>
                    <td style={{ padding: '8px 10px' }}>
                      <span style={{ fontWeight: 700, color: item.isActive ? '#3D6B58' : '#991B1B' }}>
                        {item.isActive ? '啟用中' : '已停用'}
                      </span>
                    </td>
                    <td style={{ padding: '8px 10px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => void handleToggleActive(item)}
                      >
                        <Power size={12} />
                        <span style={{ marginLeft: '4px' }}>{item.isActive ? '停用' : '啟用'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audio Pairing Verification Status Table */}
      <div>
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Headphones size={14} color="#526B7B" />
          <span>PDF 與音檔配對審核管理（{pairings.length} 組）</span>
        </div>
        <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '8px 10px' }}>代碼 / 科目</th>
                <th style={{ padding: '8px 10px' }}>PDF / MP3 檔名</th>
                <th style={{ padding: '8px 10px' }}>配對狀態</th>
                <th style={{ padding: '8px 10px' }}>核對動作</th>
              </tr>
            </thead>
            <tbody>
              {pairings.map((p) => (
                <tr key={p.pairingKey} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '8px 10px' }}>
                    <strong>{p.pairingKey}</strong> · {p.subjectTitle}
                  </td>
                  <td style={{ padding: '8px 10px', fontFamily: 'monospace' }}>
                    {p.pdfFile || '無 PDF'} / {p.audioFile || '官方尚未匯入'}
                  </td>
                  <td style={{ padding: '8px 10px', fontWeight: 700 }}>{p.status}</td>
                  <td style={{ padding: '8px 10px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void handleReviewPairing(p.pairingKey, 'CONFIRMED')}
                    >
                      標為 CONFIRMED
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void handleReviewPairing(p.pairingKey, 'UNMATCHED')}
                    >
                      標為 UNMATCHED
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
