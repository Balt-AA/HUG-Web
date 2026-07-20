"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { UserProfile } from "@/domain/auth";
import { disconnectRealtime } from "@/lib/sharedSession";

interface AuthContextValue {
  profile?: UserProfile;
  loading: boolean;
  backend: "local-server";
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function readProfile(): Promise<UserProfile | undefined> {
  const response = await fetch("/api/auth/me", { cache: "no-store" });
  if (response.status === 401) return undefined;
  if (!response.ok) throw new Error("로그인 상태를 확인하지 못했습니다.");
  const body = await response.json() as { profile?: UserProfile };
  return body.profile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>();
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const next = await readProfile();
    setProfile(next);
  }, []);

  useEffect(() => {
    let active = true;
    readProfile()
      .then((next) => {
        if (active) setProfile(next);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    profile,
    loading,
    backend: "local-server",
    signIn: async (username, password) => {
      setLoading(true);
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const body = await response.json().catch(() => ({})) as { profile?: UserProfile; error?: string };
        if (!response.ok || !body.profile) throw new Error(body.error || "아이디 또는 비밀번호를 확인하세요.");
        setProfile(body.profile);
      } finally {
        setLoading(false);
      }
    },
    signOut: async () => {
      disconnectRealtime();
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      setProfile(undefined);
    },
    refreshProfile
  }), [loading, profile, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
