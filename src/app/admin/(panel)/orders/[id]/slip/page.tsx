import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/PrintButton";
import { PageHeader } from "@/components/admin/ui";
import { getOrder } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { PAYMENT_LABEL, formatPKR, type PaymentMethod } from "@/lib/pk";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Packing slip" };
export const instant = false;

export default async function PackingSlipPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const [data, settings] = await Promise.all([getOrder(orderId), getSettingsFresh()]);
  if (!data) notFound();
  const { order, items } = data;
  const sender = settings.home.parcelSender || "Sender";
  const collect = order.paymentMethod === "cod" && order.paymentStatus !== "paid";
  const pieces = items.reduce((s, i) => s + i.qty, 0);

  return (
    <>
      <PageHeader
        title={`Packing slip ${order.number}`}
        description="The top part goes on the outside of the box and never names the products. The bottom part is your checklist and stays with you."
        back={{ href: `/admin/orders/${order.id}`, label: `Order ${order.number}` }}
      >
        <PrintButton />
      </PageHeader>

      <div className="mx-auto admin-paper max-w-[190mm] bg-white text-black print:max-w-none">
        {/* Outside label: no product names, no store branding. */}
        <section aria-label="Outside label" className="border-2 border-black p-5 print:break-inside-avoid">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm">Deliver to</p>
              <p className="text-2xl font-bold leading-tight">{order.customerName}</p>
              <p className="mt-1 text-xl font-semibold">{order.phone}</p>
            </div>
            <div className="text-right">
              <p className="text-sm">Order</p>
              <p className="text-xl font-bold">{order.number}</p>
            </div>
          </div>
          <p className="mt-3 whitespace-pre-line text-lg leading-snug">{order.address}</p>
          <p className="text-lg font-semibold">{[order.city, order.province].filter(Boolean).join(", ")}</p>

          <div className="mt-4 grid grid-cols-2 gap-4 border-t-2 border-black pt-3">
            <div>
              <p className="text-sm">{collect ? "Cash to collect" : "Payment"}</p>
              <p className="text-2xl font-bold">{collect ? formatPKR(order.total) : "Prepaid, collect nothing"}</p>
            </div>
            <div className="text-right">
              <p className="text-sm">From</p>
              <p className="font-semibold">{sender}</p>
              <p className="text-sm">
                {pieces} {pieces === 1 ? "piece" : "pieces"}
                {order.courier ? `, ${order.courier}` : ""}
              </p>
            </div>
          </div>
        </section>

        <p className="my-4 border-t border-dashed border-black pt-1 text-center text-xs">
          Cut here. Keep the part below inside the store, do not attach it to the parcel.
        </p>

        {/* Packer's checklist */}
        <section aria-label="Packing checklist" className="p-1 print:break-inside-avoid">
          <h2 className="text-lg font-bold">Checklist for {order.number}</h2>
          <table className="mt-2 w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-black text-sm">
                <th scope="col" className="w-10 py-1.5 font-semibold">Done</th>
                <th scope="col" className="py-1.5 font-semibold">Item</th>
                <th scope="col" className="py-1.5 font-semibold">Size</th>
                <th scope="col" className="py-1.5 font-semibold">Colour</th>
                <th scope="col" className="py-1.5 text-right font-semibold">Qty</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-black/40">
                  <td className="py-2">
                    <span className="block h-5 w-5 border-2 border-black" aria-hidden />
                  </td>
                  <td className="py-2 pr-2">{item.name}</td>
                  <td className="py-2 pr-2">{item.size}</td>
                  <td className="py-2 pr-2">{item.color}</td>
                  <td className="py-2 text-right font-semibold">{item.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm">
            {PAYMENT_LABEL[order.paymentMethod as PaymentMethod] ?? order.paymentMethod}. Order total {formatPKR(order.total)}
            {order.shipping > 0 ? `, including ${formatPKR(order.shipping)} delivery` : ""}.
          </p>
          {order.notes && (
            <p className="mt-2 text-sm">
              <span className="font-semibold">Customer note:</span> {order.notes}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
