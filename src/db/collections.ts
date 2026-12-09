import type { Db } from "mongodb";
import type { Admin, Category, Coupon, Order, Page, Product, Review } from "./schema";

/**
 * Typed collections and id helpers. No server-only imports here, so the seed
 * script can use the same code as the app.
 */

/** A stored record: the app-level type plus MongoDB's `_id`, which holds the same number as `id`. */
export type Doc<T> = T & { _id: number };

/** One document per settings group (store, theme, home, shipping, payments, seo). */
export type SettingDoc = { _id: string; value: unknown; updatedAt: number };

/** What a customer typed on their latest order, kept under their email (lower case) so the next checkout can fill it in. */
export type CustomerDoc = {
  _id: string;
  email: string;
  name: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  orders: number;
  firstOrderAt: number;
  lastOrderAt: number;
};

/**
 * The 6-digit code emailed to a returning customer, kept as a hash under their
 * email. Records whose id starts with "ip:" only count requests from one address.
 */
export type EmailCodeDoc = { _id: string; hash: string; expiresAt: number; attempts: number; sent: number[] };

export function collections(db: Db) {
  return {
    settings: db.collection<SettingDoc>("settings"),
    counters: db.collection<{ _id: string; seq: number }>("counters"),
    admins: db.collection<Doc<Admin>>("admins"),
    categories: db.collection<Doc<Category>>("categories"),
    products: db.collection<Doc<Product>>("products"),
    orders: db.collection<Doc<Order>>("orders"),
    coupons: db.collection<Doc<Coupon>>("coupons"),
    reviews: db.collection<Doc<Review>>("reviews"),
    pages: db.collection<Doc<Page>>("pages"),
    customers: db.collection<CustomerDoc>("customers"),
    emailCodes: db.collection<EmailCodeDoc>("emailCodes"),
  };
}

export type Collections = ReturnType<typeof collections>;

export type Sequence = "admins" | "categories" | "products" | "variants" | "orders" | "coupons" | "reviews" | "pages";

/**
 * Reserves `count` consecutive ids and returns the first. The counter moves in
 * one atomic step, so two requests can never be handed the same id.
 */
export async function nextId(db: Db, sequence: Sequence, count = 1): Promise<number> {
  const counter = await collections(db).counters.findOneAndUpdate(
    { _id: sequence },
    { $inc: { seq: count } },
    { upsert: true, returnDocument: "after" },
  );
  if (!counter) throw new Error(`Could not reserve an id for ${sequence}.`);
  return counter.seq - count + 1;
}

/** Adds `_id` so a new record can be inserted as is. */
export function withId<T extends { id: number }>(record: T): Doc<T> {
  return { ...record, _id: record.id };
}

/** Safe to run on every deploy: existing indexes are left alone. */
export async function ensureIndexes(db: Db): Promise<void> {
  const c = collections(db);
  await Promise.all([
    c.admins.createIndex({ email: 1 }, { unique: true }),
    c.categories.createIndex({ slug: 1 }, { unique: true }),
    c.products.createIndex({ slug: 1 }, { unique: true }),
    c.products.createIndex({ categoryId: 1 }),
    c.products.createIndex({ "variants.id": 1 }),
    c.orders.createIndex({ number: 1 }, { unique: true }),
    c.orders.createIndex({ status: 1 }),
    c.orders.createIndex({ createdAt: -1 }),
    c.coupons.createIndex({ code: 1 }, { unique: true }),
    c.reviews.createIndex({ productId: 1 }),
    c.pages.createIndex({ slug: 1 }, { unique: true }),
  ]);
}

/** Turns what someone typed into a pattern that matches it literally. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
