import type { Metadata } from "next";
import { HomeContentForm } from "@/components/admin/HomeContentForm";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Homepage" };
export const instant = false;

export default async function HomeContentPage() {
  await requireAdmin();
  const { home } = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Homepage" description="Every word and photo on the store's front page. Changes go live as soon as you save." />
      <HomeContentForm initial={home} />
    </>
  );
}
