"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { saveProduct } from "@/lib/admin/actions/products";
import { formatPKR, slugify } from "@/lib/pk";
import { ImageUploader } from "./ImageUploader";
import { NumberField, Payload, SaveBar, SelectField, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export type VariantValues = {
  id: number | null;
  size: string;
  color: string;
  colorHex: string;
  stock: string;
  sku: string;
};

export type ProductValues = {
  id: number | null;
  name: string;
  slug: string;
  categoryId: number | null;
  shortDescription: string;
  description: string;
  fabric: string;
  care: string;
  price: string;
  compareAtPrice: string;
  sku: string;
  images: string[];
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  seoTitle: string;
  seoDescription: string;
  variants: VariantValues[];
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ProductForm({
  initial,
  categories,
}: {
  initial: ProductValues;
  categories: { id: number; name: string; department: string }[];
}) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveProduct, initial);
  // Until the owner edits the link name, it follows the product name.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [sizeList, setSizeList] = useState("");
  const [bulkStock, setBulkStock] = useState("10");

  const variants = values.variants;
  const setVariants = (next: VariantValues[]) => set("variants", next);
  const updateVariant = (index: number, patch: Partial<VariantValues>) =>
    setVariants(variants.map((v, i) => (i === index ? { ...v, ...patch } : v)));

  /** Distinct colours already in the table, in order. */
  const colours: { color: string; colorHex: string }[] = [];
  for (const v of variants) {
    if (!colours.some((c) => c.color.toLowerCase() === v.color.toLowerCase())) colours.push({ color: v.color, colorHex: v.colorHex });
  }

  function addSizes() {
    const sizes = [...new Set(sizeList.split(",").map((s) => s.trim()).filter(Boolean))];
    if (sizes.length === 0) return;
    const palette = colours.length > 0 ? colours : [{ color: "", colorHex: "" }];
    const exists = new Set(variants.map((v) => `${v.size.toLowerCase()}|${v.color.toLowerCase()}`));
    const added: VariantValues[] = [];
    for (const c of palette) {
      for (const size of sizes) {
        const key = `${size.toLowerCase()}|${c.color.toLowerCase()}`;
        if (exists.has(key)) continue;
        exists.add(key);
        added.push({ id: null, size, color: c.color, colorHex: c.colorHex, stock: bulkStock || "0", sku: "" });
      }
    }
    if (added.length > 0) setVariants([...variants, ...added]);
    setSizeList("");
  }

  const totalStock = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  const price = Number(values.price) || 0;
  const compare = Number(values.compareAtPrice) || 0;
  const saving = compare > price && price > 0 ? Math.round(((compare - price) / compare) * 100) : 0;
  const slugPreview = slugify(values.slug || values.name) || "product-link";

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card title="Product details">
            <div className="space-y-4">
              <TextField
                label="Name"
                value={values.name}
                onChange={(v) => {
                  set("name", v);
                  if (!slugTouched) set("slug", slugify(v));
                }}
                error={err("name")}
                required
              />
              <TextField
                label="Link name"
                value={values.slug}
                onChange={(v) => {
                  setSlugTouched(true);
                  set("slug", v);
                }}
                error={err("slug")}
                hint={`The product opens at /product/${slugPreview}`}
              />
              <TextAreaField
                label="One-line summary"
                value={values.shortDescription}
                onChange={(v) => set("shortDescription", v)}
                rows={2}
                countMax={160}
                error={err("shortDescription")}
                hint="Shown under the name on the product page."
              />
              <TextAreaField
                label="Description"
                value={values.description}
                onChange={(v) => set("description", v)}
                rows={8}
                error={err("description")}
                hint="Leave a blank line between paragraphs. Start a line with a dash for a bullet point."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Fabric" value={values.fabric} onChange={(v) => set("fabric", v)} error={err("fabric")} placeholder="95% cotton, 5% elastane" />
                <TextField label="Care" value={values.care} onChange={(v) => set("care", v)} error={err("care")} placeholder="Hand wash cold" />
              </div>
            </div>
          </Card>

          <Card title="Photos" description="The first photo is the cover. The second shows when a shopper hovers over the product.">
            <ImageUploader label="Product photos" value={values.images} onChange={(urls) => set("images", urls)} multiple error={err("images")} hint="JPG, PNG or WebP up to 8 MB each. Portrait photos (4:5) look best." />
          </Card>

          <Card
            title="Sizes, colours and stock"
            description={`${variants.length} ${variants.length === 1 ? "option" : "options"}, ${totalStock} pieces in stock. Customers pick a size and colour; each row is one combination.`}
          >
            {err("variants") && <p className="mb-3 text-sm text-red-700">{err("variants")}</p>}

            {variants.length > 0 && (
              <div className="-mx-4 relative overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[38rem] text-left">
                  <thead className="text-sm text-ink-soft">
                    <tr>
                      <th scope="col" className="pb-2 pr-2 font-medium">Size</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">Colour name</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">Shade</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">In stock</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">SKU</th>
                      <th scope="col" className="pb-2">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((v, i) => {
                      const rowError = err(`variants.${i}.size`) ?? err(`variants.${i}.stock`) ?? err(`variants.${i}.colorHex`) ?? err(`variants.${i}.color`);
                      return (
                        <tr key={v.id ?? `new-${i}`} className="align-top">
                          <td className="w-24 pb-2 pr-2">
                            <input
                              aria-label={`Size, row ${i + 1}`}
                              value={v.size}
                              onChange={(e) => updateVariant(i, { size: e.target.value })}
                              className={`field min-h-11 px-3 ${err(`variants.${i}.size`) ? "border-red-400" : ""}`}
                            />
                            {rowError && <p className="mt-1 w-56 text-sm text-red-700">{rowError}</p>}
                          </td>
                          <td className="pb-2 pr-2">
                            <input
                              aria-label={`Colour name, row ${i + 1}`}
                              value={v.color}
                              onChange={(e) => updateVariant(i, { color: e.target.value })}
                              className="field min-h-11 px-3"
                            />
                          </td>
                          <td className="w-16 pb-2 pr-2">
                            <input
                              type="color"
                              aria-label={`Shade, row ${i + 1}`}
                              value={HEX.test(v.colorHex) ? v.colorHex : "#cccccc"}
                              onChange={(e) => {
                                // Changing a shade updates every row of the same colour name.
                                const name = v.color.toLowerCase();
                                setVariants(
                                  variants.map((row, j) =>
                                    j === i || (name && row.color.toLowerCase() === name) ? { ...row, colorHex: e.target.value } : row,
                                  ),
                                );
                              }}
                              className="h-11 w-12 cursor-pointer rounded-lg border border-line bg-white p-1"
                            />
                          </td>
                          <td className="w-24 pb-2 pr-2">
                            <input
                              aria-label={`Stock, row ${i + 1}`}
                              inputMode="numeric"
                              value={v.stock}
                              onChange={(e) => updateVariant(i, { stock: e.target.value.replace(/[^\d]/g, "") })}
                              className={`field min-h-11 px-3 tabular-nums ${Number(v.stock) === 0 ? "text-red-700" : ""}`}
                            />
                          </td>
                          <td className="w-36 pb-2 pr-2">
                            <input
                              aria-label={`SKU, row ${i + 1}`}
                              value={v.sku}
                              onChange={(e) => updateVariant(i, { sku: e.target.value })}
                              className="field min-h-11 px-3"
                            />
                          </td>
                          <td className="pb-2">
                            <button
                              type="button"
                              aria-label={`Remove row ${i + 1}`}
                              title="Remove this option"
                              onClick={() => setVariants(variants.filter((_, j) => j !== i))}
                              className="grid h-11 w-11 place-items-center rounded-lg border border-line text-ink-soft hover:border-red-400 hover:text-red-700"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const last = variants[variants.length - 1];
                  setVariants([...variants, { id: null, size: "", color: last?.color ?? "", colorHex: last?.colorHex ?? "", stock: "0", sku: "" }]);
                }}
                className="btn btn-line min-h-10 px-4 text-sm"
              >
                <Plus size={16} aria-hidden /> Add one option
              </button>
              <button
                type="button"
                onClick={() => {
                  const name = `Colour ${colours.filter((c) => c.color).length + 1}`;
                  const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
                  const rows = (sizes.length ? sizes : [""]).map((size) => ({ id: null, size, color: name, colorHex: "#c8245c", stock: bulkStock || "0", sku: "" }));
                  setVariants([...variants, ...rows]);
                }}
                className="btn btn-line min-h-10 px-4 text-sm"
              >
                <Plus size={16} aria-hidden /> Add a colour in every size
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-milk p-4">
              <p className="font-medium">Add several sizes at once</p>
              <p className="text-sm text-ink-soft">
                {colours.filter((c) => c.color).length > 0
                  ? `Creates each size in ${colours.filter((c) => c.color).map((c) => c.color).join(", ")}.`
                  : "Type the sizes separated by commas. Add colours first if the product comes in more than one."}
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="min-w-0 flex-1 basis-56">
                  <label htmlFor="size-list" className="label">
                    Sizes
                  </label>
                  <input
                    id="size-list"
                    value={sizeList}
                    onChange={(e) => setSizeList(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSizes();
                      }
                    }}
                    placeholder="32B, 34B, 36B or S, M, L, XL"
                    className="field"
                  />
                </div>
                <div className="w-28">
                  <label htmlFor="bulk-stock" className="label">
                    Stock each
                  </label>
                  <input
                    id="bulk-stock"
                    inputMode="numeric"
                    value={bulkStock}
                    onChange={(e) => setBulkStock(e.target.value.replace(/[^\d]/g, ""))}
                    className="field"
                  />
                </div>
                <button type="button" onClick={addSizes} disabled={!sizeList.trim()} className="btn btn-ink">
                  Add sizes
                </button>
              </div>
            </div>
          </Card>

          <Card title="Search engine listing" description="Leave empty to use the product name and summary.">
            <div className="space-y-4">
              <TextField label="Search title" value={values.seoTitle} onChange={(v) => set("seoTitle", v)} countMax={60} error={err("seoTitle")} />
              <TextAreaField
                label="Search description"
                value={values.seoDescription}
                onChange={(v) => set("seoDescription", v)}
                rows={3}
                countMax={160}
                error={err("seoDescription")}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Price">
            <div className="space-y-4">
              <NumberField label="Selling price" prefix="Rs." value={values.price} onChange={(v) => set("price", v)} error={err("price")} required />
              <NumberField
                label="Original price"
                prefix="Rs."
                value={values.compareAtPrice}
                onChange={(v) => set("compareAtPrice", v)}
                error={err("compareAtPrice")}
                hint={saving > 0 ? `Shows as ${formatPKR(compare)} crossed out, ${saving}% off.` : "Optional. Fill in to show a crossed-out price."}
              />
              <TextField label="SKU" value={values.sku} onChange={(v) => set("sku", v)} error={err("sku")} />
            </div>
          </Card>

          <Card title="Where it appears">
            <div className="space-y-4">
              <SelectField
                label="Category"
                value={values.categoryId ? String(values.categoryId) : ""}
                onChange={(v) => set("categoryId", v ? Number(v) : null)}
                error={err("categoryId")}
                options={[
                  { value: "", label: "No category" },
                  ...categories.map((c) => ({ value: String(c.id), label: `${c.department === "men" ? "Men" : "Women"} / ${c.name}` })),
                ]}
              />
              <Toggle label="Visible in the store" hint="Switch off to hide the product without deleting it." checked={values.isActive} onChange={(v) => set("isActive", v)} />
              <Toggle label="Featured on the homepage" checked={values.isFeatured} onChange={(v) => set("isFeatured", v)} />
              <Toggle label="New arrival" hint="Adds a “New” tag." checked={values.isNew} onChange={(v) => set("isNew", v)} />
              <Toggle label="Best seller" hint="Adds a “Best seller” tag." checked={values.isBestSeller} onChange={(v) => set("isBestSeller", v)} />
            </div>
          </Card>
        </div>
      </div>

      <SaveBar label={values.id ? "Save product" : "Create product"} pending={pending} state={state} />
    </form>
  );
}
