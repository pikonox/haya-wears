import "server-only";
import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import type { CustomerDoc } from "@/db/collections";

/**
 * Returning customers. The details of the latest order are kept under the
 * customer's email, and are given back at checkout only to someone who proves
 * they can read that mailbox: a 6-digit code is emailed, works for ten minutes,
 * once, and dies after five wrong tries. An email address alone shows nothing.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CODE_LIFE = 10 * MINUTE;
const MAX_TRIES = 5;
const CODES_PER_EMAIL_PER_HOUR = 5;
const CODES_PER_ADDRESS_PER_HOUR = 10;

export type CustomerDetails = { name: string; phone: string; email: string; city: string; address: string };

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

/** Called for every placed order that has an email: the newest details replace the older ones. */
export async function rememberCustomer(order: { email: string; name: string; phone: string; province: string; city: string; address: string }, now: number): Promise<void> {
  const email = normalizeEmail(order.email);
  if (!email) return;
  await db().customers.updateOne(
    { _id: email },
    {
      $set: { email, name: order.name, phone: order.phone, province: order.province, city: order.city, address: order.address, lastOrderAt: now },
      $inc: { orders: 1 },
      $setOnInsert: { firstOrderAt: now },
    },
    { upsert: true },
  );
}

export async function listCustomers(limit = 200): Promise<{ total: number; customers: CustomerDoc[] }> {
  const c = db().customers;
  const [total, customers] = await Promise.all([c.countDocuments(), c.find().sort({ lastOrderAt: -1 }).limit(limit).toArray()]);
  return { total, customers };
}

/** The code itself is never stored, only this. */
function codeHash(email: string, code: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET is missing or shorter than 32 characters.");
  return createHmac("sha256", secret).update(`customer-code:${email}:${code}`).digest("hex");
}

export type CodeRequest =
  /** Carry on. `code` is set only when this email belongs to a customer; the caller must not let the difference show. */
  | { status: "ok"; code: string | null }
  /** A code was asked for less than a minute ago. */
  | { status: "wait" }
  /** Too many requests for this email or from this address in the last hour. */
  | { status: "busy" };

export async function requestCustomerCode(emailInput: string, address: string): Promise<CodeRequest> {
  const email = normalizeEmail(emailInput);
  const codes = db().emailCodes;
  const now = Date.now();

  const addressId = `ip:${createHash("sha256").update(address || "unknown").digest("hex").slice(0, 32)}`;
  const [fromAddress, forEmail] = await Promise.all([codes.findOne({ _id: addressId }), codes.findOne({ _id: email })]);
  const addressRecent = (fromAddress?.sent ?? []).filter((t) => now - t < HOUR);
  if (addressRecent.length >= CODES_PER_ADDRESS_PER_HOUR) return { status: "busy" };
  const recent = (forEmail?.sent ?? []).filter((t) => now - t < HOUR);
  if (recent.some((t) => now - t < MINUTE)) return { status: "wait" };
  if (recent.length >= CODES_PER_EMAIL_PER_HOUR) return { status: "busy" };

  // The same work and the same answer whether or not the email is known, so nobody can use this to find out who shops here.
  const customer = await db().customers.findOne({ _id: email }, { projection: { _id: 1 } });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await Promise.all([
    codes.updateOne({ _id: email }, { $set: { hash: customer ? codeHash(email, code) : "", expiresAt: now + CODE_LIFE, attempts: 0, sent: [...recent, now] } }, { upsert: true }),
    codes.updateOne({ _id: addressId }, { $set: { hash: "", expiresAt: 0, attempts: 0, sent: [...addressRecent, now] } }, { upsert: true }),
  ]);
  return { status: "ok", code: customer ? code : null };
}

/** The saved details when the code is right, otherwise null. A right code works once. */
export async function redeemCustomerCode(emailInput: string, codeInput: string): Promise<CustomerDetails | null> {
  const email = normalizeEmail(emailInput);
  const code = codeInput.replace(/\D/g, "");
  if (code.length !== 6) return null;
  const codes = db().emailCodes;
  const now = Date.now();

  // Counting the try and reading the code are one step, so parallel guesses cannot get more than five tries.
  const pending = await codes.findOneAndUpdate(
    { _id: email, hash: { $ne: "" }, expiresAt: { $gt: now }, attempts: { $lt: MAX_TRIES } },
    { $inc: { attempts: 1 } },
    { returnDocument: "before" },
  );
  if (!pending) return null;
  const given = Buffer.from(codeHash(email, code), "hex");
  const expected = Buffer.from(pending.hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const used = await codes.updateOne({ _id: email, hash: pending.hash }, { $set: { hash: "" } });
  if (used.modifiedCount === 0) return null;
  const customer = await db().customers.findOne({ _id: email });
  if (!customer) return null;
  return { name: customer.name, phone: customer.phone, email: customer.email, city: customer.city, address: customer.address };
}
