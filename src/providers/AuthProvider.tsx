"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { UserProfile } from "@/domain/auth";
import { authenticateLocal } from "@/lib/localAccounts";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/browser";

const LOCAL_PROFILE_KEY = "web-hug-auth-profile";

interface AuthContextValue {
  profile?: UserProfile;
  loading: boolean;
  backend: "supabase" | "local-demo";
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function fromRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name ?? row.displayName ?? row.username),
    role: row.role as UserProfile["role"],
    detailedRoles: (row.detailed_roles ?? row.detailedRoles ?? []) as UserProfile["detailedRoles"],
    active: row.active !== false
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>();
  const [loading, setLoading] = useState(true);
  const supabase = getSupabaseBrowser();

  const loadSupabaseProfile = async (userId?: string) => {
    if (!supabase) return;
    const id = userId ?? (await supabase.auth.getUser()).data.user?.id;
    if (!id) {
      setProfile(undefined);
      return;
    }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
    if (error || !data || data.active === false) {
      await supabase.auth.signOut();
      setProfile(undefined);
      return;
    }
    setProfile(fromRow(data));
  };

  useEffect(() => {
    if (!supabase) {
      const raw = sessionStorage.getItem(LOCAL_PROFILE_KEY);
      setProfile(raw ? JSON.parse(raw) as UserProfile : undefined);
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      await loadSupabaseProfile(data.session?.user.id);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await loadSupabaseProfile(session?.user.id);
      setLoading(false);
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  const value = useMemo<AuthContextValue>(() => ({
    profile,
    loading,
    backend: isSupabaseConfigured() ? "supabase" : "local-demo",
    signIn: async (username, password) => {
      setLoading(true);
      try {
        if (supabase) {
          const email = username.includes("@") ? username : `${username.trim().toLowerCase()}@webhug.local`;
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (error || !data.user) throw new Error("아이디 또는 비밀번호를 확인하세요.");
          await loadSupabaseProfile(data.user.id);
        } else {
          const next = await authenticateLocal(username, password);
          if (!next) throw new Error("아이디 또는 비밀번호를 확인하세요.");
          sessionStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
          setProfile(next);
        }
      } finally {
        setLoading(false);
      }
    },
    signOut: async () => {
      if (supabase) await supabase.auth.signOut();
      sessionStorage.removeItem(LOCAL_PROFILE_KEY);
      setProfile(undefined);
    },
    refreshProfile: async () => {
      if (supabase) await loadSupabaseProfile();
      else {
        const raw = sessionStorage.getItem(LOCAL_PROFILE_KEY);
        setProfile(raw ? JSON.parse(raw) as UserProfile : undefined);
      }
    }
  }), [loading, profile, supabase]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
