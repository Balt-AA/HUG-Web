"use client";

import { AccountManager } from "@/components/admin/AccountManager";
import { AuthGate } from "@/components/auth/AuthGate";
import { AppShell } from "@/components/layout/AppShell";

export default function AccountsPage() {
  return <AuthGate roles={["admin"]}><AppShell title="계정 관리" subtitle="교육생·강사·관리자 계정과 역할"><div className="mx-auto max-w-7xl px-5 py-5"><AccountManager /></div></AppShell></AuthGate>;
}
