/**
 * Shape of every MongoDB document the store keeps.
 *
 * Records carry a short numeric `id` (used in admin URLs, carts and order
 * numbers). The same number is stored as the document's `_id`, so it is unique
 * and indexed without extra work. Timestamps are milliseconds since 1970.
 */

export type Admin = {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: number;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  /** "women" | "men" — drives the two top-level menus. */
  department: string;
  description: string;
  image: string;
  sortOrder: number;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
  createdAt: number;
};

/** One size/colour of a product. Stored inside its product document. */
export type Variant = {
  /** Unique across all products, so a cart line can name a variant by id alone. */
  id: number;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  sku: string;
  /** Photos of this colour, repeated on every size of the colour. Missing or empty: the product's photos are used. */
  images?: string[];
  /** Price of this colour in whole rupees, repeated on every size of the colour. Missing or null: the product's price is used. */
  price?: number | null;
};

export type Product = {
  id: number;
  name: string;
  slug: string;
  categoryId: number | null;
  shortDescription: string;
  description: string;
  fabric: string;
  care: string;
  /** Whole rupees. */
  price: number;
  compareAtPrice: number | null;
  sku: string;
  /** Image URLs; the first is the cover. */
  images: string[];
  variants: Variant[];
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  seoTitle: string;
  seoDescription: string;
  createdAt: number;
  updatedAt: number;
};

/** A line of an order, copied from the product at the time of purchase. Stored inside its order. */
export type OrderItem = {
  /** Position in the order, starting at 1. */
  id: number;
  productId: number | null;
  variantId: number | null;
  name: string;
  size: string;
  color: string;
  image: string;
  price: number;
  qty: number;
};

/** One step of a parcel's journey, as the delivery company reported it. */
export type DeliveryEvent = { at: number; status: string };

/** The booking of an order with the delivery company (NovaX). */
export type OrderDelivery = {
  provider: "novax";
  /**
   * sending: being sent right now. sent: NovaX booked the parcel. failed: NovaX refused it
   * or could not be reached. cancelled: the booking was cancelled before pickup.
   */
  state: "sending" | "sent" | "failed" | "cancelled";
  sentAt: number;
  /** Why the order could not be sent. Shown to the admin as is. */
  reply: string;
  /** NovaX's own words for where the parcel is, e.g. "Parcel out for delivery". */
  status: string;
  statusAt: number;
  /** Oldest first. */
  events: DeliveryEvent[];
  /** NovaX's parcel number for the latest booking. */
  awb?: string;
  /** What NovaX charges for this parcel, in rupees. */
  fee?: number;
  /** NovaX's reason when a delivery went wrong, e.g. why the customer refused. */
  exception?: string;
  /** Bookings cancelled so far. The next booking is a new parcel, not a repeat of a cancelled one. */
  rebooks?: number;
  /** Ids of the latest messages from NovaX, so one that is sent twice counts once. */
  seen?: string[];
};

export type Order = {
  id: number;
  number: string;
  /** Random token that lets the customer open their confirmation page. */
  accessToken: string;
  /** pending | confirmed | packed | shipped | delivered | cancelled | returned */
  status: string;
  customerName: string;
  phone: string;
  email: string;
  province: string;
  city: string;
  address: string;
  notes: string;
  /** cod | bank | jazzcash | easypaisa */
  paymentMethod: string;
  /** unpaid | awaiting_verification | paid | refunded */
  paymentStatus: string;
  paymentRef: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  couponCode: string;
  courier: string;
  trackingNumber: string;
  adminNotes: string;
  /** Missing until the order is sent to the delivery company. */
  delivery?: OrderDelivery;
  items: OrderItem[];
  createdAt: number;
  updatedAt: number;
};

export type Coupon = {
  id: number;
  code: string;
  /** percent | fixed */
  type: string;
  value: number;
  minSubtotal: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: number | null;
  isActive: boolean;
  createdAt: number;
};

export type Review = {
  id: number;
  productId: number;
  name: string;
  city: string;
  rating: number;
  body: string;
  isApproved: boolean;
  createdAt: number;
};

/** Editable content: policy/info pages and journal posts. */
export type Page = {
  id: number;
  /** page | post */
  type: string;
  slug: string;
  title: string;
  excerpt: string;
  /** Markdown. */
  body: string;
  coverImage: string;
  isPublished: boolean;
  showInFooter: boolean;
  seoTitle: string;
  seoDescription: string;
  publishedAt: number;
  updatedAt: number;
};
