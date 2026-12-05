# Haya Wears store

Online undergarments store for Pakistan, built with Next.js 16 (App Router), Tailwind CSS 4, MongoDB and Cloudinary. Everything customers see is edited from the admin panel at `/admin`.

The store name, logo and colours are set in **Admin > Settings**; no code changes needed.

## Set up

1. **MongoDB.** Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, allow your IP address (or `0.0.0.0/0` for a hosted site), and copy the connection string. Put the database name after the last slash, for example `...mongodb.net/lamsa`.
2. **Cloudinary.** Create a free account at [Cloudinary](https://cloudinary.com) and copy the cloud name, API key and API secret from **Settings > API Keys**.
3. Put both in `.env.local` (see `.env.example` for every variable):

   ```bash
   MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/lamsa
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your-api-secret
   ```

4. Install, fill the database, and start:

   ```bash
   pnpm install
   pnpm db:seed    # creates indexes, the admin account and the demo catalogue (first time only)
   pnpm dev        # http://localhost:3000
   ```

Admin panel: `http://localhost:3000/admin`. The first login is `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.local`. Change the password under **Admin > Settings** after the first login.

Production: `pnpm build && pnpm start`. The build reads the catalogue, so `MONGODB_URI` must be reachable while building.

## What the admin controls

| Section | What it changes |
| --- | --- |
| Orders | Status, payment status, courier and tracking number, notes, packing slip, WhatsApp message to the customer. Cancelling or returning an order puts stock back. |
| Products | Photos, prices, sale price, sizes and colours with stock per size, badges, search listing text. |
| Categories | Names, images, order, women/men department. |
| Reviews | Customer reviews wait here until approved. |
| Coupons | Percent or fixed discounts, minimum order, usage limit, expiry. |
| Homepage | Announcement bar, hero text and buttons, 3D silk on/off, promise ribbon, section titles, parcel section, testimonials, FAQs. |
| Pages & journal | About, shipping, returns, privacy, terms, contact, and blog articles (Markdown). |
| Shipping | Default delivery charge, per-city charges, free-delivery amount, COD fee, exchange days. |
| Payments | Cash on delivery, bank transfer, JazzCash, Easypaisa (account details shown at checkout), advance-payment discount. |
| Settings | Store name, logo, contacts, WhatsApp number, social links, theme colours, SEO defaults, Google verification, GA4 / Meta / TikTok pixel IDs, admin password. |

## How data and images are stored

- **MongoDB** holds everything: `products` (each with its sizes and stock inside), `categories`, `orders` (each with its items inside), `coupons`, `reviews`, `pages`, `settings`, `admins`, and `counters` for the short numeric ids used in order numbers and admin links.
- **Cloudinary** holds every photo uploaded from the admin panel. The browser uploads straight to Cloudinary; the server only signs the request, so the API secret stays on the server. Cloudinary then resizes each photo for the visitor's screen and sends AVIF or WebP.
- The demo catalogue's fabric swatches are plain files in `public/demo`. They are placeholders: replace them with real photos from the admin panel.

## Before going live

1. Set `NEXT_PUBLIC_SITE_URL` to the real domain (used for canonical URLs, sitemap and social previews).
2. Replace the demo fabric swatches with real product photos and delete the demo products you do not sell.
3. Fill in WhatsApp number, phone, email and payment account details in the admin.
4. Replace the sample testimonials and seeded product reviews with real ones.
5. Add the site to Google Search Console, paste the verification code in **Settings > SEO**, and submit `/sitemap.xml`.
6. Hosting: Vercel or any Node host works. Add the same variables from `.env.local` to the host's environment settings.

JazzCash and Easypaisa are manual transfers verified by the admin (customer enters the transaction ID). A live payment gateway needs a merchant account and is not wired in.

## Layout

- `src/app/(store)` storefront pages, statically prerendered and refreshed when the admin saves
- `src/app/admin` admin panel (login required)
- `src/db` MongoDB connection, collections and document types
- `src/lib/data.ts` cached storefront queries; `src/lib/settings-schema.ts` every editable setting and its default
- `src/lib/cloudinary.ts` upload signing; `src/lib/image-loader.ts` image delivery
- `scripts/seed.ts` demo data
