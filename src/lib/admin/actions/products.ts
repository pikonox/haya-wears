"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, escapeRegex, nextId, withId } from "@/db";
import type { Variant } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/pk";
import type { ActionState } from "../types";
import { fail, fieldErrors, hexColor, idSchema, imageUrl, optionalInt, readPayload, requiredText, rupees, text } from "../validate";

const variantSchema = z.object({
  id: z.number().int().positive().nullable(),
  size: requiredText(40, "Add a size."),
  color: text(60),
  // "E60000" and "#e00" are accepted and stored as a full code with its hash.
  colorHex: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const raw = value.trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(raw)) return `#${[...raw].map((ch) => ch + ch).join("")}`.toLowerCase();
    return /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw}`.toLowerCase() : value.trim();
  }, z.union([hexColor, z.literal("")])),
  stock: z.coerce.number({ error: "Enter a number." }).int().min(0, "Cannot be negative.").max(1_000_000),
  sku: text(80),
  images: z.array(imageUrl.min(1)).max(6, "Use up to 6 photos for one colour.").default([]),
  price: optionalInt,
});

const productSchema = z.object({
  id: z.number().int().positive().nullable(),
  name: requiredText(160, "Give the product a name."),
  slug: text(120),
  categoryId: z.number().int().positive().nullable(),
  shortDescription: text(300),
  description: text(8000),
  fabric: text(300),
  care: text(300),
  price: rupees.min(1, "Enter a price."),
  compareAtPrice: optionalInt,
  sku: text(80),
  images: z.array(imageUrl.min(1)).max(12, "Use up to 12 images."),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  isNew: z.boolean(),
  isBestSeller: z.boolean(),
  seoTitle: text(120),
  seoDescription: text(320),
  variants: z.array(variantSchema).max(400, "Too many variants."),
});

export async function saveProduct(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;

  const slug = slugify(d.slug || d.name);
  if (!slug) return fail("Some fields need attention.", { slug: "Use letters or numbers in the link name." });

  const c = db();
  const clash = await c.products.countDocuments(d.id ? { slug, _id: { $ne: d.id } } : { slug }, { limit: 1 });
  if (clash) return fail("Some fields need attention.", { slug: "Another product already uses this link name." });

  if (d.compareAtPrice !== null && d.compareAtPrice > 0 && d.compareAtPrice <= d.price) {
    return fail("Some fields need attention.", { compareAtPrice: "The original price must be higher than the selling price." });
  }

  if (d.categoryId) {
    const category = await c.categories.countDocuments({ _id: d.categoryId }, { limit: 1 });
    if (!category) return fail("Some fields need attention.", { categoryId: "That category no longer exists." });
  }

  const seen = new Set<string>();
  for (let i = 0; i < d.variants.length; i++) {
    const key = `${d.variants[i].size.toLowerCase()}|${d.variants[i].color.toLowerCase()}`;
    if (seen.has(key)) {
      return fail("Some fields need attention.", { [`variants.${i}.size`]: "This size and colour is listed twice." });
    }
    seen.add(key);
  }

  // A colour's shade, photos and price belong to the colour, so every size of it gets the same ones.
  const colourDetails = new Map<string, { colorHex: string; images: string[]; price: number | null }>();
  for (const v of d.variants) {
    const key = v.color.toLowerCase();
    if (!colourDetails.has(key)) colourDetails.set(key, { colorHex: v.colorHex, images: v.images, price: v.price && v.price > 0 ? v.price : null });
  }

  const now = Date.now();
  const fields = {
    name: d.name,
    slug,
    categoryId: d.categoryId,
    shortDescription: d.shortDescription,
    description: d.description,
    fabric: d.fabric,
    care: d.care,
    price: d.price,
    compareAtPrice: d.compareAtPrice && d.compareAtPrice > 0 ? d.compareAtPrice : null,
    sku: d.sku,
    images: d.images,
    isActive: d.isActive,
    isFeatured: d.isFeatured,
    isNew: d.isNew,
    isBestSeller: d.isBestSeller,
    seoTitle: d.seoTitle,
    seoDescription: d.seoDescription,
    updatedAt: now,
  };

  let productId = d.id;
  try {
    // Variants keep their ids across saves so bags and past orders still point at the right size.
    const existing = productId ? await c.products.findOne({ _id: productId }, { projection: { variants: 1 } }) : null;
    if (productId && !existing) return fail("This product was deleted. Go back to the product list.");
    const existingIds = new Set((existing?.variants ?? []).map((v) => v.id));
    const fresh = d.variants.filter((v) => !v.id || !existingIds.has(v.id)).length;
    let newVariantId = fresh > 0 ? await nextId("variants", fresh) : 0;
    const variants: Variant[] = d.variants.map((v) => ({
      id: v.id && existingIds.has(v.id) ? v.id : newVariantId++,
      size: v.size,
      color: v.color,
      stock: v.stock,
      sku: v.sku,
      ...colourDetails.get(v.color.toLowerCase())!,
    }));

    // The product and all its sizes are one document, so this save is all-or-nothing.
    if (productId) {
      const updated = await c.products.updateOne({ _id: productId }, { $set: { ...fields, variants } });
      if (updated.matchedCount === 0) return fail("This product was deleted. Go back to the product list.");
    } else {
      productId = await nextId("products");
      await c.products.insertOne(withId({ id: productId, ...fields, variants, createdAt: now }));
    }
  } catch (err) {
    console.error("saveProduct failed", err);
    return fail("The product could not be saved. Try again.");
  }

  updateTag("catalog");
  // Reload the editor so newly added variants pick up their ids.
  redirect(`/admin/products/${productId}?saved=${now}`);
}

export async function deleteProduct(id: number): Promise<void> {
  await requireAdmin();
  const productId = idSchema.parse(id);
  const c = db();
  await c.products.deleteOne({ _id: productId });
  await c.reviews.deleteMany({ productId });
  updateTag("catalog");
  redirect("/admin/products?deleted=1");
}

export async function duplicateProduct(id: number): Promise<void> {
  await requireAdmin();
  const productId = idSchema.parse(id);
  const c = db();
  const source = await c.products.findOne({ _id: productId }, { projection: { _id: 0 } });
  if (!source) redirect("/admin/products");

  const base = `${source.slug}-copy`.slice(0, 76);
  const taken = new Set(
    (await c.products.find({ slug: new RegExp(`^${escapeRegex(base)}`) }, { projection: { slug: 1 } }).toArray()).map((r) => r.slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

  const now = Date.now();
  const newId = await nextId("products");
  let variantId = source.variants.length > 0 ? await nextId("variants", source.variants.length) : 0;
  await c.products.insertOne(
    withId({
      ...source,
      id: newId,
      name: `${source.name} (copy)`,
      slug,
      isActive: false,
      variants: source.variants.map((v) => ({ ...v, id: variantId++ })),
      createdAt: now,
      updatedAt: now,
    }),
  );

  updateTag("catalog");
  redirect(`/admin/products/${newId}?saved=${now}`);
}
