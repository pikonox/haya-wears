"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES } from "@/lib/pk";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, readPayload, text } from "../validate";

const orderUpdateSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(["unpaid", "awaiting_verification", "paid", "refunded"]),
  courier: text(60),
  trackingNumber: text(80),
  adminNotes: text(2000),
});

/** Stock is released while an order sits in one of these states. */
const RELEASED = new Set(["cancelled", "returned"]);

export async function updateOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = orderUpdateSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;

  let stockChanged = false;
  try {
    const c = db();
    const order = await c.orders.findOne({ _id: d.id }, { projection: { status: 1, items: 1 } });
    if (!order) return fail("This order no longer exists.");

    // Saving only if the status is still the one we just read stops two people
    // (or a double click) from releasing the same stock twice.
    const saved = await c.orders.updateOne(
      { _id: d.id, status: order.status },
      {
        $set: {
          status: d.status,
          paymentStatus: d.paymentStatus,
          courier: d.courier,
          trackingNumber: d.trackingNumber,
          adminNotes: d.adminNotes,
          updatedAt: Date.now(),
        },
      },
    );
    if (saved.matchedCount === 0) return fail("Someone else just changed this order. Reload the page and try again.");

    const wasReleased = RELEASED.has(order.status);
    const willRelease = RELEASED.has(d.status);
    if (wasReleased !== willRelease) {
      for (const item of order.items) {
        if (!item.variantId) continue;
        if (willRelease) {
          await c.products.updateOne({ "variants.id": item.variantId }, { $inc: { "variants.$.stock": item.qty } });
        } else {
          // Taking the pieces again for a reopened order; never go below zero.
          const taken = await c.products.updateOne(
            { variants: { $elemMatch: { id: item.variantId, stock: { $gte: item.qty } } } },
            { $inc: { "variants.$.stock": -item.qty } },
          );
          if (taken.matchedCount === 0) {
            await c.products.updateOne({ "variants.id": item.variantId }, { $set: { "variants.$.stock": 0 } });
          }
        }
      }
      stockChanged = order.items.length > 0;
    }
  } catch (err) {
    console.error("updateOrder failed", err);
    return fail("The order could not be updated. Try again.");
  }

  if (stockChanged) updateTag("catalog");
  // Re-render the order page and the sidebar counts with the new status.
  refresh();
  return done(stockChanged ? "Order updated and stock adjusted." : "Order updated.");
}
