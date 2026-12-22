import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export interface ZhiqProfile {
  id: string;
  email: string;
  nickname: string;
  legalName?: string | null;
  role: 'LEARNER' | 'EDUCATOR' | 'ADMIN';
  educatorStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  mustChangePassword?: boolean;
  emailVerified: boolean;
  preferences?: {
    dailyGoalMinutes: number;
    preferredAiModel?: string | null;
    cookieFunctional: boolean;
    cookieAnalytics: boolean;
    cookieConsentAt?: string | null;
  } | null;
}

interface AuthContextValue {
  user: ZhiqProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

interface RouterContextValue {
  path: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  path: '/',
  navigate: () => {},
});

export function useRouter() {
  return useContext(RouterContext);
}

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<ZhiqProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [path, setPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/'
  );

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ authenticated: boolean; profile: ZhiqProfile | null }>(
        '/api/v1/auth/session'
      );
      setUser(data.authenticated ? data.profile : null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      navigate('/');
    }
  }, [navigate]);

  return (
    <RouterContext.Provider value={{ path, navigate }}>
      <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
        {children}
      </AuthContext.Provider>
    </RouterContext.Provider>
  );
};
