import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Banknote, PackageCheck, RefreshCcw, Truck } from "lucide-react";
import { BuyBox } from "@/components/product/BuyBox";
import { ColourGallery, ColourPrice, ColourProvider } from "@/components/product/ColourChoice";
import { ReviewForm } from "@/components/product/ReviewForm";
import { JsonLd } from "@/components/store/JsonLd";
import { Breadcrumbs } from "@/components/store/Listing";
import { ProductGrid } from "@/components/store/ProductCard";
import { Stars } from "@/components/store/Stars";
import { getProductBySlug, getProductCards } from "@/lib/data";
import { plainText, renderMarkdown } from "@/lib/markdown";
import { formatPKR } from "@/lib/pk";
import { defaultColour, openingPrice, variantImage, variantPrice } from "@/lib/pricing";
import { breadcrumbLd, productLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { shareImage } from "@/lib/cloudinary-url";
import { absoluteUrl } from "@/lib/site";

// Fully prerendered per URL. A URL that is not built yet waits for its page (so unknown slugs return a real 404).
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  const products = await getProductCards();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const title = product.seoTitle || `${product.name} | Price in Pakistan`;
  const description =
    product.seoDescription ||
    `${product.shortDescription || plainText(product.description, 110)} ${formatPKR(openingPrice(product))}. Cash on delivery across Pakistan.`;
  return {
    title: product.seoTitle ? { absolute: product.seoTitle } : title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      url: `/product/${product.slug}`,
      images: product.images.slice(0, 4).map((url) => ({ url: shareImage(url), alt: product.name })),
    },
    other: {
      "product:price:amount": String(openingPrice(product)),
      "product:price:currency": "PKR",
    },
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const [product, settings, cards] = await Promise.all([getProductBySlug(slug), getSettings(), getProductCards()]);
  if (!product) notFound();

  const { shipping, payments, store } = settings;
  const crumbs = [
    { name: "Home", path: "/" },
    ...(product.category
      ? [
          product.category.department === "men" ? { name: "Men", path: "/men" } : { name: "Women", path: "/women" },
          { name: product.category.name, path: `/category/${product.category.slug}` },
        ]
      : [{ name: "Shop", path: "/shop" }]),
    { name: product.name, path: `/product/${product.slug}` },
  ];
  const related = cards
    .filter((c) => c.id !== product.id && c.categoryId === product.categoryId)
    .concat(cards.filter((c) => c.id !== product.id && c.categoryId !== product.categoryId && c.isBestSeller))
    .slice(0, 4);

  // A colour can bring its own photos and price; the page opens on the first colour that is in stock.
  const colourPhotos: Record<string, string[]> = {};
  const colourPrices: Record<string, number> = {};
  for (const v of product.variants) {
    if (v.images?.length) colourPhotos[v.color] ??= v.images;
    colourPrices[v.color] ??= variantPrice(product, v);
  }

  const assurances = [
    { icon: PackageCheck, text: "Plain, unmarked box. Nothing on the outside says what is inside." },
    payments.codEnabled ? { icon: Banknote, text: "Cash on delivery. Pay only when the parcel reaches you." } : null,
    {
      icon: Truck,
      text: `Delivered in ${shipping.deliveryDays}.${
        shipping.freeOver > 0 ? ` Free over ${formatPKR(shipping.freeOver)}.` : ""
      }`,
    },
    shipping.exchangeDays > 0
      ? { icon: RefreshCcw, text: `Size exchange within ${shipping.exchangeDays} days on unworn pieces.` }
      : null,
  ].filter((a) => a !== null);

  return (
    <>
      <div className="wrap pt-5 md:pt-8">
        <Breadcrumbs items={crumbs} />
      </div>

      <ColourProvider initial={defaultColour(product.variants)}>
        <div className="wrap grid gap-8 pb-14 pt-4 md:grid-cols-2 md:gap-10 md:pt-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div className="md:sticky md:top-24 md:self-start">
            <ColourGallery images={product.images} byColour={colourPhotos} name={product.name} />
          </div>

          <div>
            {product.category ? <p className="text-ink-mute">{product.category.name}</p> : null}
            <h1 className="mt-1 text-[2.3rem] md:text-5xl">{product.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <ColourPrice price={product.price} compareAt={product.compareAtPrice} byColour={colourPrices} />
              {product.reviewCount > 0 ? (
                <a href="#reviews" className="hover:opacity-80">
                  <Stars rating={product.rating} count={product.reviewCount} />
                </a>
              ) : null}
            </div>
            {product.shortDescription ? <p className="mt-5 text-lg text-ink-soft">{product.shortDescription}</p> : null}

            <div className="mt-7">
              <BuyBox
                product={{
                  id: product.id,
                  slug: product.slug,
                  name: product.name,
                  price: product.price,
                  image: product.images[0] ?? "",
                }}
                variants={product.variants.map((v) => ({
                  id: v.id,
                  size: v.size,
                  color: v.color,
                  colorHex: v.colorHex,
                  stock: v.stock,
                  price: variantPrice(product, v),
                  image: variantImage(product, v),
                }))}
                whatsapp={store.whatsapp}
                productUrl={absoluteUrl(`/product/${product.slug}`)}
              />
            </div>

            <ul className="mt-8 space-y-3 rounded-2xl bg-blush/50 p-5">
              {assurances.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 text-rose-deep" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 divide-y divide-line border-y border-line">
              {product.description ? (
                <details open className="group py-1">
                  <summary className="flex list-none items-center justify-between py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                    Details
                    <Chevron />
                  </summary>
                  <div className="prose-store pb-5 !text-base" dangerouslySetInnerHTML={{ __html: renderMarkdown(product.description) }} />
                </details>
              ) : null}
              {product.fabric || product.care ? (
                <details className="group py-1">
                  <summary className="flex list-none items-center justify-between py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                    Fabric and care
                    <Chevron />
                  </summary>
                  <dl className="space-y-2 pb-5 text-ink-soft">
                    {product.fabric ? (
                      <div>
                        <dt className="inline font-medium text-ink">Fabric: </dt>
                        <dd className="inline">{product.fabric}</dd>
                      </div>
                    ) : null}
                    {product.care ? (
                      <div>
                        <dt className="inline font-medium text-ink">Care: </dt>
                        <dd className="inline">{product.care}</dd>
                      </div>
                    ) : null}
                    {product.sku ? (
                      <div>
                        <dt className="inline font-medium text-ink">Product code: </dt>
                        <dd className="inline">{product.sku}</dd>
                      </div>
                    ) : null}
                  </dl>
                </details>
              ) : null}
              <details className="group py-1">
                <summary className="flex list-none items-center justify-between py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  Delivery and exchange
                  <Chevron />
                </summary>
                <div className="space-y-2 pb-5 text-ink-soft">
                  <p>
                    Delivery takes {shipping.deliveryDays}. Charges start at {formatPKR(Math.min(shipping.defaultRate, ...shipping.cityRates.map((r) => r.rate)))} and are shown at checkout before you order.
                  </p>
                  {shipping.exchangeDays > 0 ? (
                    <p>
                      If the size is not right, message us within {shipping.exchangeDays} days of delivery. Pieces must be unworn with tags attached.
                    </p>
                  ) : null}
                </div>
              </details>
            </div>
          </div>
        </div>
      </ColourProvider>

      <section id="reviews" className="scroll-mt-24 bg-blush/45 py-14 md:py-20" aria-labelledby="product-reviews-title">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="product-reviews-title" className="text-4xl">
                Reviews
              </h2>
              {product.reviewCount > 0 ? (
                <p className="mt-3 flex items-center gap-3">
                  <Stars rating={product.rating} size={18} />
                  <span>
                    {product.rating} out of 5 from {product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"}
                  </span>
                </p>
              ) : (
                <p className="mt-3 text-ink-soft">Nobody has reviewed this piece yet. Be the first.</p>
              )}
            </div>
          </div>
          {product.reviews.length ? (
            <ul className="mt-9 grid gap-x-10 gap-y-8 md:grid-cols-2">
              {product.reviews.map((r) => (
                <li key={r.id} className="border-t border-line pt-5">
                  <Stars rating={r.rating} />
                  <p className="mt-3">{r.body}</p>
                  <p className="mt-2 text-sm text-ink-mute">
                    {r.name}
                    {r.city ? `, ${r.city}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-10">
            <ReviewForm productId={product.id} />
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="wrap py-14 md:py-20" aria-labelledby="related-title">
          <h2 id="related-title" className="mb-9 text-4xl">
            Goes well with
          </h2>
          <ProductGrid products={related} />
        </section>
      ) : null}

      <JsonLd data={productLd(product, settings)} />
      <JsonLd data={breadcrumbLd(crumbs)} />
    </>
  );
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" className="shrink-0 transition-transform duration-300 group-open:rotate-180" aria-hidden="true">
      <path d="M2 4.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
