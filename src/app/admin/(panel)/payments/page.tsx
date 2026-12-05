import type { Metadata } from "next";
import { PaymentsForm } from "@/components/admin/SetupForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Payments" };
export const instant = false;

export default async function PaymentsPage() {
  await requireAdmin();
  const { payments } = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Payments" description="Choose how customers can pay and where advance payments should be sent." />
      <PaymentsForm initial={payments} />
    </>
  );
}
