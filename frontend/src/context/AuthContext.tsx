import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, ReactNode } from 'react';
import {
  authApi,
  User,
  isDemoMode,
  DEMO_STUDENT_USER,
  DEMO_TEACHER_USER,
  DEMO_STORAGE_KEY,
} from '../services/api';

export type AuthModalMode = 'login' | 'register' | 'forgot-password' | 'reset-password';
export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export interface RefreshUserOptions {
  silent?: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  authStatus: AuthStatus;
  authError: string | null;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  profileModalOpen: boolean;
  isDemoMode: boolean;
  openAuth: (mode?: AuthModalMode) => void;
  closeAuth: () => void;
  openProfileSettings: () => void;
  closeProfileSettings: () => void;
  login: (credentials: { email: string; password: string }) => Promise<{ success: boolean; error?: string }>;
  loginAsDemo: (role?: 'STUDENT' | 'TEACHER') => void;
  register: (data: {
    email: string;
    password: string;
    displayName: string;
    gender?: 'MALE' | 'FEMALE' | 'UNDISCLOSED';
    birthday?: string | null;
    verificationCode?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: (options?: RefreshUserOptions) => Promise<User | null>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeProfileSnapshot(profile?: User['profile'] | null) {
  if (!profile) return null;
  return {
    nickname: profile.nickname ?? null,
    bio: profile.bio ?? null,
    educationLevel: profile.educationLevel ?? null,
    timezone: profile.timezone ?? null,
    language: profile.language ?? null,
  };
}

export function hasProfileSnapshotChanged(
  prev?: User['profile'] | null,
  next?: User['profile'] | null
): boolean {
  const a = normalizeProfileSnapshot(prev);
  const b = normalizeProfileSnapshot(next);
  if (a === null && b === null) return false;
  if (a === null || b === null) return true;
  return (
    a.nickname !== b.nickname ||
    a.bio !== b.bio ||
    a.educationLevel !== b.educationLevel ||
    a.timezone !== b.timezone ||
    a.language !== b.language
  );
}

export function hasUserSnapshotChanged(prev: User | null, next: User): boolean {
  if (!prev) return true;
  if (
    prev.id !== next.id ||
    prev.email !== next.email ||
    prev.displayName !== next.displayName ||
    prev.gender !== next.gender ||
    prev.birthday !== next.birthday ||
    prev.avatarUrl !== next.avatarUrl ||
    prev.avatarPresetId !== next.avatarPresetId ||
    prev.avatarType !== next.avatarType ||
    prev.status !== next.status ||
    prev.emailVerifiedAt !== next.emailVerifiedAt ||
    prev.mustChangePassword !== next.mustChangePassword ||
    prev.latestTeacherApplication?.status !== next.latestTeacherApplication?.status
  ) {
    return true;
  }
  if (hasProfileSnapshotChanged(prev.profile, next.profile)) {
    return true;
  }
  const prevRoles = [...(prev.roles || [])].sort().join('|');
  const nextRoles = [...(next.roles || [])].sort().join('|');
  return prevRoles !== nextRoles;
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const lastSilentSyncAtRef = useRef<number>(0);

  const refreshUser = useCallback(async (options?: RefreshUserOptions): Promise<User | null> => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setIsLoading(true);
      setAuthStatus('loading');
    } else {
      lastSilentSyncAtRef.current = Date.now();
    }

    try {
      const res = await authApi.getMe();
      if (res.success && res.data?.user) {
        const freshUser = res.data.user;
        setUser((prev) => (hasUserSnapshotChanged(prev, freshUser) ? freshUser : prev));
        setAuthStatus('authenticated');
        setAuthError(null);
        return freshUser;
      }

      const isTransientSyncFailure =
        res.error?.code === 'NETWORK_ERROR' ||
        res.error?.code === 'TIMEOUT' ||
        res.error?.code === 'REQUEST_TIMEOUT' ||
        res.error?.code === 'SERVICE_WAKING_UP' ||
        res.error?.code === 'TOO_MANY_REQUESTS' ||
        res.error?.code === 'RATE_LIMITED' ||
        res.error?.code === 'SERVICE_UNAVAILABLE' ||
        res.error?.code === 'INTERNAL_ERROR';

      if (!silent || !isTransientSyncFailure) {
        setUser(null);
        if (
          res.error?.code === 'NETWORK_ERROR' ||
          res.error?.code === 'TIMEOUT' ||
          res.error?.code === 'REQUEST_TIMEOUT' ||
          res.error?.code === 'SERVICE_WAKING_UP' ||
          res.error?.code === 'SERVICE_UNAVAILABLE'
        ) {
          setAuthStatus('error');
          setAuthError(res.error.message || '連線至伺服器失敗，請確認網路或後端狀態');
        } else {
          setAuthStatus('unauthenticated');
          setAuthError(null);
        }
      }
      return null;
    } catch {
      if (!silent) {
        setUser(null);
        setAuthStatus('error');
        setAuthError('無法連線至認證服務，請檢查網路連線或伺服器狀態');
      }
      return null;
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Keep client-side role & permission snapshot fresh when user switches tabs, focuses window, or changes hash routes.
  useEffect(() => {
    if (isDemoMode || authStatus !== 'authenticated') return;

    const triggerDebouncedSync = () => {
      if (Date.now() - lastSilentSyncAtRef.current < 1500) return;
      void refreshUser({ silent: true });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerDebouncedSync();
      }
    };

    const handleHashChange = () => {
      const h = (window.location.hash || '').toLowerCase();
      if (h.startsWith('#teacher') || h.startsWith('#admin') || h.startsWith('#student') || h.startsWith('#progress')) {
        triggerDebouncedSync();
      }
    };

    window.addEventListener('focus', triggerDebouncedSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('focus', triggerDebouncedSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [authStatus, refreshUser]);

  // Light background sync ONLY while applicant has a pending teacher application and has not yet unlocked TEACHER role.
  useEffect(() => {
    if (isDemoMode || authStatus !== 'authenticated' || !user) return;
    const appStatus = user.latestTeacherApplication?.status;
    const isAwaitingTeacherApproval =
      !user.roles?.includes('TEACHER') &&
      (appStatus === 'PENDING' || appStatus === 'RESUBMITTED' || appStatus === 'NEEDS_REVISION');
    if (!isAwaitingTeacherApproval) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshUser({ silent: true });
      }
    }, 12000);

    return () => window.clearInterval(timer);
  }, [authStatus, user, refreshUser]);

  const openAuth = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const openProfileSettings = useCallback(() => {
    setProfileModalOpen(true);
  }, []);

  const closeProfileSettings = useCallback(() => {
    setProfileModalOpen(false);
  }, []);

  const handleSetUser = useCallback((newUser: User | null) => {
    setUser(newUser);
    if (newUser) {
      setAuthStatus('authenticated');
      setAuthError(null);
    } else {
      setAuthStatus('unauthenticated');
    }
  }, []);

  const loginAsDemo = useCallback((role: 'STUDENT' | 'TEACHER' = 'STUDENT') => {
    if (!isDemoMode) {
      return;
    }
    const demoUser = role === 'TEACHER' ? DEMO_TEACHER_USER : DEMO_STUDENT_USER;
    try {
      sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
    } catch {
      // Ignore sessionStorage error
    }
    setUser(demoUser);
    setAuthStatus('authenticated');
    setAuthError(null);
    setAuthModalOpen(false);
  }, []);

  const login = useCallback(async (credentials: { email: string; password: string }) => {
    const res = await authApi.login(credentials);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      setAuthStatus('authenticated');
      setAuthError(null);
      return { success: true };
    }
    return { success: false, error: res.error?.message || '登入失敗，請檢查帳號與密碼' };
  }, []);

  const register = useCallback(async (data: {
    email: string;
    password: string;
    displayName: string;
    gender?: 'MALE' | 'FEMALE' | 'UNDISCLOSED';
    birthday?: string | null;
    verificationCode?: string;
  }) => {
    const res = await authApi.register(data);
    if (res.success && res.data?.user) {
      // Backend POST /api/auth/register atomically establishes Session & CSRF cookies
      setUser(res.data.user);
      setAuthStatus('authenticated');
      setAuthError(null);
      return { success: true };
    }
    return { success: false, error: res.error?.message || '註冊失敗，請稍後再試' };
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setProfileModalOpen(false);
      setUser(null);
      setAuthStatus('unauthenticated');
      setAuthError(null);
      try {
        sessionStorage.removeItem('ctk_intended_route');
        sessionStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // Ignore sessionStorage error
      }
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      isLoading,
      authStatus,
      authError,
      authModalOpen,
      authModalMode,
      profileModalOpen,
      isDemoMode,
      openAuth,
      closeAuth,
      openProfileSettings,
      closeProfileSettings,
      login,
      loginAsDemo,
      register,
      logout,
      refreshUser,
      setUser: handleSetUser,
    }),
    [
      user,
      isLoading,
      authStatus,
      authError,
      authModalOpen,
      authModalMode,
      profileModalOpen,
      openAuth,
      closeAuth,
      openProfileSettings,
      closeProfileSettings,
      login,
      loginAsDemo,
      register,
      logout,
      refreshUser,
      handleSetUser,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
