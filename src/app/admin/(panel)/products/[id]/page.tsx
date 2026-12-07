import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { ActionButton } from "@/components/admin/form";
import { ProductForm, type ProductValues } from "@/components/admin/ProductForm";
import { Notice, PageHeader } from "@/components/admin/ui";
import { deleteProduct, duplicateProduct } from "@/lib/admin/actions/products";
import { getProductForEdit, listAllCategories } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Product" };
export const instant = false;

const BLANK: ProductValues = {
  id: null,
  name: "",
  slug: "",
  categoryId: null,
  shortDescription: "",
  description: "",
  fabric: "",
  care: "",
  price: "",
  compareAtPrice: "",
  sku: "",
  images: [],
  isActive: true,
  isFeatured: false,
  isNew: true,
  isBestSeller: false,
  seoTitle: "",
  seoDescription: "",
  variants: [],
};

export default async function ProductEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const categories = (await listAllCategories()).map((c) => ({ id: c.id, name: c.name, department: c.department }));

  if (id === "new") {
    return (
      <>
        <PageHeader title="Add product" back={{ href: "/admin/products", label: "Products" }} />
        <ProductForm initial={BLANK} categories={categories} />
      </>
    );
  }

  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();
  const data = await getProductForEdit(productId);
  if (!data) notFound();
  const { product, variants } = data;
  const saved = typeof sp.saved === "string" ? sp.saved : "";

  // Sizes of the same colour are edited together in the form; `group` says which rows belong together.
  const groups: string[] = [];
  const groupOf = (color: string) => {
    const key = color.trim().toLowerCase();
    if (!groups.includes(key)) groups.push(key);
    return groups.indexOf(key);
  };

  const initial: ProductValues = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    categoryId: product.categoryId,
    shortDescription: product.shortDescription,
    description: product.description,
    fabric: product.fabric,
    care: product.care,
    price: String(product.price),
    compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : "",
    sku: product.sku,
    images: product.images ?? [],
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    isNew: product.isNew,
    isBestSeller: product.isBestSeller,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    variants: variants.map((v) => ({
      id: v.id,
      group: groupOf(v.color),
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      stock: String(v.stock),
      sku: v.sku,
      images: v.images ?? [],
      price: v.price ? String(v.price) : "",
    })),
  };

  return (
    <>
      <PageHeader title={product.name} back={{ href: "/admin/products", label: "Products" }}>
        {product.isActive && (
          <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer" className="btn btn-line min-h-10 px-4 text-sm">
            View in store
          </a>
        )}
        <form action={duplicateProduct.bind(null, product.id)}>
          <ActionButton pendingLabel="Copying…">Duplicate</ActionButton>
        </form>
      </PageHeader>

      {saved && (
        <Notice>
          Product saved. {product.isActive ? "The store is showing the latest version." : "It is hidden from the store until you switch on “Visible in the store”."}
        </Notice>
      )}

      {/* Keyed by the save time so the editor reloads with fresh variant ids after each save. */}
      <ProductForm key={saved || "initial"} initial={initial} categories={categories} />

      <div className="mt-8 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Delete this product</h2>
        <p className="mb-3 mt-0.5 text-sm text-ink-soft">
          Removes the product, its sizes and its reviews. Past orders keep their own copy of the item. To take it off the store for now, switch off “Visible in the store” instead.
        </p>
        <ConfirmButton
          action={deleteProduct.bind(null, product.id)}
          label="Delete product"
          question={`Delete “${product.name}” for good?`}
          confirmLabel="Yes, delete product"
          pendingLabel="Deleting…"
        />
      </div>
    </>
  );
}
