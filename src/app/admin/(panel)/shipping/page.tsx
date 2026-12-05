import type { Metadata } from "next";
import { ShippingForm } from "@/components/admin/SetupForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Shipping" };
export const instant = false;

export default async function ShippingPage() {
  await requireAdmin();
  const { shipping } = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Shipping" description="Delivery charges by city and the delivery promises shown to customers." />
      <ShippingForm initial={shipping} />
    </>
  );
}
