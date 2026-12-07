import React, { useEffect, useState } from 'react';
import { CloudUpload, HardDrive, Info, X } from 'lucide-react';
import {
  clearAllGuestState,
  exportAllGuestState,
} from '../../utils/resourceLearningIdb';
import { resourceApi } from '../../services/api';

interface GuestResourceMergeBannerProps {
  isAuthenticated: boolean;
  onRequireLogin?: () => void;
  onMerged?: () => void;
}

export const GuestResourceMergeBanner: React.FC<GuestResourceMergeBannerProps> = ({
  isAuthenticated,
  onRequireLogin,
  onMerged,
}) => {
  const [guestCounts, setGuestCounts] = useState<{ annotations: number; checklists: number }>({
    annotations: 0,
    checklists: 0,
  });
  const [merging, setMerging] = useState(false);
  const [mergeFeedback, setMergeFeedback] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const state = await exportAllGuestState();
      if (!active) return;
      setGuestCounts({
        annotations: state.annotations.length,
        checklists: state.checklists.length,
      });
    })();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const totalGuestItems = guestCounts.annotations + guestCounts.checklists;

  if (dismissed) return null;

  // 1. 已登入且發現本機仍有訪客學習紀錄 → 顯示一鍵非覆蓋式合併提示
  if (isAuthenticated && totalGuestItems > 0) {
    const handleMerge = async () => {
      setMerging(true);
      setMergeFeedback(null);
      try {
        const guest = await exportAllGuestState();
        const res = await resourceApi.mergeGuestState({
          annotations: guest.annotations.map((a) => ({
            assetKey: a.assetKey,
            pageNumber: a.pageNumber,
            annotationsJson: a.annotationsJson,
            personalNote: a.personalNote,
            readingPage: a.readingPage,
            bookmarked: a.bookmarked,
          })),
          checklists: guest.checklists.map((c) => ({
            taskNumber: c.taskNumber,
            itemKey: c.itemKey,
            isChecked: c.isChecked,
            note: c.note,
          })),
        });
        if (!res.success || !res.data) {
          throw new Error(res.error?.message || '合併訪客紀錄失敗，請稍後再試');
        }
        await clearAllGuestState();
        setGuestCounts({ annotations: 0, checklists: 0 });
        setMergeFeedback(
          `已合併訪客紀錄：新增 ${res.data.mergedAnnotations} 筆教材標註、${res.data.mergedChecklists} 項檢核進度；既有雲端紀錄已完整保留（略過 ${
            res.data.skippedExistingAnnotations + res.data.skippedExistingChecklists
          } 筆）。`
        );
        onMerged?.();
      } catch (err) {
        setMergeFeedback(err instanceof Error ? err.message : '合併訪客紀錄失敗，請稍後再試');
      } finally {
        setMerging(false);
      }
    };

    return (
      <div
        role="status"
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          border: '1px solid #C8D9D0',
          backgroundColor: '#F2F7F4',
          color: '#1E293B',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 280px' }}>
          <CloudUpload size={18} color="#3D6B58" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '13px', lineHeight: 1.55 }}>
            <strong>偵測到本機尚有 {totalGuestItems} 筆訪客學習紀錄</strong>（PDF 標註/筆記{' '}
            {guestCounts.annotations} 筆、術科檢核 {guestCounts.checklists} 項）。可安全補齊至帳號，
            <strong>不會覆蓋雲端既有紀錄</strong>。
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleMerge}
            disabled={merging}
          >
            {merging ? '合併中...' : '合併訪客紀錄至帳號'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDismissed(true)}
            aria-label="稍後決定"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  if (mergeFeedback) {
    return (
      <div
        role="status"
        style={{
          padding: '10px 14px',
          borderRadius: '10px',
          border: '1px solid #CBD5E1',
          backgroundColor: '#FFFFFF',
          fontSize: '13px',
          color: '#1E293B',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <span>{mergeFeedback}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setMergeFeedback(null)}
          aria-label="關閉訊息"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  // 2. 未登入訪客模式明確提示
  if (!isAuthenticated) {
    return (
      <div
        role="note"
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          border: '1px solid #E5D6B8',
          backgroundColor: '#FBF7EE',
          color: '#334155',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 280px' }}>
          <HardDrive size={18} color="#9A783F" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '13px', lineHeight: 1.55 }}>
            <strong>訪客本機暫存模式（IndexedDB）</strong>：目前檢核勾選、步驟書籤與筆記僅儲存於
            <strong>本裝置瀏覽器</strong>，清除瀏覽資料或更換裝置將不會同步。登入帳號後可同步至雲端並合併本機紀錄。
          </div>
        </div>
        {onRequireLogin && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onRequireLogin}
            style={{ backgroundColor: '#FFFFFF' }}
          >
            <Info size={14} />
            <span style={{ marginLeft: '4px' }}>登入帳號開啟雲端同步</span>
          </button>
        )}
      </div>
    );
  }

  return null;
};
