"use client";

import Link from "next/link";
import { cartSubtotal, useCart } from "@/lib/cart";
import { formatPKR } from "@/lib/pk";
import { CartLines, FreeDeliveryMeter } from "./CartLines";

export function CartView({ freeOver }: { freeOver: number }) {
  const items = useCart();
  const subtotal = cartSubtotal(items);

  if (!items.length) {
    return (
      <div className="mt-8 rounded-3xl bg-blush/50 px-6 py-16 text-center">
        <p className="text-lg">Your bag is empty.</p>
        <Link href="/shop" className="btn btn-rose mt-5">
          Browse the shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
      <div>
        <FreeDeliveryMeter subtotal={subtotal} freeOver={freeOver} />
        <CartLines items={items} />
      </div>
      <aside className="h-fit rounded-3xl bg-blush/50 p-6 lg:sticky lg:top-28">
        <h2 className="text-2xl">Summary</h2>
        <dl className="mt-4 space-y-2">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="font-medium">{formatPKR(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-ink-soft">
            <dt>Delivery</dt>
            <dd>Calculated at checkout</dd>
          </div>
        </dl>
        <Link href="/checkout" className="btn btn-rose mt-6 w-full">
          Checkout
        </Link>
        <p className="mt-4 text-sm text-ink-soft">Pay cash when your order arrives. Every parcel ships in plain packaging.</p>
      </aside>
    </div>
  );
}
