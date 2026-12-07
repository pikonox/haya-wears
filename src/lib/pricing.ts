import type { ShippingSettings } from "./settings-schema";

/** Delivery charge for a city, given the order value after discounts. */
export function calcShipping(shipping: ShippingSettings, city: string, payable: number): number {
  if (shipping.freeOver > 0 && payable >= shipping.freeOver) return 0;
  const match = shipping.cityRates.find((r) => r.city.trim().toLowerCase() === city.trim().toLowerCase());
  return Math.max(0, match ? match.rate : shipping.defaultRate);
}

export type CouponLike = {
  type: string;
  value: number;
  minSubtotal: number;
};

export function calcDiscount(coupon: CouponLike | null, subtotal: number): number {
  if (!coupon || subtotal < coupon.minSubtotal) return 0;
  const raw = coupon.type === "percent" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  return Math.max(0, Math.min(raw, subtotal));
}

/** What one size/colour costs: its own price when the colour has one, otherwise the product's price. */
export function variantPrice(product: { price: number }, variant: { price?: number | null }): number {
  return typeof variant.price === "number" && variant.price > 0 ? variant.price : product.price;
}

/** The picture for one size/colour: the colour's first photo when it has any, otherwise the product's cover. */
export function variantImage(product: { images: string[] }, variant: { images?: string[] }): string {
  return variant.images?.[0] ?? product.images[0] ?? "";
}

/** The colour a product page opens on: the first colour that has stock, otherwise the first colour. */
export function defaultColour(variants: { color: string; stock: number }[]): string {
  const withStock = new Set(variants.filter((v) => v.stock > 0).map((v) => v.color));
  return (variants.find((v) => withStock.has(v.color)) ?? variants[0])?.color ?? "";
}

/** The price a shopper sees first: the price of the colour the product page opens on. */
export function openingPrice(product: { price: number; variants: { color: string; stock: number; price?: number | null }[] }): number {
  const colour = defaultColour(product.variants);
  const variant = product.variants.find((v) => v.color === colour);
  return variant ? variantPrice(product, variant) : product.price;
}

export function percentOff(price: number, compareAt: number | null | undefined): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
