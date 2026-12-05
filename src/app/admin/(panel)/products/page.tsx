import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, Notice, PageHeader, Thumb } from "@/components/admin/ui";
import { listAllCategories, listProducts } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { formatPKR } from "@/lib/pk";

export const metadata: Metadata = { title: "Products" };
export const instant = false;

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ProductsPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const categoryId = Number.parseInt(one(sp.category), 10) || 0;

  const [products, categories] = await Promise.all([listProducts({ q, categoryId: categoryId || undefined }), listAllCategories()]);
  const filtered = Boolean(q || categoryId);

  return (
    <>
      <PageHeader title="Products" description={`${products.length} ${products.length === 1 ? "product" : "products"}${filtered ? " match this filter" : " in the catalogue"}.`}>
        <Link href="/admin/products/new" className="btn btn-rose">
          Add product
        </Link>
      </PageHeader>

      {one(sp.deleted) && <Notice>Product deleted.</Notice>}

      <form action="/admin/products" className="mb-4 flex flex-wrap gap-2">
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>
        <input id="product-search" name="q" type="search" defaultValue={q} placeholder="Name or SKU" className="field min-w-0 flex-1 basis-48 sm:max-w-xs" />
        <label htmlFor="product-category" className="sr-only">
          Category
        </label>
        <select id="product-category" name="category" defaultValue={categoryId ? String(categoryId) : ""} className="field w-auto min-w-0 flex-1 basis-40 sm:max-w-56">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.department === "men" ? "Men" : "Women"} / {c.name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-ink">
          Filter
        </button>
        {filtered && (
          <Link href="/admin/products" className="btn btn-line">
            Clear
          </Link>
        )}
      </form>

      {products.length === 0 ? (
        <EmptyState
          title={filtered ? "No products match this filter" : "No products yet"}
          text={filtered ? "Try a different search or category." : "Add your first product to start selling."}
          action={
            !filtered && (
              <Link href="/admin/products/new" className="btn btn-rose">
                Add product
              </Link>
            )
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {products.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 p-3 hover:bg-milk sm:gap-4 sm:p-4">
                <Thumb src={p.image} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-sm text-ink-mute">{p.categoryName || "No category"}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {!p.isActive && <Badge tone="neutral">Hidden</Badge>}
                    {p.isFeatured && <Badge tone="rose">Featured</Badge>}
                    {p.isNew && <Badge tone="blue">New</Badge>}
                    {p.isBestSeller && <Badge tone="amber">Best seller</Badge>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium tabular-nums">{formatPKR(p.price)}</p>
                  {p.compareAtPrice ? <p className="text-sm tabular-nums text-ink-mute line-through">{formatPKR(p.compareAtPrice)}</p> : null}
                  <p className={`text-sm ${p.stock === 0 ? "font-medium text-red-700" : p.stock <= 5 ? "text-amber-700" : "text-ink-soft"}`}>
                    {p.variantCount === 0 ? "No sizes set" : p.stock === 0 ? "Sold out" : `${p.stock} in stock`}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
