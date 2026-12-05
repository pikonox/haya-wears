import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, Notice, PageHeader, formatDate } from "@/components/admin/ui";
import { listCoupons } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { formatPKR } from "@/lib/pk";

export const metadata: Metadata = { title: "Coupons" };
export const instant = false;

export default async function CouponsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const coupons = await listCoupons();

  return (
    <>
      <PageHeader title="Coupons" description="Discount codes customers can enter at checkout.">
        <Link href="/admin/coupons/new" className="btn btn-rose">
          Add coupon
        </Link>
      </PageHeader>

      {sp.deleted && <Notice>Coupon deleted.</Notice>}

      {coupons.length === 0 ? (
        <EmptyState
          title="No coupons yet"
          text="Create a code such as WELCOME10 to give first-time customers a discount."
          action={
            <Link href="/admin/coupons/new" className="btn btn-rose">
              Add coupon
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {coupons.map((c) => {
            return (
              <li key={c.id}>
                <Link href={`/admin/coupons/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-milk">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block font-semibold tracking-wide">{c.code}</span>
                    <span className="text-sm text-ink-soft">
                      {c.type === "percent" ? `${c.value}% off` : `${formatPKR(c.value)} off`}
                      {c.minSubtotal > 0 ? ` orders over ${formatPKR(c.minSubtotal)}` : ""}
                      {c.expiresAt ? `, until ${formatDate(c.expiresAt)}` : ""}
                    </span>
                  </span>
                  <span className="text-sm text-ink-soft">
                    Used {c.usedCount}
                    {c.maxUses !== null ? ` of ${c.maxUses}` : ""}
                  </span>
                  {c.state === "off" ? (
                    <Badge>Switched off</Badge>
                  ) : c.state === "expired" ? (
                    <Badge tone="red">Expired</Badge>
                  ) : c.state === "used_up" ? (
                    <Badge tone="amber">Used up</Badge>
                  ) : (
                    <Badge tone="green">Active</Badge>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
