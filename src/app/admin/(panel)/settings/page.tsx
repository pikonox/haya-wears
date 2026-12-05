import type { Metadata } from "next";
import { PasswordForm, SeoForm, StoreForm, ThemeForm } from "@/components/admin/SettingsForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };
export const instant = false;

export default async function SettingsPage() {
  const session = await requireAdmin();
  const { store, theme, seo } = await getSettingsFresh();

  const sections = [
    { id: "store", label: "Store details" },
    { id: "colours", label: "Colours" },
    { id: "search", label: "Google and sharing" },
    { id: "password", label: "Password" },
  ];

  return (
    <>
      <PageHeader title="Settings" description="Each section saves on its own." />
      <nav aria-label="Settings sections" className="no-scrollbar -mx-4 mb-5 flex gap-2 relative overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="flex min-h-10 shrink-0 items-center rounded-full border border-line bg-white px-4 text-sm text-ink-soft hover:border-ink">
            {s.label}
          </a>
        ))}
      </nav>
      <div className="space-y-8">
        <section id="store" className="scroll-mt-20">
          <StoreForm initial={store} />
        </section>
        <section id="colours" className="scroll-mt-20">
          <ThemeForm initial={theme} />
        </section>
        <section id="search" className="scroll-mt-20">
          <SeoForm initial={seo} />
        </section>
        <section id="password" className="scroll-mt-20">
          <PasswordForm email={session.email} />
        </section>
      </div>
    </>
  );
}
