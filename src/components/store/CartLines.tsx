"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { removeFromCart, setQty, type CartItem } from "@/lib/cart";
import { formatPKR } from "@/lib/pk";

export function CartLines({ items, onNavigate }: { items: CartItem[]; onNavigate?: () => void }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.variantId} className="flex gap-4 py-4">
          <Link
            href={`/product/${item.slug}`}
            onClick={onNavigate}
            className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-xl bg-blush"
          >
            {item.image ? <Image src={item.image} alt="" fill sizes="80px" className="object-cover" /> : null}
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/product/${item.slug}`} onClick={onNavigate} className="text-[0.95rem] leading-snug">
                {item.name}
              </Link>
              <span className="shrink-0 text-[0.95rem] font-medium">{formatPKR(item.price * item.qty)}</span>
            </div>
            <p className="mt-0.5 text-sm text-ink-mute">{[item.color, item.size].filter(Boolean).join(", ")}</p>
            <div className="mt-auto flex items-center justify-between pt-2">
              <div className="inline-flex items-center rounded-full border border-line">
                <button
                  type="button"
                  onClick={() => setQty(item.variantId, item.qty - 1)}
                  className="grid size-9 place-items-center rounded-full hover:bg-blush"
                  aria-label={`Decrease quantity of ${item.name}`}
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span className="w-7 text-center text-sm tabular-nums" aria-live="polite">
                  {item.qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty(item.variantId, item.qty + 1)}
                  disabled={item.qty >= item.max}
                  className="grid size-9 place-items-center rounded-full hover:bg-blush disabled:opacity-35"
                  aria-label={`Increase quantity of ${item.name}`}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => removeFromCart(item.variantId)}
                className="grid size-9 place-items-center rounded-full text-ink-mute hover:bg-blush hover:text-ink"
                aria-label={`Remove ${item.name}`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function FreeDeliveryMeter({ subtotal, freeOver }: { subtotal: number; freeOver: number }) {
  if (freeOver <= 0) return null;
  const left = Math.max(0, freeOver - subtotal);
  const pct = Math.min(100, Math.round((subtotal / freeOver) * 100));
  return (
    <div className="rounded-2xl bg-blush/60 p-3.5">
      <p className="text-sm">
        {left > 0 ? (
          <>
            Add <strong className="font-medium">{formatPKR(left)}</strong> more for free delivery
          </>
        ) : (
          <strong className="font-medium">Your delivery is free</strong>
        )}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-rose transition-[width] duration-700 ease-silk"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
