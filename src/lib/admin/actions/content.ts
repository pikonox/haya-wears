"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, nextId, withId } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { CITIES, slugify } from "@/lib/pk";
import { saveSettings } from "@/lib/settings";
import type { ActionState } from "../types";
import {
  done,
  fail,
  fieldErrors,
  hexColor,
  idSchema,
  imageUrl,
  internalOrHttpsLink,
  readPayload,
  requiredText,
  rupees,
  text,
} from "../validate";

const ATTENTION = "Some fields need attention.";

/* ----------------------------------- Homepage ---------------------------------- */

const homeSchema = z.object({
  announcement: text(200),
  announcementOn: z.boolean(),
  hero: z.object({
    headline: requiredText(140, "Write a headline."),
    subtext: text(400),
    ctaLabel: text(40),
    ctaHref: internalOrHttpsLink,
    secondaryLabel: text(40),
    secondaryHref: internalOrHttpsLink,
    image: imageUrl,
    show3d: z.boolean(),
  }),
  ribbon: z.array(requiredText(80, "Remove empty lines.")).max(10),
  promises: z.array(z.object({ title: requiredText(80), text: text(300) })).max(6),
  featuredTitle: text(100),
  featuredText: text(240),
  newTitle: text(100),
  newText: text(240),
  parcelTitle: text(120),
  parcelText: text(500),
  parcelSender: text(80),
  editorialTitle: text(120),
  editorialText: text(500),
  editorialImage: imageUrl,
  editorialCtaLabel: text(40),
  editorialCtaHref: internalOrHttpsLink,
  testimonials: z
    .array(
      z.object({
        name: requiredText(60),
        city: text(60),
        text: requiredText(500),
        rating: z.coerce.number().int().min(1).max(5),
      }),
    )
    .max(12),
  faqs: z.array(z.object({ q: requiredText(200), a: requiredText(1200) })).max(20),
});

export async function saveHome(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = homeSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  await saveSettings("home", parsed.data);
  updateTag("settings");
  return done("Homepage saved. The store is showing the new content.");
}

/* ------------------------------- Pages and journal ------------------------------ */

const pageSchema = z.object({
  id: z.number().int().positive().nullable(),
  type: z.enum(["page", "post"]),
  title: requiredText(160, "Give it a title."),
  slug: text(120),
  excerpt: text(400),
  body: text(60_000),
  coverImage: imageUrl,
  isPublished: z.boolean(),
  showInFooter: z.boolean(),
  seoTitle: text(120),
  seoDescription: text(320),
  publishedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
});

/** Storefront routes a page slug must not shadow. */
const RESERVED = new Set([
  "admin", "shop", "category", "product", "cart", "checkout", "order", "track", "search", "size-guide", "journal", "media", "demo", "api", "women", "men",
]);

export async function savePage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = pageSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  const { id, publishedOn, ...d } = parsed.data;

  const slug = slugify(d.slug || d.title);
  if (!slug) return fail(ATTENTION, { slug: "Use letters or numbers in the link name." });
  if (d.type === "page" && RESERVED.has(slug)) return fail(ATTENTION, { slug: "That link name is used by the store itself. Pick another." });
  const c = db();
  const clash = await c.pages.countDocuments(id ? { slug, _id: { $ne: id } } : { slug }, { limit: 1 });
  if (clash) return fail(ATTENTION, { slug: "Another page or post already uses this link name." });

  const now = Date.now();
  const fields = { ...d, slug, publishedAt: Date.parse(`${publishedOn}T09:00:00+05:00`), updatedAt: now };

  if (id) {
    const updated = await c.pages.updateOne({ _id: id }, { $set: fields });
    if (updated.matchedCount === 0) return fail("This page was deleted. Go back to the list.");
    updateTag("pages");
    return done(d.type === "post" ? "Post saved." : "Page saved.");
  }
  const newId = await nextId("pages");
  await c.pages.insertOne(withId({ id: newId, ...fields }));
  updateTag("pages");
  redirect(`/admin/pages/${newId}?saved=${now}`);
}

export async function deletePage(id: number): Promise<void> {
  await requireAdmin();
  await db().pages.deleteOne({ _id: idSchema.parse(id) });
  updateTag("pages");
  redirect("/admin/pages?deleted=1");
}

/* ----------------------------------- Shipping ---------------------------------- */

const cityNames = new Set(CITIES.map((c) => c.name));

const shippingSchema = z.object({
  defaultRate: rupees,
  freeOver: rupees,
  cityRates: z
    .array(z.object({ city: z.string().refine((c) => cityNames.has(c), "Pick a city from the list."), rate: rupees }))
    .max(200),
  deliveryDays: requiredText(80, "Tell customers how long delivery takes."),
  codFee: rupees,
  exchangeDays: z.coerce.number({ error: "Enter a number." }).int().min(0).max(90),
});

export async function saveShipping(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = shippingSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  const seen = new Set<string>();
  for (let i = 0; i < parsed.data.cityRates.length; i++) {
    const city = parsed.data.cityRates[i].city;
    if (seen.has(city)) return fail(ATTENTION, { [`cityRates.${i}.city`]: `${city} is listed twice.` });
    seen.add(city);
  }
  await saveSettings("shipping", parsed.data);
  updateTag("settings");
  return done("Delivery settings saved.");
}

/* ----------------------------------- Payments ---------------------------------- */

const paymentsSchema = z.object({
  codEnabled: z.boolean(),
  bankEnabled: z.boolean(),
  bankName: text(80),
  bankAccountTitle: text(80),
  bankAccountNumber: text(40),
  bankIban: text(40),
  jazzcashEnabled: z.boolean(),
  jazzcashNumber: text(20),
  jazzcashTitle: text(80),
  easypaisaEnabled: z.boolean(),
  easypaisaNumber: text(20),
  easypaisaTitle: text(80),
  advanceDiscountPercent: z.coerce.number({ error: "Enter a number." }).int().min(0).max(50, "Keep this at 50% or less."),
});

export async function savePayments(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = paymentsSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  const d = parsed.data;

  if (!d.codEnabled && !d.bankEnabled && !d.jazzcashEnabled && !d.easypaisaEnabled) {
    return fail("Keep at least one payment method switched on, otherwise nobody can check out.");
  }
  const errors: Record<string, string> = {};
  if (d.bankEnabled) {
    if (!d.bankName) errors.bankName = "Add the bank name.";
    if (!d.bankAccountTitle) errors.bankAccountTitle = "Add the account title.";
    if (!d.bankAccountNumber && !d.bankIban) errors.bankAccountNumber = "Add the account number or IBAN.";
  }
  if (d.jazzcashEnabled && !d.jazzcashNumber) errors.jazzcashNumber = "Add the JazzCash number.";
  if (d.easypaisaEnabled && !d.easypaisaNumber) errors.easypaisaNumber = "Add the Easypaisa number.";
  if (Object.keys(errors).length > 0) return fail(ATTENTION, errors);

  await saveSettings("payments", d);
  updateTag("settings");
  return done("Payment settings saved.");
}

/* ------------------------------- Store, theme, SEO ------------------------------ */

const socialLink = z
  .string()
  .trim()
  .max(200)
  .regex(/^$|^https:\/\/[^\s"'<>]+$/, "Paste the full link starting with https://");

const storeSchema = z.object({
  name: requiredText(60, "Enter the store name."),
  tagline: text(120),
  logo: imageUrl,
  description: text(400),
  phone: text(30),
  whatsapp: z.string().trim().regex(/^$|^\+?[\d\s-]{10,16}$/, "Enter a WhatsApp number like 923001234567."),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]),
  address: text(200),
  city: text(60),
  instagram: socialLink,
  facebook: socialLink,
  tiktok: socialLink,
  orderPrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, "Use 1 to 6 letters or numbers."),
});

export async function saveStore(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = storeSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  await saveSettings("store", parsed.data);
  updateTag("settings");
  return done("Store details saved.");
}

const themeSchema = z.object({
  ink: hexColor,
  rose: hexColor,
  roseDeep: hexColor,
  blush: hexColor,
  milk: hexColor,
  gold: hexColor,
});

export async function saveTheme(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = themeSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  await saveSettings("theme", parsed.data);
  updateTag("settings");
  return done("Colours saved. Reload the store to see them.");
}

const seoSchema = z.object({
  titleTemplate: z.string().trim().max(80).refine((v) => v.includes("%s"), "Keep %s in the template. It is replaced by the page title."),
  defaultTitle: requiredText(120, "Write a title."),
  defaultDescription: requiredText(320, "Write a description."),
  keywords: text(500),
  ogImage: imageUrl,
  googleVerification: z.string().trim().max(120).regex(/^[A-Za-z0-9_-]*$/, "Paste only the code, not the whole tag."),
  ga4Id: z.string().trim().toUpperCase().regex(/^$|^G-[A-Z0-9]{4,20}$/, "A GA4 ID looks like G-XXXXXXXXXX."),
  metaPixelId: z.string().trim().regex(/^$|^\d{6,20}$/, "A Meta Pixel ID is a number."),
  tiktokPixelId: z.string().trim().regex(/^$|^[A-Za-z0-9]{6,30}$/, "Paste only the pixel ID."),
  indexable: z.boolean(),
});

export async function saveSeo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = seoSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail(ATTENTION, fieldErrors(parsed.error));
  await saveSettings("seo", parsed.data);
  updateTag("settings");
  return done("Search settings saved.");
}
