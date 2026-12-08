/** Pakistan-specific constants and helpers. Safe for client and server. */

export const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Azad Jammu & Kashmir",
  "Gilgit-Baltistan",
] as const;

export const CITIES: { name: string; province: (typeof PROVINCES)[number] }[] = [
  { name: "Karachi", province: "Sindh" },
  { name: "Lahore", province: "Punjab" },
  { name: "Islamabad", province: "Islamabad Capital Territory" },
  { name: "Rawalpindi", province: "Punjab" },
  { name: "Faisalabad", province: "Punjab" },
  { name: "Multan", province: "Punjab" },
  { name: "Peshawar", province: "Khyber Pakhtunkhwa" },
  { name: "Quetta", province: "Balochistan" },
  { name: "Gujranwala", province: "Punjab" },
  { name: "Sialkot", province: "Punjab" },
  { name: "Hyderabad", province: "Sindh" },
  { name: "Bahawalpur", province: "Punjab" },
  { name: "Sargodha", province: "Punjab" },
  { name: "Sukkur", province: "Sindh" },
  { name: "Larkana", province: "Sindh" },
  { name: "Sheikhupura", province: "Punjab" },
  { name: "Rahim Yar Khan", province: "Punjab" },
  { name: "Jhang", province: "Punjab" },
  { name: "Dera Ghazi Khan", province: "Punjab" },
  { name: "Gujrat", province: "Punjab" },
  { name: "Sahiwal", province: "Punjab" },
  { name: "Wah Cantt", province: "Punjab" },
  { name: "Mardan", province: "Khyber Pakhtunkhwa" },
  { name: "Kasur", province: "Punjab" },
  { name: "Okara", province: "Punjab" },
  { name: "Mingora", province: "Khyber Pakhtunkhwa" },
  { name: "Nawabshah", province: "Sindh" },
  { name: "Chiniot", province: "Punjab" },
  { name: "Kotri", province: "Sindh" },
  { name: "Kamoke", province: "Punjab" },
  { name: "Hafizabad", province: "Punjab" },
  { name: "Sadiqabad", province: "Punjab" },
  { name: "Mirpur Khas", province: "Sindh" },
  { name: "Burewala", province: "Punjab" },
  { name: "Kohat", province: "Khyber Pakhtunkhwa" },
  { name: "Khanewal", province: "Punjab" },
  { name: "Dera Ismail Khan", province: "Khyber Pakhtunkhwa" },
  { name: "Turbat", province: "Balochistan" },
  { name: "Muzaffargarh", province: "Punjab" },
  { name: "Abbottabad", province: "Khyber Pakhtunkhwa" },
  { name: "Mandi Bahauddin", province: "Punjab" },
  { name: "Shikarpur", province: "Sindh" },
  { name: "Jacobabad", province: "Sindh" },
  { name: "Jhelum", province: "Punjab" },
  { name: "Khanpur", province: "Punjab" },
  { name: "Khairpur", province: "Sindh" },
  { name: "Khuzdar", province: "Balochistan" },
  { name: "Pakpattan", province: "Punjab" },
  { name: "Hub", province: "Balochistan" },
  { name: "Daska", province: "Punjab" },
  { name: "Gojra", province: "Punjab" },
  { name: "Dadu", province: "Sindh" },
  { name: "Muridke", province: "Punjab" },
  { name: "Bahawalnagar", province: "Punjab" },
  { name: "Samundri", province: "Punjab" },
  { name: "Tando Allahyar", province: "Sindh" },
  { name: "Jaranwala", province: "Punjab" },
  { name: "Chishtian", province: "Punjab" },
  { name: "Muzaffarabad", province: "Azad Jammu & Kashmir" },
  { name: "Attock", province: "Punjab" },
  { name: "Vehari", province: "Punjab" },
  { name: "Mirpur", province: "Azad Jammu & Kashmir" },
  { name: "Nowshera", province: "Khyber Pakhtunkhwa" },
  { name: "Swabi", province: "Khyber Pakhtunkhwa" },
  { name: "Mansehra", province: "Khyber Pakhtunkhwa" },
  { name: "Chakwal", province: "Punjab" },
  { name: "Gilgit", province: "Gilgit-Baltistan" },
  { name: "Skardu", province: "Gilgit-Baltistan" },
  { name: "Gwadar", province: "Balochistan" },
  { name: "Toba Tek Singh", province: "Punjab" },
  { name: "Layyah", province: "Punjab" },
  { name: "Mianwali", province: "Punjab" },
  { name: "Narowal", province: "Punjab" },
  { name: "Lodhran", province: "Punjab" },
  { name: "Taxila", province: "Punjab" },
  { name: "Murree", province: "Punjab" },
];

/** Rs. 1,499 */
export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-PK")}`;
}

/**
 * Accepts 03001234567, 0300-1234567, +923001234567, 923001234567.
 * Returns the local 11-digit form (03001234567) or null if it is not a mobile number.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  let local = digits;
  if (digits.startsWith("0092")) local = `0${digits.slice(4)}`;
  else if (digits.startsWith("92") && digits.length === 12) local = `0${digits.slice(2)}`;
  else if (digits.length === 10 && digits.startsWith("3")) local = `0${digits}`;
  return /^03\d{9}$/.test(local) ? local : null;
}

/** 03001234567 -> 923001234567 for wa.me links. */
export function toWhatsAppNumber(input: string): string {
  const local = normalizePhone(input);
  if (local) return `92${local.slice(1)}`;
  return input.replace(/[^\d]/g, "");
}

export function whatsappLink(number: string, message?: string): string {
  const n = toWhatsAppNumber(number);
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Order received",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_METHODS = ["cod", "bank", "jazzcash", "easypaisa"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  bank: "Bank transfer",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  unpaid: "To be paid on delivery",
  awaiting_verification: "Payment being verified",
  paid: "Paid",
  refunded: "Refunded",
};

export const COURIERS = ["NovaX", "TCS", "Leopards", "M&P", "PostEx", "Trax", "BlueEx", "Call Courier", "Pakistan Post"];

/** A page where the customer can follow the parcel, for couriers that have one we know. */
export function trackingLink(courier: string, trackingNumber: string): string | null {
  if (!trackingNumber) return null;
  if (courier.trim().toLowerCase() === "novax") {
    return `https://novaxlogistics.com/tracking.html?awb=${encodeURIComponent(trackingNumber)}`;
  }
  return null;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
