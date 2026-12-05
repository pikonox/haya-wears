import type { Metadata } from "next";
import { Listing } from "@/components/store/Listing";
import { getCategories, getProductCards } from "@/lib/data";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Women's Undergarments Online in Pakistan | Bras, Panties & Nightwear",
  description: "Bras, panties, nightwear, shapewear and bridal sets for women. Sizes 30A to 44DD, cash on delivery and discreet delivery across Pakistan.",
  alternates: { canonical: "/women" },
};

export default async function DepartmentPage() {
  const [products, categories] = await Promise.all([getProductCards(), getCategories()]);
  return (
    <Listing
      title="Women"
      description="Bras, panties, nightwear, shapewear and bridal sets, in sizes that are actually in stock."
      crumbs={[
        { name: "Home", path: "/" },
        { name: "Women", path: "/women" },
      ]}
      products={products.filter((p) => p.department === "women")}
      categories={categories.filter((c) => c.department === "women").map((c) => ({ slug: c.slug, name: c.name }))}
    />
  );
}
