/**
 * CTK-RESOURCE-01 前端資源導航與檔案群組輔助模組
 */
import type {
  CuratedResourceAsset,
  ResourceAudioPairingItem,
  ResourceCatalogResponse,
} from '../services/api';

export interface PracticalGroupMeta {
  taskNumber: 1 | 2 | 3 | 4 | 5;
  groupLabel: string;
  taskCode: string;
  title: string;
  layoutSpec: string;
  starterCount: number;
  highlightNote: string;
}

export const PRACTICAL_GROUP_METAS: PracticalGroupMeta[] = [
  {
    taskNumber: 1,
    groupLabel: '題組一',
    taskCode: '17300-104301',
    title: '校園社團介紹網',
    layoutSpec: '1024×768（Top 65 / Left 215×683 / Marquee 29 + Content 654 / Footer 20）',
    starterCount: 11,
    highlightNote: '包含社團選單 7 個分區、guitar 吉他社行事曆 / 教學內容與 <iframe name="myFrame"> 切換。',
  },
  {
    taskNumber: 2,
    groupLabel: '題組二',
    taskCode: '17300-104302',
    title: '運動廣場連結網',
    layoutSpec: '1024×768（Top 90 / Content 648 / Footer 30 + WebP/PNG 動態輪播）',
    starterCount: 21,
    highlightNote: '含健康天地 health.html 分頁切換、三種球類頁面、0202A~0205A 大圖線上最佳化預覽。',
  },
  {
    taskNumber: 3,
    groupLabel: '題組三',
    taskCode: '17300-104303',
    title: '國家公園介紹網',
    layoutSpec: '1024×768（Top 65 / Left 200 / Marquee 29 + Content 654 / Footer 20）',
    starterCount: 16,
    highlightNote: '含台灣地圖 Image Map (陽明山矩形/雪霸多邊形)、others/park.mp3 下載與公園背景音樂。',
  },
  {
    taskNumber: 4,
    groupLabel: '題組四',
    taskCode: '17300-104304',
    title: '網路行銷購物網',
    layoutSpec: '1024×768（Top 120 / Marquee 30 / Content 540 / Footer 78 + 4宮格圖片切換）',
    starterCount: 12,
    highlightNote: '含流行皮件彈窗詳細頁 (leather1/leather2)、線上訂購單試算與 music/0401.mp3 背景樂。',
  },
  {
    taskNumber: 5,
    groupLabel: '題組五',
    taskCode: '17300-104305',
    title: '書曼的旅遊相簿',
    layoutSpec: '1024×768（Left 150px 導覽按鈕翻轉效果 / Right 874px 內容與相簿切換）',
    starterCount: 25,
    highlightNote: '含選單圖片 MouseOver 翻轉特效、album5 縮圖點擊切換大圖、music/0501.mp3 音樂。',
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds)) return '--:--';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getAssetsForTask(
  catalog: ResourceCatalogResponse | null,
  taskNumber: number
): {
  handouts: CuratedResourceAsset[];
  starterZip: CuratedResourceAsset | null;
  starterFiles: CuratedResourceAsset[];
  audioPairing: ResourceAudioPairingItem | null;
  audioAsset: CuratedResourceAsset | null;
} {
  if (!catalog) {
    return { handouts: [], starterZip: null, starterFiles: [], audioPairing: null, audioAsset: null };
  }
  const handouts = catalog.handouts.filter((h) => h.taskNumber === taskNumber);
  const starterZip =
    catalog.starterDownloads.find((d) => d.taskNumber === taskNumber && d.category === 'STARTER_ZIP') || null;
  const starterFiles = catalog.starterFilesByTask?.[taskNumber] || [];
  const audioPairing = catalog.audioPairings.find((p) => p.taskNumber === taskNumber) || null;
  const audioAsset =
    (audioPairing?.publishedAudioRel
      ? catalog.audioTracks.find((a) => a.storageKey === audioPairing.publishedAudioRel)
      : null) ||
    catalog.audioTracks.find((a) => a.taskNumber === taskNumber && a.category === 'PRACTICAL_AUDIO') ||
    null;

  return { handouts, starterZip, starterFiles, audioPairing, audioAsset };
}
