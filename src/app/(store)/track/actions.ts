"use server";

import { db } from "@/db";
import type { Order, OrderItem } from "@/db/schema";
import { normalizePhone } from "@/lib/pk";

export type TrackState = { message: string; order?: Order; items?: OrderItem[] };

export async function trackOrder(_prev: TrackState, formData: FormData): Promise<TrackState> {
  const number = String(formData.get("number") ?? "").trim().toUpperCase().slice(0, 30);
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!number || !phone) return { message: "Enter your order number and the mobile number used on the order." };

  const order = await db().orders.findOne({ number, phone }, { projection: { _id: 0 } });
  if (!order) return { message: "No order matches that number and mobile number. Check both and try again." };

  // Never send internal notes, the access token or the delivery company's replies to the browser.
  return { message: "", order: { ...order, adminNotes: "", accessToken: "", delivery: undefined }, items: order.items };
}
