import type { Metadata } from "next";
import { Listing } from "@/components/store/Listing";
import { getCategories, getProductCards } from "@/lib/data";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Men's Underwear & Vests Online in Pakistan",
  description: "Boxers, trunks, briefs and cotton vests for men. Multi-packs with cash on delivery across Pakistan.",
  alternates: { canonical: "/men" },
};

export default async function DepartmentPage() {
  const [products, categories] = await Promise.all([getProductCards(), getCategories()]);
  return (
    <Listing
      title="Men"
      description="Boxers, trunks, briefs and vests in soft stretch cotton."
      crumbs={[
        { name: "Home", path: "/" },
        { name: "Men", path: "/men" },
      ]}
      products={products.filter((p) => p.department === "men")}
      categories={categories.filter((c) => c.department === "men").map((c) => ({ slug: c.slug, name: c.name }))}
    />
  );
}
