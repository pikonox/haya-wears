import type { Metadata } from "next";
import { CartView } from "@/components/store/CartView";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Your bag",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const { shipping } = await getSettings();
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="text-5xl italic md:text-6xl">Your bag</h1>
      <CartView freeOver={shipping.freeOver} />
    </div>
  );
}
