"use client";

import { useSyncExternalStore } from "react";

/** The cart lives in the browser (localStorage). Prices are re-checked on the server at checkout. */
export type CartItem = {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  image: string;
  size: string;
  color: string;
  price: number;
  qty: number;
  /** Stock when it was added; the server has the final say. */
  max: number;
};

const KEY = "cart.v1";
const EMPTY: CartItem[] = [];

let items: CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CartItem[]) : [];
    items = Array.isArray(parsed) ? parsed.filter((i) => i && Number.isInteger(i.variantId) && i.qty > 0) : EMPTY;
  } catch {
    items = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try {
      items = e.newValue ? (JSON.parse(e.newValue) as CartItem[]) : EMPTY;
    } catch {
      items = EMPTY;
    }
    listeners.forEach((l) => l());
  });
}

function commit(next: CartItem[]) {
  items = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: the cart still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  load();
  return items;
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

export function cartCount(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.qty, 0);
}

export function cartSubtotal(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.price * i.qty, 0);
}

export function addToCart(item: CartItem) {
  load();
  const existing = items.find((i) => i.variantId === item.variantId);
  const cap = Math.max(1, item.max);
  if (existing) {
    commit(
      items.map((i) => (i.variantId === item.variantId ? { ...i, ...item, qty: Math.min(cap, i.qty + item.qty) } : i)),
    );
  } else {
    commit([...items, { ...item, qty: Math.min(cap, item.qty) }]);
  }
}

export function setQty(variantId: number, qty: number) {
  load();
  if (qty <= 0) return removeFromCart(variantId);
  commit(items.map((i) => (i.variantId === variantId ? { ...i, qty: Math.min(Math.max(1, i.max), qty) } : i)));
}

export function removeFromCart(variantId: number) {
  load();
  commit(items.filter((i) => i.variantId !== variantId));
}

export function clearCart() {
  load();
  commit([]);
}

/* Drawer open state, shared between the header button and the buy box. */
let drawerOpen = false;
const drawerListeners = new Set<() => void>();

export function setCartOpen(open: boolean) {
  drawerOpen = open;
  drawerListeners.forEach((l) => l());
}

export function useCartOpen(): boolean {
  return useSyncExternalStore(
    (l) => {
      drawerListeners.add(l);
      return () => drawerListeners.delete(l);
    },
    () => drawerOpen,
    () => false,
  );
}
