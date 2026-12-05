import type { Metadata } from "next";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { ProductGrid } from "@/components/store/ProductCard";
import { getProductCards, type ProductCard } from "@/lib/data";

export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
};

function rank(products: ProductCard[], query: string): ProductCard[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!terms.length) return [];
  return products
    .map((p) => {
      const name = p.name.toLowerCase();
      const extra = `${p.categoryName} ${p.department} ${p.colors.map((c) => c.name).join(" ")} ${p.sizes.join(" ")}`.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (name.includes(t)) score += 3;
        else if (extra.includes(t)) score += 1;
        else return { p, score: 0 };
      }
      return { p, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p);
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="text-5xl italic md:text-6xl">Search</h1>
      <form action="/search" role="search" className="mt-7 flex max-w-2xl gap-2">
        <label className="sr-only" htmlFor="q">
          Search products
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-mute" aria-hidden="true" />
          <input id="q" name="q" type="search" className="field !rounded-full !pl-12" placeholder="Try lace bra, cotton, 36C…" autoComplete="off" />
        </div>
        <button type="submit" className="btn btn-rose">
          Search
        </button>
      </form>
      <Suspense fallback={<p className="mt-10 text-ink-mute">Searching…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim().slice(0, 80);
  const products = await getProductCards();

  if (!query) {
    return (
      <section className="mt-12">
        <h2 className="mb-7 text-3xl">Popular right now</h2>
        <ProductGrid products={products.filter((p) => p.isBestSeller).slice(0, 8)} />
      </section>
    );
  }

  const results = rank(products, query);
  return (
    <section className="mt-10" aria-live="polite">
      <p className="mb-7 text-ink-soft">
        {results.length ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${query}”` : `Nothing found for “${query}”. Try a shorter word, like “bra” or “cotton”.`}
      </p>
      {results.length ? (
        <ProductGrid products={results} priorityCount={4} />
      ) : (
        <>
          <h2 className="mb-7 text-3xl">You might like</h2>
          <ProductGrid products={products.filter((p) => p.isFeatured).slice(0, 4)} />
        </>
      )}
    </section>
  );
}
