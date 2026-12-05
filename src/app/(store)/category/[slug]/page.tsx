import { shareImage } from "@/lib/cloudinary-url";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing } from "@/components/store/Listing";
import { getCategories, getCategoryBySlug, getProductCards } from "@/lib/data";

// Fully prerendered per URL. A URL that is not built yet waits for its page (so unknown slugs return a real 404).
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.length ? categories.map((c) => ({ slug: c.slug })) : [{ slug: "all" }];
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };
  const title = category.seoTitle || `${category.name} Online in Pakistan`;
  const description =
    category.seoDescription ||
    category.description ||
    `Shop ${category.name.toLowerCase()} online in Pakistan with cash on delivery and discreet packaging.`;
  return {
    title: category.seoTitle ? { absolute: category.seoTitle } : title,
    description,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: {
      title,
      description,
      url: `/category/${category.slug}`,
      images: category.image ? [{ url: shareImage(category.image) }] : undefined,
    },
  };
}

export default async function CategoryPage({ params }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const [category, products] = await Promise.all([getCategoryBySlug(slug), getProductCards()]);
  if (!category) notFound();
  const dept = category.department === "men" ? { name: "Men", path: "/men" } : { name: "Women", path: "/women" };
  return (
    <Listing
      title={category.name}
      description={category.description}
      crumbs={[{ name: "Home", path: "/" }, dept, { name: category.name, path: `/category/${category.slug}` }]}
      products={products.filter((p) => p.categoryId === category.id)}
      categories={[]}
    />
  );
}
