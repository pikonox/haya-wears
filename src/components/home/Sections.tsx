import Image from "next/image";
import Link from "next/link";
import type { ProductCard } from "@/lib/data";
import type { Faq, Promise_, Testimonial } from "@/lib/settings-schema";
import { ProductGrid } from "@/components/store/ProductCard";
import { Stars } from "@/components/store/Stars";

export function ProductShelf({
  id,
  title,
  text,
  products,
  href,
  linkLabel,
  tinted = false,
}: {
  id: string;
  title: string;
  text: string;
  products: ProductCard[];
  href: string;
  linkLabel: string;
  tinted?: boolean;
}) {
  if (!products.length) return null;
  return (
    <section className={`py-14 md:py-20 ${tinted ? "bg-blush/45" : ""}`} aria-labelledby={id}>
      <div className="wrap">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <h2 id={id} className="text-4xl md:text-5xl">
              {title}
            </h2>
            {text ? <p className="mt-3 max-w-lg text-ink-soft">{text}</p> : null}
          </div>
          <Link href={href} className="underline underline-offset-4 hover:text-rose">
            {linkLabel}
          </Link>
        </div>
        <ProductGrid products={products} />
      </div>
    </section>
  );
}

export function Promises({ items }: { items: Promise_[] }) {
  const list = items.filter((i) => i.title);
  if (!list.length) return null;
  return (
    <section className="wrap py-14 md:py-20" aria-label="Why shop with us">
      <ul className="grid gap-10 md:grid-cols-3 md:gap-12">
        {list.map((item) => (
          <li key={item.title} className="border-t border-gold pt-6">
            <h3 className="text-[1.7rem] italic">{item.title}</h3>
            <p className="mt-3 text-ink-soft">{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Editorial({
  title,
  text,
  image,
  ctaLabel,
  ctaHref,
}: {
  title: string;
  text: string;
  image: string;
  ctaLabel: string;
  ctaHref: string;
}) {
  if (!title) return null;
  return (
    <section className="wrap py-14 md:py-20" aria-labelledby="editorial-title">
      <div className="grid overflow-hidden rounded-[2rem] bg-blush md:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col justify-center p-8 md:p-14 lg:p-20">
          <h2 id="editorial-title" className="text-4xl md:text-[3.25rem]">
            {title}
          </h2>
          <p className="mt-5 max-w-md text-lg text-ink-soft">{text}</p>
          {ctaLabel ? (
            <Link href={ctaHref || "/size-guide"} className="btn btn-ink mt-8 self-start">
              {ctaLabel}
            </Link>
          ) : null}
        </div>
        <div className="relative min-h-72 md:min-h-[30rem]">
          {image ? (
            <Image src={image} alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" />
          ) : (
            <TapeMeasure />
          )}
        </div>
      </div>
    </section>
  );
}

/** Stand-in artwork for the size-guide block until a photo is uploaded: a coiled measuring tape. */
function TapeMeasure() {
  const ticks = Array.from({ length: 60 }, (_, i) => i);
  return (
    <div className="absolute inset-0 grid place-items-center bg-rose-deep" aria-hidden="true">
      <svg viewBox="-110 -110 220 220" className="h-[78%] w-[78%]">
        <circle r="92" fill="none" stroke="var(--blush)" strokeWidth="26" />
        <circle r="92" fill="none" stroke="var(--rose-deep)" strokeWidth="0.6" opacity="0.5" />
        {ticks.map((i) => {
          const a = (i / 60) * Math.PI * 2;
          const long = i % 5 === 0;
          const r1 = 105;
          const r2 = long ? 93 : 98;
          return (
            <line
              key={i}
              x1={(Math.cos(a) * r1).toFixed(2)}
              y1={(Math.sin(a) * r1).toFixed(2)}
              x2={(Math.cos(a) * r2).toFixed(2)}
              y2={(Math.sin(a) * r2).toFixed(2)}
              stroke="var(--ink)"
              strokeWidth={long ? 1.4 : 0.7}
            />
          );
        })}
        {[30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52].map((n, i) => {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          return (
            <text
              key={n}
              x={(Math.cos(a) * 86).toFixed(2)}
              y={(Math.sin(a) * 86).toFixed(2)}
              fontSize="9"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--ink)"
              fontFamily="var(--font-jost), sans-serif"
            >
              {n}
            </text>
          );
        })}
        <text textAnchor="middle" y="-4" fontSize="34" fill="var(--blush)" fontStyle="italic" fontFamily="var(--font-bodoni), serif">
          34C
        </text>
        <text textAnchor="middle" y="18" fontSize="9" fill="var(--blush)" opacity="0.8" fontFamily="var(--font-jost), sans-serif">
          found in 30 seconds
        </text>
      </svg>
    </div>
  );
}

export function Testimonials({ items }: { items: Testimonial[] }) {
  const list = items.filter((t) => t.text);
  if (!list.length) return null;
  return (
    <section className="bg-blush/45 py-14 md:py-20" aria-labelledby="reviews-title">
      <div className="wrap">
        <h2 id="reviews-title" className="text-4xl md:text-5xl">
          From women who ordered
        </h2>
        <ul className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
          {list.map((t, i) => (
            <li key={i}>
              <figure>
                <Stars rating={t.rating} size={15} />
                <blockquote className="mt-4 font-display text-[1.45rem] italic leading-snug">“{t.text}”</blockquote>
                <figcaption className="mt-4 text-ink-soft">
                  {t.name}, {t.city}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FaqList({ faqs, title = "Questions, answered" }: { faqs: Faq[]; title?: string }) {
  const list = faqs.filter((f) => f.q && f.a);
  if (!list.length) return null;
  return (
    <section className="wrap py-14 md:py-20" aria-labelledby="faq-title">
      <div className="grid gap-8 md:grid-cols-[1fr_1.6fr] md:gap-16">
        <h2 id="faq-title" className="text-4xl md:text-5xl">
          {title}
        </h2>
        <div className="divide-y divide-line border-y border-line">
          {list.map((f, i) => (
            <details key={i} className="group py-1">
              <summary className="flex list-none items-center justify-between gap-6 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden="true"
                  className="relative size-4 shrink-0 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-current after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-current after:transition-transform after:duration-300 group-open:after:rotate-90"
                />
              </summary>
              <p className="max-w-2xl pb-5 text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
