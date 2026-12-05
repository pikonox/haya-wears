"use client";

import {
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
  Settings,
  TicketPercent,
  Truck,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logout } from "@/lib/admin/actions/auth";
import { ActionButton } from "./form";

export type NavCounts = { pendingOrders: number; pendingReviews: number };

type Item = { href: string; label: string; icon: LucideIcon; count?: number; countLabel?: string };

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
  const [open, setOpen] = useState(false);

  // Escape closes the drawer; following a link closes it too (see onNavClick).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const groups: { title: string; items: Item[] }[] = [
    {
      title: "Selling",
      items: [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/orders", label: "Orders", icon: ReceiptText, count: counts.pendingOrders, countLabel: "new orders" },
        { href: "/admin/products", label: "Products", icon: Package },
        { href: "/admin/categories", label: "Categories", icon: FolderTree },
        { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, count: counts.pendingReviews, countLabel: "reviews to check" },
        { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
      ],
    },
    {
      title: "Content",
      items: [
        { href: "/admin/content", label: "Homepage", icon: Home },
        { href: "/admin/pages", label: "Pages & journal", icon: FileText },
      ],
    },
    {
      title: "Setup",
      items: [
        { href: "/admin/shipping", label: "Shipping", icon: Truck },
        { href: "/admin/payments", label: "Payments", icon: Wallet },
        { href: "/admin/settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

  const nav = (
    <nav
      aria-label="Admin"
      className="flex h-full flex-col"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) setOpen(false);
      }}
    >
      <div className="px-5 pb-4 pt-5">
        <p className="truncate text-lg font-semibold">{storeName}</p>
        <p className="text-sm text-ink-mute">Store admin</p>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-2 pb-1 text-[0.8rem] font-medium text-ink-mute">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.97rem] transition-colors ${
                        active ? "bg-ink font-medium text-white" : "text-ink-soft hover:bg-blush/60 hover:text-ink"
                      }`}
                    >
                      <Icon size={18} aria-hidden className="shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {item.count ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${active ? "bg-white text-ink" : "bg-rose text-white"}`}
                          aria-label={`${item.count} ${item.countLabel}`}
                        >
                          {item.count}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="space-y-1 border-t border-line px-3 py-3">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.97rem] text-ink-soft hover:bg-blush/60 hover:text-ink"
        >
          <ExternalLink size={18} aria-hidden /> View store
        </a>
        <form action={logout}>
          <ActionButton
            pendingLabel="Logging out…"
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.97rem] text-ink-soft hover:bg-blush/60 hover:text-ink"
          >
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
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-white lg:block print:hidden">{nav}</aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4 lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="-ml-2 grid h-11 w-11 place-items-center rounded-xl hover:bg-blush/60"
        >
          <Menu size={22} />
        </button>
        <p className="truncate font-semibold">{storeName}</p>
        <Link
          href="/admin/orders"
          className="relative grid h-11 w-11 place-items-center rounded-xl hover:bg-blush/60"
          aria-label={counts.pendingOrders ? `Orders, ${counts.pendingOrders} new` : "Orders"}
        >
          <ReceiptText size={20} />
          {counts.pendingOrders > 0 && (
            <span className="absolute right-1 top-1 min-w-5 rounded-full bg-rose px-1 text-center text-xs font-semibold leading-5 text-white">
              {counts.pendingOrders}
            </span>
          )}
        </Link>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/40" />
          <div className="absolute inset-y-0 left-0 w-[min(19rem,86vw)] bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-2 top-3 grid h-10 w-10 place-items-center rounded-xl hover:bg-blush/60"
            >
              <X size={20} />
            </button>
            {nav}
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 pb-16 pt-5 sm:px-6 lg:px-10 lg:pt-8 print:p-0">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
