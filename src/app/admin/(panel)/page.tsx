import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader, PaymentBadge, StatusBadge, formatDateTime } from "@/components/admin/ui";
import { getDashboard } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { formatPKR } from "@/lib/pk";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

export default async function DashboardPage() {
  await requireAdmin();
  const data = await getDashboard();
  const peak = Math.max(1, ...data.days.map((d) => d.revenue));

  const tiles = [
    { label: "Orders today", value: String(data.today.orders), href: "/admin/orders" },
    { label: "Sales today", value: formatPKR(data.today.revenue), href: "/admin/orders" },
    { label: "New orders to confirm", value: String(data.pendingOrders), href: "/admin/orders?status=pending", alert: data.pendingOrders > 0 },
    { label: "Reviews to check", value: String(data.pendingReviews), href: "/admin/reviews", alert: data.pendingReviews > 0 },
  ];

  return (
    <>
      <PageHeader title="Dashboard" description="What needs your attention right now." />

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link
              href={t.href}
              className={`block h-full rounded-2xl border bg-white p-4 transition-colors hover:border-rose sm:p-5 ${t.alert ? "border-rose" : "border-line"}`}
            >
              <p className="text-sm text-ink-soft">{t.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{t.value}</p>
            </Link>
          </li>
        ))}
      </ul>

      {data.awaitingPayment > 0 && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          {data.awaitingPayment} {data.awaitingPayment === 1 ? "order has" : "orders have"} an advance payment waiting to be checked.{" "}
          <Link href="/admin/orders" className="font-medium underline underline-offset-2">
            Open orders
          </Link>
        </p>
      )}

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card title="Last 7 days" description={`${data.week.orders} orders, ${formatPKR(data.week.revenue)} in sales. Cancelled and returned orders are left out.`}>
          <ol className="flex h-44 items-end gap-2 sm:gap-3" aria-label="Sales per day">
            {data.days.map((d) => (
              <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-xs tabular-nums text-ink-soft">{d.orders || ""}</span>
                <span
                  className="w-full rounded-t-md bg-rose/85"
                  style={{ height: `${Math.max(d.revenue > 0 ? 6 : 1.5, (d.revenue / peak) * 100)}%` }}
                  title={`${d.date}: ${d.orders} orders, ${formatPKR(d.revenue)}`}
                />
                <span className="text-xs text-ink-mute">{d.label}</span>
                <span className="sr-only">
                  {d.date}: {d.orders} orders, {formatPKR(d.revenue)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-mute">Bars show sales in rupees. The number above each bar is the order count.</p>
        </Card>

        <Card
          title="Running low"
          description="Sizes with 3 or fewer pieces left."
          actions={
            <Link href="/admin/products" className="text-sm font-medium text-rose hover:underline">
              All products
            </Link>
          }
        >
          {data.lowStock.length === 0 ? (
            <p className="text-ink-soft">Every size has more than 3 pieces in stock.</p>
          ) : (
            <ul className="max-h-64 divide-y divide-line overflow-y-auto">
              {data.lowStock.map((v) => (
                <li key={v.variantId}>
                  <Link href={`/admin/products/${v.productId}`} className="flex items-center justify-between gap-3 py-2 hover:text-rose">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{v.name}</span>
                      <span className="text-sm text-ink-mute">{[v.size, v.color].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-semibold ${v.stock === 0 ? "text-red-700" : "text-amber-700"}`}>
                      {v.stock === 0 ? "Sold out" : `${v.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        className="mt-5"
        title="Latest orders"
        actions={
          <Link href="/admin/orders" className="text-sm font-medium text-rose hover:underline">
            All orders
          </Link>
        }
      >
        {data.latest.length === 0 ? (
          <p className="text-ink-soft">No orders yet. They will appear here the moment a customer checks out.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.latest.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:text-rose">
                  <span className="w-24 font-semibold">{o.number}</span>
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
      </Card>
    </>
  );
}
