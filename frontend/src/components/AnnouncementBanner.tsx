import React, { useEffect, useState } from 'react';
import { Megaphone, Pin, X } from 'lucide-react';
import { announcementsApi, AnnouncementItem } from '../services/api';

interface AnnouncementBannerProps {
  audience?: 'ALL' | 'STUDENT' | 'TEACHER';
}

const CATEGORY_LABELS: Record<string, string> = {
  GENERAL: '平台公告',
  EXAM_NEWS: '檢定快訊',
  MAINTENANCE: '系統通知',
};

export const AnnouncementBanner: React.FC<AnnouncementBannerProps> = ({ audience = 'ALL' }) => {
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    announcementsApi
      .list({ limit: 5 })
      .then((res) => {
        if (!active || !res.success || !res.data?.announcements) return;
        const visible = res.data.announcements.filter((item) => {
          if (item.status !== 'PUBLISHED') return false;
          if (audience === 'ALL') return item.targetRole === 'ALL';
          return item.targetRole === 'ALL' || item.targetRole === audience;
        });
        setItems(visible.slice(0, 3));
      })
      .catch(() => {
        // Silent graceful degradation when offline or API unavailable
      });

    return () => {
      active = false;
    };
  }, [audience]);

  const activeItems = items.filter((item) => !dismissedIds.has(item.id));
  if (activeItems.length === 0) return null;

  return (
    <section
      aria-label="平台最新公告"
      style={{
        backgroundColor: '#F5F2EA',
        borderBottom: '1px solid #D9D2C4',
        padding: '12px 0',
      }}
    >
      <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {activeItems.map((item) => (
          <div
            key={item.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '12px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #D9E2EA',
              borderLeft: '4px solid #BDA77E',
              borderRadius: '8px',
              padding: '10px 14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1, minWidth: 0 }}>
              <Megaphone size={16} color="#8B7344" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '2px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '1px 7px',
                      borderRadius: '999px',
                      backgroundColor: '#F5F2EA',
                      color: '#7C663D',
                      border: '1px solid #D9D2C4',
                    }}
                  >
                    {CATEGORY_LABELS[item.category] || '平台公告'}
                  </span>
                  {item.isPinned && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '11px',
                        fontWeight: 600,
                        color: '#526B7B',
                      }}
                    >
                      <Pin size={11} />
                      置頂
                    </span>
                  )}
                  <strong style={{ fontSize: '13px', color: '#26343D' }}>{item.title}</strong>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    color: '#526B7B',
                    lineHeight: 1.5,
                    wordBreak: 'break-word',
                  }}
                >
                  {item.content}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={`關閉公告：${item.title}`}
              onClick={() => setDismissedIds((prev) => new Set(prev).add(item.id))}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#8FA9B8',
                cursor: 'pointer',
                padding: '4px',
                flexShrink: 0,
              }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
