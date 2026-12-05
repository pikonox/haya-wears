import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderUpdateForm } from "@/components/admin/OrderUpdateForm";
import { Card, PageHeader, PaymentBadge, StatusBadge, Thumb, formatDateTime } from "@/components/admin/ui";
import { getOrder } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, formatPKR, whatsappLink, type OrderStatus, type PaymentMethod } from "@/lib/pk";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Order" };
export const instant = false;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const [data, settings] = await Promise.all([getOrder(orderId), getSettingsFresh()]);
  if (!data) notFound();
  const { order, items } = data;

  const firstName = order.customerName.split(" ")[0];
  const statusLine: Record<string, string> = {
    pending: `we have received your order ${order.number} and will confirm it shortly.`,
    confirmed: `your order ${order.number} is confirmed. We are getting it ready.`,
    packed: `your order ${order.number} is packed and will be handed to the courier soon.`,
    shipped: `your order ${order.number} is on the way${order.courier ? ` with ${order.courier}` : ""}${order.trackingNumber ? `. Tracking number: ${order.trackingNumber}` : ""}.`,
    delivered: `your order ${order.number} has been delivered. We hope you love it.`,
    cancelled: `your order ${order.number} has been cancelled. Message us if this was a mistake.`,
    returned: `we have received your return for order ${order.number}.`,
  };
  const payLine =
    order.paymentMethod === "cod" && !["delivered", "cancelled", "returned"].includes(order.status)
      ? ` Please keep ${formatPKR(order.total)} ready for the rider.`
      : "";
  const message = `Assalam o alaikum ${firstName}, this is ${settings.store.name}. ${
    (statusLine[order.status] ?? `an update on your order ${order.number}.`).replace(/^./, (c) => c.toUpperCase())
  }${payLine}`;

  return (
    <>
      <PageHeader
        title={`Order ${order.number}`}
        description={`Placed ${formatDateTime(order.createdAt)}. Last updated ${formatDateTime(order.updatedAt)}.`}
        back={{ href: "/admin/orders", label: "Orders" }}
      >
        <a href={whatsappLink(order.phone, message)} target="_blank" rel="noreferrer" className="btn btn-ink min-h-10 px-4 text-sm">
          WhatsApp customer
        </a>
        <Link href={`/admin/orders/${order.id}/slip`} className="btn btn-line min-h-10 px-4 text-sm">
          Packing slip
        </Link>
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={order.status} />
        <PaymentBadge status={order.paymentStatus} />
        <span className="text-sm text-ink-soft">
          Customer sees: “{ORDER_STATUS_LABEL[order.status as OrderStatus] ?? order.status}”
        </span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          <Card title={`Items (${items.reduce((s, i) => s + i.qty, 0)})`}>
            <ul className="divide-y divide-line">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <Thumb src={item.image} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">
                      {item.productId ? (
                        <Link href={`/admin/products/${item.productId}`} className="hover:text-flame hover:underline">
                          {item.name}
                        </Link>
                      ) : (
                        item.name
                      )}
                    </p>
                    <p className="text-sm text-ink-mute">{[item.size, item.color].filter(Boolean).join(", ")}</p>
                  </div>
                  <p className="shrink-0 text-right tabular-nums">
                    <span className="block font-medium">{formatPKR(item.price * item.qty)}</span>
                    <span className="text-sm text-ink-mute">
                      {item.qty} × {formatPKR(item.price)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 tabular-nums">
              <Row label="Subtotal" value={formatPKR(order.subtotal)} />
              {order.discount > 0 && (
                <Row label={order.couponCode ? `Discount (${order.couponCode})` : "Discount"} value={`- ${formatPKR(order.discount)}`} />
              )}
              <Row label="Delivery" value={order.shipping === 0 ? "Free" : formatPKR(order.shipping)} />
              <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold">
                <dt>{order.paymentMethod === "cod" ? "To collect" : "Total"}</dt>
                <dd>{formatPKR(order.total)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Customer and delivery">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Info label="Name" value={order.customerName} />
              <Info
                label="Phone"
                value={
                  <a href={`tel:${order.phone}`} className="text-flame hover:underline">
                    {order.phone}
                  </a>
                }
              />
              {order.email && <Info label="Email" value={order.email} />}
              <Info label="City" value={[order.city, order.province].filter(Boolean).join(", ")} />
              <Info label="Address" value={order.address} wide />
              {order.notes && <Info label="Customer note" value={order.notes} wide />}
            </dl>
          </Card>

          <Card title="Payment">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Info label="Method" value={PAYMENT_LABEL[order.paymentMethod as PaymentMethod] ?? order.paymentMethod} />
              <Info label="Status" value={<PaymentBadge status={order.paymentStatus} />} />
              {order.paymentRef && <Info label="Transaction reference from customer" value={order.paymentRef} wide />}
            </dl>
            {order.paymentStatus === "awaiting_verification" && (
              <p className="mt-3 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
                Check your account for {formatPKR(order.total)} with this reference, then set payment to “Paid” on the right.
              </p>
            )}
          </Card>
        </div>

        <div>
          <Card title="Update this order" className="lg:sticky lg:top-6">
            <OrderUpdateForm
              initial={{
                id: order.id,
                status: order.status as OrderStatus,
                paymentStatus: order.paymentStatus,
                courier: order.courier,
                trackingNumber: order.trackingNumber,
                adminNotes: order.adminNotes,
              }}
            />
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-soft">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Info({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-sm text-ink-mute">{label}</dt>
      <dd className="whitespace-pre-line break-words">{value}</dd>
    </div>
  );
}
