"use client";

import { useEffect } from "react";
import { clearCart } from "@/lib/cart";

/** Empties the bag the first time a confirmation page is opened for an order. */
export function ClearCart({ orderNumber }: { orderNumber: string }) {
  useEffect(() => {
    const key = "cart.clearedFor";
    try {
      if (window.localStorage.getItem(key) === orderNumber) return;
      window.localStorage.setItem(key, orderNumber);
    } catch {
      // Storage unavailable: clear anyway.
    }
    clearCart();
  }, [orderNumber]);
  return null;
}
