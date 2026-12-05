import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Pagination, PaymentBadge, StatusBadge, ADMIN_STATUS_LABEL, formatDateTime } from "@/components/admin/ui";
import { ORDERS_PER_PAGE, listOrders } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES, PAYMENT_LABEL, formatPKR, type PaymentMethod } from "@/lib/pk";

export const metadata: Metadata = { title: "Orders" };
export const instant = false;

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function OrdersPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (ORDER_STATUSES as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "";
  const q = one(sp.q).trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { rows, total, statusCounts } = await listOrders({ status, q, page });
  const pageCount = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const all = Object.values(statusCounts).reduce((s, n) => s + n, 0);

  const href = (next: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    if (s) params.set("status", s);
    if (q) params.set("q", q);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  const tabs = [{ key: "", label: "All", count: all }, ...ORDER_STATUSES.map((s) => ({ key: s as string, label: ADMIN_STATUS_LABEL[s], count: statusCounts[s] ?? 0 }))];

  return (
    <>
      <PageHeader title="Orders" description="Confirm new orders, add tracking and keep customers updated." />

      <nav aria-label="Filter by status" className="no-scrollbar -mx-4 mb-4 flex gap-2 relative overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {tabs.map((t) => {
          const active = t.key === status;
          return (
            <Link
              key={t.key || "all"}
              href={href({ status: t.key, page: 1 })}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm ${
                active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink"
              }`}
            >
              {t.label}
              <span className={`tabular-nums ${active ? "text-white/75" : "text-ink-mute"}`}>{t.count}</span>
            </Link>
          );
        })}
      </nav>

      <form action="/admin/orders" className="mb-4 flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <label htmlFor="order-search" className="sr-only">
          Search orders
        </label>
        <input id="order-search" name="q" type="search" defaultValue={q} placeholder="Order number, phone or name" className="field max-w-md" />
        <button type="submit" className="btn btn-ink">
          Search
        </button>
        {q && (
          <Link href={status ? `/admin/orders?status=${status}` : "/admin/orders"} className="btn btn-line">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title={q || status ? "No orders match this filter" : "No orders yet"}
          text={q || status ? "Try another status or a shorter search." : "Orders appear here as soon as a customer checks out."}
        />
      ) : (
        <>
          {/* Phones: one card per order */}
          <ul className="space-y-3 md:hidden">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="block rounded-2xl border border-line bg-white p-4 active:bg-milk">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{o.number}</p>
                      <p className="truncate">{o.customerName}</p>
                      <p className="text-sm text-ink-mute">
                        {o.city}, {formatDateTime(o.createdAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-semibold tabular-nums">{formatPKR(o.total)}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusBadge status={o.status} />
                    <PaymentBadge status={o.paymentStatus} />
                    <span className="text-sm text-ink-mute">{PAYMENT_LABEL[o.paymentMethod as PaymentMethod] ?? o.paymentMethod}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Larger screens: table */}
          <div className="hidden relative overflow-x-auto rounded-2xl border border-line bg-white md:block">
            <table className="w-full text-left text-[0.95rem]">
              <thead className="border-b border-line text-sm text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Order</th>
                  <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                  <th scope="col" className="px-4 py-3 font-medium">Placed</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Payment</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((o) => (
                  <tr key={o.id} className="hover:bg-milk">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-rose hover:underline">
                        {o.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{o.customerName}</span>
                      <span className="text-sm text-ink-mute">
                        {o.phone}, {o.city}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatDateTime(o.createdAt)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-sm text-ink-soft">{PAYMENT_LABEL[o.paymentMethod as PaymentMethod] ?? o.paymentMethod}</span>
                      <PaymentBadge status={o.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatPKR(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={page} pageCount={pageCount} hrefFor={(p) => href({ page: p })} />
        </>
      )}
    </>
  );
}
