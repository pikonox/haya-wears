import type { ProductDetail } from "./data";
import type { AllSettings, Faq } from "./settings-schema";
import { shareImage } from "./cloudinary-url";
import { absoluteUrl, SITE_URL } from "./site";
import { toWhatsAppNumber } from "./pk";
import { plainText } from "./markdown";
import { openingPrice } from "./pricing";

type Json = Record<string, unknown>;

/** Structured data helpers. Google reads these for rich results (price, stock, stars, FAQs). */

export function organizationLd(s: AllSettings): Json {
  const sameAs = [s.store.instagram, s.store.facebook, s.store.tiktok].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#store`,
    name: s.store.name,
    url: SITE_URL,
    description: s.store.description,
    logo: s.store.logo ? absoluteUrl(shareImage(s.store.logo)) : absoluteUrl("/icon.svg"),
    email: s.store.email || undefined,
    telephone: s.store.whatsapp ? `+${toWhatsAppNumber(s.store.whatsapp)}` : undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.store.address || undefined,
      addressLocality: s.store.city,
      addressCountry: "PK",
    },
    areaServed: { "@type": "Country", name: "Pakistan" },
    currenciesAccepted: "PKR",
    paymentAccepted: "Cash on delivery, Bank transfer, JazzCash, Easypaisa",
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function websiteLd(s: AllSettings): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: s.store.name,
    inLanguage: "en-PK",
    publisher: { "@id": `${SITE_URL}/#store` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqLd(faqs: Faq[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function productLd(p: ProductDetail, s: AllSettings): Json {
  const url = absoluteUrl(`/product/${p.slug}`);
  const inStock = p.variants.some((v) => v.stock > 0);
  const colors = [...new Set(p.variants.map((v) => v.color).filter(Boolean))];
  const sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    description: p.seoDescription || p.shortDescription || plainText(p.description, 300),
    image: p.images.map((i) => absoluteUrl(shareImage(i))),
    sku: p.sku || undefined,
    category: p.category?.name,
    brand: { "@type": "Brand", name: s.store.name },
    color: colors.length ? colors.join(", ") : undefined,
    size: sizes.length ? sizes.join(", ") : undefined,
    material: p.fabric || undefined,
    aggregateRating: p.reviewCount
      ? { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviewCount }
      : undefined,
    review: !p.reviews.length ? undefined : p.reviews.slice(0, 5).map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.name },
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
      reviewBody: r.body,
    })),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "PKR",
      // The price the page opens on. Colours can have their own.
      price: openingPrice(p),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#store` },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: s.shipping.defaultRate, currency: "PKR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "PK" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 6, unitCode: "DAY" },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "PK",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: s.shipping.exchangeDays,
        returnMethod: "https://schema.org/ReturnByMail",
      },
    },
  };
}

export function articleLd(post: { title: string; excerpt: string; slug: string; coverImage: string; publishedAt: number; updatedAt: number }, s: AllSettings): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: post.coverImage ? [absoluteUrl(shareImage(post.coverImage))] : undefined,
    datePublished: new Date(post.publishedAt).toISOString(),
    dateModified: new Date(post.updatedAt).toISOString(),
    mainEntityOfPage: absoluteUrl(`/journal/${post.slug}`),
    author: { "@type": "Organization", name: s.store.name },
    publisher: { "@id": `${SITE_URL}/#store` },
  };
}
