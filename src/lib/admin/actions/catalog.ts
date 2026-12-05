"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, nextId, withId } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/pk";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, idSchema, imageUrl, optionalInt, readPayload, requiredText, rupees, text } from "../validate";

/* ---------------------------------- Categories --------------------------------- */

const categorySchema = z.object({
  id: z.number().int().positive().nullable(),
  name: requiredText(80, "Give the category a name."),
  slug: text(100),
  department: z.enum(["women", "men"]),
  description: text(600),
  image: imageUrl,
  sortOrder: z.coerce.number({ error: "Enter a number." }).int().min(-9999).max(9999),
  isActive: z.boolean(),
  seoTitle: text(120),
  seoDescription: text(320),
});

export async function saveCategory(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = categorySchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const { id, ...d } = parsed.data;

  const slug = slugify(d.slug || d.name);
  if (!slug) return fail("Some fields need attention.", { slug: "Use letters or numbers in the link name." });
  const c = db();
  const clash = await c.categories.countDocuments(id ? { slug, _id: { $ne: id } } : { slug }, { limit: 1 });
  if (clash) return fail("Some fields need attention.", { slug: "Another category already uses this link name." });

  if (id) {
    const updated = await c.categories.updateOne({ _id: id }, { $set: { ...d, slug } });
    if (updated.matchedCount === 0) return fail("This category was deleted. Go back to the category list.");
    updateTag("catalog");
    return done("Category saved.");
  }

  const newId = await nextId("categories");
  await c.categories.insertOne(withId({ id: newId, ...d, slug, createdAt: Date.now() }));
  updateTag("catalog");
  redirect(`/admin/categories/${newId}?saved=${Date.now()}`);
}

export async function deleteCategory(id: number): Promise<void> {
  await requireAdmin();
  const categoryId = idSchema.parse(id);
  const c = db();
  const inUse = await c.products.countDocuments({ categoryId }, { limit: 1 });
  // The page hides the button while products use the category; this is the server-side guard.
  if (inUse > 0) redirect(`/admin/categories/${categoryId}`);
  await c.categories.deleteOne({ _id: categoryId });
  updateTag("catalog");
  redirect("/admin/categories?deleted=1");
}

/* ----------------------------------- Reviews ----------------------------------- */

export async function setReviewApproved(id: number, approved: boolean): Promise<void> {
  await requireAdmin();
  const reviewId = idSchema.parse(id);
  await db().reviews.updateOne({ _id: reviewId }, { $set: { isApproved: z.boolean().parse(approved) } });
  updateTag("catalog");
}

export async function deleteReview(id: number): Promise<void> {
  await requireAdmin();
  await db().reviews.deleteOne({ _id: idSchema.parse(id) });
  updateTag("catalog");
}

/* ----------------------------------- Coupons ----------------------------------- */

const couponSchema = z.object({
  id: z.number().int().positive().nullable(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, "Use 3 to 30 letters or numbers, no spaces."),
  type: z.enum(["percent", "fixed"]),
  value: rupees.min(1, "Enter the discount amount."),
  minSubtotal: rupees,
  maxUses: optionalInt,
  /** yyyy-mm-dd from a date input, or empty. */
  expiresOn: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  isActive: z.boolean(),
});

export async function saveCoupon(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = couponSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const { id, expiresOn, ...d } = parsed.data;

  if (d.type === "percent" && d.value > 100) return fail("Some fields need attention.", { value: "A percentage cannot be more than 100." });

  const c = db();
  const clash = await c.coupons.countDocuments(id ? { code: d.code, _id: { $ne: id } } : { code: d.code }, { limit: 1 });
  if (clash) return fail("Some fields need attention.", { code: "This code already exists." });

  // The coupon stays valid until the end of the chosen day in Pakistan (UTC+5).
  const expiresAt = expiresOn ? Date.parse(`${expiresOn}T23:59:59+05:00`) : null;
  const fields = { ...d, maxUses: d.maxUses && d.maxUses > 0 ? d.maxUses : null, expiresAt };

  if (id) {
    const updated = await c.coupons.updateOne({ _id: id }, { $set: fields });
    if (updated.matchedCount === 0) return fail("This coupon was deleted. Go back to the coupon list.");
    refresh();
    return done("Coupon saved.");
  }
  const newId = await nextId("coupons");
  await c.coupons.insertOne(withId({ id: newId, ...fields, usedCount: 0, createdAt: Date.now() }));
  redirect(`/admin/coupons/${newId}?saved=${Date.now()}`);
}

export async function deleteCoupon(id: number): Promise<void> {
  await requireAdmin();
  await db().coupons.deleteOne({ _id: idSchema.parse(id) });
  redirect("/admin/coupons?deleted=1");
}
