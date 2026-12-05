/**
 * Fills an empty MongoDB database with a demo catalogue, content pages and the
 * first admin account, and creates the indexes. Safe to run again: it skips
 * anything that already exists.
 *
 *   pnpm db:seed            add what is missing
 *   pnpm db:seed --reset    wipe catalogue/content first, then seed
 */
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { MongoClient } from "mongodb";
import { collections, ensureIndexes, nextId, withId } from "../src/db/collections";
import type { Variant } from "../src/db/schema";
import { DEFAULT_SETTINGS } from "../src/lib/settings-schema";
import { satinImage } from "./satin";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI in .env.local before seeding.");
const client = new MongoClient(process.env.MONGODB_URI);
const database = client.db();
const db = collections(database);

// Demo pictures are plain files in public/demo. Photos uploaded from the admin panel go to Cloudinary.
const DEMO_DIR = path.join(process.cwd(), "public", "demo");

async function swatch(name: string, hex: string, seed: number, opts: { gloss?: number; lace?: boolean } = {}) {
  await mkdir(DEMO_DIR, { recursive: true });
  const buf = await satinImage(hex, { seed, ...opts });
  await writeFile(path.join(DEMO_DIR, `${name}.webp`), buf);
  return `/demo/${name}.webp`;
}

type Color = { name: string; hex: string };
type SeedProduct = {
  name: string;
  slug: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  short: string;
  description: string;
  fabric: string;
  care: string;
  colors: Color[];
  sizes: string[];
  gloss: number;
  lace?: boolean;
  flags?: { featured?: boolean; isNew?: boolean; best?: boolean };
};

const C = {
  rose: { name: "Gulab rose", hex: "#c8245c" },
  wine: { name: "Wine", hex: "#5a1230" },
  black: { name: "Black", hex: "#1b1418" },
  nude: { name: "Nude", hex: "#e2bfa8" },
  blush: { name: "Blush", hex: "#f1c4c8" },
  ivory: { name: "Ivory", hex: "#f3e9dc" },
  plum: { name: "Plum", hex: "#4a1d3f" },
  emerald: { name: "Emerald", hex: "#0f5a48" },
  navy: { name: "Navy", hex: "#1c2a4a" },
  grey: { name: "Charcoal", hex: "#3a3a40" },
  white: { name: "White", hex: "#f4f1ee" },
  red: { name: "Bridal red", hex: "#a3122b" },
  mocha: { name: "Mocha", hex: "#8a6250" },
} satisfies Record<string, Color>;

const BRA_SIZES = ["32B", "34B", "36B", "38B", "34C", "36C", "38C", "40C", "36D", "38D"];
const ALPHA = ["S", "M", "L", "XL", "XXL"];

const CATEGORIES = [
  { name: "Bras", slug: "bras", department: "women", color: C.rose, lace: true,
    description: "Everyday T-shirt bras, lace balconettes, wire-free comfort and full-coverage support in band sizes 30 to 44.",
    seoTitle: "Bras Online in Pakistan | Padded, Wire-Free & Lace",
    seoDescription: "Buy bras online in Pakistan: padded, non-padded, wire-free, push-up and full-coverage styles in sizes 30A to 44DD. Cash on delivery and discreet packaging." },
  { name: "Panties", slug: "panties", department: "women", color: C.blush,
    description: "Cotton hipsters, seamless briefs and lace boyshorts, single or in value packs.",
    seoTitle: "Panties Online in Pakistan | Cotton, Seamless & Lace",
    seoDescription: "Shop ladies' panties online in Pakistan. Breathable cotton, seamless and lace styles in packs of 3 and 5. Cash on delivery, plain packaging." },
  { name: "Nightwear", slug: "nightwear", department: "women", color: C.wine,
    description: "Satin slips, robe sets and soft pyjamas for nights in.",
    seoTitle: "Ladies Nightwear in Pakistan | Satin Nighties & Robe Sets",
    seoDescription: "Satin nighties, robe sets and pyjamas delivered across Pakistan. Soft fabrics, true sizes, cash on delivery." },
  { name: "Shapewear", slug: "shapewear", department: "women", color: C.nude,
    description: "Smoothing shorts, bodysuits and waist shapers that disappear under shalwar kameez and formal wear.",
    seoTitle: "Shapewear in Pakistan | Body Shapers & Tummy Control",
    seoDescription: "Body shapers, tummy control shorts and seamless bodysuits in Pakistan. Invisible under clothes, breathable in summer. Cash on delivery." },
  { name: "Bridal", slug: "bridal", department: "women", color: C.red, lace: true,
    description: "Coordinated lace sets and nightwear for the wedding trousseau.",
    seoTitle: "Bridal Lingerie & Nightwear Sets in Pakistan",
    seoDescription: "Bridal lingerie sets and bridal nighties in red, ivory and wine. Gift-ready, discreetly delivered anywhere in Pakistan." },
  { name: "Boxers & Briefs", slug: "mens-underwear", department: "men", color: C.navy,
    description: "Stretch-cotton boxers, trunks and briefs that stay put through a long day.",
    seoTitle: "Men's Underwear in Pakistan | Boxers, Trunks & Briefs",
    seoDescription: "Men's boxers, trunks and briefs in soft stretch cotton. Multi-packs with cash on delivery across Pakistan." },
  { name: "Vests", slug: "mens-vests", department: "men", color: C.white,
    description: "Fine-rib cotton vests that sit flat under a kameez or shirt.",
    seoTitle: "Men's Vests (Banyan) Online in Pakistan",
    seoDescription: "Pure cotton men's vests and banyan in sleeveless and half-sleeve cuts. Packs of 3 with cash on delivery in Pakistan." },
] as const;

const PRODUCTS: SeedProduct[] = [
  { name: "Noor Lace Balconette Bra", slug: "noor-lace-balconette-bra", category: "bras", price: 2450, compareAtPrice: 2950,
    short: "Light padding, scalloped lace and a low neckline that lifts without wire dig.",
    description: "Noor is the bra you reach for when the outfit matters. Half-cup lace sits low enough for a deep neckline, cushioned underwire gives lift, and wide-set straps open up the collarbone.\n\n- Lightly padded balconette cups\n- Cushioned underwire\n- Fully adjustable straps, three-row hook closure\n- Matching Noor hipster sold separately",
    fabric: "82% nylon, 18% elastane lace. Cotton-lined cups.", care: "Hand wash cold. Do not wring. Dry in shade.",
    colors: [C.rose, C.black, C.wine], sizes: BRA_SIZES, gloss: 0.7, lace: true, flags: { featured: true, best: true } },
  { name: "Second Skin T-Shirt Bra", slug: "second-skin-t-shirt-bra", category: "bras", price: 1850,
    short: "Smooth moulded cups that vanish under lawn and fitted kurtas.",
    description: "No seams, no lines, no show-through. Moulded cups keep a round shape under thin lawn fabric and the brushed band stays flat across the back.\n\n- Seamless moulded cups, medium padding\n- Soft underwire\n- Back-smoothing wide band\n- Converts to cross-back",
    fabric: "Microfibre with brushed lining.", care: "Hand wash cold, reshape cups, dry flat.",
    colors: [C.nude, C.black, C.blush], sizes: BRA_SIZES, gloss: 0.5, flags: { best: true, featured: true } },
  { name: "Sukoon Wire-Free Cotton Bra", slug: "sukoon-wire-free-cotton-bra", category: "bras", price: 1290, compareAtPrice: 1490,
    short: "Pure cotton, no wire, all-day ease for the hottest months.",
    description: "Made for June in Multan. Double-layer combed cotton breathes through the heat and a wide under-band gives support without a single wire.\n\n- Wire-free, non-padded\n- Double-layer cotton cups\n- Wide comfort straps\n- Tag-free printed label",
    fabric: "95% combed cotton, 5% elastane.", care: "Machine wash gentle in a laundry bag.",
    colors: [C.white, C.nude, C.grey], sizes: ["32B", "34B", "36B", "38B", "40B", "36C", "38C", "40C", "42C"], gloss: 0.15, flags: { best: true } },
  { name: "Raat Plunge Push-Up Bra", slug: "raat-plunge-push-up-bra", category: "bras", price: 2650,
    short: "Deep plunge with graduated padding for one full cup size of lift.",
    description: "Raat brings everything forward and up. Graduated padding is thickest at the base of the cup, the centre gore sits low, and satin wings smooth the sides.\n\n- Plunge neckline, push-up padding\n- Satin-finish cups and wings\n- Underwired\n- Adjustable, convertible straps",
    fabric: "Satin-finish polyamide with elastane.", care: "Hand wash cold. Dry in shade.",
    colors: [C.wine, C.black, C.emerald], sizes: ["32B", "34B", "36B", "34C", "36C", "38C"], gloss: 0.95, flags: { isNew: true, featured: true } },
  { name: "Full Coverage Minimiser Bra", slug: "full-coverage-minimiser-bra", category: "bras", price: 2250,
    short: "Firm support for C to DD cups that reduces projection under fitted clothes.",
    description: "Designed for fuller busts. Three-part cups lift and centre, side panels stop spillage and padded straps take the weight off your shoulders.\n\n- Non-padded, underwired\n- Full coverage three-part cup\n- Cushioned straps, four-row closure",
    fabric: "Polyamide with power-mesh wings.", care: "Hand wash cold. Dry flat.",
    colors: [C.nude, C.black, C.mocha], sizes: ["36C", "38C", "40C", "42C", "36D", "38D", "40D", "42D", "38DD", "40DD"], gloss: 0.4 },
  { name: "Cotton Hipster Pack of 3", slug: "cotton-hipster-pack-of-3", category: "panties", price: 1150, compareAtPrice: 1350,
    short: "Three everyday hipsters in soft combed cotton with a covered waistband.",
    description: "The drawer staple. Mid-rise, full back coverage and a waistband that does not roll or mark.\n\n- Pack of 3 assorted shades\n- Mid-rise hipster cut\n- Cotton gusset",
    fabric: "95% combed cotton, 5% elastane.", care: "Machine wash warm.",
    colors: [C.blush, C.black, C.nude], sizes: ALPHA, gloss: 0.12, flags: { best: true, featured: true } },
  { name: "Invisible Seamless Brief", slug: "invisible-seamless-brief", category: "panties", price: 650,
    short: "Laser-cut edges that leave no line under trousers or fitted shalwar.",
    description: "Bonded, not stitched. The edges lie completely flat so nothing shows through, even under white.\n\n- Laser-cut seamless edges\n- Mid-rise brief\n- Cotton-lined gusset",
    fabric: "Microfibre, cotton gusset.", care: "Hand wash cold.",
    colors: [C.nude, C.black, C.mocha], sizes: ALPHA, gloss: 0.45, flags: { isNew: true } },
  { name: "Noor Lace Hipster", slug: "noor-lace-hipster", category: "panties", price: 890,
    short: "All-over stretch lace with a soft cotton lining. Pairs with the Noor bra.",
    description: "Scalloped lace at the hip, cheeky coverage at the back and a cotton lining where it counts.\n\n- All-over stretch lace\n- Low-rise hipster\n- Matches Noor Lace Balconette Bra",
    fabric: "Nylon-elastane lace, cotton gusset.", care: "Hand wash cold in a laundry bag.",
    colors: [C.rose, C.black, C.wine], sizes: ALPHA, gloss: 0.6, lace: true, flags: { featured: true } },
  { name: "High-Waist Comfort Brief Pack of 5", slug: "high-waist-comfort-brief-pack-of-5", category: "panties", price: 1790,
    short: "Five full-coverage briefs that sit above the navel.",
    description: "High rise, full seat and a gentle waistband. Popular after pregnancy and for everyday comfort.\n\n- Pack of 5\n- High-waist full brief\n- Breathable cotton",
    fabric: "100% cotton body.", care: "Machine wash warm.",
    colors: [C.white, C.nude], sizes: ["M", "L", "XL", "XXL", "3XL"], gloss: 0.1 },
  { name: "Reshmi Satin Slip Nighty", slug: "reshmi-satin-slip-nighty", category: "nightwear", price: 3250, compareAtPrice: 3900,
    short: "Bias-cut satin that skims the body, with lace at the neckline.",
    description: "Cut on the bias so it moves with you. Adjustable straps, a lace-trimmed V-neck and a hem that falls just above the knee.\n\n- Bias-cut satin slip\n- Lace-trimmed neckline\n- Adjustable straps",
    fabric: "Silk-touch satin.", care: "Hand wash cold. Cool iron on reverse.",
    colors: [C.wine, C.black, C.emerald, C.blush], sizes: ALPHA, gloss: 1, flags: { featured: true, best: true } },
  { name: "Reshmi Robe & Slip Set", slug: "reshmi-robe-and-slip-set", category: "nightwear", price: 4950,
    short: "Matching satin robe and slip, boxed for gifting.",
    description: "The Reshmi slip with a knee-length wrap robe, inner ties and a sash belt. Arrives folded in tissue inside a plain outer box.\n\n- Two-piece set\n- Wrap robe with inner tie\n- Gift-ready",
    fabric: "Silk-touch satin.", care: "Hand wash cold. Cool iron on reverse.",
    colors: [C.wine, C.ivory, C.black], sizes: ALPHA, gloss: 1, flags: { isNew: true, featured: true } },
  { name: "Cotton Lawn Pyjama Set", slug: "cotton-lawn-pyjama-set", category: "nightwear", price: 2890,
    short: "Button-through shirt and trousers in airy printed lawn.",
    description: "A proper pyjama for warm nights: loose shirt, elasticated trousers with pockets, and lawn that softens with every wash.\n\n- Two-piece set\n- Relaxed fit\n- Side pockets",
    fabric: "100% cotton lawn.", care: "Machine wash cold.",
    colors: [C.blush, C.navy], sizes: ALPHA, gloss: 0.1, flags: { isNew: true } },
  { name: "Seamless Tummy Control Shorts", slug: "seamless-tummy-control-shorts", category: "shapewear", price: 2150,
    short: "High-waist smoothing shorts that stop thigh rub under shalwar.",
    description: "Firm at the stomach, lighter at the thigh. A silicone strip inside the waistband keeps them from rolling down.\n\n- High waist, mid-thigh length\n- Anti-roll silicone waistband\n- Seam-free knit",
    fabric: "Polyamide-elastane seamless knit.", care: "Hand wash cold. Do not iron.",
    colors: [C.nude, C.black], sizes: ["S", "M", "L", "XL", "XXL", "3XL"], gloss: 0.35, flags: { best: true } },
  { name: "Sculpt Seamless Bodysuit", slug: "sculpt-seamless-bodysuit", category: "shapewear", price: 3450, compareAtPrice: 3990,
    short: "One smooth line from bust to hip under saris and fitted formals.",
    description: "Wear your own bra or go without. Open-bust design, targeted panels at the waist and a hook gusset.\n\n- Open-bust shaping bodysuit\n- Adjustable straps\n- Hook-and-eye gusset",
    fabric: "Polyamide-elastane with power mesh.", care: "Hand wash cold. Dry flat.",
    colors: [C.nude, C.black], sizes: ["S", "M", "L", "XL", "XXL"], gloss: 0.4, flags: { isNew: true } },
  { name: "Suhaag Bridal Lace Set", slug: "suhaag-bridal-lace-set", category: "bridal", price: 5450, compareAtPrice: 6500,
    short: "Three pieces in bridal red lace: bra, hipster and sheer robe.",
    description: "Made for the trousseau. A padded lace bra, matching hipster and a sheer robe with lace cuffs, packed in a keepsake box inside plain outer packaging.\n\n- Three-piece set\n- Padded underwired bra\n- Sheer tie-front robe",
    fabric: "Nylon-elastane lace and tulle.", care: "Hand wash cold in a laundry bag.",
    colors: [C.red, C.ivory, C.wine], sizes: ["32B", "34B", "36B", "38B", "34C", "36C", "38C"], gloss: 0.75, lace: true, flags: { featured: true } },
  { name: "Stretch Cotton Boxer Trunks Pack of 3", slug: "stretch-cotton-boxer-trunks-pack-of-3", category: "mens-underwear", price: 1690, compareAtPrice: 1990,
    short: "Three trunks with a soft waistband that will not fold over.",
    description: "Mid-length leg, contoured pouch and flat seams. The waistband is brushed on the inside so it never scratches.\n\n- Pack of 3\n- Trunk cut, contoured pouch\n- Flatlock seams",
    fabric: "95% cotton, 5% elastane.", care: "Machine wash warm.",
    colors: [C.navy, C.black, C.grey], sizes: ["S", "M", "L", "XL", "XXL"], gloss: 0.12, flags: { best: true, featured: true } },
  { name: "Classic Cotton Briefs Pack of 3", slug: "classic-cotton-briefs-pack-of-3", category: "mens-underwear", price: 1190,
    short: "Full-support briefs in ribbed cotton.",
    description: "The classic cut with a double-layer front and leg bands that stay where you put them.\n\n- Pack of 3\n- Full rise brief\n- Ribbed cotton",
    fabric: "100% combed cotton.", care: "Machine wash warm.",
    colors: [C.white, C.grey, C.navy], sizes: ["S", "M", "L", "XL", "XXL"], gloss: 0.1 },
  { name: "Fine Rib Cotton Vest Pack of 3", slug: "fine-rib-cotton-vest-pack-of-3", category: "mens-vests", price: 1390,
    short: "Sleeveless banyan in fine-rib cotton, cut long so it stays tucked.",
    description: "Lies flat under a shirt or kameez and soaks up the heat. Longer body, bound neckline, no side seams.\n\n- Pack of 3\n- Sleeveless, long body\n- Tubular knit, no side seams",
    fabric: "100% combed cotton rib.", care: "Machine wash warm.",
    colors: [C.white, C.black], sizes: ["S", "M", "L", "XL", "XXL"], gloss: 0.08, flags: { isNew: true } },
];

const PAGES = [
  { slug: "about", title: "About us", excerpt: "Why we started and how we work.",
    body: "## Intimates, bought in peace\n\nBuying underwear in Pakistan usually means a crowded shop, a male shopkeeper and a guess at the size. We started this store so you can choose in private, pay at your door and swap what does not fit.\n\n## What we promise\n\n- **Plain packaging.** No brand name or product description on the outside of any parcel.\n- **Honest sizes.** Every product page lists the sizes in stock and links to our size calculator.\n- **Cash on delivery** in every city our couriers reach.\n- **Size exchange** on unworn items with tags.\n\n## Talk to us\n\nA woman from our team answers every WhatsApp message about fit and sizing." },
  { slug: "shipping-delivery", title: "Shipping & delivery", excerpt: "Delivery times, charges and packaging.",
    body: "## Delivery time\n\nOrders are packed within one working day. Karachi, Lahore, Islamabad and Rawalpindi usually receive parcels in 2 to 4 working days. Other cities and towns take 4 to 6 working days.\n\n## Delivery charges\n\nCharges depend on your city and are shown at checkout before you place the order. Orders above the free-delivery amount shown at the top of the site ship free.\n\n## Packaging\n\nEvery order leaves in a plain box or flyer. The courier label carries a neutral sender name. The contents are never written on the outside.\n\n## Tracking\n\nYou receive a tracking number by SMS or WhatsApp once the parcel is handed to the courier. You can also check your order on the Track order page." },
  { slug: "returns-exchange", title: "Returns & exchange", excerpt: "How to swap a size or return an item.",
    body: "## Size exchange\n\nIf the size is not right, message us on WhatsApp within 7 days of delivery with your order number. Items must be unworn, unwashed and have their tags attached.\n\n## What cannot be exchanged\n\nFor hygiene reasons, panties and multi-packs that have been opened cannot be exchanged unless they arrived damaged or incorrect.\n\n## Damaged or wrong item\n\nSend us a photo within 48 hours of delivery. We will replace it or refund you in full, and we cover the courier cost.\n\n## Refunds\n\nRefunds are sent to your bank account, JazzCash or Easypaisa within 5 working days of the item reaching us." },
  { slug: "privacy-policy", title: "Privacy policy", excerpt: "What we collect and how we use it.",
    body: "## What we collect\n\nYour name, phone number, delivery address and order details. We collect an email address only if you choose to give one.\n\n## How we use it\n\nTo deliver your order, to contact you about that order and to handle exchanges. We do not sell or share your details with anyone except the courier delivering your parcel.\n\n## Messages\n\nWe send order updates by SMS or WhatsApp. We do not send promotions unless you ask for them.\n\n## Your choices\n\nMessage us at any time to see, correct or delete the details we hold about you." },
  { slug: "terms", title: "Terms of service", excerpt: "The terms that apply when you order.",
    body: "## Orders\n\nAn order is confirmed once we verify it by phone or WhatsApp. We may cancel orders we cannot verify.\n\n## Prices\n\nAll prices are in Pakistani rupees and include applicable taxes. Delivery charges are added at checkout.\n\n## Availability\n\nStock shown on the site is updated continuously, but an item can sell out between your order and our confirmation. If that happens we will offer a replacement or cancel that item.\n\n## Contact\n\nQuestions about these terms can be sent to us through the contact page." },
  { slug: "contact", title: "Contact us", excerpt: "Reach us on WhatsApp, phone or email.",
    body: "## We reply fastest on WhatsApp\n\nTap the WhatsApp button at the bottom of any page. A member of our women's support team answers between 10am and 8pm, Monday to Saturday.\n\n## Order questions\n\nKeep your order number ready. You can also check the status yourself on the Track order page." },
];

const POSTS = [
  { slug: "how-to-measure-your-bra-size-at-home", title: "How to measure your bra size at home",
    excerpt: "Two measurements, one tape and five minutes. A plain guide to finding your band and cup size in Pakistani sizing.",
    color: C.rose,
    body: "Most of us were handed a size by a shopkeeper years ago and never checked it again. Bodies change. Measuring takes five minutes and usually changes what you buy.\n\n## What you need\n\nA soft measuring tape and a mirror. Wear a thin, unpadded bra or none at all.\n\n## Step 1: measure your band\n\nWrap the tape around your ribcage, directly under your bust. Keep it level and snug. Read the number in inches and round to the nearest even number. That is your band size: 32, 34, 36 and so on.\n\n## Step 2: measure your bust\n\nWrap the tape around the fullest part of your bust without pulling it tight. Keep it level across your back.\n\n## Step 3: find your cup\n\nSubtract the band from the bust measurement. Each inch of difference is one cup size.\n\n| Difference | Cup |\n| --- | --- |\n| 1 inch | A |\n| 2 inches | B |\n| 3 inches | C |\n| 4 inches | D |\n| 5 inches | DD |\n\n## Signs your current bra is the wrong size\n\n- The band rides up your back: the band is too big.\n- You spill over the top or sides: the cup is too small.\n- Straps dig into your shoulders: the band is not doing its job, go down a band and up a cup.\n- The centre does not sit flat against your chest: the cup is too small.\n\n## Sister sizes\n\nIf your size is sold out, try a sister size. Going up a band means going down a cup, and the other way round: 34C, 36B and 32D hold the same volume.\n\nYou can skip the arithmetic and use our [size calculator](/size-guide)." },
  { slug: "best-fabrics-for-pakistani-summers", title: "The best underwear fabrics for a Pakistani summer",
    excerpt: "Cotton, modal, microfibre or lace? What actually stays comfortable in 45 degree heat and load-shedding.",
    color: C.blush,
    body: "From May to September the wrong fabric can ruin a day. Here is how the common ones behave in real heat.\n\n## Cotton\n\nStill the best all-rounder. It breathes, absorbs sweat and is gentle on skin. Look for combed cotton with a little elastane so it keeps its shape. Best for everyday bras, briefs and vests.\n\n## Modal\n\nMade from beech wood. Softer than cotton, absorbs more moisture and dries faster. A good choice for sleepwear and seamless briefs.\n\n## Microfibre\n\nSmooth, light and invisible under clothes. It does not absorb much, so choose styles with a cotton gusset or lining for long days.\n\n## Lace and satin\n\nBeautiful, less breathable. Keep them for evenings and air-conditioned rooms, and pick pieces with cotton lining.\n\n## Three rules for summer\n\n1. Choose a cotton or cotton-lined gusset every time.\n2. Go wire-free at home.\n3. Rotate. A bra needs a day of rest between wears to recover its shape." },
];


async function main() {
  const reset = process.argv.includes("--reset");

  await ensureIndexes(database);

  if (reset) {
    console.log("Resetting catalogue and content…");
    await Promise.all([
      db.reviews.deleteMany({}),
      db.products.deleteMany({}),
      db.categories.deleteMany({}),
      db.pages.deleteMany({}),
      db.settings.deleteMany({}),
    ]);
  }

  // Admin account
  if ((await db.admins.countDocuments()) === 0) {
    const email = (process.env.ADMIN_EMAIL ?? "admin@example.pk").toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD (8+ characters) in .env.local before seeding.");
    const salt = randomBytes(16);
    const hash = await scrypt(password, salt, 64);
    await db.admins.insertOne(
      withId({
        id: await nextId(database, "admins"),
        email,
        name: "Store owner",
        passwordHash: `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`,
        createdAt: Date.now(),
      }),
    );
    console.log(`Admin account created: ${email}`);
  }

  // Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.settings.updateOne({ _id: key }, { $setOnInsert: { value, updatedAt: Date.now() } }, { upsert: true });
  }

  // Catalogue
  if ((await db.products.countDocuments()) === 0) {
    console.log("Creating categories and products…");
    const categoryIds = new Map<string, number>();
    let order = 0;
    for (const c of CATEGORIES) {
      const image = await swatch(`cat-${c.slug}`, c.color.hex, 100 + order, { gloss: 0.8, lace: "lace" in c && c.lace });
      const id = await nextId(database, "categories");
      await db.categories.insertOne(
        withId({
          id,
          name: c.name,
          slug: c.slug,
          department: c.department,
          description: c.description,
          image,
          sortOrder: order++,
          isActive: true,
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
          createdAt: Date.now(),
        }),
      );
      categoryIds.set(c.slug, id);
    }

    const reviewers = [
      ["Ayesha K.", "Karachi", 5, "Fits exactly like the size chart said. The parcel was completely plain, nobody at home could tell."],
      ["Maham", "Lahore", 5, "So soft. I have ordered twice now and the quality was the same both times."],
      ["Zainab R.", "Islamabad", 4, "Lovely fabric and it arrived in three days. I went one size up on the advice from WhatsApp and it was right."],
      ["Fatima", "Multan", 5, "Paid cash at the door. Better than what I find in the bazaar and no awkward shopping."],
      ["Bilal A.", "Rawalpindi", 5, "Comfortable all day, the waistband does not roll. Will order again."],
      ["Usman", "Faisalabad", 4, "Good cotton, true to size. Delivery took four days."],
    ] as const;

    let n = 0;
    const base = Date.now();
    for (const p of PRODUCTS) {
      const images: string[] = [];
      for (let i = 0; i < Math.min(3, p.colors.length); i++) {
        images.push(await swatch(`${p.slug}-${i + 1}`, p.colors[i].hex, 200 + n * 7 + i, { gloss: p.gloss, lace: p.lace }));
      }
      const variantCount = p.colors.length * p.sizes.length;
      let variantId = await nextId(database, "variants", variantCount);
      const variants: Variant[] = p.colors.flatMap((color, ci) =>
        p.sizes.map((size, si) => ({
          id: variantId++,
          size,
          color: color.name,
          colorHex: color.hex,
          // A few sizes start sold out or low so the storefront states are visible.
          stock: (n + ci * 3 + si) % 11 === 0 ? 0 : (n + ci + si) % 7 === 0 ? 2 : 12 + ((n * 5 + si * 3) % 14),
          sku: `HW-${1000 + n}-${ci + 1}-${size}`,
        })),
      );

      const productId = await nextId(database, "products");
      await db.products.insertOne(
        withId({
          id: productId,
          name: p.name,
          slug: p.slug,
          categoryId: categoryIds.get(p.category) ?? null,
          shortDescription: p.short,
          description: p.description,
          fabric: p.fabric,
          care: p.care,
          price: p.price,
          compareAtPrice: p.compareAtPrice ?? null,
          sku: `HW-${String(1000 + n)}`,
          images,
          variants,
          isActive: true,
          isFeatured: p.flags?.featured ?? false,
          isNew: p.flags?.isNew ?? false,
          isBestSeller: p.flags?.best ?? false,
          seoTitle: "",
          seoDescription: "",
          createdAt: base - (PRODUCTS.length - n) * 86_400_000,
          updatedAt: base,
        }),
      );

      const isMen = p.category.startsWith("mens");
      const pool = reviewers.filter((r) => (isMen ? ["Bilal A.", "Usman"].includes(r[0]) : !["Bilal A.", "Usman"].includes(r[0])));
      const take = p.flags?.best ? 3 : p.flags?.featured ? 2 : 1;
      for (let i = 0; i < Math.min(take, pool.length); i++) {
        const r = pool[(n + i) % pool.length];
        await db.reviews.insertOne(
          withId({
            id: await nextId(database, "reviews"),
            productId,
            name: r[0],
            city: r[1],
            rating: r[2],
            body: r[3],
            isApproved: true,
            createdAt: base - (i + 2) * 5 * 86_400_000,
          }),
        );
      }
      n++;
    }
    console.log(`Created ${CATEGORIES.length} categories and ${PRODUCTS.length} products.`);
  }

  // Pages and journal posts
  if ((await db.pages.countDocuments()) === 0) {
    const blank = { coverImage: "", isPublished: true, seoTitle: "", seoDescription: "" };
    for (const p of PAGES) {
      const now = Date.now();
      await db.pages.insertOne(
        withId({
          ...blank,
          id: await nextId(database, "pages"),
          type: "page",
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          body: p.body,
          showInFooter: true,
          publishedAt: now,
          updatedAt: now,
        }),
      );
    }
    let i = 0;
    for (const p of POSTS) {
      const cover = await swatch(`post-${p.slug}`, p.color.hex, 900 + i, { gloss: 0.7 });
      const now = Date.now();
      await db.pages.insertOne(
        withId({
          ...blank,
          id: await nextId(database, "pages"),
          type: "post",
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          body: p.body,
          coverImage: cover,
          showInFooter: false,
          publishedAt: now - (i + 1) * 6 * 86_400_000,
          updatedAt: now,
        }),
      );
      i++;
    }
    console.log(`Created ${PAGES.length} pages and ${POSTS.length} journal posts.`);
  }

  // One welcome coupon
  if ((await db.coupons.countDocuments()) === 0) {
    await db.coupons.insertOne(
      withId({
        id: await nextId(database, "coupons"),
        code: "WELCOME10",
        type: "percent",
        value: 10,
        minSubtotal: 2000,
        maxUses: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
        createdAt: Date.now(),
      }),
    );
  }

  console.log("Seed complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
