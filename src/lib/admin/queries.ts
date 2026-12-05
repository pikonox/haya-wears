import "server-only";
import type { Filter } from "mongodb";
import { db, escapeRegex, type Doc } from "@/db";
import type { Order, Product } from "@/db/schema";

/** Admin reads are never cached: the owner must always see the live numbers. */

const PKT_OFFSET = 5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Midnight today in Pakistan, as a UTC timestamp. */
export function startOfTodayPKT(now = Date.now()): number {
  return Math.floor((now + PKT_OFFSET) / DAY) * DAY - PKT_OFFSET;
}

const NOT_COUNTED = ["cancelled", "returned"];

export async function getNavCounts(): Promise<{ pendingOrders: number; pendingReviews: number }> {
  const c = db();
  const [pendingOrders, pendingReviews] = await Promise.all([
    c.orders.countDocuments({ status: "pending" }),
    c.reviews.countDocuments({ isApproved: false }),
  ]);
  return { pendingOrders, pendingReviews };
}

export type LowStockRow = { variantId: number; productId: number; name: string; size: string; color: string; stock: number };

export type DayStat = { label: string; date: string; orders: number; revenue: number };

export async function getDashboard() {
  const now = Date.now();
  const today = startOfTodayPKT(now);
  const weekStart = today - 6 * DAY;

  const c = db();
  const [recent, latest, lowStock, counts, awaitingPayment] = await Promise.all([
    c.orders
      .find({ createdAt: { $gte: weekStart } })
      .project<Pick<Order, "total" | "status" | "createdAt">>({ _id: 0, total: 1, status: 1, createdAt: 1 })
      .toArray(),
    c.orders.find().sort({ createdAt: -1 }).limit(8).toArray(),
    c.products
      .aggregate<LowStockRow>([
        { $match: { isActive: true } },
        { $unwind: "$variants" },
        { $match: { "variants.stock": { $lte: 3 } } },
        { $sort: { "variants.stock": 1, name: 1 } },
        { $limit: 60 },
        {
          $project: {
            _id: 0,
            variantId: "$variants.id",
            productId: "$id",
            name: 1,
            size: "$variants.size",
            color: "$variants.color",
            stock: "$variants.stock",
          },
        },
      ])
      .toArray(),
    getNavCounts(),
    c.orders.countDocuments({ paymentStatus: "awaiting_verification" }),
  ]);

  const days: DayStat[] = [];
  for (let i = 0; i < 7; i++) {
    const start = weekStart + i * DAY;
    const d = new Date(start + PKT_OFFSET);
    days.push({
      label: new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(d),
      date: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(d),
      orders: 0,
      revenue: 0,
    });
  }
  for (const o of recent) {
    if (NOT_COUNTED.includes(o.status)) continue;
    const index = Math.floor((o.createdAt - weekStart) / DAY);
    if (index < 0 || index > 6) continue;
    days[index].orders += 1;
    days[index].revenue += o.total;
  }

  return {
    today: days[6],
    week: { orders: days.reduce((s, d) => s + d.orders, 0), revenue: days.reduce((s, d) => s + d.revenue, 0) },
    days,
    latest,
    lowStock,
    pendingOrders: counts.pendingOrders,
    pendingReviews: counts.pendingReviews,
    awaitingPayment,
  };
}

export const ORDERS_PER_PAGE = 20;

/** Case-insensitive "contains" match on what the admin typed. */
function contains(q: string): RegExp {
  return new RegExp(escapeRegex(q), "i");
}

export async function listOrders(opts: { status?: string; q?: string; page: number }): Promise<{
  rows: Order[];
  total: number;
  statusCounts: Record<string, number>;
}> {
  const filter: Filter<Doc<Order>> = {};
  if (opts.status) filter.status = opts.status;
  if (opts.q) {
    const pattern = contains(opts.q);
    const digits = opts.q.replace(/[^\d]/g, "").replace(/^(92|0)/, "");
    const search: Filter<Doc<Order>>[] = [{ number: pattern }, { customerName: pattern }];
    if (digits.length >= 4) search.push({ phone: contains(digits) });
    filter.$or = search;
  }

  const c = db();
  const [rows, total, grouped] = await Promise.all([
    c.orders
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((opts.page - 1) * ORDERS_PER_PAGE)
      .limit(ORDERS_PER_PAGE)
      .toArray(),
    c.orders.countDocuments(filter),
    c.orders.aggregate<{ _id: string; value: number }>([{ $group: { _id: "$status", value: { $sum: 1 } } }]).toArray(),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const g of grouped) statusCounts[g._id] = g.value;
  return { rows, total, statusCounts };
}

export async function getOrder(id: number) {
  const order = await db().orders.findOne({ _id: id });
  if (!order) return null;
  return { order, items: order.items };
}

export type ProductRow = {
  id: number;
  name: string;
  slug: string;
  image: string;
  categoryName: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  variantCount: number;
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
};

export async function listProducts(opts: { q?: string; categoryId?: number }): Promise<ProductRow[]> {
  const filter: Filter<Doc<Product>> = {};
  if (opts.q) {
    const pattern = contains(opts.q);
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }
  if (opts.categoryId) filter.categoryId = opts.categoryId;

  const c = db();
  const [products, categories] = await Promise.all([
    c.products.find(filter).sort({ createdAt: -1 }).toArray(),
    c.categories.find().project<{ id: number; name: string }>({ _id: 0, id: 1, name: 1 }).toArray(),
  ]);
  const categoryNames = new Map(categories.map((cat) => [cat.id, cat.name]));

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    image: p.images?.[0] ?? "",
    categoryName: (p.categoryId ? categoryNames.get(p.categoryId) : "") ?? "",
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    stock: p.variants.reduce((sum, v) => sum + v.stock, 0),
    variantCount: p.variants.length,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    isBestSeller: p.isBestSeller,
  }));
}

export async function getProductForEdit(id: number) {
  const product = await db().products.findOne({ _id: id });
  if (!product) return null;
  return { product, variants: product.variants };
}

export async function listAllCategories() {
  return db().categories.find().sort({ department: 1, sortOrder: 1, name: 1 }).toArray();
}

export async function getCategory(id: number) {
  return db().categories.findOne({ _id: id });
}

export async function countProductsInCategory(categoryId: number): Promise<number> {
  return db().products.countDocuments({ categoryId });
}

export async function listCategoriesWithCounts() {
  const [categories, counts] = await Promise.all([
    listAllCategories(),
    db()
      .products.aggregate<{ _id: number | null; value: number }>([{ $group: { _id: "$categoryId", value: { $sum: 1 } } }])
      .toArray(),
  ]);
  const byCategory = new Map(counts.map((c) => [c._id, c.value]));
  return categories.map((c) => ({ ...c, productCount: byCategory.get(c.id) ?? 0 }));
}

export async function listReviews() {
  const c = db();
  const reviews = await c.reviews.find().sort({ isApproved: 1, createdAt: -1 }).limit(300).toArray();
  const products = await c.products
    .find({ _id: { $in: [...new Set(reviews.map((r) => r.productId))] } })
    .project<{ id: number; name: string; slug: string }>({ _id: 0, id: 1, name: 1, slug: 1 })
    .toArray();
  const byId = new Map(products.map((p) => [p.id, p]));
  return reviews.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    rating: r.rating,
    body: r.body,
    isApproved: r.isApproved,
    createdAt: r.createdAt,
    productId: r.productId,
    productName: byId.get(r.productId)?.name ?? null,
    productSlug: byId.get(r.productId)?.slug ?? null,
  }));
}

export type CouponState = "off" | "expired" | "used_up" | "active";

export async function listCoupons() {
  const rows = await db().coupons.find().sort({ createdAt: -1 }).toArray();
  const now = Date.now();
  return rows.map((c) => {
    const state: CouponState = !c.isActive
      ? "off"
      : c.expiresAt !== null && c.expiresAt < now
        ? "expired"
        : c.maxUses !== null && c.usedCount >= c.maxUses
          ? "used_up"
          : "active";
    return { ...c, state };
  });
}

export async function getCoupon(id: number) {
  return db().coupons.findOne({ _id: id });
}

export async function listPages(type?: "page" | "post") {
  return db()
    .pages.find(type ? { type } : {})
    .sort({ type: 1, publishedAt: -1 })
    .toArray();
}

export async function getPage(id: number) {
  return db().pages.findOne({ _id: id });
}
