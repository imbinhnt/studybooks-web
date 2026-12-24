'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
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
  authenticatedFetch: AuthenticatedFetch;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
};

export type AuthenticatedFetch = (input: string, init?: RequestInit) => Promise<Response>;

const AuthContext = createContext<AuthState | null>(null);

export class ApiError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function parseError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    return new ApiError(body?.error?.message ?? 'Có lỗi xảy ra, vui lòng thử lại', body?.error?.code);
  } catch {
    return new ApiError('Có lỗi xảy ra, vui lòng thử lại');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const refreshPromiseRef = useRef<Promise<boolean> | null>(null);

  const applyTokens = useCallback((data: { accessToken: string; refreshToken: string; user: User }) => {
    accessTokenRef.current = data.accessToken;
    setAccessToken(data.accessToken);
    setUser(data.user);
    localStorage.setItem('sb_refresh_token', data.refreshToken);
  }, []);

  const clearLocalAuth = useCallback(() => {
    accessTokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    localStorage.removeItem('sb_refresh_token');
  }, []);

  const refreshSession = useCallback((): Promise<boolean> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const refreshToken = localStorage.getItem('sb_refresh_token');
    if (!refreshToken) {
      clearLocalAuth();
      return Promise.resolve(false);
    }

    const refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) throw new Error('Refresh request failed');
        const body = await res.json();
        applyTokens(body.data);
        return true;
      } catch {
        clearLocalAuth();
        return false;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = refreshPromise;
    return refreshPromise;
  }, [applyTokens, clearLocalAuth]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const authenticatedFetch = useCallback<AuthenticatedFetch>(async (input, init) => {
    const send = (token: string | null) => {
      const headers = new Headers(init?.headers);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      else headers.delete('Authorization');
      return fetch(input, { ...init, headers });
    };

    const response = await send(accessTokenRef.current);
    if (response.status !== 401) return response;
    if (!(await refreshSession())) return response;

    const retry = await send(accessTokenRef.current);
    if (retry.status === 401) clearLocalAuth();
    return retry;
  }, [clearLocalAuth, refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw await parseError(res);
    applyTokens((await res.json()).data);
  }, [applyTokens]);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    });
    if (!res.ok) throw await parseError(res);
    applyTokens((await res.json()).data);
  }, [applyTokens]);

  const verifyEmail = useCallback(async (email: string, otp: string) => {
    const res = await fetch(`${API_BASE}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp }),
    });
    if (!res.ok) throw await parseError(res);
    setUser((current) => current ? { ...current, emailVerified: true } : current);
  }, []);

  const resendVerificationEmail = useCallback(async (email: string) => {
    const res = await authenticatedFetch('/api/v1/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) throw await parseError(res);
  }, [authenticatedFetch]);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('sb_refresh_token');
    try {
      if (refreshToken) {
        const res = await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) throw new Error(`Logout request failed with status ${res.status}`);
      }
    } catch (error) {
      console.warn('Logout request failed; clearing local authentication state.', error);
    } finally {
      clearLocalAuth();
    }
  }, [clearLocalAuth]);

  return <AuthContext.Provider value={{
    user, accessToken, authenticatedFetch, login, register, verifyEmail, resendVerificationEmail, logout,
  }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
