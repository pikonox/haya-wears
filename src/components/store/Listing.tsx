import Link from "next/link";
import { Suspense } from "react";
import { sortSizes, type ProductCard as Card } from "@/lib/data";
import { breadcrumbLd } from "@/lib/seo";
import { JsonLd } from "./JsonLd";
import { ProductGrid } from "./ProductCard";
import { ShopBrowser } from "./ShopBrowser";

export type Crumb = { name: string; path: string };

export function Breadcrumbs({ items, light = false }: { items: Crumb[]; light?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-sm ${light ? "text-milk/70" : "text-ink-mute"}`}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={item.path} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {i < items.length - 1 ? (
              <Link href={item.path} className="underline-offset-4 hover:underline">
                {item.name}
              </Link>
            ) : (
              <span aria-current="page">{item.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Shared layout for /shop, /women, /men and category pages. */
export function Listing({
  title,
  description,
  crumbs,
  products,
  categories,
}: {
  title: string;
  description: string;
  crumbs: Crumb[];
  products: Card[];
  categories: { slug: string; name: string }[];
}) {
  const sizes = sortSizes(products.flatMap((p) => p.sizes));
  const usedCategories = categories.filter((c) => products.some((p) => p.categorySlug === c.slug));
  return (
    <>
      <section className="bg-ink text-milk">
        <div className="wrap py-10 md:py-14">
          <Breadcrumbs items={crumbs} light />
          <h1 className="mt-4 text-5xl italic md:text-6xl">{title}</h1>
          {description ? <p className="mt-4 max-w-2xl text-lg text-milk/80">{description}</p> : null}
        </div>
      </section>
      <section className="wrap py-8 md:py-12">
        {/* The fallback is the plain grid, so the full list is in the HTML search engines read. */}
        <Suspense fallback={<ProductGrid products={products} priorityCount={4} />}>
          <ShopBrowser products={products} categories={usedCategories} sizes={sizes} />
        </Suspense>
      </section>
      <JsonLd data={breadcrumbLd(crumbs)} />
    </>
  );
}
