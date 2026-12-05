import type { MetadataRoute } from "next";
import { getCategories, getPageLinks, getPosts, getProductCards } from "@/lib/data";
import { shareImage } from "@/lib/cloudinary-url";
import { absoluteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, pages, posts] = await Promise.all([
    getProductCards(),
    getCategories(),
    getPageLinks(),
    getPosts(),
  ]);
  const newest = products.reduce((max, p) => Math.max(max, p.createdAt), 0) || undefined;
  const date = (ms?: number) => (ms ? new Date(ms) : undefined);

  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1, lastModified: date(newest) },
    { url: absoluteUrl("/shop"), changeFrequency: "daily", priority: 0.9, lastModified: date(newest) },
    { url: absoluteUrl("/women"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/men"), changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/size-guide"), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/journal"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/track"), changeFrequency: "yearly", priority: 0.2 },
    ...categories.map((c) => ({
      url: absoluteUrl(`/category/${c.slug}`),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: absoluteUrl(`/product/${p.slug}`),
      lastModified: date(p.createdAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: p.image ? [absoluteUrl(shareImage(p.image))] : undefined,
    })),
    ...posts.map((p) => ({
      url: absoluteUrl(`/journal/${p.slug}`),
      lastModified: date(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...pages.map((p) => ({
      url: absoluteUrl(`/${p.slug}`),
      lastModified: date(p.updatedAt),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
