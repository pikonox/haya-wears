import type { Metadata } from "next";
import { Listing } from "@/components/store/Listing";
import { getCategories, getProductCards } from "@/lib/data";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Shop All Undergarments Online in Pakistan",
  description:
    "Browse every bra, panty, nightwear set, shapewear piece and men's essential. Filter by size and price. Cash on delivery and plain packaging across Pakistan.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProductCards(), getCategories()]);
  return (
    <Listing
      title="Everything"
      description="Every piece we stock, for her and for him. Filter by size to see only what is ready to ship."
      crumbs={[
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
      ]}
      products={products}
      categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
    />
  );
}
