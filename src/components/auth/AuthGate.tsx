"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/domain/types";
import { useAuth } from "@/providers/AuthProvider";

export function AuthGate({ children, roles }: { children: React.ReactNode; roles?: Role[] }) {
  const { profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !profile) router.replace("/login");
    else if (!loading && profile && roles && !roles.includes(profile.role)) router.replace("/dashboard");
  }, [loading, profile, roles, router]);
  if (loading || !profile || (roles && !roles.includes(profile.role))) return <div className="flex min-h-screen items-center justify-center text-[13px] text-slate-500">권한을 확인하는 중입니다.</div>;
  return children;
}
