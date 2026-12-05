import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, Notice, PageHeader, formatDate } from "@/components/admin/ui";
import { listPages } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Pages & journal" };
export const instant = false;

export default async function PagesListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const type = sp.type === "post" ? "post" : sp.type === "page" ? "page" : "";

  const rows = await listPages(type || undefined);

  const tabs = [
    { key: "", label: "Everything", href: "/admin/pages" },
    { key: "page", label: "Pages", href: "/admin/pages?type=page" },
    { key: "post", label: "Journal posts", href: "/admin/pages?type=post" },
  ];

  return (
    <>
      <PageHeader title="Pages & journal" description="Policy and info pages, plus journal articles that help the store get found on Google.">
        <Link href="/admin/pages/new?type=post" className="btn btn-line">
          Write journal post
        </Link>
        <Link href="/admin/pages/new" className="btn btn-rose">
          Add page
        </Link>
      </PageHeader>

      {sp.deleted && <Notice>Deleted.</Notice>}

      <nav aria-label="Filter by type" className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key || "all"}
            href={t.href}
            aria-current={t.key === type ? "page" : undefined}
            className={`flex min-h-10 items-center rounded-full border px-4 text-sm ${
              t.key === type ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState title="Nothing here yet" text="Add a page for your policies, or write a journal post such as a size guide." />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/pages/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-milk">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block truncate font-medium">{p.title}</span>
                  <span className="block truncate text-sm text-ink-mute">
                    {p.type === "post" ? "/journal/" : "/"}
                    {p.slug}
                  </span>
                </span>
                <span className="text-sm text-ink-soft">{formatDate(p.type === "post" ? p.publishedAt : p.updatedAt)}</span>
                <Badge tone={p.type === "post" ? "rose" : "neutral"}>{p.type === "post" ? "Journal" : "Page"}</Badge>
                {p.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
