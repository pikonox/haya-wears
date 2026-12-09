"use client";

import {
  Bell,
  ChevronDown,
  ExternalLink,
  FileText,
  FolderTree,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ReceiptText,
  Search,
  Send,
  Settings,
  TicketPercent,
  Truck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { logout } from "@/lib/admin/actions/auth";
import { ActionButton } from "./form";

export type NavCounts = { pendingOrders: number; pendingReviews: number };

type Item = { href: string; label: string; icon: LucideIcon; count?: number; countLabel?: string };
type Popup = "more" | "search" | "account" | null;

const ROUND_BUTTON =
  "relative grid size-12 shrink-0 place-items-center rounded-full border border-line bg-card text-ink-soft transition-colors hover:border-ink-mute hover:text-ink";
const POPUP = "absolute top-full z-40 mt-2 rounded-3xl border border-line bg-card p-2 shadow-xl shadow-black/10";
const POPUP_ROW = "flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[0.95rem] text-ink-soft hover:bg-blush hover:text-ink";

export function AdminShell({
  adminName,
  adminEmail,
  storeName,
  counts,
  children,
}: {
  adminName: string;
  adminEmail: string;
  storeName: string;
  counts: NavCounts;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const bar = useRef<HTMLDivElement>(null);

  // Escape closes the phone drawer; following a link closes it too (see the nav's onClick).
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  // A menu in the top bar closes on Escape or a click anywhere outside the bar.
  useEffect(() => {
    if (!popup) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPopup(null);
    const onDown = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setPopup(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [popup]);

  const selling: Item[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", icon: ReceiptText, count: counts.pendingOrders, countLabel: "new orders" },
    { href: "/admin/products", label: "Products", icon: Package },
    { href: "/admin/categories", label: "Categories", icon: FolderTree },
    { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, count: counts.pendingReviews, countLabel: "reviews to check" },
    { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
  ];
  const more: { title: string; items: Item[] }[] = [
    {
      title: "Content",
      items: [
        { href: "/admin/content", label: "Homepage", icon: Home },
        { href: "/admin/pages", label: "Pages & journal", icon: FileText },
      ],
    },
    {
      title: "People",
      items: [{ href: "/admin/customers", label: "Customers", icon: Users }],
    },
    {
      title: "Setup",
      items: [
        { href: "/admin/shipping", label: "Shipping", icon: Truck },
        { href: "/admin/delivery", label: "Delivery company", icon: Send },
        { href: "/admin/payments", label: "Payments", icon: Wallet },
        { href: "/admin/settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
  // When the open page lives in the "More" menu, the menu button carries its name.
  const activeMore = more.flatMap((g) => g.items).find((i) => isActive(i.href));
  const toggle = (name: Exclude<Popup, null>) => setPopup((current) => (current === name ? null : name));
  const initial = (adminName.trim()[0] ?? "A").toUpperCase();

  const brand = (
    <>
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-rose text-sm font-semibold text-white">
        {(storeName.trim()[0] ?? "S").toUpperCase()}
      </span>
      <span className="truncate text-[1.05rem] font-medium">{storeName}</span>
    </>
  );

  const countBadge = (item: Item, active: boolean) =>
    item.count ? (
      <span
        className={`min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 ${active ? "bg-milk text-ink" : "bg-rose text-white"}`}
        aria-label={`${item.count} ${item.countLabel}`}
      >
        {item.count}
      </span>
    ) : null;

  const drawerNav = (
    <nav
      aria-label="Admin"
      className="flex h-full flex-col"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) setDrawer(false);
      }}
    >
      <div className="flex items-center gap-2.5 px-5 pb-4 pt-5 pr-14">{brand}</div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {[{ title: "Selling", items: selling }, ...more].map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1 text-[0.8rem] font-medium text-ink-mute">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-full px-4 text-[0.97rem] transition-colors ${
                        active ? "bg-ink font-medium text-milk" : "text-ink-soft hover:bg-blush hover:text-ink"
                      }`}
                    >
                      <Icon size={18} aria-hidden className="shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {countBadge(item, active)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="space-y-1 border-t border-line px-3 py-3">
        <a href="/" target="_blank" rel="noreferrer" className={POPUP_ROW}>
          <ExternalLink size={18} aria-hidden /> View store
        </a>
        <form action={logout}>
          <ActionButton pendingLabel="Logging out…" className={POPUP_ROW}>
            <LogOut size={18} aria-hidden /> Log out
          </ActionButton>
        </form>
        <p className="truncate px-3 pt-1 text-xs text-ink-mute" title={adminEmail}>
          Signed in as {adminName}
        </p>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh">
      {/* Desktop top bar */}
      <header className="sticky top-0 z-30 hidden bg-milk/85 backdrop-blur-md lg:block print:hidden">
        <div ref={bar} className="mx-auto flex max-w-[80rem] items-center gap-2 px-6 py-4 xl:gap-3">
          <Link href="/admin" aria-label={`${storeName} admin, dashboard`} className="flex h-12 max-w-52 items-center gap-2.5 rounded-full border border-line bg-card pl-2 pr-5 hover:border-ink-mute">
            {brand}
          </Link>

          <nav aria-label="Admin" className="flex h-12 items-center gap-0.5 rounded-full border border-line bg-card p-1.5">
            {selling.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setPopup(null)}
                  className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.9rem] transition-colors xl:px-4 ${
                    active ? "bg-ink font-medium text-milk" : "text-ink-soft hover:bg-blush hover:text-ink"
                  }`}
                >
                  {item.label}
                  {countBadge(item, active)}
                </Link>
              );
            })}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggle("more")}
                aria-expanded={popup === "more"}
                aria-haspopup="true"
                className={`flex h-9 items-center gap-1 rounded-full pl-3 pr-2 text-[0.9rem] transition-colors xl:pl-4 ${
                  activeMore ? "bg-ink font-medium text-milk" : "text-ink-soft hover:bg-blush hover:text-ink"
                }`}
              >
                {activeMore ? activeMore.label : "More"}
                <ChevronDown size={16} aria-hidden className={`transition-transform ${popup === "more" ? "rotate-180" : ""}`} />
              </button>
              {popup === "more" && (
                <div className={`${POPUP} left-0 w-60`}>
                  {more.map((group) => (
                    <div key={group.title} className="pb-1 last:pb-0">
                      <p className="px-3 pb-0.5 pt-2 text-[0.78rem] font-medium text-ink-mute">{group.title}</p>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => setPopup(null)}
                            className={`${POPUP_ROW} ${active ? "bg-blush text-ink" : ""}`}
                          >
                            <Icon size={17} aria-hidden className="shrink-0" />
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="relative">
              <button type="button" onClick={() => toggle("search")} aria-expanded={popup === "search"} aria-label="Search orders" className={ROUND_BUTTON}>
                <Search size={19} aria-hidden />
              </button>
              {popup === "search" && (
                <Form action="/admin/orders" onSubmit={() => setPopup(null)} className={`${POPUP} right-0 flex w-80 items-center gap-2`}>
                  <label htmlFor="bar-search" className="sr-only">
                    Search orders
                  </label>
                  <input
                    id="bar-search"
                    name="q"
                    type="search"
                    required
                    autoFocus
                    placeholder="Order number, phone or name"
                    className="field min-h-11 min-w-0 flex-1 rounded-full px-4"
                  />
                  <button type="submit" className="btn btn-rose min-h-11 px-4 text-sm">
                    Find
                  </button>
                </Form>
              )}
            </div>

            <Link
              href={counts.pendingOrders ? "/admin/orders?status=pending" : "/admin/orders"}
              onClick={() => setPopup(null)}
              aria-label={counts.pendingOrders ? `${counts.pendingOrders} new orders to confirm` : "Orders, nothing new"}
              className={ROUND_BUTTON}
            >
              <Bell size={19} aria-hidden />
              {counts.pendingOrders > 0 && <span aria-hidden className="absolute right-3 top-3 size-2.5 rounded-full bg-rose ring-2 ring-card" />}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => toggle("account")}
                aria-expanded={popup === "account"}
                aria-haspopup="true"
                aria-label={`Account, ${adminName}`}
                className="flex h-12 items-center gap-1.5 rounded-full border border-line bg-card pl-1.5 pr-3 text-ink-soft transition-colors hover:border-ink-mute hover:text-ink"
              >
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-blush text-sm font-semibold text-ink">
                  {initial}
                </span>
                <ChevronDown size={16} aria-hidden className={`transition-transform ${popup === "account" ? "rotate-180" : ""}`} />
              </button>
              {popup === "account" && (
                <div className={`${POPUP} right-0 w-64`}>
                  <div className="px-3 pb-2 pt-1.5">
                    <p className="truncate font-medium">{adminName}</p>
                    <p className="truncate text-sm text-ink-mute">{adminEmail}</p>
                  </div>
                  <a href="/" target="_blank" rel="noreferrer" onClick={() => setPopup(null)} className={POPUP_ROW}>
                    <ExternalLink size={17} aria-hidden /> View store
                  </a>
                  <form action={logout}>
                    <ActionButton pendingLabel="Logging out…" className={POPUP_ROW}>
                      <LogOut size={17} aria-hidden /> Log out
                    </ActionButton>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Phone top bar */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 bg-milk/90 px-4 backdrop-blur-md lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Open menu"
          aria-expanded={drawer}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-card text-ink-soft"
        >
          <Menu size={20} />
        </button>
        <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
          {brand}
        </Link>
        <Link
          href={counts.pendingOrders ? "/admin/orders?status=pending" : "/admin/orders"}
          className="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-card text-ink-soft"
          aria-label={counts.pendingOrders ? `${counts.pendingOrders} new orders to confirm` : "Orders, nothing new"}
        >
          <Bell size={19} aria-hidden />
          {counts.pendingOrders > 0 && (
            <span aria-hidden className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose px-1 text-center text-xs font-semibold leading-5 text-white">
              {counts.pendingOrders}
            </span>
          )}
        </Link>
      </div>

      {/* Phone drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-y-0 left-0 w-[min(19rem,86vw)] border-r border-line bg-card shadow-xl">
            <button
              type="button"
              onClick={() => setDrawer(false)}
              aria-label="Close menu"
              className="absolute right-2 top-3 grid size-11 place-items-center rounded-full text-ink-soft hover:bg-blush"
            >
              <X size={20} />
            </button>
            {drawerNav}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[80rem] px-4 pb-16 pt-3 sm:px-6 lg:pt-2 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
