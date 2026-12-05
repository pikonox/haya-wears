"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { ProductCard as Card } from "@/lib/data";
import { ProductCard } from "./ProductCard";

type CategoryOption = { slug: string; name: string };

const SORTS = [
  ["featured", "Featured"],
  ["new", "Newest first"],
  ["popular", "Best sellers"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
] as const;

const PRICES = [
  ["", "Any price"],
  ["0-1500", "Under Rs. 1,500"],
  ["1500-3000", "Rs. 1,500 to 3,000"],
  ["3000-", "Over Rs. 3,000"],
] as const;

const PAGE = 24;

function applyFilters(
  products: Card[],
  f: { cat: string; size: string; price: string; sale: boolean; sort: string },
): Card[] {
  let list = products;
  if (f.cat) list = list.filter((p) => p.categorySlug === f.cat);
  if (f.size) list = list.filter((p) => p.sizes.includes(f.size));
  if (f.sale) list = list.filter((p) => p.compareAtPrice && p.compareAtPrice > p.price);
  if (f.price) {
    const [min, max] = f.price.split("-").map((n) => (n === "" ? null : Number(n)));
    list = list.filter((p) => (min === null || p.price >= min) && (max === null || p.price <= max));
  }
  const sorted = [...list];
  switch (f.sort) {
    case "new":
      sorted.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.createdAt - a.createdAt);
      break;
    case "popular":
      sorted.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || b.reviewCount - a.reviewCount);
      break;
    case "price-asc":
      sorted.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price);
      break;
    default:
      sorted.sort(
        (a, b) =>
          Number(b.inStock) - Number(a.inStock) || Number(b.isFeatured) - Number(a.isFeatured) || b.createdAt - a.createdAt,
      );
  }
  return sorted;
}

export function ShopBrowser({
  products,
  categories,
  sizes,
}: {
  products: Card[];
  /** Empty hides the category filter (used on category pages). */
  categories: CategoryOption[];
  sizes: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [shown, setShown] = useState(PAGE);

  const filters = {
    cat: categories.length ? (params.get("cat") ?? "") : "",
    size: params.get("size") ?? "",
    price: params.get("price") ?? "",
    sale: params.get("sale") === "1",
    sort: params.get("sort") ?? "featured",
  };
  const key = `${filters.cat}|${filters.size}|${filters.price}|${filters.sale}|${filters.sort}`;
  const [lastKey, setLastKey] = useState(key);
  if (lastKey !== key) {
    setLastKey(key);
    setShown(PAGE);
  }

  const list = useMemo(
    () => applyFilters(products, filters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, key],
  );
  const active = Boolean(filters.cat || filters.size || filters.price || filters.sale);

  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value && !(name === "sort" && value === "featured")) next.set(name, value);
    else next.delete(name);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const selectClass =
    "h-11 rounded-full border border-line bg-white pl-4 pr-9 text-[0.95rem] appearance-none bg-no-repeat bg-[right_0.9rem_center] bg-[length:0.65rem] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 6%22><path d=%22M1 1l4 4 4-4%22 fill=%22none%22 stroke=%22%23555%22 stroke-width=%221.5%22/></svg>')]";

  return (
    <div>
      {categories.length > 1 ? (
        <ul className="no-scrollbar -mx-[1.125rem] mb-4 flex gap-2 overflow-x-auto px-[1.125rem] md:mx-0 md:flex-wrap md:px-0">
          {[{ slug: "", name: "All" }, ...categories].map((c) => {
            const on = filters.cat === c.slug;
            return (
              <li key={c.slug || "all"} className="shrink-0">
                <button
                  type="button"
                  onClick={() => update("cat", c.slug)}
                  aria-pressed={on}
                  className={`h-11 rounded-full border px-4 text-[0.95rem] transition-colors ${
                    on ? "border-ink bg-ink text-milk" : "border-line bg-white hover:border-ink"
                  }`}
                >
                  {c.name}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mb-7 flex flex-wrap items-center gap-2">
        {sizes.length ? (
          <label>
            <span className="sr-only">Size</span>
            <select className={selectClass} value={filters.size} onChange={(e) => update("size", e.target.value)}>
              <option value="">Any size</option>
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          <span className="sr-only">Price</span>
          <select className={selectClass} value={filters.price} onChange={(e) => update("price", e.target.value)}>
            {PRICES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => update("sale", filters.sale ? "" : "1")}
          aria-pressed={filters.sale}
          className={`h-11 rounded-full border px-4 text-[0.95rem] transition-colors ${
            filters.sale ? "border-rose bg-rose text-white" : "border-line bg-white hover:border-ink"
          }`}
        >
          On sale
        </button>
        <label className="ml-auto">
          <span className="sr-only">Sort by</span>
          <select className={selectClass} value={filters.sort} onChange={(e) => update("sort", e.target.value)}>
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="mb-5 text-sm text-ink-mute" aria-live="polite">
        {list.length} {list.length === 1 ? "style" : "styles"}
        {active ? (
          <>
            {" "}
            <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="ml-2 underline underline-offset-4">
              Clear filters
            </button>
          </>
        ) : null}
      </p>

      {list.length ? (
        <>
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
            {list.slice(0, shown).map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
          {shown < list.length ? (
            <div className="mt-12 text-center">
              <button type="button" className="btn btn-line" onClick={() => setShown((n) => n + PAGE)}>
                Show {Math.min(PAGE, list.length - shown)} more
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="rounded-3xl bg-blush/50 px-6 py-16 text-center">
          <p className="text-lg">Nothing matches those filters.</p>
          <button type="button" className="btn btn-ink mt-5" onClick={() => router.replace(pathname, { scroll: false })}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
