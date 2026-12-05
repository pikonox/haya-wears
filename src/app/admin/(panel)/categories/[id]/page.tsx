import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryForm, type CategoryValues } from "@/components/admin/CategoryForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Notice, PageHeader } from "@/components/admin/ui";
import { countProductsInCategory, getCategory } from "@/lib/admin/queries";
import { deleteCategory } from "@/lib/admin/actions/catalog";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Category" };
export const instant = false;

const BLANK: CategoryValues = {
  id: null,
  name: "",
  slug: "",
  department: "women",
  description: "",
  image: "",
  sortOrder: "0",
  isActive: true,
  seoTitle: "",
  seoDescription: "",
};

export default async function CategoryEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  if (id === "new") {
    return (
      <>
        <PageHeader title="Add category" back={{ href: "/admin/categories", label: "Categories" }} />
        <CategoryForm initial={BLANK} />
      </>
    );
  }

  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) notFound();
  const category = await getCategory(categoryId);
  if (!category) notFound();
  const productCount = await countProductsInCategory(categoryId);

  const initial: CategoryValues = {
    id: category.id,
    name: category.name,
    slug: category.slug,
    department: category.department === "men" ? "men" : "women",
    description: category.description,
    image: category.image,
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
  };

  return (
    <>
      <PageHeader title={category.name} back={{ href: "/admin/categories", label: "Categories" }}>
        {category.isActive && (
          <a href={`/category/${category.slug}`} target="_blank" rel="noreferrer" className="btn btn-line min-h-10 px-4 text-sm">
            View in store
          </a>
        )}
      </PageHeader>

      {sp.saved && <Notice>Category created.</Notice>}

      <CategoryForm initial={initial} />

      <div className="mt-8 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Delete this category</h2>
        {productCount > 0 ? (
          <p className="mt-0.5 text-ink-soft">
            {productCount} {productCount === 1 ? "product uses" : "products use"} this category, so it cannot be deleted. Move{" "}
            {productCount === 1 ? "it" : "them"} to another category first, or switch off “Visible in the store” to hide it.{" "}
            <Link href={`/admin/products?category=${category.id}`} className="font-medium text-rose hover:underline">
              Show {productCount === 1 ? "that product" : "those products"}
            </Link>
          </p>
        ) : (
          <>
            <p className="mb-3 mt-0.5 text-sm text-ink-soft">No products use this category, so it is safe to remove.</p>
            <ConfirmButton
              action={deleteCategory.bind(null, category.id)}
              label="Delete category"
              question={`Delete “${category.name}”?`}
              confirmLabel="Yes, delete category"
              pendingLabel="Deleting…"
            />
          </>
        )}
      </div>
    </>
  );
}
