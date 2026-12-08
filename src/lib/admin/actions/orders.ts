"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { bookWithNovax, getNovaxConfig, novaxReady } from "@/lib/novax";
import { moveStockForStatus } from "@/lib/orders";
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

export async function updateOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = orderUpdateSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;

  let stockChanged = false;
  /** The order has just been confirmed and has never been sent to the delivery company. */
  let booked = false;
  try {
    const c = db();
    const order = await c.orders.findOne({ _id: d.id }, { projection: { status: 1, items: 1, delivery: 1 } });
    if (!order) return fail("This order no longer exists.");

    const keepTracking = order.delivery?.state === "sent" && !d.courier && !d.trackingNumber;

    // Saving only if the status is still the one we just read stops two people
    // (or a double click) from releasing the same stock twice.
    const saved = await c.orders.updateOne(
      { _id: d.id, status: order.status },
      {
        $set: {
          status: d.status,
          paymentStatus: d.paymentStatus,
          // A form opened before NovaX booked the parcel still has empty boxes; they must not wipe the booking.
          ...(keepTracking ? {} : { courier: d.courier, trackingNumber: d.trackingNumber }),
          adminNotes: d.adminNotes,
          updatedAt: Date.now(),
        },
      },
    );
    if (saved.matchedCount === 0) return fail("Someone else just changed this order. Reload the page and try again.");

    stockChanged = await moveStockForStatus(c, order.items, order.status, d.status);
    booked = d.status === "confirmed" && order.status !== "confirmed" && !order.delivery;
  } catch (err) {
    console.error("updateOrder failed", err);
    return fail("The order could not be updated. Try again.");
  }

  // Confirming an order hands it to the delivery company, when that is switched on.
  let delivery: { ok: boolean; message: string } | null = null;
  if (booked) {
    try {
      const config = await getNovaxConfig();
      if (config.autoBook && novaxReady(config)) delivery = await bookWithNovax(d.id);
    } catch (err) {
      console.error("updateOrder: NovaX booking failed", err);
      delivery = { ok: false, message: "It could not be sent to NovaX. Use the Send to NovaX button on this page." };
    }
  }

  if (stockChanged) updateTag("catalog");
  // Re-render the order page and the sidebar counts with the new status.
  refresh();
  const saved = stockChanged ? "Order updated and stock adjusted." : "Order updated.";
  if (delivery && !delivery.ok) return fail(`${saved} ${delivery.message}`);
  return done(delivery ? `${saved} ${delivery.message}` : saved);
}
