import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { getNavCounts } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

// Every admin screen reads the session, so nothing here can be prerendered.
export const instant = false;

async function Shell({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [counts, settings] = await Promise.all([getNavCounts(), getSettingsFresh()]);
  return (
    <AdminShell adminName={session.name} adminEmail={session.email} storeName={settings.store.name} counts={counts}>
      {children}
    </AdminShell>
  );
}

function ShellFallback() {
  return (
    <div className="grid min-h-dvh place-items-center text-ink-mute" role="status">
      Loading admin…
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
