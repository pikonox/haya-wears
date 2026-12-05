import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/CheckoutForm";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const { shipping, payments } = await getSettings();
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="text-5xl italic md:text-6xl">Checkout</h1>
      <CheckoutForm shipping={shipping} payments={payments} />
    </div>
  );
}
