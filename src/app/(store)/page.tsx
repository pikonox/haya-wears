import Image from "next/image";
import Link from "next/link";
import { CategoryRail } from "@/components/home/CategoryRail";
import { Hero } from "@/components/home/Hero";
import { ParcelSection } from "@/components/home/ParcelSection";
import { Ribbon } from "@/components/home/Ribbon";
import { Editorial, FaqList, ProductShelf, Promises, Testimonials } from "@/components/home/Sections";
import { JsonLd } from "@/components/store/JsonLd";
import { getCategories, getPosts, getProductCards } from "@/lib/data";
import { formatPKR } from "@/lib/pk";
import { faqLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const ensureStatic = "navigation";

export default async function HomePage() {
  const [settings, categories, products, posts] = await Promise.all([
    getSettings(),
    getCategories(),
    getProductCards(),
    getPosts(),
  ]);
  const { home, shipping } = settings;

  // Shelves show full rows of four: best sellers first, topped up with featured pieces.
  const fullRows = <T,>(list: T[], max: number) => list.slice(0, Math.min(max, Math.max(4, Math.floor(list.length / 4) * 4)));
  const ranked = [
    ...products.filter((p) => p.isBestSeller),
    ...products.filter((p) => !p.isBestSeller && p.isFeatured),
    ...products.filter((p) => !p.isBestSeller && !p.isFeatured),
  ].filter((p) => p.inStock);
  const featured = fullRows(ranked, 8);
  const fresh = fullRows(
    [...products.filter((p) => p.isNew), ...products.filter((p) => !p.isNew)].filter((p) => p.inStock),
    4,
  );
  const deliveryNote = [
    shipping.freeOver > 0 ? `Free delivery over ${formatPKR(shipping.freeOver)}` : "",
    settings.payments.codEnabled ? "Cash on delivery" : "",
    `Arrives in ${shipping.deliveryDays}`,
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <>
      <Hero hero={home.hero} deliveryNote={`${deliveryNote}.`} />
      <Ribbon items={home.ribbon} />
      <CategoryRail categories={categories} />
      <ProductShelf
        id="bestsellers-title"
        title={home.featuredTitle}
        text={home.featuredText}
        products={featured}
        href="/shop?sort=popular"
        linkLabel="All best sellers"
        tinted
      />
      <ParcelSection title={home.parcelTitle} text={home.parcelText} sender={home.parcelSender} />
      <Promises items={home.promises} />
      <ProductShelf
        id="new-title"
        title={home.newTitle}
        text={home.newText}
        products={fresh}
        href="/shop?sort=new"
        linkLabel="All new arrivals"
      />
      <Editorial
        title={home.editorialTitle}
        text={home.editorialText}
        image={home.editorialImage}
        ctaLabel={home.editorialCtaLabel}
        ctaHref={home.editorialCtaHref}
      />
      <Testimonials items={home.testimonials} />

      {posts.length ? (
        <section className="wrap py-14 md:py-20" aria-labelledby="journal-title">
          <div className="mb-9 flex items-end justify-between gap-6">
            <h2 id="journal-title" className="text-4xl md:text-5xl">
              From the journal
            </h2>
            <Link href="/journal" className="shrink-0 underline underline-offset-4 hover:text-rose">
              All articles
            </Link>
          </div>
          <ul className="grid gap-8 md:grid-cols-2">
            {posts.slice(0, 2).map((post) => (
              <li key={post.slug}>
                <Link href={`/journal/${post.slug}`} className="group grid gap-5 sm:grid-cols-[11rem_1fr] sm:items-center">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-blush sm:aspect-square">
                    {post.coverImage ? (
                      <Image
                        src={post.coverImage}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 176px, 100vw"
                        className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105"
                      />
                    ) : null}
                  </div>
                  <div>
                    <h3 className="text-2xl group-hover:text-rose">{post.title}</h3>
                    <p className="mt-2 text-ink-soft">{post.excerpt}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <FaqList faqs={home.faqs} />
      {home.faqs.length ? <JsonLd data={faqLd(home.faqs.filter((f) => f.q && f.a))} /> : null}
    </>
  );
}
