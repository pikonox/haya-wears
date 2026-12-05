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

export function percentOff(price: number, compareAt: number | null | undefined): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
