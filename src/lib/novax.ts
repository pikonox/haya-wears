import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import type { Doc } from "@/db/collections";
import type { DeliveryEvent, Order, OrderDelivery } from "@/db/schema";
import { moveStockForStatus } from "./orders";

/**
 * NovaX Logistics, "Your own website (API)" connection.
 *
 * Out: a confirmed order is POSTed as JSON to the Order push URL NovaX gives the
 * store, signed in the X-NovaX-Signature header (hex HMAC-SHA256 of the raw body
 * with the signing secret).
 * In: NovaX POSTs every status change to /api/novax-status with our API key as a
 * Bearer token.
 *
 * NovaX does not publish the field names of either message. The order we send
 * uses the names of NovaX's own bulk-booking file; the status reader accepts the
 * usual spellings. NovaX's replies are kept on the order so a mismatch is visible.
 */

export type NovaxConfig = {
  /** From NovaX: where orders are sent. */
  pushUrl: string;
  /** From NovaX: signs each order. */
  signingSecret: string;
  /** Optional extra key, sent as a Bearer token with each order, if NovaX asks for one. */
  accessKey: string;
  /** Ours: NovaX must send this with every status change. */
  statusKey: string;
  /** Send the order to NovaX when it is marked confirmed. */
  autoBook: boolean;
  /** What the courier is told is inside. Never the product names. */
  contents: string;
  /** Grams. NovaX corrects the charge after weighing the parcel. */
  weightGrams: number;
};

/** The last message that arrived at /api/novax-status, for the admin page. */
export type NovaxLastMessage = { at: number; matched: boolean; orderNumber: string; status: string; body: string };

const DEFAULTS: Omit<NovaxConfig, "statusKey"> = {
  pushUrl: "",
  signingSecret: "",
  accessKey: "",
  autoBook: true,
  contents: "Garments",
  weightGrams: 500,
};

const CONFIG_ID = "novax";
const LOG_ID = "novax-last-message";

export async function getNovaxConfig(): Promise<NovaxConfig> {
  // The first read creates the record together with the store's own API key.
  const row = await db().settings.findOneAndUpdate(
    { _id: CONFIG_ID },
    { $setOnInsert: { value: { ...DEFAULTS, statusKey: randomBytes(24).toString("hex") }, updatedAt: Date.now() } },
    { upsert: true, returnDocument: "after" },
  );
  const saved = (row?.value ?? {}) as Partial<NovaxConfig>;
  return { ...DEFAULTS, statusKey: "", ...saved };
}

export async function saveNovaxConfig(patch: Partial<Omit<NovaxConfig, "statusKey">>): Promise<void> {
  const set: Record<string, unknown> = { updatedAt: Date.now() };
  for (const [key, value] of Object.entries(patch)) set[`value.${key}`] = value;
  await db().settings.updateOne({ _id: CONFIG_ID }, { $set: set });
}

export function novaxReady(config: NovaxConfig): boolean {
  return Boolean(config.pushUrl && config.signingSecret);
}

export async function getNovaxLastMessage(): Promise<NovaxLastMessage | null> {
  const row = await db().settings.findOne({ _id: LOG_ID });
  return (row?.value as NovaxLastMessage | undefined) ?? null;
}

/** Order push URLs live on NovaX's own addresses; anything else is a pasting mistake. */
export function isNovaxPushUrl(input: string): boolean {
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && (host.endsWith(".supabase.co") || host === "novaxlogistics.com" || host.endsWith(".novaxlogistics.com"));
  } catch {
    return false;
  }
}

export function sameSecret(given: string, expected: string): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ------------------------------ Sending an order ------------------------------ */

export type BookResult = { ok: boolean; message: string };

/** The amount the rider must collect: nothing for an order that is already paid. */
function cashToCollect(order: Order): number {
  return order.paymentMethod === "cod" ? order.total : 0;
}

function orderPayload(order: Order, config: NovaxConfig) {
  const cod = cashToCollect(order);
  const kg = Math.max(config.weightGrams, 100) / 1000;
  return {
    order_id: order.number,
    consignee: order.customerName,
    phone: order.phone,
    city: order.city,
    address: order.address,
    cod,
    cod_amount: cod,
    weight: `${kg} kg`,
    // The parcel is discreet: the courier is told a neutral word, never the product names.
    product: config.contents,
    pieces: order.items.reduce((sum, item) => sum + item.qty, 0),
    payment_mode: cod > 0 ? "COD" : "Non COD Prepaid",
    note: order.notes,
  };
}

/** Finds a value under any of the given names, at the top level or one level down. Earlier names win. */
function pick(body: unknown, names: string[]): string {
  if (!body || typeof body !== "object") return "";
  const record = body as Record<string, unknown>;
  const places = [record];
  for (const inner of ["parcel", "data", "order", "booking", "payload", "result"]) {
    const value = record[inner];
    if (value && typeof value === "object" && !Array.isArray(value)) places.push(value as Record<string, unknown>);
  }
  for (const name of names) {
    for (const place of places) {
      const value = place[name];
      if (typeof value === "string" && value.trim()) return value.trim();
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
    }
  }
  return "";
}

const AWB_NAMES = ["awb", "tracking_number", "trackingNumber", "tracking_no", "tracking", "cn", "consignment_no"];
const ORDER_NAMES = ["order_id", "orderId", "order_number", "orderNumber", "order_ref", "reference", "reference_no", "referenceNo", "ref"];
const STATUS_NAMES = ["status", "parcel_status", "new_status", "newStatus", "current_status"];

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/**
 * Sends one order to NovaX. Safe to call twice: an order NovaX already accepted
 * is not sent again.
 */
export async function bookWithNovax(orderId: number): Promise<BookResult> {
  const config = await getNovaxConfig();
  if (!novaxReady(config)) return { ok: false, message: "NovaX is not connected yet. Open Delivery company in the menu and finish the two steps." };

  const c = db();
  const order = await c.orders.findOne({ _id: orderId });
  if (!order) return { ok: false, message: "This order no longer exists." };
  if (order.delivery?.state === "sent") return { ok: true, message: "This order is already with NovaX." };
  if (["cancelled", "returned", "delivered"].includes(order.status)) {
    return { ok: false, message: "A cancelled, returned or delivered order cannot be sent to NovaX." };
  }
  if (order.paymentMethod !== "cod" && order.paymentStatus !== "paid") {
    return { ok: false, message: "The customer chose to pay in advance and the payment is not marked Paid yet. Set payment to Paid first, then send the order." };
  }

  // Claim the order first, so a double click or two admins cannot book it twice.
  const now = Date.now();
  const sending: OrderDelivery = {
    provider: "novax",
    state: "sending",
    sentAt: now,
    reply: "",
    status: order.delivery?.status ?? "",
    statusAt: order.delivery?.statusAt ?? 0,
    events: order.delivery?.events ?? [],
  };
  const claimed = await c.orders.updateOne(
    {
      _id: orderId,
      $or: [
        { delivery: { $exists: false } },
        { "delivery.state": "failed" },
        // A send that never finished (the server stopped mid-way) can be tried again after two minutes.
        { "delivery.state": "sending", "delivery.sentAt": { $lt: now - 120_000 } },
      ],
    },
    { $set: { delivery: sending } },
  );
  if (claimed.matchedCount === 0) return { ok: false, message: "This order is being sent to NovaX right now. Reload the page in a moment." };

  const body = JSON.stringify(orderPayload(order, config));
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-NovaX-Signature": createHmac("sha256", config.signingSecret).update(body).digest("hex"),
  };
  if (config.accessKey) {
    headers.Authorization = `Bearer ${config.accessKey}`;
    headers.apikey = config.accessKey;
  }

  let accepted = false;
  let reply = "";
  let awb = "";
  try {
    const response = await fetch(config.pushUrl, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Not JSON; the text itself is the reply.
    }
    const refused = Boolean(json && typeof json === "object" && ((json as Record<string, unknown>).ok === false || (json as Record<string, unknown>).success === false));
    accepted = response.ok && !refused;
    awb = accepted ? pick(json, AWB_NAMES) : "";
    reply = shorten(pick(json, ["message", "error", "msg", "detail", "reason"]) || text, 400) || `NovaX answered with code ${response.status}.`;
    if (!accepted && response.status === 401 && /authorization/i.test(text)) {
      reply = `${reply.replace(/[.\s]+$/, "")}. NovaX's address refused the order before reading it. Ask NovaX support for the access key your website must send, and add it under Delivery company.`;
    }
  } catch (error) {
    reply = error instanceof Error && error.name === "TimeoutError" ? "NovaX did not answer in 15 seconds. Try again." : "NovaX could not be reached. Check the Order push URL and try again.";
    console.error("NovaX booking failed", error);
  }

  const events: DeliveryEvent[] = accepted ? [...sending.events, { at: Date.now(), status: "Sent to NovaX" }] : sending.events;
  await c.orders.updateOne(
    { _id: orderId },
    {
      $set: {
        "delivery.state": accepted ? "sent" : "failed",
        "delivery.reply": reply,
        "delivery.events": events,
        ...(accepted ? { courier: "NovaX", updatedAt: Date.now() } : {}),
        ...(awb ? { trackingNumber: awb } : {}),
      },
    },
  );

  if (!accepted) return { ok: false, message: `NovaX did not take this order: ${reply}` };
  // Handing an order to the courier confirms it.
  await c.orders.updateOne({ _id: orderId, status: "pending" }, { $set: { status: "confirmed" } });
  return { ok: true, message: awb ? `Sent to NovaX. Tracking number ${awb}.` : "Sent to NovaX. The tracking number will appear here when NovaX books the parcel." };
}

/* --------------------------- Receiving a status change --------------------------- */

const RANK: Record<string, number> = { pending: 0, confirmed: 1, packed: 2, shipped: 3, delivered: 4 };

/**
 * Our order status for a NovaX parcel status, or null when the order should stay
 * as it is (a refusal or a return on its way back still needs a person to decide).
 */
export function orderStatusFor(novaxStatus: string): "shipped" | "delivered" | "returned" | null {
  const s = novaxStatus.toLowerCase();
  if (/return/.test(s)) return /return(ed)? to (shipper|seller|sender|merchant)|^returned$/.test(s) ? "returned" : null;
  if (/\bdelivered\b/.test(s) && !/not delivered|undelivered/.test(s)) return "delivered";
  if (/collected by rider|picked|warehouse|transit|out for delivery|received at destination|reattempt|reassigned/.test(s)) return "shipped";
  return null;
}

export type StatusResult = { matched: boolean; orderNumber: string; status: string; stockChanged: boolean };

export async function applyNovaxStatus(body: unknown, raw: string): Promise<StatusResult> {
  const c = db();
  const status = pick(body, STATUS_NAMES);
  const awb = pick(body, AWB_NAMES);
  const reference = pick(body, ORDER_NAMES);

  let order: Doc<Order> | null = null;
  if (reference) order = await c.orders.findOne({ number: reference });
  if (!order && awb) order = await c.orders.findOne({ trackingNumber: awb, courier: "NovaX" });

  let stockChanged = false;
  if (order && (status || awb)) {
    const now = Date.now();
    const previous = order.delivery;
    const events = previous?.events ?? [];
    const meaning = status ? orderStatusFor(status) : null;
    // A message that arrives late ("in transit" after "Delivered") is kept in the history but does not become the current status.
    const late = meaning === "shipped" && ["delivered", "returned"].includes(order.status);
    const delivery: OrderDelivery = {
      provider: "novax",
      state: "sent",
      sentAt: previous?.sentAt ?? now,
      reply: previous?.reply ?? "",
      status: (late ? "" : status) || previous?.status || "",
      statusAt: status && !late ? now : (previous?.statusAt ?? 0),
      // The same status sent twice is one step, not two.
      events: status && events.at(-1)?.status !== status ? [...events, { at: now, status }].slice(-40) : events,
    };

    let next: string | null = meaning;
    // Never step backwards, and leave a closed order alone.
    if (next === "returned" && ["cancelled", "returned"].includes(order.status)) next = null;
    if (next && next !== "returned" && (RANK[order.status] === undefined || RANK[next] <= RANK[order.status])) next = null;

    const saved = await c.orders.updateOne(
      { _id: order._id, status: order.status },
      {
        $set: {
          delivery,
          courier: "NovaX",
          ...(awb ? { trackingNumber: awb } : {}),
          ...(next ? { status: next } : {}),
          // The rider hands over a cash-on-delivery parcel only against the money.
          ...(next === "delivered" && order.paymentMethod === "cod" && order.paymentStatus === "unpaid" ? { paymentStatus: "paid" } : {}),
          updatedAt: now,
        },
      },
    );
    if (saved.matchedCount === 0) {
      // Someone changed the order at the same moment: keep their status, still record NovaX's.
      await c.orders.updateOne({ _id: order._id }, { $set: { delivery, updatedAt: now } });
    } else if (next) {
      stockChanged = await moveStockForStatus(c, order.items, order.status, next);
    }
  }

  const last: NovaxLastMessage = { at: Date.now(), matched: Boolean(order), orderNumber: order?.number ?? reference, status, body: shorten(raw, 1500) };
  await c.settings.updateOne({ _id: LOG_ID }, { $set: { value: last, updatedAt: last.at } }, { upsert: true });

  return { matched: Boolean(order), orderNumber: last.orderNumber, status, stockChanged };
}
