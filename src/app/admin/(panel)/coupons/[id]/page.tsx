import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { CouponForm, type CouponValues } from "@/components/admin/CouponForm";
import { Notice, PageHeader, toDateInput } from "@/components/admin/ui";
import { getCoupon } from "@/lib/admin/queries";
import { deleteCoupon } from "@/lib/admin/actions/catalog";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Coupon" };
export const instant = false;

const BLANK: CouponValues = { id: null, code: "", type: "percent", value: "10", minSubtotal: "0", maxUses: "", expiresOn: "", isActive: true };

export default async function CouponEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  if (id === "new") {
    return (
      <>
        <PageHeader title="Add coupon" back={{ href: "/admin/coupons", label: "Coupons" }} />
        <CouponForm initial={BLANK} usedCount={0} />
      </>
    );
  }

  const couponId = Number(id);
  if (!Number.isInteger(couponId) || couponId <= 0) notFound();
  const coupon = await getCoupon(couponId);
  if (!coupon) notFound();

  const initial: CouponValues = {
    id: coupon.id,
    code: coupon.code,
    type: coupon.type === "fixed" ? "fixed" : "percent",
    value: String(coupon.value),
    minSubtotal: String(coupon.minSubtotal),
    maxUses: coupon.maxUses === null ? "" : String(coupon.maxUses),
    expiresOn: coupon.expiresAt ? toDateInput(coupon.expiresAt) : "",
    isActive: coupon.isActive,
  };

  return (
    <>
      <PageHeader title={`Coupon ${coupon.code}`} back={{ href: "/admin/coupons", label: "Coupons" }} />
      {sp.saved && <Notice>Coupon created. Customers can use it straight away.</Notice>}
      <CouponForm initial={initial} usedCount={coupon.usedCount} />
      <div className="mt-8 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Delete this coupon</h2>
        <p className="mb-3 mt-0.5 text-sm text-ink-soft">Orders that already used the code keep their discount.</p>
        <ConfirmButton
          action={deleteCoupon.bind(null, coupon.id)}
          label="Delete coupon"
          question={`Delete ${coupon.code}?`}
          confirmLabel="Yes, delete coupon"
          pendingLabel="Deleting…"
        />
      </div>
    </>
  );
}
