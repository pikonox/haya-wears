import "server-only";
import type { Collections } from "@/db/collections";
import type { OrderItem } from "@/db/schema";

/** Stock is released while an order sits in one of these states. */
export const RELEASED = new Set(["cancelled", "returned"]);

/**
 * Moves stock when an order enters or leaves a released state: a cancelled or
 * returned order gives its pieces back, a reopened one takes them again.
 * Returns true if stock changed.
 */
export async function moveStockForStatus(c: Collections, items: OrderItem[], from: string, to: string): Promise<boolean> {
  const wasReleased = RELEASED.has(from);
  const willRelease = RELEASED.has(to);
  if (wasReleased === willRelease) return false;

  for (const item of items) {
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
  return items.length > 0;
}
