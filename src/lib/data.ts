import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import type { Category, Page, Product, Variant } from "@/db/schema";
import { variantPrice } from "@/lib/pricing";

/**
 * Storefront reads. Everything here is cached and tagged; admin actions call
 * updateTag("catalog") / updateTag("pages") so changes show up immediately.
 */

export type Swatch = { name: string; hex: string };

export type ProductCard = {
  id: number;
  slug: string;
  name: string;
  /** The lowest price among the colours. */
  price: number;
  /** True when some colours cost more than `price`, so listings say "From". */
  priceVaries: boolean;
  compareAtPrice: number | null;
  image: string;
  hoverImage: string;
  categoryId: number | null;
  categorySlug: string;
  categoryName: string;
  department: string;
  isNew: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  colors: Swatch[];
  sizes: string[];
  inStock: boolean;
  rating: number;
  reviewCount: number;
  createdAt: number;
};

export type ReviewView = { id: number; name: string; city: string; rating: number; body: string; createdAt: number };

export type ProductDetail = Product & {
  category: Category | null;
  reviews: ReviewView[];
  rating: number;
  reviewCount: number;
};

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL"];

export function sortSizes(sizes: string[]): string[] {
  const rank = (s: string) => {
    const i = SIZE_ORDER.indexOf(s.toUpperCase());
    if (i >= 0) return [0, i, ""] as const;
    const m = s.match(/^(\d+)\s*([A-Za-z]*)$/);
    if (m) return [1, Number(m[1]), m[2]] as const;
    return [2, 0, s] as const;
  };
  return [...new Set(sizes)].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    return ra[0] - rb[0] || ra[1] - rb[1] || String(ra[2]).localeCompare(String(rb[2]));
  });
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog");
  return db().categories.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).toArray();
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const all = await getCategories();
  return all.find((c) => c.slug === slug) ?? null;
}

/** Every active product as a light card. The catalogue is small enough to filter in memory. */
export async function getProductCards(): Promise<ProductCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog");

  const c = db();
  const [productRows, categoryRows, reviewRows] = await Promise.all([
    c.products.find({ isActive: true }).sort({ createdAt: -1 }).toArray(),
    c.categories.find().toArray(),
    c.reviews.find({ isApproved: true }, { projection: { _id: 0, productId: 1, rating: 1 } }).toArray(),
  ]);

  const categoriesById = new Map(categoryRows.map((c) => [c.id, c]));
  const ratings = new Map<number, { sum: number; count: number }>();
  for (const r of reviewRows) {
    const entry = ratings.get(r.productId) ?? { sum: 0, count: 0 };
    entry.sum += r.rating;
    entry.count += 1;
    ratings.set(r.productId, entry);
  }

  return productRows
    .filter((p) => {
      const category = p.categoryId ? categoriesById.get(p.categoryId) : null;
      return !category || category.isActive;
    })
    .map((p) => {
      const vs: Variant[] = p.variants ?? [];
      const category = p.categoryId ? categoriesById.get(p.categoryId) : null;
      const colors: Swatch[] = [];
      for (const v of vs) {
        if (v.color && !colors.some((c) => c.name === v.color)) colors.push({ name: v.color, hex: v.colorHex });
      }
      const rating = ratings.get(p.id);
      const prices = vs.length ? vs.map((v) => variantPrice(p, v)) : [p.price];
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        price: Math.min(...prices),
        priceVaries: Math.max(...prices) > Math.min(...prices),
        compareAtPrice: p.compareAtPrice,
        image: p.images[0] ?? "",
        hoverImage: p.images[1] ?? "",
        categoryId: p.categoryId,
        categorySlug: category?.slug ?? "",
        categoryName: category?.name ?? "",
        department: category?.department ?? "",
        isNew: p.isNew,
        isBestSeller: p.isBestSeller,
        isFeatured: p.isFeatured,
        colors,
        sizes: sortSizes(vs.filter((v) => v.stock > 0).map((v) => v.size)),
        inStock: vs.some((v) => v.stock > 0),
        rating: rating ? Math.round((rating.sum / rating.count) * 10) / 10 : 0,
        reviewCount: rating?.count ?? 0,
        createdAt: p.createdAt,
      };
    });
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog");

  const c = db();
  const product = await c.products.findOne({ slug, isActive: true });
  if (!product) return null;

  const [category, reviewRows] = await Promise.all([
    product.categoryId ? c.categories.findOne({ _id: product.categoryId }) : null,
    c.reviews.find({ productId: product.id, isApproved: true }).sort({ createdAt: -1 }).toArray(),
  ]);

  const reviewCount = reviewRows.length;
  const rating = reviewCount ? Math.round((reviewRows.reduce((s, r) => s + r.rating, 0) / reviewCount) * 10) / 10 : 0;

  return {
    ...product,
    category,
    reviews: reviewRows.map((r) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      rating: r.rating,
      body: r.body,
      createdAt: r.createdAt,
    })),
    rating,
    reviewCount,
  };
}

export async function getPageBySlug(slug: string, type: "page" | "post"): Promise<Page | null> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  return db().pages.findOne({ slug, type, isPublished: true });
}

export type PageLink = { slug: string; title: string; showInFooter: boolean; updatedAt: number };

export async function getPageLinks(): Promise<PageLink[]> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  return db()
    .pages.find({ type: "page", isPublished: true })
    .sort({ _id: 1 })
    .project<PageLink>({ _id: 0, slug: 1, title: 1, showInFooter: 1, updatedAt: 1 })
    .toArray();
}

export type PostCard = {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  publishedAt: number;
  updatedAt: number;
};

export async function getPosts(): Promise<PostCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  return db()
    .pages.find({ type: "post", isPublished: true })
    .sort({ publishedAt: -1 })
    .project<PostCard>({ _id: 0, slug: 1, title: 1, excerpt: 1, coverImage: 1, publishedAt: 1, updatedAt: 1 })
    .toArray();
}

/** Year for the footer, cached so prerendering never reads the clock per request. */
export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
