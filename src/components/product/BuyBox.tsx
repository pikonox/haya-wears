"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { addToCart, setCartOpen } from "@/lib/cart";
import { formatPKR, whatsappLink } from "@/lib/pk";
import { useColour } from "./ColourChoice";

/** `price` and `image` are already worked out for the variant: its colour's own, or the product's. */
export type BuyVariant = { id: number; size: string; color: string; colorHex: string; stock: number; price: number; image: string };

export function BuyBox({
  product,
  variants,
  whatsapp,
  productUrl,
}: {
  product: { id: number; slug: string; name: string; price: number; image: string };
  variants: BuyVariant[];
  whatsapp: string;
  productUrl: string;
}) {
  const colors = useMemo(() => {
    const seen = new Map<string, { name: string; hex: string; inStock: boolean }>();
    for (const v of variants) {
      const entry = seen.get(v.color) ?? { name: v.color, hex: v.colorHex, inStock: false };
      entry.inStock ||= v.stock > 0;
      seen.set(v.color, entry);
    }
    return [...seen.values()];
  }, [variants]);

  // The colour is shared with the photos and the price above, which change with it.
  const { colour: color, setColour: setColor } = useColour();
  const sizes = useMemo(() => variants.filter((v) => v.color === color), [variants, color]);
  const [size, setSize] = useState(() => (sizes.length === 1 && sizes[0].stock > 0 ? sizes[0].size : ""));
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [mainVisible, setMainVisible] = useState(true);
  const sizeRef = useRef<HTMLFieldSetElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const selected = sizes.find((v) => v.size === size) ?? null;
  const soldOut = variants.every((v) => v.stock <= 0);
  const max = selected?.stock ?? 10;
  // Every size of a colour costs the same, so the price is known before a size is picked.
  const unitPrice = selected?.price ?? sizes[0]?.price ?? product.price;

  useEffect(() => {
    const el = buttonRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setMainVisible(entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 2200);
    return () => window.clearTimeout(t);
  }, [added]);

  const pickColor = (name: string) => {
    setColor(name);
    const next = variants.filter((v) => v.color === name);
    const same = next.find((v) => v.size === size && v.stock > 0);
    setSize(same ? same.size : next.length === 1 && next[0].stock > 0 ? next[0].size : "");
    setQty(1);
    setError("");
  };

  const add = () => {
    if (!selected) {
      setError("Choose a size first.");
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    addToCart({
      variantId: selected.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: selected.image || product.image,
      size: selected.size,
      color: selected.color,
      price: selected.price,
      qty,
      max: selected.stock,
    });
    setAdded(true);
    setCartOpen(true);
  };

  const waMessage = `Assalam o Alaikum, I want to order:\n${product.name}${color ? `\nColour: ${color}` : ""}${
    size ? `\nSize: ${size}` : ""
  }\nQty: ${qty}\n${productUrl}`;

  return (
    <div>
      {colors.length > 0 && colors[0].name ? (
        <fieldset>
          <legend className="text-[0.95rem]">
            Colour: <span className="font-medium">{color}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {colors.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => pickColor(c.name)}
                aria-pressed={color === c.name}
                title={c.inStock ? c.name : `${c.name} (sold out)`}
                className={`relative size-11 rounded-full ring-offset-[3px] ring-offset-milk transition-shadow ${
                  color === c.name ? "ring-2 ring-ink" : "ring-1 ring-black/15 hover:ring-ink-mute"
                }`}
                style={{ backgroundColor: c.hex || "#ccc" }}
              >
                <span className="sr-only">
                  {c.name}
                  {c.inStock ? "" : ", sold out"}
                </span>
                {!c.inStock ? (
                  <span aria-hidden="true" className="absolute inset-0 m-auto h-px w-[130%] -translate-x-[11%] rotate-45 bg-white mix-blend-difference" />
                ) : null}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset ref={sizeRef} className="mt-7">
        <div className="flex items-baseline justify-between">
          <legend className="text-[0.95rem]">
            Size{size ? <>: <span className="font-medium">{size}</span></> : null}
          </legend>
          <Link href="/size-guide" className="text-sm underline underline-offset-4 hover:text-rose">
            Find my size
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {sizes.map((v) => {
            const out = v.stock <= 0;
            const on = size === v.size;
            return (
              <button
                key={v.id}
                type="button"
                disabled={out}
                onClick={() => {
                  setSize(v.size);
                  setQty(1);
                  setError("");
                }}
                aria-pressed={on}
                className={`h-12 min-w-[3.4rem] rounded-xl border px-3 text-[0.95rem] transition-colors ${
                  on
                    ? "border-ink bg-ink text-milk"
                    : out
                      ? "cursor-not-allowed border-line text-ink-mute line-through decoration-1"
                      : "border-line bg-white hover:border-ink"
                }`}
              >
                {v.size}
                {out ? <span className="sr-only"> (sold out)</span> : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 min-h-5 text-sm" aria-live="polite">
          {error ? (
            <span className="font-medium text-rose-deep">{error}</span>
          ) : selected && selected.stock <= 3 ? (
            <span className="text-rose-deep">Only {selected.stock} left in this size.</span>
          ) : null}
        </p>
      </fieldset>

      <div className="mt-4 flex gap-3">
        <div className="inline-flex h-[3.25rem] items-center rounded-full border border-line bg-white">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="grid size-11 place-items-center rounded-full hover:bg-blush"
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="w-7 text-center tabular-nums" aria-live="polite" aria-label={`Quantity ${qty}`}>
            {qty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(max, q + 1))}
            disabled={qty >= max}
            className="grid size-11 place-items-center rounded-full hover:bg-blush disabled:opacity-35"
            aria-label="Increase quantity"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
        <button
          ref={buttonRef}
          type="button"
          onClick={add}
          disabled={soldOut}
          className={`btn h-[3.25rem] flex-1 ${added ? "btn-ink" : "btn-rose"}`}
        >
          {soldOut ? (
            "Sold out"
          ) : added ? (
            <>
              <Check className="size-4" aria-hidden="true" /> Added to bag
            </>
          ) : (
            <>
              Add to bag <span className="font-normal opacity-85">{formatPKR(unitPrice * qty)}</span>
            </>
          )}
        </button>
      </div>

      {whatsapp ? (
        <a
          href={whatsappLink(whatsapp, waMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-line mt-3 h-[3.25rem] w-full"
        >
          Order on WhatsApp instead
        </a>
      ) : null}

      {/* Phone-only bar that appears once the main button scrolls away. */}
      {!soldOut ? (
        <div
          data-sticky-buy={mainVisible ? undefined : ""}
          className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-milk/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 ease-silk md:hidden ${
            mainVisible ? "translate-y-full" : "translate-y-0"
          }`}
          aria-hidden={mainVisible}
          inert={mainVisible}
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{product.name}</p>
              <p className="text-sm text-ink-mute">{[color, size || "Choose size"].filter(Boolean).join(", ")}</p>
            </div>
            <button type="button" onClick={add} className="btn btn-rose shrink-0">
              Add <span className="font-normal opacity-85">{formatPKR(unitPrice * qty)}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
