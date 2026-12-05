import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, Notice, PageHeader, Thumb } from "@/components/admin/ui";
import { listCategoriesWithCounts } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Categories" };
export const instant = false;

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const categories = await listCategoriesWithCounts();
  const groups = [
    { key: "women", title: "Women" },
    { key: "men", title: "Men" },
  ];

  return (
    <>
      <PageHeader title="Categories" description="Categories build the store menu and the “shop by category” tiles.">
        <Link href="/admin/categories/new" className="btn btn-rose">
          Add category
        </Link>
      </PageHeader>

      {sp.deleted && <Notice>Category deleted.</Notice>}

      {categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          text="Create a category such as Bras or Nightwear, then add products to it."
          action={
            <Link href="/admin/categories/new" className="btn btn-rose">
              Add category
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => {
            const rows = categories.filter((c) => c.department === g.key);
            if (rows.length === 0) return null;
            return (
              <section key={g.key}>
                <h2 className="mb-2 text-lg font-semibold">{g.title}</h2>
                <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                  {rows.map((c) => (
                    <li key={c.id}>
                      <Link href={`/admin/categories/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-milk sm:gap-4 sm:p-4">
                        <Thumb src={c.image} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="truncate text-sm text-ink-mute">/category/{c.slug}</p>
                        </div>
                        {!c.isActive && <Badge>Hidden</Badge>}
                        <p className="shrink-0 text-sm text-ink-soft">
                          {c.productCount} {c.productCount === 1 ? "product" : "products"}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
