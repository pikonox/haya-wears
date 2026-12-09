"use server";

import { randomBytes } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, nextId, withId } from "@/db";
import { rememberCustomer } from "@/lib/customers";
import type { Coupon, Order } from "@/db/schema";
import { CITIES, PAYMENT_METHODS, normalizePhone, type PaymentMethod } from "@/lib/pk";
import { calcDiscount, calcShipping, variantImage, variantPrice } from "@/lib/pricing";
import { getSettingsFresh } from "@/lib/settings";
import type { PaymentSettings } from "@/lib/settings-schema";

export type CheckoutState = {
  message: string;
  fields?: Record<string, string>;
  /** What the customer typed, sent back so the form keeps it after an error. */
  values?: Record<string, string>;
  /** Variant ids that could not be fulfilled, so the form can point at them. */
  unavailable?: number[];
};

export type CouponState = {
  ok: boolean;
  message: string;
  code?: string;
  type?: string;
  value?: number;
  minSubtotal?: number;
};

const CITY_NAMES = new Set(CITIES.map((c) => c.name));

const OrderInput = z.object({
  name: z.string().trim().min(3, "Enter your full name.").max(80),
  phone: z.string().trim().min(10, "Enter your mobile number."),
  email: z.union([z.literal(""), z.email("That email address does not look right.")]).default(""),
  city: z.string().trim().min(2, "Choose your city.").max(60),
  address: z.string().trim().min(10, "Enter your full address with house, street and area.").max(300),
  notes: z.string().trim().max(300).default(""),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentRef: z.string().trim().max(60).default(""),
  coupon: z.string().trim().max(30).default(""),
  items: z
    .array(z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(1).max(20) }))
    .min(1, "Your bag is empty.")
    .max(40),
});

function methodEnabled(method: PaymentMethod, p: PaymentSettings): boolean {
  if (method === "cod") return p.codEnabled;
  if (method === "bank") return p.bankEnabled;
  if (method === "jazzcash") return p.jazzcashEnabled;
  return p.easypaisaEnabled;
}

async function findCoupon(code: string): Promise<Coupon | null> {
  if (!code) return null;
  return db().coupons.findOne({ code: code.toUpperCase() });
}

function couponProblem(coupon: Coupon | null, subtotal: number): string | null {
  if (!coupon || !coupon.isActive) return "That code is not valid.";
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) return "That code has expired.";
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return "That code has been fully used.";
  if (subtotal < coupon.minSubtotal) return `Add Rs. ${(coupon.minSubtotal - subtotal).toLocaleString("en-PK")} more to use this code.`;
  return null;
}

/** Lets the checkout form preview a discount. The real check happens again when the order is placed. */
export async function checkCoupon(code: string, subtotal: number): Promise<CouponState> {
  const clean = String(code ?? "").trim().slice(0, 30);
  if (!clean) return { ok: false, message: "Enter a code." };
  const coupon = await findCoupon(clean);
  const problem = couponProblem(coupon, Math.max(0, Number(subtotal) || 0));
  if (problem || !coupon) return { ok: false, message: problem ?? "That code is not valid." };
  return {
    ok: true,
    message: coupon.type === "percent" ? `${coupon.value}% off applied.` : `Rs. ${coupon.value.toLocaleString("en-PK")} off applied.`,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    minSubtotal: coupon.minSubtotal,
  };
}

// A light brake on scripted orders: at most 6 per phone number per hour, per server instance.
const recent = new Map<string, number[]>();
function tooMany(phone: string): boolean {
  const now = Date.now();
  const list = (recent.get(phone) ?? []).filter((t) => now - t < 3_600_000);
  if (list.length >= 6) return true;
  list.push(now);
  recent.set(phone, list);
  return false;
}

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (formData.get("company")) return { message: "Something went wrong. Please try again." };

  const values: Record<string, string> = {};
  for (const key of ["name", "phone", "email", "address", "notes", "paymentRef"]) {
    values[key] = String(formData.get(key) ?? "").slice(0, 400);
  }
  const result = await submitOrder(formData);
  return result ? { ...result, values } : { message: "" };
}

async function submitOrder(formData: FormData): Promise<CheckoutState | null> {
  let rawItems: unknown = [];
  try {
    rawItems = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { message: "Your bag could not be read. Refresh the page and try again." };
  }

  const parsed = OrderInput.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    city: formData.get("city") ?? "",
    address: formData.get("address") ?? "",
    notes: formData.get("notes") ?? "",
    paymentMethod: formData.get("paymentMethod") ?? "cod",
    paymentRef: formData.get("paymentRef") ?? "",
    coupon: formData.get("coupon") ?? "",
    items: rawItems,
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fields[key]) fields[key] = issue.message;
    }
    return { message: "Please fix the highlighted fields.", fields };
  }
  const input = parsed.data;

  const phone = normalizePhone(input.phone);
  if (!phone) return { message: "Please fix the highlighted fields.", fields: { phone: "Enter a Pakistani mobile number, like 0300 1234567." } };
  if (!CITY_NAMES.has(input.city)) return { message: "Please fix the highlighted fields.", fields: { city: "Choose your city from the list." } };
  if (tooMany(phone)) return { message: "Too many orders from this number in the last hour. Message us on WhatsApp and we will help." };

  const settings = await getSettingsFresh();
  if (!methodEnabled(input.paymentMethod, settings.payments)) {
    return { message: "Please fix the highlighted fields.", fields: { paymentMethod: "That payment method is not available right now." } };
  }
  if (input.paymentMethod !== "cod" && input.paymentRef.length < 4) {
    return { message: "Please fix the highlighted fields.", fields: { paymentRef: "Enter the transaction ID from your payment." } };
  }

  // Merge duplicate lines, then price everything from the database.
  const wanted = new Map<number, number>();
  for (const item of input.items) wanted.set(item.variantId, (wanted.get(item.variantId) ?? 0) + item.qty);
  const variantIds = [...wanted.keys()];

  const c = db();
  const products = await c.products.find({ "variants.id": { $in: variantIds } }).toArray();
  const byId = new Map(
    products.flatMap((product) =>
      product.variants.filter((variant) => wanted.has(variant.id)).map((variant) => [variant.id, { variant, product }] as const),
    ),
  );

  const unavailable = variantIds.filter((id) => {
    const row = byId.get(id);
    return !row || !row.product.isActive || row.variant.stock < (wanted.get(id) ?? 0);
  });
  if (unavailable.length) {
    return {
      message: "Some items in your bag just sold out or have fewer pieces left. Update your bag and try again.",
      unavailable,
    };
  }

  const lines = variantIds.map((id) => {
    const { variant, product } = byId.get(id)!;
    return { variant, product, qty: wanted.get(id)! };
  });
  const subtotal = lines.reduce((sum, l) => sum + variantPrice(l.product, l.variant) * l.qty, 0);

  const coupon = input.coupon ? await findCoupon(input.coupon) : null;
  if (input.coupon) {
    const problem = couponProblem(coupon, subtotal);
    if (problem) return { message: "Please fix the highlighted fields.", fields: { coupon: problem } };
  }
  const couponDiscount = calcDiscount(coupon, subtotal);
  const advancePercent = input.paymentMethod === "cod" ? 0 : Math.max(0, Math.min(50, settings.payments.advanceDiscountPercent));
  const advanceDiscount = Math.round(((subtotal - couponDiscount) * advancePercent) / 100);
  const discount = couponDiscount + advanceDiscount;
  const shipping =
    calcShipping(settings.shipping, input.city, subtotal - discount) +
    (input.paymentMethod === "cod" ? Math.max(0, settings.shipping.codFee) : 0);
  const total = subtotal - discount + shipping;

  const accessToken = randomBytes(18).toString("hex");
  const province = CITIES.find((c) => c.name === input.city)?.province ?? "";
  const prefix = (settings.store.orderPrefix || "ORD").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6) || "ORD";
  const now = Date.now();

  // Take stock first. Each step is a single atomic update with a "stock >= qty"
  // guard, so two simultaneous orders can never both get the last piece.
  const taken: typeof lines = [];
  const giveBack = () =>
    Promise.all(
      taken.map((l) => c.products.updateOne({ "variants.id": l.variant.id }, { $inc: { "variants.$.stock": l.qty } })),
    );

  let orderNumber = "";
  try {
    for (const line of lines) {
      const result = await c.products.updateOne(
        { _id: line.product.id, variants: { $elemMatch: { id: line.variant.id, stock: { $gte: line.qty } } } },
        { $inc: { "variants.$.stock": -line.qty } },
      );
      if (result.modifiedCount !== 1) {
        await giveBack();
        return {
          message: "One of your items sold out a moment ago. Update your bag and try again.",
          unavailable: [line.variant.id],
        };
      }
      taken.push(line);
    }

    const id = await nextId("orders");
    orderNumber = `${prefix}-${10000 + id}`;
    const order: Order = {
      id,
      number: orderNumber,
      accessToken,
      status: "pending",
      customerName: input.name,
      phone,
      email: input.email,
      province,
      city: input.city,
      address: input.address,
      notes: input.notes,
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentMethod === "cod" ? "unpaid" : "awaiting_verification",
      paymentRef: input.paymentMethod === "cod" ? "" : input.paymentRef,
      subtotal,
      discount,
      shipping,
      total,
      couponCode: coupon && couponDiscount > 0 ? coupon.code : "",
      courier: "",
      trackingNumber: "",
      adminNotes: "",
      items: lines.map((l, i) => ({
        id: i + 1,
        productId: l.product.id,
        variantId: l.variant.id,
        name: l.product.name,
        size: l.variant.size,
        color: l.variant.color,
        image: variantImage(l.product, l.variant),
        price: variantPrice(l.product, l.variant),
        qty: l.qty,
      })),
      createdAt: now,
      updatedAt: now,
    };
    await c.orders.insertOne(withId(order));
  } catch (error) {
    // The order was not saved, so put the pieces back on the shelf.
    await giveBack().catch((e) => console.error("Could not restore stock after a failed order", e));
    console.error("placeOrder failed", error);
    return { message: "We could not place your order. Please try again, or message us on WhatsApp." };
  }

  // Kept under the customer's email, so their next checkout can be filled in for them.
  if (input.email) {
    await rememberCustomer({ email: input.email, name: input.name, phone, province, city: input.city, address: input.address }, now).catch((e) =>
      console.error("Could not save the customer", e),
    );
  }

  if (coupon && couponDiscount > 0) {
    await c.coupons
      .updateOne({ _id: coupon.id }, { $inc: { usedCount: 1 } })
      .catch((e) => console.error("Could not count coupon use", e));
  }

  updateTag("catalog");
  redirect(`/order/${orderNumber}?t=${accessToken}`);
}
