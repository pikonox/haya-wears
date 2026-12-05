import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/db/schema";

export function CategoryRail({ categories }: { categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className="py-14 md:py-20" aria-labelledby="categories-title">
      <div className="wrap flex items-end justify-between gap-6">
        <h2 id="categories-title" className="text-4xl md:text-5xl">
          Shop by drawer
        </h2>
        <Link href="/shop" className="hidden shrink-0 underline underline-offset-4 hover:text-rose sm:block">
          See everything
        </Link>
      </div>
      <ul className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-px-[1.125rem] px-[1.125rem] md:gap-5 md:scroll-px-10 md:px-10 xl:px-[max(2.5rem,calc((100vw-82rem)/2+2.5rem))]">
        {categories.map((c) => (
          <li key={c.id} className="w-[62vw] max-w-[17rem] shrink-0 snap-start sm:w-[15.5rem]">
            <Link href={`/category/${c.slug}`} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden rounded-t-[9rem] rounded-b-[1.25rem] bg-blush">
                {c.image ? (
                  <Image
                    src={c.image}
                    alt=""
                    fill
                    sizes="(min-width: 640px) 248px, 62vw"
                    className="object-cover transition-transform duration-[900ms] ease-silk group-hover:scale-[1.06]"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" aria-hidden="true" />
                <p className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <span className="block font-display text-[1.75rem] italic leading-tight">{c.name}</span>
                  <span className="text-sm text-white/80">{c.department === "men" ? "For him" : "For her"}</span>
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
