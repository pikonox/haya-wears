"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Price } from "@/components/store/Price";
import { Gallery } from "./Gallery";

/**
 * The colour picked on a product page. The buy box sets it; the photos and the
 * price follow it, because a colour can have its own photos and its own price.
 */
const ColourContext = createContext<{ colour: string; setColour: (colour: string) => void } | null>(null);

export function ColourProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [colour, setColour] = useState(initial);
  return <ColourContext value={{ colour, setColour }}>{children}</ColourContext>;
}

export function useColour() {
  const value = useContext(ColourContext);
  if (!value) throw new Error("useColour needs a ColourProvider above it.");
  return value;
}

/**
 * The photos for the picked colour: its own first, then the product photos that
 * belong to no colour. Photos of the other colours are left out, so picking red
 * never shows the pink set. A colour without photos gets the shared ones.
 */
export function ColourGallery({ images, byColour, name }: { images: string[]; byColour: Record<string, string[]>; name: string }) {
  const { colour } = useColour();
  const own = byColour[colour] ?? [];
  const taken = new Set(Object.values(byColour).flat());
  const shared = images.filter((src) => !taken.has(src));
  const list = own.length ? [...own, ...shared] : shared.length ? shared : images;
  // A different set of photos starts the gallery again from its first one.
  return <Gallery key={list.join("|")} images={list} name={colour && own.length ? `${name}, ${colour}` : name} />;
}

export function ColourPrice({ price, compareAt, byColour }: { price: number; compareAt: number | null; byColour: Record<string, number> }) {
  const { colour } = useColour();
  return <Price price={byColour[colour] ?? price} compareAt={compareAt} size="lg" />;
}
