/**
 * CODE TO KNOW｜教師中心版面配置偏好管理（獨立本機使用者隔離儲存）
 * 不異動資料庫 Schema，依 teacher/userId 隔離儲存並支援即時預覽、保存與重設預設值。
 */

export type TeacherNavLayout = 'top-tabs' | 'left-rail';
export type TeacherWorkspaceWidth = 'standard' | 'wide';
export type TeacherDensity = 'comfortable' | 'compact';

export interface TeacherLayoutPreferences {
  navLayout: TeacherNavLayout;
  workspaceWidth: TeacherWorkspaceWidth;
  density: TeacherDensity;
  showStatsOverview: boolean;
  updatedAt: string | null;
}

export const DEFAULT_TEACHER_LAYOUT_PREFS: TeacherLayoutPreferences = {
  navLayout: 'top-tabs',
  workspaceWidth: 'standard',
  density: 'comfortable',
  showStatsOverview: true,
  updatedAt: null,
};

const STORAGE_PREFIX = 'ctk_teacher_layout_prefs:';

function getStorageKey(userId?: string): string {
  const safeId = userId && userId.trim() !== '' ? userId.trim() : 'demo-teacher';
  return `${STORAGE_PREFIX}${safeId}`;
}

export function normalizeTeacherLayoutPrefs(
  raw: Partial<TeacherLayoutPreferences> | null | undefined
): TeacherLayoutPreferences {
  const navLayout: TeacherNavLayout =
    raw?.navLayout === 'left-rail' ? 'left-rail' : 'top-tabs';
  const workspaceWidth: TeacherWorkspaceWidth =
    raw?.workspaceWidth === 'wide' ? 'wide' : 'standard';
  const density: TeacherDensity =
    raw?.density === 'compact' ? 'compact' : 'comfortable';
  const showStatsOverview =
    typeof raw?.showStatsOverview === 'boolean' ? raw.showStatsOverview : true;
  const updatedAt = typeof raw?.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt : null;

  return {
    navLayout,
    workspaceWidth,
    density,
    showStatsOverview,
    updatedAt,
  };
}

export function getTeacherLayoutPrefs(userId?: string): TeacherLayoutPreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_TEACHER_LAYOUT_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return { ...DEFAULT_TEACHER_LAYOUT_PREFS };
    const parsed = JSON.parse(raw) as Partial<TeacherLayoutPreferences>;
    return normalizeTeacherLayoutPrefs(parsed);
  } catch (err) {
    console.warn('[TeacherLayout] 無法解析已存版面配置，改用預設配置:', err);
    return { ...DEFAULT_TEACHER_LAYOUT_PREFS };
  }
}

export function saveTeacherLayoutPrefs(
  userId: string | undefined,
  prefs: Omit<TeacherLayoutPreferences, 'updatedAt'> | TeacherLayoutPreferences
): TeacherLayoutPreferences {
  const normalized = normalizeTeacherLayoutPrefs({
    ...prefs,
    updatedAt: new Date().toISOString(),
  });
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(getStorageKey(userId), JSON.stringify(normalized));
    } catch (err) {
      console.warn('[TeacherLayout] 儲存版面配置失敗:', err);
    }
  }
  return normalized;
}

export function resetTeacherLayoutPrefs(userId?: string): TeacherLayoutPreferences {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(getStorageKey(userId));
    } catch {
      // ignore storage errors
    }
  }
  return { ...DEFAULT_TEACHER_LAYOUT_PREFS };
}

export function areTeacherLayoutPrefsEqual(
  a: TeacherLayoutPreferences,
  b: TeacherLayoutPreferences
): boolean {
  return (
    a.navLayout === b.navLayout &&
    a.workspaceWidth === b.workspaceWidth &&
    a.density === b.density &&
    a.showStatsOverview === b.showStatsOverview
  );
}
