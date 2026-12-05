import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronRight, CircleAlert, CircleCheck, Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SalesChart } from "@/components/admin/SalesChart";
import { PaymentBadge, StatusBadge, formatDateTime } from "@/components/admin/ui";
import { getDashboard, type Dashboard } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { thumbnail } from "@/lib/cloudinary-url";
import { formatPKR } from "@/lib/pk";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

const PANEL = "rounded-[1.75rem] border border-line bg-card";
const ROUND_LINK =
  "grid size-10 shrink-0 place-items-center rounded-full border border-line bg-milk/60 text-ink-soft transition-colors hover:border-ink-mute hover:text-ink";
const PILL_LINK =
  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-milk/60 px-4 text-sm text-ink-soft transition-colors hover:border-ink-mute hover:text-ink";

function PanelHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[1.05rem] font-medium leading-snug">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-ink-mute">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** Today against yesterday. Shown only when yesterday had sales, so the percentage means something. */
function Change({ now, before }: { now: number; before: number }) {
  if (before <= 0) return null;
  const change = Math.round(((now - before) / before) * 100);
  const down = change < 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.8rem] font-semibold ${down ? "bg-red-400/15 text-red-300" : "bg-emerald-400/15 text-emerald-300"}`}
    >
      {down ? <ArrowDownRight size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
      {Math.abs(change)}%<span className="sr-only">{down ? " lower" : " higher"} than yesterday</span>
    </span>
  );
}

/** Half-circle dial: how many of the sizes on sale are in stock. */
function StockDial({ score }: { score: number }) {
  const angle = (Math.PI * score) / 100;
  const knob = { x: 100 - 80 * Math.cos(angle), y: 100 - 80 * Math.sin(angle) };
  const colour = score >= 90 ? "#6fd39a" : score >= 70 ? "#f2c94c" : "#ff8a80";
  return (
    <svg viewBox="0 0 200 112" className="mx-auto mt-3 block w-full max-w-[15rem]" aria-hidden>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--blush)" strokeWidth="14" strokeLinecap="round" />
      {score > 0 && (
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={colour} strokeWidth="14" strokeLinecap="round" pathLength={100} strokeDasharray={`${score} 100`} />
      )}
      <circle cx={knob.x} cy={knob.y} r="8" fill="#fff" stroke="var(--card)" strokeWidth="3" />
    </svg>
  );
}

function StockByCategory({ stock }: { stock: Dashboard["stock"] }) {
  const most = Math.max(1, ...stock.map((c) => c.pieces));
  return (
    <ul className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
      {stock.map((c) => {
        const share = (c.pieces / most) * 100;
        const summary = `${c.name}: ${c.pieces} pieces in ${c.products} ${c.products === 1 ? "product" : "products"}${c.soldOut ? `, ${c.soldOut} sizes sold out` : ""}`;
        return (
          // "relative" keeps the hidden summary inside the scrolling row; without it the page itself scrolls sideways on a phone.
          <li key={c.categoryId ?? "none"} className="relative min-w-20 flex-1 sm:min-w-[4.5rem]">
            <Link href={c.categoryId ? `/admin/products?category=${c.categoryId}` : "/admin/products"} title={summary} className="group block">
              <span className="sr-only">{summary}</span>
              {/* The slot is the busiest category; the block is this one against it. */}
              <span
                aria-hidden
                className="relative block h-40 overflow-hidden rounded-xl bg-milk bg-[repeating-linear-gradient(135deg,rgb(255_255_255/0.035)_0_2px,transparent_2px_7px)]"
              >
                <span
                  className="absolute inset-x-0 bottom-0 rounded-xl bg-gold transition-[filter] group-hover:brightness-110"
                  style={{ height: `${Math.max(c.pieces > 0 ? 4 : 0, share)}%` }}
                />
                <span
                  className={`absolute left-2.5 text-[0.8rem] font-semibold tabular-nums ${share >= 22 ? "text-[#17171a]" : "text-ink"}`}
                  style={share >= 22 ? { bottom: `calc(${share}% - 1.6rem)` } : { bottom: `calc(${share}% + 0.4rem)` }}
                >
                  {c.pieces}
                </span>
              </span>
              <span aria-hidden className="mt-2 block truncate text-center text-[0.8rem] text-ink-soft group-hover:text-ink">
                {c.name}
              </span>
              <span aria-hidden className={`block truncate text-center text-xs ${c.soldOut ? "text-red-300" : "text-ink-mute"}`}>
                {c.soldOut ? `${c.soldOut} sold out` : `${c.products} ${c.products === 1 ? "product" : "products"}`}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function DashboardPage() {
  await requireAdmin();
  const data = await getDashboard();

  const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const tiles = [
    { label: "Orders today", value: data.today.orders, href: "/admin/orders", mark: "bg-emerald-400" },
    { label: "New orders to confirm", value: data.pendingOrders, href: "/admin/orders?status=pending", mark: data.pendingOrders ? "bg-rose" : "bg-ink-mute" },
    { label: "Payments to check", value: data.awaitingPayment, href: "/admin/orders", mark: data.awaitingPayment ? "bg-rose" : "bg-ink-mute" },
    { label: "Reviews to check", value: data.pendingReviews, href: "/admin/reviews", mark: data.pendingReviews ? "bg-rose" : "bg-ink-mute" },
  ];

  const { sizes, soldOut, low } = data.health;
  const score = sizes ? Math.round(((sizes - soldOut) / sizes) * 100) : 0;
  const health =
    score >= 90
      ? { word: "Healthy", icon: CircleCheck, tone: "bg-emerald-400/15 text-emerald-300" }
      : score >= 70
        ? { word: "Keep an eye", icon: CircleAlert, tone: "bg-amber-400/15 text-amber-300" }
        : { word: "Restock soon", icon: TriangleAlert, tone: "bg-red-400/15 text-red-300" };
  const HealthIcon = health.icon;

  return (
    <>
      {/* Sales */}
      <section className={`${PANEL} p-3 sm:p-4`}>
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-2 pb-4 pt-1 sm:px-3 sm:pt-2">
          <h1 className="text-xl font-medium leading-tight sm:text-[1.4rem]">Store performance</h1>
          <p className="hidden h-8 items-center gap-2 rounded-full bg-milk/70 px-3 text-sm text-ink-soft sm:inline-flex">
            <CalendarDays size={15} aria-hidden /> {date}
          </p>
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <Link href="/admin/products/new" className={PILL_LINK}>
              <Plus size={16} aria-hidden /> Add product
            </Link>
            <Link href="/admin/orders" aria-label="All orders" title="All orders" className={ROUND_LINK}>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">
          <div className="flex flex-col px-2 sm:px-3">
            <p className="text-sm text-ink-soft">Sales today</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[2rem] font-medium leading-tight sm:text-4xl">{formatPKR(data.today.revenue)}</span>
              <Change now={data.today.revenue} before={data.yesterday.revenue} />
            </p>
            <p className="mt-1 text-sm text-ink-mute">Yesterday: {formatPKR(data.yesterday.revenue)}</p>

            {/* The four tiles share whatever height the chart beside them leaves. */}
            <ul className="mt-6 grid flex-1 auto-rows-fr grid-cols-2 gap-2 pb-1">
              {tiles.map((t) => (
                <li key={t.label}>
                  <Link href={t.href} className="flex h-full min-h-[5.5rem] flex-col justify-between gap-3 rounded-2xl bg-milk/70 p-4 transition-colors hover:bg-blush">
                    <p className="flex items-center gap-2 text-[0.82rem] leading-tight text-ink-soft">
                      <span aria-hidden className={`h-3 w-0.5 shrink-0 rounded-full ${t.mark}`} />
                      {t.label}
                    </p>
                    <p className="text-[1.7rem] font-medium leading-none">{t.value}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <SalesChart
            start={data.days[0].date}
            revenue={data.days.map((d) => d.revenue)}
            orders={data.days.map((d) => d.orders)}
            previous={Object.fromEntries(Object.entries(data.previous).map(([days, sum]) => [days, sum.revenue]))}
          />
        </div>
      </section>

      {/* Best sellers, or the newest products until something has sold */}
      {data.strip.items.length > 0 && (
        <section className={`${PANEL} mt-4 flex flex-col md:flex-row md:items-center`}>
          <h2 className="shrink-0 px-5 pt-4 text-sm text-ink-soft md:w-36 md:py-0 md:pr-2">
            {data.strip.kind === "sellers" ? "Best sellers" : "Newest products"}
            {data.strip.kind === "sellers" && <span className="block text-xs text-ink-mute">last 30 days</span>}
          </h2>
          <ul className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto md:divide-x md:divide-line">
            {data.strip.items.map((p) => (
              <li key={`${p.productId}-${p.name}`} className="min-w-[13.5rem] flex-1 xl:min-w-0">
                <Link href={p.productId ? `/admin/products/${p.productId}` : "/admin/products"} className="group flex items-center gap-3 px-5 py-4">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbnail(p.image, 132)} alt="" width={44} height={44} loading="lazy" className="size-11 shrink-0 rounded-full bg-blush object-cover" />
                  ) : (
                    <span aria-hidden className="size-11 shrink-0 rounded-full bg-blush" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[0.82rem] text-ink-soft group-hover:text-ink">{p.name}</span>
                    <span className="flex items-baseline gap-2 whitespace-nowrap">
                      <span className="font-medium">{formatPKR(p.price)}</span>
                      {p.units !== undefined && <span className="text-[0.82rem] text-emerald-300">{p.units} sold</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/admin/products" aria-label="All products" title="All products" className={`${ROUND_LINK} mx-4 hidden md:grid`}>
            <ChevronRight size={18} aria-hidden />
          </Link>
        </section>
      )}

      {/* Stock */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <section className={`${PANEL} p-5 sm:p-6 md:col-span-2 xl:col-span-1`}>
          <PanelHead title="Stock by category" note="Pieces on the shelf for products that are on sale.">
            <Link href="/admin/products" className={PILL_LINK}>
              Products
            </Link>
          </PanelHead>
          {data.stock.length ? (
            <StockByCategory stock={data.stock} />
          ) : (
            <p className="mt-5 text-ink-soft">No products are on sale yet. Add the first one and its stock will show here.</p>
          )}
        </section>

        <section className={`${PANEL} flex flex-col p-5 sm:p-6`}>
          <PanelHead title="Stock health">
            <Link href="/admin/products" aria-label="Open products" title="Open products" className={ROUND_LINK}>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </PanelHead>
          {sizes ? (
            <>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-4xl font-medium leading-none">{score}</span>
                <span className="text-lg text-ink-mute">/100</span>
                <span className={`ml-auto inline-flex items-center gap-1 self-center rounded-full px-2.5 py-1 text-[0.8rem] font-medium ${health.tone}`}>
                  <HealthIcon size={14} aria-hidden /> {health.word}
                </span>
              </p>
              <StockDial score={score} />
              <p className="mt-auto pt-3 text-center text-sm text-ink-soft">
                {sizes - soldOut} of {sizes} sizes in stock
                {low > 0 ? `, ${low} running low` : ""}.
              </p>
            </>
          ) : (
            <p className="mt-4 text-ink-soft">Nothing to measure until a product is on sale.</p>
          )}
        </section>

        <section className={`${PANEL} flex flex-col p-5 sm:p-6`}>
          <PanelHead title="Running low" note="Sizes with 3 or fewer pieces left.">
            <Link href="/admin/products" aria-label="All products" title="All products" className={ROUND_LINK}>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </PanelHead>
          {data.lowStock.length === 0 ? (
            <p className="mt-4 text-ink-soft">Every size has more than 3 pieces in stock.</p>
          ) : (
            <ul className="-mr-2 mt-3 max-h-56 divide-y divide-line overflow-y-auto pr-2">
              {data.lowStock.map((v) => (
                <li key={v.variantId}>
                  <Link href={`/admin/products/${v.productId}`} className="flex items-center justify-between gap-3 py-2 hover:text-flame">
                    <span className="min-w-0">
                      <span className="block truncate text-[0.95rem]">{v.name}</span>
                      <span className="block truncate text-sm text-ink-mute">{[v.size, v.color].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-semibold ${v.stock === 0 ? "text-red-300" : "text-amber-300"}`}>
                      {v.stock === 0 ? "Sold out" : `${v.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Orders */}
      <section className={`${PANEL} mt-4 p-5 sm:p-6`}>
        <PanelHead title="Latest orders">
          <Link href="/admin/orders" className={PILL_LINK}>
            All orders
          </Link>
        </PanelHead>
        {data.latest.length === 0 ? (
          <p className="mt-4 text-ink-soft">No orders yet. They will appear here the moment a customer checks out.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {data.latest.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:text-flame">
                  <span className="w-24 font-medium">{o.number}</span>
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block truncate">{o.customerName}</span>
                    <span className="text-sm text-ink-mute">
                      {o.city}, {formatDateTime(o.createdAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <StatusBadge status={o.status} />
                    {o.paymentStatus === "awaiting_verification" && <PaymentBadge status={o.paymentStatus} />}
                  </span>
                  <span className="w-24 text-right font-medium tabular-nums">{formatPKR(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
