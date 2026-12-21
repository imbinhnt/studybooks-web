'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { API_BASE } from './api';

export type User = {
  id: number;
  email: string;
  displayName: string;
  emailVerified: boolean;
  universityCode: string | null;
  role: string;
};

type AuthState = {
  user: User | null;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function parseError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return body?.error?.message ?? 'Có lỗi xảy ra, vui lòng thử lại';
  } catch {
    return 'Có lỗi xảy ra, vui lòng thử lại';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const applyTokens = useCallback((data: { accessToken: string; refreshToken: string; user: User }) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
    localStorage.setItem('sb_refresh_token', data.refreshToken);
  }, []);

  useEffect(() => {
    const refreshToken = localStorage.getItem('sb_refresh_token');
    if (!refreshToken) return;
    fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('refresh failed');
        const body = await res.json();
        applyTokens(body.data);
      })
      .catch(() => localStorage.removeItem('sb_refresh_token'));
  }, [applyTokens]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    applyTokens((await res.json()).data);
  }, [applyTokens]);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    applyTokens((await res.json()).data);
  }, [applyTokens]);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('sb_refresh_token');
    if (refreshToken) {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => undefined);
    }
    localStorage.removeItem('sb_refresh_token');
    setAccessToken(null);
    setUser(null);
  }, []);

  const updateDisplayName = useCallback(async (displayName: string) => {
    const res = await fetch(`${API_BASE}/me/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ displayName }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    setUser((await res.json()).data);
  }, [accessToken]);

  return <AuthContext.Provider value={{ user, accessToken, login, register, logout, updateDisplayName }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
