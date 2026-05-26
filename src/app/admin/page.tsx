import { AppShell } from "@/components/layout/AppShell";
import { SeedDataEditor } from "@/components/admin/SeedDataEditor";

export default function AdminPage() {
  return (
    <AppShell title="Web-HUG 관리자" subtitle="세대카드·이벤트카드·지도 공간 seed 데이터 편집">
      <div className="mx-auto max-w-7xl px-5 py-5">
        <SeedDataEditor />
      </div>
    </AppShell>
  );
}
