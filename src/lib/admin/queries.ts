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

/** One day of sales. `date` is the Pakistan calendar day as yyyy-mm-dd. */
export type DayStat = { date: string; orders: number; revenue: number };

/** A product in the dashboard strip: a best seller (with `units`) or a newest product (without). */
export type StripProduct = { productId: number | null; name: string; image: string; price: number; units?: number; revenue?: number };

export type CategoryStock = { categoryId: number | null; name: string; products: number; pieces: number; sizes: number; soldOut: number };

/** The chart covers 52 weeks; the 52 weeks before that are only needed to say "up or down". */
const HISTORY_DAYS = 364;

export async function getDashboard() {
  const now = Date.now();
  const today = startOfTodayPKT(now);
  const historyStart = today - (HISTORY_DAYS * 2 - 1) * DAY;
  const monthStart = today - 29 * DAY;
  const counted = { status: { $nin: NOT_COUNTED } };

  const c = db();
  const [perDay, latest, lowStock, counts, awaitingPayment, sellers, newest, stockRows, categories] = await Promise.all([
    // Orders and rupees per Pakistan calendar day.
    c.orders
      .aggregate<{ _id: number; orders: number; revenue: number }>([
        { $match: { createdAt: { $gte: historyStart }, ...counted } },
        {
          $group: {
            _id: { $floor: { $divide: [{ $add: ["$createdAt", PKT_OFFSET] }, DAY] } },
            orders: { $sum: 1 },
            revenue: { $sum: "$total" },
          },
        },
      ])
      .toArray(),
    c.orders.find().sort({ createdAt: -1 }).limit(6).toArray(),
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
    // What sold most in the last 30 days.
    c.orders
      .aggregate<{ _id: number | null; name: string; image: string; price: number; units: number; revenue: number }>([
        { $match: { createdAt: { $gte: monthStart }, ...counted } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            name: { $first: "$items.name" },
            image: { $first: "$items.image" },
            price: { $first: "$items.price" },
            units: { $sum: "$items.qty" },
            revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } },
          },
        },
        { $sort: { units: -1, revenue: -1 } },
        { $limit: 4 },
      ])
      .toArray(),
    c.products
      .find({ isActive: true })
      .sort({ createdAt: -1, _id: -1 })
      .limit(4)
      .project<Pick<Product, "id" | "name" | "images" | "price">>({ _id: 0, id: 1, name: 1, images: 1, price: 1 })
      .toArray(),
    c.products
      .aggregate<{ _id: number | null; products: number; pieces: number; sizes: number; soldOut: number }>([
        { $match: { isActive: true } },
        {
          $group: {
            _id: "$categoryId",
            products: { $sum: 1 },
            pieces: { $sum: { $sum: "$variants.stock" } },
            sizes: { $sum: { $size: "$variants" } },
            soldOut: { $sum: { $size: { $filter: { input: "$variants", cond: { $lte: ["$$this.stock", 0] } } } } },
          },
        },
      ])
      .toArray(),
    c.categories.find().sort({ sortOrder: 1, name: 1 }).project<{ id: number; name: string }>({ _id: 0, id: 1, name: 1 }).toArray(),
  ]);

  // Oldest first; the last entry is today.
  const firstDay = Math.floor((historyStart + PKT_OFFSET) / DAY);
  const all: DayStat[] = Array.from({ length: HISTORY_DAYS * 2 }, (_, i) => ({
    date: new Date((firstDay + i) * DAY).toISOString().slice(0, 10),
    orders: 0,
    revenue: 0,
  }));
  for (const row of perDay) {
    const slot = all[row._id - firstDay];
    if (slot) {
      slot.orders = row.orders;
      slot.revenue = row.revenue;
    }
  }
  const days = all.slice(HISTORY_DAYS);
  const earlier = all.slice(0, HISTORY_DAYS);
  /** Sales in the `n` days just before the last `n` days, for each range the chart offers. */
  const previous = Object.fromEntries(
    [7, 30, 90, HISTORY_DAYS].map((n) => {
      const before = [...earlier, ...days].slice(-2 * n, -n);
      return [n, { orders: before.reduce((s, d) => s + d.orders, 0), revenue: before.reduce((s, d) => s + d.revenue, 0) }];
    }),
  ) as Record<number, { orders: number; revenue: number }>;

  const strip: { kind: "sellers" | "newest"; items: StripProduct[] } = sellers.length
    ? { kind: "sellers", items: sellers.map((s) => ({ productId: s._id, name: s.name, image: s.image, price: s.price, units: s.units, revenue: s.revenue })) }
    : { kind: "newest", items: newest.map((p) => ({ productId: p.id, name: p.name, image: p.images[0] ?? "", price: p.price })) };

  // Categories in menu order; products without a category come last.
  const stockById = new Map(stockRows.map((r) => [r._id, r]));
  const stock: CategoryStock[] = [];
  for (const cat of categories) {
    const row = stockById.get(cat.id);
    if (row) stock.push({ categoryId: cat.id, name: cat.name, products: row.products, pieces: row.pieces, sizes: row.sizes, soldOut: row.soldOut });
    stockById.delete(cat.id);
  }
  const rest = [...stockById.values()];
  if (rest.length) {
    stock.push({
      categoryId: null,
      name: "No category",
      products: rest.reduce((s, r) => s + r.products, 0),
      pieces: rest.reduce((s, r) => s + r.pieces, 0),
      sizes: rest.reduce((s, r) => s + r.sizes, 0),
      soldOut: rest.reduce((s, r) => s + r.soldOut, 0),
    });
  }
  const sizes = stock.reduce((s, r) => s + r.sizes, 0);
  const soldOut = stock.reduce((s, r) => s + r.soldOut, 0);

  return {
    today: days[days.length - 1],
    yesterday: days[days.length - 2],
    days,
    previous,
    latest,
    lowStock,
    strip,
    stock,
    health: { sizes, soldOut, low: lowStock.filter((v) => v.stock > 0).length, pieces: stock.reduce((s, r) => s + r.pieces, 0) },
    pendingOrders: counts.pendingOrders,
    pendingReviews: counts.pendingReviews,
    awaitingPayment,
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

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
