/**
 * Shape and defaults of everything the admin can edit under Settings / Content.
 * This file is safe to import from client components (no server code).
 */

export type StoreSettings = {
  name: string;
  tagline: string;
  logo: string;
  description: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  orderPrefix: string;
};

export type ThemeSettings = {
  /** Deep background used for the hero, footer and dark bands. */
  ink: string;
  /** Primary action colour. */
  rose: string;
  /** Pressed / hover state of the primary colour. */
  roseDeep: string;
  /** Soft tinted surface. */
  blush: string;
  /** Page background. */
  milk: string;
  /** Thin metallic accent. */
  gold: string;
};

export type HeroSettings = {
  headline: string;
  subtext: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  /** Optional photo shown instead of the 3D silk. */
  image: string;
  show3d: boolean;
};

export type Promise_ = { title: string; text: string };
export type Testimonial = { name: string; city: string; text: string; rating: number };
export type Faq = { q: string; a: string };

export type HomeSettings = {
  announcement: string;
  announcementOn: boolean;
  hero: HeroSettings;
  ribbon: string[];
  promises: Promise_[];
  featuredTitle: string;
  featuredText: string;
  newTitle: string;
  newText: string;
  parcelTitle: string;
  parcelText: string;
  parcelSender: string;
  editorialTitle: string;
  editorialText: string;
  editorialImage: string;
  editorialCtaLabel: string;
  editorialCtaHref: string;
  testimonials: Testimonial[];
  faqs: Faq[];
};

export type CityRate = { city: string; rate: number };

export type ShippingSettings = {
  defaultRate: number;
  /** 0 disables free shipping. */
  freeOver: number;
  cityRates: CityRate[];
  deliveryDays: string;
  codFee: number;
  exchangeDays: number;
};

export type PaymentSettings = {
  codEnabled: boolean;
  bankEnabled: boolean;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  bankIban: string;
  jazzcashEnabled: boolean;
  jazzcashNumber: string;
  jazzcashTitle: string;
  easypaisaEnabled: boolean;
  easypaisaNumber: string;
  easypaisaTitle: string;
  /** Percentage off when paying in advance, 0 for none. */
  advanceDiscountPercent: number;
};

export type SeoSettings = {
  titleTemplate: string;
  defaultTitle: string;
  defaultDescription: string;
  keywords: string;
  ogImage: string;
  googleVerification: string;
  ga4Id: string;
  metaPixelId: string;
  tiktokPixelId: string;
  indexable: boolean;
};

export type AllSettings = {
  store: StoreSettings;
  theme: ThemeSettings;
  home: HomeSettings;
  shipping: ShippingSettings;
  payments: PaymentSettings;
  seo: SeoSettings;
};

export type SettingsKey = keyof AllSettings;

export const DEFAULT_SETTINGS: AllSettings = {
  store: {
    name: "Haya Wears",
    tagline: "Intimates made to be felt",
    logo: "",
    description:
      "Bras, panties, nightwear and men's essentials in breathable fabrics, delivered across Pakistan in plain, unmarked packaging.",
    phone: "0300 0000000",
    whatsapp: "923000000000",
    email: "care@example.pk",
    address: "Gulberg III",
    city: "Lahore",
    instagram: "",
    facebook: "",
    tiktok: "",
    orderPrefix: "HW",
  },
  theme: {
    ink: "#2a0f1f",
    rose: "#c8245c",
    roseDeep: "#8e1340",
    blush: "#f8dcdc",
    milk: "#fff8f5",
    gold: "#b98a3e",
  },
  home: {
    announcement: "Free delivery over Rs. 3,000. Cash on delivery all over Pakistan.",
    announcementOn: true,
    hero: {
      headline: "Soft against skin. Bold underneath.",
      subtext:
        "Lace, satin and second-skin cotton in sizes 30A to 44DD. Delivered to your door in a plain box nobody can read.",
      ctaLabel: "Shop new arrivals",
      ctaHref: "/shop?sort=new",
      secondaryLabel: "Find my size",
      secondaryHref: "/size-guide",
      image: "",
      show3d: true,
    },
    ribbon: [
      "Plain box, no brand name outside",
      "Cash on delivery in every city",
      "7-day size exchange",
      "Sizes 30A to 44DD",
    ],
    promises: [
      {
        title: "Nobody knows what is inside",
        text: "Your parcel arrives in a plain box. The label shows a neutral sender name and never mentions the product.",
      },
      {
        title: "Pay when it reaches you",
        text: "Cash on delivery in every city we ship to. Bank transfer, JazzCash and Easypaisa are there if you prefer.",
      },
      {
        title: "Wrong size? Swap it",
        text: "Unworn pieces with tags can be exchanged for another size within 7 days of delivery.",
      },
    ],
    featuredTitle: "The ones that sell out first",
    featuredText: "Restocked this week. Most sizes go again within days.",
    newTitle: "Just in",
    newText: "Fresh colours and cuts, added every Friday.",
    parcelTitle: "This is all your courier sees",
    parcelText:
      "A plain brown box with tape and a shipping label. The sender line reads a neutral trading name, the contents line is left blank, and nothing on the outside says what you ordered.",
    parcelSender: "HW Traders, Lahore",
    editorialTitle: "The right size changes everything",
    editorialText:
      "Most women in Pakistan wear a band too loose and a cup too small. Two measurements and thirty seconds are enough to find the size that actually holds you.",
    editorialImage: "",
    editorialCtaLabel: "Open the size calculator",
    editorialCtaHref: "/size-guide",
    testimonials: [
      {
        name: "Ayesha",
        city: "Karachi",
        rating: 5,
        text: "The box was completely plain, even my brother who received it had no idea. And the bra fits better than anything I bought in a shop.",
      },
      {
        name: "Hira",
        city: "Lahore",
        rating: 5,
        text: "Ordered two sizes because I was unsure. They swapped the wrong one without a single question. The lace is so soft.",
      },
      {
        name: "Sana",
        city: "Faisalabad",
        rating: 4,
        text: "Paid cash at the door, arrived in three days. The nightwear feels far more expensive than it was.",
      },
    ],
    faqs: [
      {
        q: "Will anyone be able to tell what I ordered?",
        a: "No. Every order ships in a plain box with a neutral sender name. The product name is never printed on the outside or on the courier slip.",
      },
      {
        q: "Can I pay cash on delivery?",
        a: "Yes, cash on delivery is available across Pakistan. You can also pay by bank transfer, JazzCash or Easypaisa at checkout.",
      },
      {
        q: "How long does delivery take?",
        a: "Major cities receive orders in 2 to 4 working days. Smaller towns can take 4 to 6 working days.",
      },
      {
        q: "What if the size does not fit?",
        a: "Unworn items with tags attached can be exchanged for a different size within 7 days of delivery. Message us on WhatsApp with your order number to start.",
      },
      {
        q: "How do I find my bra size?",
        a: "Use the size calculator on the size guide page. You need a measuring tape and two measurements: under the bust and around the fullest part.",
      },
    ],
  },
  shipping: {
    defaultRate: 250,
    freeOver: 3000,
    cityRates: [
      { city: "Lahore", rate: 150 },
      { city: "Karachi", rate: 200 },
      { city: "Islamabad", rate: 200 },
      { city: "Rawalpindi", rate: 200 },
    ],
    deliveryDays: "2 to 4 working days",
    codFee: 0,
    exchangeDays: 7,
  },
  payments: {
    codEnabled: true,
    bankEnabled: false,
    bankName: "",
    bankAccountTitle: "",
    bankAccountNumber: "",
    bankIban: "",
    jazzcashEnabled: false,
    jazzcashNumber: "",
    jazzcashTitle: "",
    easypaisaEnabled: false,
    easypaisaNumber: "",
    easypaisaTitle: "",
    advanceDiscountPercent: 0,
  },
  seo: {
    titleTemplate: "%s | Haya Wears",
    defaultTitle: "Haya Wears | Bras, Panties & Nightwear Online in Pakistan",
    defaultDescription:
      "Shop bras, panties, nightwear, shapewear and men's underwear online in Pakistan. Cash on delivery, discreet plain packaging and 7-day size exchange.",
    keywords:
      "undergarments online pakistan, bra online pakistan, panties online, nightwear pakistan, ladies undergarments, mens underwear pakistan, cash on delivery",
    ogImage: "",
    googleVerification: "",
    ga4Id: "",
    metaPixelId: "",
    tiktokPixelId: "",
    indexable: true,
  },
};

/** Fill any missing keys with defaults so older saved settings keep working. */
export function mergeSettings<K extends SettingsKey>(key: K, saved: unknown): AllSettings[K] {
  const base = DEFAULT_SETTINGS[key] as Record<string, unknown>;
  if (!saved || typeof saved !== "object") return base as AllSettings[K];
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    const b = base[k];
    if (b && typeof b === "object" && !Array.isArray(b) && typeof v === "object" && !Array.isArray(v)) {
      out[k] = { ...(b as object), ...(v as object) };
    } else {
      out[k] = v;
    }
  }
  return out as AllSettings[K];
}
