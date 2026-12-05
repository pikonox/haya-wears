import Link from "next/link";
import { getCategories, getCurrentYear, getPageLinks } from "@/lib/data";
import { whatsappLink } from "@/lib/pk";
import { getSettings } from "@/lib/settings";

export async function Footer() {
  const [settings, categories, pages, year] = await Promise.all([
    getSettings(),
    getCategories(),
    getPageLinks(),
    getCurrentYear(),
  ]);
  const { store, payments } = settings;
  const methods = [
    payments.codEnabled && "Cash on delivery",
    payments.jazzcashEnabled && "JazzCash",
    payments.easypaisaEnabled && "Easypaisa",
    payments.bankEnabled && "Bank transfer",
  ].filter(Boolean) as string[];
  const socials = [
    ["Instagram", store.instagram],
    ["Facebook", store.facebook],
    ["TikTok", store.tiktok],
  ].filter(([, url]) => url) as [string, string][];

  return (
    <footer className="mt-auto bg-ink text-milk">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:py-20">
        <div>
          <p className="font-display text-4xl italic">{store.name}</p>
          <p className="mt-4 max-w-sm text-milk/75">{store.description}</p>
          {socials.length ? (
            <ul className="mt-5 flex gap-5">
              {socials.map(([label, url]) => (
                <li key={label}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-blush">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <nav aria-label="Shop">
          <h2 className="font-sans text-base font-medium tracking-normal">Shop</h2>
          <ul className="mt-4 space-y-2.5 text-milk/75">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/shop" className="hover:text-white">
                Shop everything
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Help">
          <h2 className="font-sans text-base font-medium tracking-normal">Help</h2>
          <ul className="mt-4 space-y-2.5 text-milk/75">
            <li>
              <Link href="/track" className="hover:text-white">
                Track your order
              </Link>
            </li>
            <li>
              <Link href="/size-guide" className="hover:text-white">
                Size guide
              </Link>
            </li>
            {pages
              .filter((p) => p.showInFooter)
              .map((p) => (
                <li key={p.slug}>
                  <Link href={`/${p.slug}`} className="hover:text-white">
                    {p.title}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>

        <div>
          <h2 className="font-sans text-base font-medium tracking-normal">Talk to us</h2>
          <ul className="mt-4 space-y-2.5 text-milk/75">
            {store.whatsapp ? (
              <li>
                <a href={whatsappLink(store.whatsapp)} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  WhatsApp us
                </a>
              </li>
            ) : null}
            {store.phone ? (
              <li>
                <a href={`tel:${store.phone.replace(/\s+/g, "")}`} className="hover:text-white">
                  {store.phone}
                </a>
              </li>
            ) : null}
            {store.email ? (
              <li>
                <a href={`mailto:${store.email}`} className="hover:text-white">
                  {store.email}
                </a>
              </li>
            ) : null}
            {store.address || store.city ? (
              <li>{[store.address, store.city, "Pakistan"].filter(Boolean).join(", ")}</li>
            ) : null}
          </ul>
          {methods.length ? (
            <>
              <h2 className="mt-7 font-sans text-base font-medium tracking-normal">We accept</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {methods.map((m) => (
                  <li key={m} className="rounded-full border border-white/25 px-3 py-1 text-sm text-milk/85">
                    {m}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
      <div className="border-t border-white/12">
        <p className="wrap py-5 text-sm text-milk/60">
          © {year} {store.name}. Every order ships in plain, unmarked packaging.
        </p>
      </div>
    </footer>
  );
}
