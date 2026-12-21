import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from '../api/client';
import type { Me, TokenResponse } from '../api/types';

interface AuthState {
  user: Me | null;
  ready: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  markReleaseSeen: (release: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();

  // Everything cached was fetched with this user's access, so none of it may be shown to whoever signs in next.
  const endSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    sessionStorage.removeItem('athleet.org');
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setSessionExpiredHandler(endSession);
    // Restore the session from the refresh cookie (the access token is never persisted).
    (async () => {
      if (await refreshSession()) {
        try {
          setUser(await api.get<Me>('/auth/me'));
        } catch {
          setUser(null);
        }
      }
      setReady(true);
    })();
  }, [endSession]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await api.post<TokenResponse>('/auth/login', { identifier, password });
    setAccessToken(res.accessToken);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      endSession();
    }
  }, [endSession]);

  const markReleaseSeen = useCallback((release: string) => {
    setUser((u) => u && { ...u, lastSeenRelease: release });
    // If saving fails the notes simply show again next time, which is no reason to interrupt anyone.
    api.put('/auth/me/seen-release', { release }).catch(() => {});
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout, markReleaseSeen }), [user, ready, login, logout, markReleaseSeen]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
