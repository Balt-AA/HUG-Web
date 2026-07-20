"use client";

import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AccountInput, UserProfile } from "@/domain/auth";
import { detailedRoleOptions, roleLabel } from "@/domain/auth";
import type { Role } from "@/domain/types";
import { deleteLocalAccount, listLocalAccounts, saveLocalAccount } from "@/lib/localAccounts";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import { useAuth } from "@/providers/AuthProvider";

const emptyForm: AccountInput = { username: "", password: "", displayName: "", role: "trainee", detailedRoles: [], active: true };

export function AccountManager() {
  const { backend, profile } = useAuth();
  const [accounts, setAccounts] = useState<UserProfile[]>([]);
  const [form, setForm] = useState<AccountInput>(emptyForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const api = async (method: string, body?: unknown) => {
    const supabase = getSupabaseBrowser();
    const token = (await supabase?.auth.getSession())?.data.session?.access_token;
    const response = await fetch("/api/accounts", { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` }, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "계정 처리에 실패했습니다.");
    return data;
  };

  const load = async () => {
    setLoading(true);
    try {
      setAccounts(backend === "supabase" ? await api("GET") : await listLocalAccounts());
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "계정을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [backend]);

  const save = async () => {
    setMessage("");
    try {
      if (!form.username.trim() || !form.displayName.trim()) throw new Error("아이디와 표시 이름을 입력하세요.");
      if (!form.id && !form.password) throw new Error("새 계정 비밀번호를 입력하세요.");
      if (form.id === profile?.id && (form.role !== "admin" || form.active === false)) throw new Error("현재 관리자 계정의 권한을 낮추거나 비활성화할 수 없습니다.");
      if (backend === "supabase") await api(form.id ? "PATCH" : "POST", form);
      else await saveLocalAccount(form);
      setForm(emptyForm);
      setMessage("계정을 저장했습니다.");
      await load();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "계정을 저장하지 못했습니다.");
    }
  };

  const remove = async (account: UserProfile) => {
    if (account.id === profile?.id) {
      setMessage("현재 로그인한 관리자 계정은 삭제할 수 없습니다.");
      return;
    }
    if (!window.confirm(`${account.username} 계정을 삭제하시겠습니까?`)) return;
    if (backend === "supabase") await api("DELETE", { id: account.id });
    else await deleteLocalAccount(account.id);
    if (form.id === account.id) setForm(emptyForm);
    await load();
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="overflow-hidden border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div><h2 className="text-[15px] font-bold">전체 계정</h2><p className="mt-1 text-[11px] text-slate-500">{backend === "supabase" ? "Supabase Auth" : "로컬 데모"} · {accounts.length}개</p></div>
          <button onClick={() => setForm(emptyForm)} className="inline-flex items-center gap-1 bg-ink px-3 py-2 text-[11px] font-bold text-white"><Plus size={13} /> 새 계정</button>
        </div>
        <div className="thin-scrollbar overflow-auto">
          <table className="w-full min-w-[720px] border-collapse text-[11px]">
            <thead className="bg-slate-100 text-slate-600"><tr>{["아이디", "이름", "권한", "세부 역할", "상태", "관리"].map((head) => <th key={head} className="border-b border-slate-200 p-2 text-left">{head}</th>)}</tr></thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id} className="border-b border-slate-100">
                  <td className="p-2 font-bold">{account.username}</td><td className="p-2">{account.displayName}</td><td className="p-2">{roleLabel[account.role]}</td>
                  <td className="max-w-[260px] p-2">{account.detailedRoles.join(", ") || "-"}</td><td className="p-2">{account.active ? "활성" : "비활성"}</td>
                  <td className="p-2"><div className="flex gap-1"><button title="계정 수정" onClick={() => setForm({ ...account, password: "" })} className="border border-slate-200 p-1.5"><Pencil size={13} /></button><button title={account.id === profile?.id ? "현재 계정은 삭제할 수 없습니다" : "계정 삭제"} disabled={account.id === profile?.id} onClick={() => remove(account)} className="border border-red-200 p-1.5 text-red-700 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={13} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading ? <p className="p-4 text-[12px] text-slate-500">계정을 불러오는 중입니다.</p> : null}
        </div>
      </section>
      <section className="border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between"><h2 className="text-[15px] font-bold">{form.id ? "계정 수정" : "계정 생성"}</h2>{form.id ? <button title="편집 취소" onClick={() => setForm(emptyForm)} className="p-1"><X size={15} /></button> : null}</div>
        <div className="mt-4 grid gap-3">
          <Field label="아이디"><input className="w-full border border-slate-300 p-2" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value.replace(/[^a-zA-Z0-9._-]/g, "") })} /></Field>
          <Field label="표시 이름"><input className="w-full border border-slate-300 p-2" value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></Field>
          <Field label={form.id ? "새 비밀번호(변경 시만)" : "비밀번호"}><input type="password" className="w-full border border-slate-300 p-2" value={form.password ?? ""} onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
          <Field label="기본 권한"><select className="w-full border border-slate-300 p-2" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role, detailedRoles: event.target.value === "trainee" ? form.detailedRoles : [] })}><option value="trainee">교육생</option><option value="instructor">강사</option><option value="admin">관리자</option></select></Field>
          {form.role === "trainee" ? <div><p className="text-[12px] font-bold">세부 역할</p><div className="mt-2 grid gap-1">{detailedRoleOptions.map((role) => <label key={role} className="flex items-center gap-2 border border-slate-200 p-2 text-[11px]"><input type="checkbox" checked={form.detailedRoles.includes(role)} onChange={() => setForm({ ...form, detailedRoles: form.detailedRoles.includes(role) ? form.detailedRoles.filter((item) => item !== role) : [...form.detailedRoles, role] })} />{role}</label>)}</div></div> : null}
          <label className="flex items-center gap-2 text-[12px] font-bold"><input type="checkbox" checked={form.active ?? true} onChange={(event) => setForm({ ...form, active: event.target.checked })} />활성 계정</label>
        </div>
        {message ? <p className="mt-3 border border-slate-200 bg-slate-50 p-2 text-[11px]">{message}</p> : null}
        <button onClick={save} className="mt-4 inline-flex w-full items-center justify-center gap-2 bg-tealops px-4 py-3 text-[12px] font-bold text-white"><Save size={14} /> 저장</button>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="text-[12px] font-bold">{label}<div className="mt-1 font-normal">{children}</div></label>;
}
