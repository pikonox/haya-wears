"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ShoppingBag, X } from "lucide-react";
import { cartCount, cartSubtotal, setCartOpen, useCart, useCartOpen } from "@/lib/cart";
import { formatPKR } from "@/lib/pk";
import { CartLines, FreeDeliveryMeter } from "./CartLines";

export function CartDrawer({ freeOver }: { freeOver: number }) {
  const open = useCartOpen();
  const items = useCart();
  const closeRef = useRef<HTMLButtonElement>(null);
  const subtotal = cartSubtotal(items);
  const count = cartCount(items);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCartOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  return (
    <div className={`fixed inset-0 z-[70] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close bag"
        onClick={() => setCartOpen(false)}
        className={`absolute inset-0 bg-ink/55 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        className={`absolute inset-y-0 right-0 flex w-[min(27rem,100vw)] flex-col bg-milk shadow-2xl transition-transform duration-500 ease-silk ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <h2 className="text-2xl">Your bag{count ? ` (${count})` : ""}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setCartOpen(false)}
            className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-blush"
            aria-label="Close bag"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <ShoppingBag className="size-9 text-ink-mute" aria-hidden="true" />
            <p className="text-lg">Your bag is empty.</p>
            <Link href="/shop" className="btn btn-rose" onClick={() => setCartOpen(false)}>
              Browse the shop
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
              <div className="pt-4">
                <FreeDeliveryMeter subtotal={subtotal} freeOver={freeOver} />
              </div>
              <CartLines items={items} onNavigate={() => setCartOpen(false)} />
            </div>
            <div className="border-t border-line px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
              <div className="flex items-baseline justify-between">
                <span>Subtotal</span>
                <span className="text-xl font-medium">{formatPKR(subtotal)}</span>
              </div>
              <p className="mt-1 text-sm text-ink-mute">Delivery is calculated at checkout. Pay cash when it arrives.</p>
              <Link href="/checkout" className="btn btn-rose mt-4 w-full" onClick={() => setCartOpen(false)}>
                Checkout
              </Link>
              <Link
                href="/cart"
                className="mt-3 block text-center text-sm underline underline-offset-4"
                onClick={() => setCartOpen(false)}
              >
                View bag
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
