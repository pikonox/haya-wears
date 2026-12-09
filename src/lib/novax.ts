import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import type { Doc } from "@/db/collections";
import type { DeliveryEvent, Order, OrderDelivery } from "@/db/schema";
import { moveStockForStatus } from "./orders";

/**
 * NovaX Logistics. The store can be connected in two ways; an API key wins when both are saved.
 *
 * "api": NovaX's Merchant API. An order is booked with POST /orders, authorised by
 * the store's API key (Authorization: Bearer nvx_live_...), and NovaX answers with the
 * parcel number (AWB). Status changes arrive at /api/novax-status signed with the secret
 * NovaX returned when the address was registered (PUT /webhook).
 *
 * "push": the "Your own website (API)" page of NovaX's client portal. An order is POSTed
 * as JSON to the Order push URL, signed in X-NovaX-Signature (hex HMAC-SHA256 of the raw
 * body with the signing secret). Status changes arrive at /api/novax-status with the
 * store's own key as a Bearer token. NovaX does not publish the field names of this
 * way, so the order carries the names of the Merchant API and of NovaX's bulk-booking
 * file, and the status reader accepts the usual spellings.
 */

const BASE = (process.env.NOVAX_BASE || "https://rhzunbzbdzicajqtohwp.supabase.co/functions/v1/api").replace(/\/+$/, "");

export type NovaxConfig = {
  /** From NovaX. Never sent to the browser. */
  apiKey: string;
  /** Returned by NovaX when the status address is registered; checks every status update. */
  webhookSecret: string;
  /** The status address registered at NovaX. */
  webhookUrl: string;
  /** The account name NovaX reports for the key. */
  account: string;
  /** From NovaX's portal: where orders are sent. */
  pushUrl: string;
  /** From NovaX's portal: signs each order. */
  signingSecret: string;
  /** Optional extra key, sent as a Bearer token with each pushed order, if NovaX asks for one. */
  accessKey: string;
  /** Ours: NovaX's portal sends this with every status change. */
  statusKey: string;
  /** Send the order to NovaX when it is marked confirmed. */
  autoBook: boolean;
  /** What the courier label says is inside. Never the product names. */
  contents: string;
  /** Grams. */
  weightGrams: number;
};

/** The last message that arrived at /api/novax-status, for the admin page. */
export type NovaxLastMessage = { at: number; matched: boolean; test?: boolean; orderNumber: string; status: string; body: string };

const DEFAULTS: NovaxConfig = {
  apiKey: "",
  webhookSecret: "",
  webhookUrl: "",
  account: "",
  pushUrl: "",
  signingSecret: "",
  accessKey: "",
  statusKey: "",
  autoBook: true,
  contents: "Garments",
  weightGrams: 500,
};

const CONFIG_ID = "novax";
const LOG_ID = "novax-last-message";

export async function getNovaxConfig(): Promise<NovaxConfig> {
  const settings = db().settings;
  let row = await settings.findOne({ _id: CONFIG_ID });
  if (!(row?.value as Partial<NovaxConfig> | undefined)?.statusKey) {
    // The store's own key is made once, the first time the settings are read.
    try {
      await settings.updateOne(
        { _id: CONFIG_ID, "value.statusKey": { $in: [null, ""] } },
        { $set: { "value.statusKey": randomBytes(24).toString("hex"), updatedAt: Date.now() } },
        { upsert: true },
      );
    } catch {
      // Another request made it at the same moment.
    }
    row = await settings.findOne({ _id: CONFIG_ID });
  }
  const saved = (row?.value ?? {}) as Partial<NovaxConfig>;
  return {
    apiKey: saved.apiKey ?? DEFAULTS.apiKey,
    webhookSecret: saved.webhookSecret ?? DEFAULTS.webhookSecret,
    webhookUrl: saved.webhookUrl ?? DEFAULTS.webhookUrl,
    account: saved.account ?? DEFAULTS.account,
    pushUrl: saved.pushUrl ?? DEFAULTS.pushUrl,
    signingSecret: saved.signingSecret ?? DEFAULTS.signingSecret,
    accessKey: saved.accessKey ?? DEFAULTS.accessKey,
    statusKey: saved.statusKey ?? DEFAULTS.statusKey,
    autoBook: saved.autoBook ?? DEFAULTS.autoBook,
    contents: saved.contents || DEFAULTS.contents,
    weightGrams: saved.weightGrams || DEFAULTS.weightGrams,
  };
}

export async function saveNovaxConfig(patch: Partial<Omit<NovaxConfig, "statusKey">>): Promise<void> {
  const set: Record<string, unknown> = { updatedAt: Date.now() };
  for (const [key, value] of Object.entries(patch)) set[`value.${key}`] = value;
  await db().settings.updateOne({ _id: CONFIG_ID }, { $set: set }, { upsert: true });
}

/** How the store talks to NovaX, or null when it is not connected. */
export function novaxMode(config: NovaxConfig): "api" | "push" | null {
  if (config.apiKey) return "api";
  return config.pushUrl && config.signingSecret ? "push" : null;
}

export function novaxReady(config: NovaxConfig): boolean {
  return novaxMode(config) !== null;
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

export async function getNovaxLastMessage(): Promise<NovaxLastMessage | null> {
  const row = await db().settings.findOne({ _id: LOG_ID });
  return (row?.value as NovaxLastMessage | undefined) ?? null;
}

async function saveLastMessage(last: NovaxLastMessage): Promise<void> {
  await db().settings.updateOne({ _id: LOG_ID }, { $set: { value: last, updatedAt: last.at } }, { upsert: true });
}

/* --------------------------------- The API --------------------------------- */

type Reply = {
  /** 0 when NovaX could not be reached at all. */
  status: number;
  ok: boolean;
  data: Record<string, unknown>;
  /** NovaX's error code, e.g. "city_not_served". */
  error: string;
  hint: string;
};

async function call(apiKey: string, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<Reply> {
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const text = await response.text();
    let data: Record<string, unknown> = {};
    try {
      const json: unknown = JSON.parse(text);
      if (json && typeof json === "object" && !Array.isArray(json)) data = json as Record<string, unknown>;
    } catch {
      // Not JSON: an error page from the network in front of NovaX.
    }
    const ok = response.ok && data.ok !== false;
    return {
      status: response.status,
      ok,
      data,
      error: ok ? "" : str(data.error) || str(data.code) || "http_error",
      hint: ok ? "" : str(data.hint) || str(data.message),
    };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    if (!timeout) console.error("NovaX could not be reached", error);
    return { status: 0, ok: false, data: {}, error: timeout ? "timeout" : "unreachable", hint: "" };
  }
}

function str(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function inner(data: Record<string, unknown>, name: string): Record<string, unknown> {
  const value = data[name];
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Finds a value under any of the given names, at the top level or one level down. Earlier names win. */
function pick(body: unknown, names: string[]): string {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "";
  const record = body as Record<string, unknown>;
  const places = [record, ...["parcel", "data", "order", "booking", "payload", "result"].map((name) => inner(record, name))];
  for (const name of names) {
    for (const place of places) {
      const value = str(place[name]);
      if (value) return value;
    }
  }
  return "";
}

const AWB_NAMES = ["awb", "tracking_number", "trackingNumber", "tracking_no", "tracking", "cn", "consignment_no"];
const ORDER_NAMES = ["order_id", "orderId", "order_number", "orderNumber", "order_ref", "reference", "reference_no", "referenceNo", "ref"];
const STATUS_NAMES = ["status", "parcel_status", "new_status", "newStatus", "current_status"];

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** NovaX's error in words the shop owner can act on. */
function explain(reply: Reply, city = ""): string {
  switch (reply.error) {
    case "timeout":
      return "NovaX did not answer in 15 seconds. Try again.";
    case "unreachable":
      return "NovaX could not be reached. Try again in a minute.";
    case "missing_api_key":
    case "invalid_api_key":
      return "NovaX did not accept the API key. Open Delivery company and connect again with the key NovaX gave you.";
    case "account_inactive":
      return "NovaX has paused your account. Contact NovaX.";
    case "city_not_served":
      return `NovaX does not deliver to ${city || "this city"}. Send this order with another courier.`;
    case "rate_limited":
    case "booking_rate_limited":
    case "test_limit": {
      const seconds = Number(reply.data.retry_after_seconds);
      const wait = Number.isFinite(seconds) && seconds > 0 ? `in ${Math.ceil(seconds / 60)} minutes` : "later";
      return `NovaX is receiving too many requests from your store right now. Try again ${wait}.`;
    }
    case "server_error":
    case "upstream_error":
      return "NovaX has a temporary problem. Try again in a few minutes; the order will not be booked twice.";
  }
  const detail = clip(reply.hint || reply.error.replace(/_/g, " "), 300);
  return detail && detail !== "http error" ? detail : `NovaX answered with code ${reply.status}.`;
}

export type NovaxResult = { ok: boolean; message: string };

/**
 * Checks the key, registers the store's status address and saves both.
 * `statusUrl` is null when the admin is opened on an address NovaX cannot reach.
 */
export async function connectNovax(apiKey: string, statusUrl: string | null): Promise<NovaxResult & { badKey?: boolean }> {
  const ping = await call(apiKey, "/ping");
  if (!ping.ok) {
    const badKey = ["invalid_api_key", "missing_api_key"].includes(ping.error);
    return { ok: false, badKey, message: badKey ? "NovaX did not accept this key. Copy it again from NovaX; it starts with nvx_live_" : explain(ping) };
  }
  const account = str(ping.data.account) || str(inner(ping.data, "account").name);
  const current = await getNovaxConfig();

  let webhookSecret = current.apiKey === apiKey ? current.webhookSecret : "";
  let webhookUrl = current.apiKey === apiKey ? current.webhookUrl : "";
  let webhookProblem = "";
  if (statusUrl) {
    const read = (reply: Reply) => str(reply.data.signing_secret) || str(inner(reply.data, "webhook").signing_secret);
    let hook = await call(apiKey, "/webhook", { method: "PUT", body: { url: statusUrl } });
    let secret = hook.ok ? read(hook) : "";
    // NovaX shows a secret it already issued only once; ask for a new one when ours is missing.
    if (hook.ok && !secret && !(webhookSecret && webhookUrl === statusUrl)) {
      hook = await call(apiKey, "/webhook", { method: "PUT", body: { url: statusUrl, rotate_secret: true } });
      secret = hook.ok ? read(hook) : "";
    }
    if (!hook.ok) webhookProblem = explain(hook);
    else if (secret) webhookSecret = secret;
    else if (!webhookSecret) webhookProblem = "NovaX did not send a signing secret.";
    if (hook.ok && webhookSecret) webhookUrl = statusUrl;
  }

  await saveNovaxConfig({ apiKey, account, webhookSecret, webhookUrl });

  const name = account ? ` to the account ${account}` : "";
  if (!statusUrl) {
    return { ok: true, message: `Connected${name}. Parcel updates are not switched on yet: open this page on your live website and press Connect again.` };
  }
  if (webhookProblem) {
    return { ok: false, message: `The key works and orders can be sent, but parcel updates could not be switched on: ${webhookProblem}` };
  }
  return { ok: true, message: `Connected${name}. Orders go to NovaX and parcel updates come back to your store.` };
}

export async function disconnectNovax(): Promise<void> {
  const config = await getNovaxConfig();
  // Best effort: tell NovaX to stop sending updates to the store.
  if (config.apiKey && config.webhookUrl) await call(config.apiKey, "/webhook", { method: "PUT", body: { url: "" } });
  await saveNovaxConfig({ apiKey: "", webhookSecret: "", webhookUrl: "", account: "", pushUrl: "", signingSecret: "", accessKey: "" });
}

/** Checks the key, a booking that books nothing, and a status update sent back to the store. */
export async function testNovax(): Promise<NovaxResult> {
  const config = await getNovaxConfig();
  if (novaxMode(config) !== "api") return { ok: false, message: "The test needs a NovaX API key. Your store is connected with the Order push URL: confirm one order to try it." };

  const ping = await call(config.apiKey, "/ping");
  if (!ping.ok) return { ok: false, message: explain(ping) };
  const parts = [`The key works${str(ping.data.account) ? ` for ${str(ping.data.account)}` : ""}.`];

  const kg = Math.max(config.weightGrams, 100) / 1000;
  const dry = await call(config.apiKey, "/orders", {
    method: "POST",
    body: {
      consignee: "Test booking",
      phone: "03001234567",
      city: "Lahore",
      address: "Test address, nothing is booked",
      cod_amount: 1000,
      payment_mode: "COD",
      category: config.contents,
      weight: `${kg} kg`,
      test: true,
    },
  });
  if (!dry.ok) return { ok: false, message: `${parts[0]} A test booking was refused: ${explain(dry, "Lahore")}` };
  // Only a reply marked as a test proves nothing was booked.
  if (dry.data.test !== true) return { ok: false, message: `${parts[0]} NovaX did not treat the test booking as a test. Check New bookings in NovaX and cancel a parcel named "Test booking" if it is there.` };
  const fee = Number(inner(dry.data, "order").delivery_fee);
  parts.push(`A test booking to Lahore was accepted${Number.isFinite(fee) && fee > 0 ? `; NovaX would charge Rs ${fee}` : ""}. Nothing was booked.`);

  if (!config.webhookSecret) {
    return { ok: false, message: `${parts.join(" ")} Parcel updates are not switched on: open this page on your live website and press Connect again.` };
  }
  const started = Date.now();
  const sample = await call(config.apiKey, "/webhook/test", { method: "POST", body: { status: "Delivered" } });
  if (!sample.ok) return { ok: false, message: `${parts.join(" ")} A test update could not be sent: ${explain(sample)}` };
  for (let i = 0; i < 8; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const last = await getNovaxLastMessage();
    if (last && last.test && last.at >= started) return { ok: true, message: `${parts.join(" ")} A test update from NovaX arrived at your store.` };
  }
  return { ok: false, message: `${parts.join(" ")} NovaX sent a test update but it has not arrived yet. Reload this page in a minute and look at "Last update from NovaX".` };
}

/* ------------------------------ Booking a parcel ------------------------------ */

/** The amount the rider must collect: nothing for an order that is already paid. */
function cashToCollect(order: Order): number {
  return order.paymentMethod === "cod" ? Math.round(order.total) : 0;
}

function parcelFor(order: Order, config: NovaxConfig) {
  const cod = cashToCollect(order);
  const kg = Math.max(config.weightGrams, 100) / 1000;
  const pieces = order.items.reduce((sum, item) => sum + item.qty, 0);
  return {
    consignee: order.customerName,
    phone: order.phone,
    city: order.city,
    address: order.address,
    cod_amount: cod,
    payment_mode: cod > 0 ? "COD" : "Prepaid",
    order_id: order.number,
    // The parcel is discreet: the label carries a neutral word, never the product names.
    category: clip(`${config.contents} x${pieces}`, 200),
    weight: `${kg} kg`,
    ...(order.notes.trim() ? { comments: clip(order.notes, 180) } : {}),
  };
}

/** NovaX returns the parcel already booked for a key it has seen, so a retry never books twice. */
function idempotencyKey(order: Order, rebooks: number): string {
  const number = order.number.replace(/[^A-Za-z0-9._-]/g, "-");
  return `haya-${number}${rebooks > 0 ? `-${rebooks + 1}` : ""}`;
}

/** Books one order with NovaX. Safe to call twice: an order NovaX already booked is not booked again. */
export async function bookWithNovax(orderId: number): Promise<NovaxResult> {
  const config = await getNovaxConfig();
  if (!novaxReady(config)) return { ok: false, message: "NovaX is not connected yet. Open Delivery company in the menu and connect it." };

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
  const previous = order.delivery;
  const sending: OrderDelivery = {
    provider: "novax",
    state: "sending",
    sentAt: now,
    reply: "",
    status: "",
    statusAt: 0,
    events: previous?.events ?? [],
    rebooks: previous?.rebooks ?? 0,
    seen: previous?.seen ?? [],
  };
  const claimed = await c.orders.updateOne(
    {
      _id: orderId,
      $or: [
        { delivery: { $exists: false } },
        { "delivery.state": { $in: ["failed", "cancelled"] } },
        // A send that never finished (the server stopped mid-way) can be tried again after two minutes.
        { "delivery.state": "sending", "delivery.sentAt": { $lt: now - 120_000 } },
      ],
    },
    { $set: { delivery: sending } },
  );
  if (claimed.matchedCount === 0) return { ok: false, message: "This order is being sent to NovaX right now. Reload the page in a moment." };

  const booked = novaxMode(config) === "api" ? await bookByApi(config, order, sending.rebooks ?? 0) : await bookByPush(config, order);
  if (!booked.ok) {
    await c.orders.updateOne({ _id: orderId }, { $set: { "delivery.state": "failed", "delivery.reply": booked.why } });
    return { ok: false, message: `NovaX did not take this order: ${booked.why}` };
  }

  const { awb, status, at, fee } = booked;
  const events: DeliveryEvent[] = [...sending.events, { at, status: status || "Sent to NovaX" }].slice(-40);
  await c.orders.updateOne(
    { _id: orderId },
    {
      $set: {
        "delivery.state": "sent",
        "delivery.status": status,
        "delivery.statusAt": status ? at : 0,
        "delivery.events": events,
        "delivery.exception": "",
        ...(fee > 0 ? { "delivery.fee": fee } : {}),
        ...(awb ? { "delivery.awb": awb, trackingNumber: awb } : {}),
        courier: "NovaX",
        updatedAt: Date.now(),
      },
    },
  );
  // Handing an order to the courier confirms it.
  await c.orders.updateOne({ _id: orderId, status: "pending" }, { $set: { status: "confirmed" } });
  return { ok: true, message: awb ? `Booked with NovaX. Tracking number ${awb}.` : "Sent to NovaX. The tracking number will appear here when NovaX books the parcel." };
}

type Booked = { ok: true; awb: string; status: string; at: number; fee: number } | { ok: false; why: string };

async function bookByApi(config: NovaxConfig, order: Order, rebooks: number): Promise<Booked> {
  const reply = await call(config.apiKey, "/orders", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey(order, rebooks) },
    body: parcelFor(order, config),
  });
  if (!reply.ok) return { ok: false, why: explain(reply, order.city) };
  const parcel = inner(reply.data, "order");
  const awb = str(parcel.awb);
  if (!awb) return { ok: false, why: "NovaX accepted the order but did not give a tracking number. Check New bookings in NovaX before trying again." };
  const fee = Number(parcel.delivery_fee);
  return { ok: true, awb, status: str(parcel.status) || "New booked", at: Date.parse(str(parcel.booked_at)) || Date.now(), fee: Number.isFinite(fee) ? fee : 0 };
}

async function bookByPush(config: NovaxConfig, order: Order): Promise<Booked> {
  const parcel = parcelFor(order, config);
  const body = JSON.stringify({
    ...parcel,
    // The same facts under the names of NovaX's bulk-booking file.
    cod: parcel.cod_amount,
    product: config.contents,
    pieces: order.items.reduce((sum, item) => sum + item.qty, 0),
    note: order.notes,
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-NovaX-Signature": createHmac("sha256", config.signingSecret).update(body).digest("hex"),
  };
  if (config.accessKey) {
    headers.Authorization = `Bearer ${config.accessKey}`;
    headers.apikey = config.accessKey;
  }
  try {
    const response = await fetch(config.pushUrl, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Not JSON; the text itself is the reply.
    }
    const flags = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
    if (response.ok && flags.ok !== false && flags.success !== false) {
      const fee = Number(pick(json, ["delivery_fee", "delivery_charge"]));
      return { ok: true, awb: pick(json, AWB_NAMES), status: pick(json, STATUS_NAMES), at: Date.now(), fee: Number.isFinite(fee) ? fee : 0 };
    }
    let why = clip(pick(json, ["hint", "message", "error", "msg", "detail", "reason"]) || text, 400) || `NovaX answered with code ${response.status}.`;
    if (response.status === 401 && /authorization/i.test(text)) {
      why = `${why.replace(/[.\s]+$/, "")}. NovaX's address refused the order before reading it. Ask NovaX support for the access key your website must send, and add it under Delivery company.`;
    }
    return { ok: false, why };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    if (!timeout) console.error("NovaX booking failed", error);
    return { ok: false, why: timeout ? "NovaX did not answer in 15 seconds. Try again." : "NovaX could not be reached. Check the Order push URL and try again." };
  }
}

/** Before the rider has picked the parcel up, NovaX lets the store cancel the booking. */
export function canCancelAtNovax(delivery: OrderDelivery | undefined): boolean {
  return Boolean(delivery && delivery.state === "sent" && delivery.awb && (!delivery.status || /^new booked$/i.test(delivery.status)));
}

export async function cancelNovaxBooking(orderId: number): Promise<NovaxResult> {
  const config = await getNovaxConfig();
  if (novaxMode(config) !== "api") return { ok: false, message: "Your store cannot cancel this booking from here. Cancel the parcel in your NovaX account." };
  const c = db();
  const order = await c.orders.findOne({ _id: orderId });
  if (!order) return { ok: false, message: "This order no longer exists." };
  const delivery = order.delivery;
  if (!delivery || delivery.state !== "sent" || !delivery.awb) return { ok: false, message: "This order has no booking with NovaX." };

  const reply = await call(config.apiKey, `/orders/${encodeURIComponent(delivery.awb)}/cancel`, { method: "POST" });
  // A parcel that is already cancelled, or that NovaX removed, is cancelled for us too.
  const gone = ["already_cancelled", "order_not_found", "order_deleted"].includes(reply.error);
  if (!reply.ok && !gone) {
    if (reply.error === "already_collected") return { ok: false, message: "NovaX's rider has already collected this parcel, so the booking cannot be cancelled. Call NovaX to stop the delivery." };
    if (reply.error === "already_invoiced") return { ok: false, message: "NovaX has already invoiced this parcel, so the booking cannot be cancelled." };
    return { ok: false, message: `The NovaX booking could not be cancelled: ${explain(reply)}` };
  }
  await markBookingCancelled(order, Date.now());
  return { ok: true, message: "The NovaX booking is cancelled. No rider will come for this parcel." };
}

/** The booking is over: the parcel number leaves the order, and the order can be booked again. */
async function markBookingCancelled(order: Doc<Order>, at: number): Promise<void> {
  const delivery = order.delivery;
  if (!delivery) return;
  const status = "Cancelled by client";
  const events = delivery.events.at(-1)?.status === status ? delivery.events : [...delivery.events, { at, status }].slice(-40);
  await db().orders.updateOne(
    { _id: order._id, "delivery.awb": delivery.awb },
    {
      $set: {
        "delivery.state": "cancelled",
        "delivery.status": status,
        "delivery.statusAt": at,
        "delivery.events": events,
        "delivery.rebooks": (delivery.rebooks ?? 0) + 1,
        // The customer must not be shown the tracking page of a cancelled parcel.
        ...(order.trackingNumber === delivery.awb ? { trackingNumber: "", courier: "" } : {}),
        updatedAt: Date.now(),
      },
    },
  );
}

/* --------------------------- Receiving a status change --------------------------- */

/** The portal's way: the hex HMAC-SHA256 of the raw body alone, as on the orders the store sends. */
export function validPlainSignature(secret: string, raw: string, signature: string): boolean {
  const given = signature.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!secret || !/^[0-9a-f]{64}$/.test(given)) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), createHmac("sha256", secret).update(raw).digest());
}

/** The Merchant API's way: NovaX signs "<timestamp>.<raw body>", and a message older than five minutes is refused. */
export function validNovaxSignature(secret: string, timestamp: string, raw: string, signature: string, now = Date.now()): boolean {
  if (!secret || !/^\d{9,11}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const given = signature.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(given)) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest();
  return timingSafeEqual(Buffer.from(given, "hex"), expected);
}

const RANK: Record<string, number> = { pending: 0, confirmed: 1, packed: 2, shipped: 3, delivered: 4 };

/**
 * Our order status for a NovaX parcel status, or null when the order should stay
 * as it is (a refusal or a return on its way back still needs a person to decide).
 */
export function orderStatusFor(novaxStatus: string): "shipped" | "delivered" | "returned" | null {
  const s = novaxStatus.toLowerCase();
  if (/cancel/.test(s)) return null;
  if (/return/.test(s)) return /return(ed)? to (shipper|seller|sender|merchant)|^returned$/.test(s) ? "returned" : null;
  if (/\bdelivered\b/.test(s) && !/not delivered|undelivered/.test(s)) return "delivered";
  if (/collected by rider|picked|warehouse|transit|out for delivery|received at destination|reattempt|reassigned|not available/.test(s)) return "shipped";
  return null;
}

/** The parcel's journey is over; a late message must not replace these. */
function isFinal(novaxStatus: string): boolean {
  return /^(delivered|return to shipper|cancelled by client|out of service area)$/i.test(novaxStatus.trim());
}

export type StatusResult = { matched: boolean; orderNumber: string; status: string; stockChanged: boolean };

/**
 * Applies one "parcel.status" message. `messageId` is NovaX's X-NovaX-Delivery
 * header: a retry repeats it, and is applied once.
 */
export async function applyNovaxStatus(body: unknown, raw: string, messageId: string): Promise<StatusResult> {
  const c = db();
  const event = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const status = pick(body, STATUS_NAMES);
  const awb = pick(body, AWB_NAMES);
  const reference = pick(body, ORDER_NAMES);
  const now = Date.now();
  const log = (matched: boolean, orderNumber: string, test = false) =>
    saveLastMessage({ at: now, matched, test, orderNumber, status, body: clip(raw, 1500) });

  // Sample messages from NovaX's "send a test" are shown on the setup page and touch no order.
  if (event.test === true || /^TEST-/i.test(awb)) {
    await log(false, reference, true);
    return { matched: false, orderNumber: reference, status, stockChanged: false };
  }

  let order: Doc<Order> | null = awb ? await c.orders.findOne({ $or: [{ "delivery.awb": awb }, { trackingNumber: awb, courier: "NovaX" }] }) : null;
  if (!order && reference) {
    const byNumber = await c.orders.findOne({ number: reference });
    // News about an earlier parcel of this order (one that was cancelled and booked again) must not touch the new one.
    if (byNumber && (!awb || !byNumber.delivery?.awb || byNumber.delivery.awb === awb)) order = byNumber;
  }
  if (!order || !status) {
    await log(Boolean(order), order?.number ?? reference);
    return { matched: Boolean(order), orderNumber: order?.number ?? reference, status, stockChanged: false };
  }

  const previous = order.delivery;
  const seen = previous?.seen ?? [];
  if (messageId && seen.includes(messageId)) {
    await log(true, order.number);
    return { matched: true, orderNumber: order.number, status, stockChanged: false };
  }

  const at = Date.parse(pick(body, ["occurred_at", "occurredAt", "updated_at", "last_update"])) || now;
  const meaning = orderStatusFor(status);
  const cancelled = /^cancelled by client$/i.test(status);
  const closedBooking = previous?.state === "cancelled";
  // Messages can arrive out of order. One that is older than what we know, or that follows
  // the end of the journey, goes into the history and changes nothing else.
  const late =
    closedBooking ||
    at < (previous?.statusAt ?? 0) ||
    (Boolean(previous?.status) && isFinal(previous?.status ?? "") && !isFinal(status)) ||
    (meaning === "shipped" && ["delivered", "returned"].includes(order.status));

  // The same status twice in a row is one step, not two.
  const sorted = [...(previous?.events ?? []), { at, status }].sort((a, b) => a.at - b.at);
  const events = sorted.filter((e, i) => i === 0 || e.status !== sorted[i - 1].status).slice(-40);

  const delivery: OrderDelivery = {
    provider: "novax",
    state: closedBooking ? "cancelled" : "sent",
    sentAt: previous?.sentAt ?? now,
    reply: previous?.reply ?? "",
    status: late ? (previous?.status ?? "") : status,
    statusAt: late ? (previous?.statusAt ?? 0) : at,
    events,
    awb: previous?.awb || awb,
    ...(previous?.fee ? { fee: previous.fee } : {}),
    exception: late ? (previous?.exception ?? "") : pick(body, ["exception"]),
    rebooks: previous?.rebooks ?? 0,
    seen: messageId ? [...seen, messageId].slice(-60) : seen,
  };

  if (late) {
    await c.orders.updateOne({ _id: order._id }, { $set: { delivery, updatedAt: now } });
    await log(true, order.number);
    return { matched: true, orderNumber: order.number, status, stockChanged: false };
  }

  if (cancelled) {
    // Cancelled at NovaX (from this store or in NovaX's own portal) before pickup.
    await c.orders.updateOne({ _id: order._id }, { $set: { delivery, updatedAt: now } });
    await markBookingCancelled({ ...order, delivery }, at);
    await log(true, order.number);
    return { matched: true, orderNumber: order.number, status, stockChanged: false };
  }

  let next: string | null = meaning;
  // Never step backwards, and leave a closed order alone.
  if (next === "returned" && ["cancelled", "returned"].includes(order.status)) next = null;
  if (next && next !== "returned" && (RANK[order.status] === undefined || RANK[next] <= RANK[order.status])) next = null;

  let stockChanged = false;
  const saved = await c.orders.updateOne(
    { _id: order._id, status: order.status },
    {
      $set: {
        delivery,
        courier: "NovaX",
        trackingNumber: delivery.awb || order.trackingNumber,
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

  await log(true, order.number);
  return { matched: true, orderNumber: order.number, status, stockChanged };
}
