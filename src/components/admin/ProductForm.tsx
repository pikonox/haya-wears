"use client";

import { Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { saveProduct } from "@/lib/admin/actions/products";
import { thumbnail } from "@/lib/cloudinary-url";
import { formatPKR, slugify } from "@/lib/pk";
import { ImageUploader } from "./ImageUploader";
import { NumberField, Payload, SaveBar, SelectField, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export type VariantValues = {
  id: number | null;
  /** Rows with the same number are sizes of one colour and share its name, code, photos and price. */
  group: number;
  size: string;
  color: string;
  colorHex: string;
  stock: string;
  sku: string;
  /** Photos of this colour. Empty: the product's own photos are shown. */
  images: string[];
  /** Price of this colour. Empty: the product's price is used. */
  price: string;
};

/** What the sizes of one colour have in common. */
type ColourDetails = Pick<VariantValues, "color" | "colorHex" | "images" | "price">;
type Colour = ColourDetails & { group: number; rows: number[] };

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
const NEW_SHADE = "#c8245c";
const COLOUR_PHOTOS = 6;

/** Tidies a typed colour code: "E60000" and "#e00" both become a full code with its hash. Anything else is left for the owner to fix. */
function tidyHex(input: string): string {
  const raw = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(raw)) return `#${[...raw].map((ch) => ch + ch).join("")}`.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw}`.toLowerCase();
  return input.trim();
}

export function ProductForm({
  initial,
  categories,
}: {
  initial: ProductValues;
  categories: { id: number; name: string; department: string }[];
}) {
  const { values, set, setValues, state, formAction, pending, err } = useAdminForm(saveProduct, initial);
  // Until the owner edits the link name, it follows the product name.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [sizeList, setSizeList] = useState("");
  const [bulkStock, setBulkStock] = useState("10");

  const variants = values.variants;
  // Always built from the latest rows, so a photo that finishes uploading cannot undo what was typed meanwhile.
  const changeVariants = (change: (rows: VariantValues[]) => VariantValues[]) =>
    setValues((prev) => ({ ...prev, variants: change(prev.variants) }));
  const updateVariant = (index: number, patch: Partial<VariantValues>) =>
    changeVariants((rows) => rows.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  const updateColour = (group: number, patch: Partial<ColourDetails>) =>
    changeVariants((rows) => rows.map((v) => (v.group === group ? { ...v, ...patch } : v)));

  /** Ticks or unticks one of the product's photos for a colour. */
  const togglePhoto = (group: number, url: string) =>
    changeVariants((rows) => {
      const current = rows.find((v) => v.group === group)?.images ?? [];
      const next = current.includes(url) ? current.filter((u) => u !== url) : current.length < COLOUR_PHOTOS ? [...current, url] : current;
      return rows.map((v) => (v.group === group ? { ...v, images: next } : v));
    });

  /** The colours in the table, in order, each with the rows (sizes) that belong to it. */
  const colours: Colour[] = [];
  variants.forEach((v, i) => {
    const known = colours.find((c) => c.group === v.group);
    if (known) known.rows.push(i);
    else colours.push({ group: v.group, color: v.color, colorHex: v.colorHex, images: v.images, price: v.price, rows: [i] });
  });
  const named = colours.filter((c) => c.color.trim());
  const nextGroup = Math.max(-1, ...variants.map((v) => v.group)) + 1;

  function addColour() {
    const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
    const rows: VariantValues[] = (sizes.length ? sizes : [""]).map((size) => ({
      id: null,
      group: nextGroup,
      size,
      color: `Colour ${named.length + 1}`,
      colorHex: NEW_SHADE,
      stock: bulkStock || "0",
      sku: "",
      images: [],
      price: "",
    }));
    changeVariants((current) => [...current, ...rows]);
  }

  function addSizes() {
    const sizes = [...new Set(sizeList.split(",").map((s) => s.trim()).filter(Boolean))];
    if (sizes.length === 0) return;
    const palette: (ColourDetails & { group: number })[] =
      colours.length > 0 ? colours : [{ group: nextGroup, color: "", colorHex: "", images: [], price: "" }];
    const exists = new Set(variants.map((v) => `${v.size.toLowerCase()}|${v.group}`));
    const added: VariantValues[] = [];
    for (const c of palette) {
      for (const size of sizes) {
        const key = `${size.toLowerCase()}|${c.group}`;
        if (exists.has(key)) continue;
        exists.add(key);
        added.push({ id: null, group: c.group, size, color: c.color, colorHex: c.colorHex, stock: bulkStock || "0", sku: "", images: c.images, price: c.price });
      }
    }
    if (added.length > 0) changeVariants((current) => [...current, ...added]);
    setSizeList("");
  }

  /** The first problem the server found with a colour's own details, whichever of its sizes reported it. */
  const colourError = (c: Colour, field: "color" | "colorHex" | "price" | "images") => {
    for (const i of c.rows) {
      const direct = err(`variants.${i}.${field}`);
      if (direct) return direct;
      if (field === "images") {
        for (let n = 0; n < c.images.length; n++) {
          const one = err(`variants.${i}.images.${n}`);
          if (one) return one;
        }
      }
    }
    return undefined;
  };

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

          <Card title="Photos" description="The first photo is the cover. The second shows when a shopper hovers over the product. Under Colours below, tick which of these photos show which colour.">
            <ImageUploader label="Product photos" value={values.images} onChange={(urls) => set("images", urls)} multiple error={err("images")} hint="JPG, PNG or WebP up to 8 MB each. Portrait photos (4:5) look best." />
          </Card>

          <Card
            title="Colours"
            description="Each colour has its own colour code and can have its own photos and price. A product in one colour only needs the code, or nothing at all."
          >
            {colours.length === 0 ? (
              <p className="text-ink-soft">No colours yet. Add one here, or add sizes below first if the product comes in a single colour.</p>
            ) : (
              <ul className="space-y-3">
                {colours.map((c, n) => {
                  const code = c.colorHex.trim();
                  const codeError = colourError(c, "colorHex") ?? (code && !HEX.test(tidyHex(code)) ? "Use a code like #e60000." : undefined);
                  const label = c.color.trim() || `colour ${n + 1}`;
                  return (
                    // Keyed by the colour's number, not its name, so the box keeps its place while the name is typed.
                    <li key={c.group} className="rounded-2xl border border-line bg-milk/60 p-3 sm:p-4">
                      <div className="flex flex-wrap items-start gap-3">
                        <TextField
                          label="Colour name"
                          value={c.color}
                          onChange={(v) => updateColour(c.group, { color: v })}
                          error={colourError(c, "color")}
                          placeholder="Red"
                          className="min-w-0 flex-1 basis-40"
                        />
                        <div className="w-44">
                          <label htmlFor={`colour-code-${c.group}`} className="label">
                            Colour code
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              aria-label={`Pick the shade of ${label}`}
                              title="Pick a shade"
                              value={HEX.test(tidyHex(code)) ? tidyHex(code) : "#cccccc"}
                              onChange={(e) => updateColour(c.group, { colorHex: e.target.value })}
                              className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-line bg-card p-1"
                            />
                            <input
                              id={`colour-code-${c.group}`}
                              value={c.colorHex}
                              onChange={(e) => updateColour(c.group, { colorHex: e.target.value })}
                              onBlur={() => updateColour(c.group, { colorHex: tidyHex(c.colorHex) })}
                              placeholder="#e60000"
                              spellCheck={false}
                              autoCapitalize="off"
                              maxLength={7}
                              aria-invalid={codeError ? true : undefined}
                              className={`field min-w-0 px-3 font-mono text-[0.95rem] ${codeError ? "border-red-400" : ""}`}
                            />
                          </div>
                          {codeError && <p className="mt-1 text-sm text-red-700">{codeError}</p>}
                        </div>
                        <NumberField
                          label="Price for this colour"
                          prefix="Rs."
                          value={c.price}
                          onChange={(v) => updateColour(c.group, { price: v })}
                          error={colourError(c, "price")}
                          placeholder={values.price || undefined}
                          className="w-44"
                        />
                        {colours.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove ${label} and its sizes`}
                            title="Remove this colour and its sizes"
                            onClick={() => changeVariants((rows) => rows.filter((v) => v.group !== c.group))}
                            className="mt-[1.65rem] grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-card text-ink-soft hover:border-red-400 hover:text-red-700"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-ink-mute">
                        {c.price && Number(c.price) > 0
                          ? `Customers pay ${formatPKR(Number(c.price))} for this colour.`
                          : price > 0
                            ? `Price is optional. Left empty, this colour costs ${formatPKR(price)} like the product.`
                            : "Price is optional. Left empty, this colour costs the same as the product."}
                      </p>
                      <div className="mt-4">
                        <ImageUploader
                          label={`Photos of ${label}`}
                          value={c.images}
                          onChange={(urls) => updateColour(c.group, { images: urls })}
                          multiple
                          max={COLOUR_PHOTOS}
                          error={colourError(c, "images")}
                          hint={`Optional, up to ${COLOUR_PHOTOS}. The store switches to these when a shopper picks this colour.`}
                        />
                      </div>
                      {values.images.length > 0 && (
                        <div className="mt-4">
                          <p className="label" id={`pick-${c.group}`}>
                            Or tick the product photos that show {label}
                          </p>
                          <ul aria-labelledby={`pick-${c.group}`} className="flex flex-wrap gap-2">
                            {values.images.map((url, i) => {
                              const on = c.images.includes(url);
                              const full = !on && c.images.length >= COLOUR_PHOTOS;
                              // Another colour that already uses this photo, so the owner can see it is taken.
                              const other = colours.find((o) => o.group !== c.group && o.images.includes(url));
                              return (
                                <li key={url}>
                                  <button
                                    type="button"
                                    aria-pressed={on}
                                    disabled={full}
                                    title={on ? `Shows ${label}. Click to untick.` : other ? `Already ticked for ${other.color.trim() || "another colour"}` : `Tick if this photo shows ${label}`}
                                    onClick={() => togglePhoto(c.group, url)}
                                    className={`relative block w-16 overflow-hidden rounded-lg border-2 transition-opacity disabled:opacity-35 ${on ? "border-rose" : "border-transparent opacity-70 hover:opacity-100"}`}
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={thumbnail(url, 160)} alt={`Product photo ${i + 1}`} loading="lazy" className="aspect-[4/5] w-full bg-blush object-cover" />
                                    {on && (
                                      <span aria-hidden className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-rose text-white">
                                        <Check size={13} strokeWidth={3} />
                                      </span>
                                    )}
                                    {!on && other && HEX.test(tidyHex(other.colorHex)) && (
                                      <span aria-hidden className="absolute left-1 top-1 size-3.5 rounded-full border border-white" style={{ background: tidyHex(other.colorHex) }} />
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <button type="button" onClick={addColour} className="btn btn-line mt-3 min-h-10 px-4 text-sm">
              <Plus size={16} aria-hidden /> Add a colour
            </button>
          </Card>

          <Card
            title="Sizes and stock"
            description={`${variants.length} ${variants.length === 1 ? "option" : "options"}, ${totalStock} pieces in stock. Customers pick a size and colour; each row is one combination.`}
          >
            {err("variants") && <p className="mb-3 text-sm text-red-700">{err("variants")}</p>}

            {variants.length > 0 && (
              <div className="-mx-4 relative overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[34rem] text-left">
                  <thead className="text-sm text-ink-soft">
                    <tr>
                      <th scope="col" className="pb-2 pr-2 font-medium">Size</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">Colour</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">In stock</th>
                      <th scope="col" className="pb-2 pr-2 font-medium">SKU</th>
                      <th scope="col" className="pb-2">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((v, i) => {
                      const rowError = err(`variants.${i}.size`) ?? err(`variants.${i}.stock`);
                      const shade = HEX.test(tidyHex(v.colorHex)) ? tidyHex(v.colorHex) : "";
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
                            <div className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className="size-6 shrink-0 rounded-full border border-line bg-[repeating-linear-gradient(135deg,transparent_0_3px,rgb(0_0_0/0.12)_3px_4px)]"
                                style={shade ? { background: shade } : undefined}
                              />
                              {colours.length > 1 ? (
                                <select
                                  aria-label={`Colour, row ${i + 1}`}
                                  value={v.group}
                                  onChange={(e) => {
                                    // Moving a size to another colour gives it that colour's name, code, photos and price.
                                    const to = colours.find((c) => c.group === Number(e.target.value));
                                    if (to) updateVariant(i, { group: to.group, color: to.color, colorHex: to.colorHex, images: to.images, price: to.price });
                                  }}
                                  className="field min-h-11 min-w-0 px-3"
                                >
                                  {colours.map((c, n) => (
                                    <option key={c.group} value={c.group}>
                                      {c.color.trim() || `Colour ${n + 1} (no name)`}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-ink-soft">{v.color.trim() || "One colour"}</span>
                              )}
                            </div>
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
                              onClick={() => changeVariants((rows) => rows.filter((_, j) => j !== i))}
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
                  // A new row continues the colour of the last one.
                  const last = variants[variants.length - 1];
                  const row: VariantValues = last
                    ? { ...last, id: null, size: "", stock: "0", sku: "" }
                    : { id: null, group: nextGroup, size: "", color: "", colorHex: "", stock: "0", sku: "", images: [], price: "" };
                  changeVariants((rows) => [...rows, row]);
                }}
                className="btn btn-line min-h-10 px-4 text-sm"
              >
                <Plus size={16} aria-hidden /> Add one size
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-milk p-4">
              <p className="font-medium">Add several sizes at once</p>
              <p className="text-sm text-ink-soft">
                {named.length > 0
                  ? `Creates each size in ${named.map((c) => c.color.trim()).join(", ")}.`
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
