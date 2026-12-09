"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/types";

interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
}

interface AuthState {
  user: User | null;
  /** true until we know whether someone is logged in */
  loading: boolean;
  /** `email` may also be the phone number the account was registered with. */
  login: (email: string, password: string, remember?: boolean) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<{ user: User }>("/auth/me");
      setUser(data.user);
    } catch (err) {
      // 401/403 just means "not logged in"; anything else is also treated as logged out.
      if (!(err instanceof ApiError)) console.error(err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // On first load, ask the API who is logged in (the cookie is sent automatically).
  useEffect(() => {
    let active = true;
    api
      .get<{ user: User }>("/auth/me")
      .then(
        (data) => active && setUser(data.user),
        () => active && setUser(null),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const data = await api.post<{ user: User }>("/auth/login", { email, password, remember });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await api.post<{ user: User }>("/auth/register", input);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
