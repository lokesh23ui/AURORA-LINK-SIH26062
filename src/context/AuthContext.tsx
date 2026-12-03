import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AuthUser } from "../types/aurora";
import { apiFetch, getStoredToken, setStoredToken } from "../lib/apiClient";
import { clearCachedSession, loadCachedSession, saveCachedSession } from "../lib/offlineDb";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restore() {
      const token = getStoredToken();
      const cached = await loadCachedSession();
      if (!token && !cached) {
        if (active) setLoading(false);
        return;
      }

      if (cached && active) {
        setUser(cached.user);
        setLoading(false);
      }

      if (navigator.onLine && (token || cached?.token)) {
        try {
          if (!token && cached?.token) setStoredToken(cached.token);
          const res = await apiFetch<{ user: AuthUser }>("/api/auth/me");
          if (active) {
            setUser(res.user);
            await saveCachedSession(res.user, getStoredToken() || cached!.token);
          }
        } catch (err: any) {
          if (err?.status === 401) {
            setStoredToken(null);
            await clearCachedSession();
            if (active) setUser(null);
          }
        }
      }
      if (active) setLoading(false);
    }
    restore();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiFetch<{ token: string; user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.token);
    await saveCachedSession(res.user, res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (navigator.onLine && getStoredToken()) {
        await apiFetch("/api/auth/logout", { method: "POST" });
      }
    } catch {
      // allow offline logout
    }
    setStoredToken(null);
    await clearCachedSession();
    setUser(null);
  }, []);

  const can = useCallback(
    (permission: string) => {
      if (!user) return false;
      return user.permissions.includes(permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
