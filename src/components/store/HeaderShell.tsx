"use client";

import { trimmed } from "@/lib/cloudinary-url";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, PackageSearch, Search, ShoppingBag, X } from "lucide-react";
import { cartCount, setCartOpen, useCart } from "@/lib/cart";

type NavLink = { name: string; slug: string };

function Wordmark({ storeName, logo }: { storeName: string; logo: string }) {
  if (logo) {
    // Sized by height; the width follows the logo's own shape, capped so the phone header keeps room for its buttons.
    return (
      <Image
        src={trimmed(logo)}
        alt={storeName}
        width={300}
        height={56}
        className="h-7 w-auto max-w-[45vw] object-contain object-left sm:h-8 lg:h-9 lg:max-w-[17rem]"
        priority
      />
    );
  }
  // One line always: the size shrinks on narrow phones so a two-word name never wraps.
  return (
    <span className="block whitespace-nowrap font-display text-[clamp(1.3rem,6.4vw,1.7rem)] italic leading-none tracking-tight">
      {storeName}
    </span>
  );
}

function Dropdown({ label, href, links }: { label: string; href: string; links: NavLink[] }) {
  if (!links.length) return null;
  return (
    <li className="group relative">
      <Link href={href} className="flex items-center gap-1 py-6 text-[0.95rem] hover:text-blush">
        {label}
        <ChevronDown className="size-3.5 transition-transform duration-300 group-hover:rotate-180" aria-hidden="true" />
      </Link>
      <div className="invisible absolute left-1/2 top-full z-40 w-60 -translate-x-1/2 translate-y-1 rounded-b-2xl bg-ink p-3 opacity-0 shadow-xl transition-all duration-300 ease-silk group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
        <ul>
          {links.map((l) => (
            <li key={l.slug}>
              <Link href={`/category/${l.slug}`} className="block rounded-lg px-3 py-2 text-[0.95rem] hover:bg-white/10">
                {l.name}
              </Link>
            </li>
          ))}
          <li className="mt-1 border-t border-white/15 pt-1">
            <Link href={href} className="block rounded-lg px-3 py-2 text-[0.95rem] text-blush hover:bg-white/10">
              Everything for {label.toLowerCase()}
            </Link>
          </li>
        </ul>
      </div>
    </li>
  );
}

export function HeaderShell({
  storeName,
  logo,
  women,
  men,
}: {
  storeName: string;
  logo: string;
  women: NavLink[];
  men: NavLink[];
}) {
  const [open, setOpen] = useState(false);
  const count = cartCount(useCart());
  // Menu links close the drawer themselves, so the header never needs to read the URL.
  const close = () => setOpen(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 bg-ink text-milk">
      <div className="wrap flex h-16 items-center justify-between gap-4 lg:h-[4.5rem]">
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-white/10"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="size-[1.35rem]" aria-hidden="true" />
          </button>
        </div>

        <Link href="/" aria-label={`${storeName} home`} className="lg:mr-6">
          <Wordmark storeName={storeName} logo={logo} />
        </Link>

        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-8">
            <Dropdown label="Women" href="/women" links={women} />
            <Dropdown label="Men" href="/men" links={men} />
            <li>
              <Link href="/shop?sort=new" className="py-6 text-[0.95rem] hover:text-blush">
                New in
              </Link>
            </li>
            <li>
              <Link href="/size-guide" className="py-6 text-[0.95rem] hover:text-blush">
                Size guide
              </Link>
            </li>
            <li>
              <Link href="/journal" className="py-6 text-[0.95rem] hover:text-blush">
                Journal
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex items-center">
          <Link
            href="/search"
            className="grid size-11 place-items-center rounded-full hover:bg-white/10"
            aria-label="Search"
          >
            <Search className="size-5" aria-hidden="true" />
          </Link>
          <Link
            href="/track"
            className="hidden size-11 place-items-center rounded-full hover:bg-white/10 sm:grid"
            aria-label="Track your order"
          >
            <PackageSearch className="size-5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative -mr-2 grid size-11 place-items-center rounded-full hover:bg-white/10"
            aria-label={count ? `Open bag, ${count} items` : "Open bag"}
          >
            <ShoppingBag className="size-5" aria-hidden="true" />
            {count > 0 ? (
              <span className="absolute right-1 top-1 grid min-w-[1.15rem] place-items-center rounded-full bg-rose px-1 text-[0.7rem] font-medium leading-[1.15rem] text-white">
                {count}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`fixed inset-0 z-[60] lg:hidden ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
        inert={!open}
      >
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col overflow-y-auto bg-ink transition-transform duration-500 ease-silk ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-16 items-center justify-between px-5">
            <Wordmark storeName={storeName} logo={logo} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile" className="flex-1 px-5 pb-8">
            {[
              { label: "Women", href: "/women", links: women },
              { label: "Men", href: "/men", links: men },
            ].map((group) =>
              group.links.length ? (
                <div key={group.label} className="border-b border-white/12 py-5">
                  <Link href={group.href} onClick={close} className="font-display text-3xl italic">
                    {group.label}
                  </Link>
                  <ul className="mt-3 grid grid-cols-2 gap-x-4">
                    {group.links.map((l) => (
                      <li key={l.slug}>
                        <Link href={`/category/${l.slug}`} onClick={close} className="block py-2 text-[1.02rem] text-milk/85">
                          {l.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
            <ul className="py-4 text-[1.05rem]">
              {[
                ["New in", "/shop?sort=new"],
                ["Shop everything", "/shop"],
                ["Size guide", "/size-guide"],
                ["Journal", "/journal"],
                ["Track your order", "/track"],
              ].map(([label, href]) => (
                <li key={href}>
                  <Link href={href} onClick={close} className="block py-2.5">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
