import { getCategories } from "@/lib/data";
import { getSettings } from "@/lib/settings";
import { HeaderShell } from "./HeaderShell";

export async function Header() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const links = categories.map((c) => ({ name: c.name, slug: c.slug, department: c.department }));
  return (
    <>
      {settings.home.announcementOn && settings.home.announcement ? (
        <p className="bg-rose-deep px-4 py-2 text-center text-[0.8125rem] leading-snug text-white">
          {settings.home.announcement}
        </p>
      ) : null}
      <HeaderShell
        storeName={settings.store.name}
        logo={settings.store.logo}
        women={links.filter((l) => l.department === "women")}
        men={links.filter((l) => l.department === "men")}
      />
    </>
  );
}
