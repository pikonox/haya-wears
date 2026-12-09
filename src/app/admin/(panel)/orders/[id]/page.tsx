import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelNovaxButton, SendToNovaxButton } from "@/components/admin/DeliveryForms";
import { OrderUpdateForm } from "@/components/admin/OrderUpdateForm";
import { Card, PageHeader, PaymentBadge, StatusBadge, Thumb, formatDateTime } from "@/components/admin/ui";
import { getOrder } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { canCancelAtNovax, getNovaxConfig, novaxReady } from "@/lib/novax";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, formatPKR, trackingLink, whatsappLink, type OrderStatus, type PaymentMethod } from "@/lib/pk";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Order" };
export const instant = false;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const [data, settings, novax] = await Promise.all([getOrder(orderId), getSettingsFresh(), getNovaxConfig()]);
  if (!data) notFound();
  const { order, items } = data;
  const delivery = order.delivery;
  const withNovax = delivery?.state === "sent";
  const failed = delivery?.state === "failed";
  const canSend = !withNovax && !["cancelled", "returned", "delivered"].includes(order.status);
  const bookingCancelled = delivery?.state === "cancelled";
  const awb = delivery?.awb || (order.courier === "NovaX" ? order.trackingNumber : "");
  const novaxTracking = withNovax ? trackingLink("NovaX", awb) : null;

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
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Check your account for {formatPKR(order.total)} with this reference, then set payment to “Paid” on the right.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {(novaxReady(novax) || delivery) && (
            <Card title="Delivery with NovaX">
              {withNovax ? (
                <div className="space-y-3">
                  <dl className="grid gap-y-3">
                    <Info label="Parcel status" value={delivery.status || "Booked, waiting for pickup"} />
                    {delivery.exception && <Info label="Reason given by NovaX" value={delivery.exception} />}
                    <Info
                      label="Tracking number"
                      value={
                        novaxTracking ? (
                          <a href={novaxTracking} target="_blank" rel="noreferrer" className="text-flame hover:underline">
                            {awb}
                          </a>
                        ) : (
                          "NovaX has not given one yet"
                        )
                      }
                    />
                    {delivery.fee ? <Info label="NovaX delivery charge" value={formatPKR(delivery.fee)} /> : null}
                  </dl>
                  {delivery.events.length > 0 && (
                    <ol className="space-y-1.5 border-t border-line pt-3 text-sm">
                      {delivery.events
                        .slice()
                        .reverse()
                        .map((event) => (
                          <li key={`${event.at}-${event.status}`} className="flex justify-between gap-3">
                            <span>{event.status}</span>
                            <span className="shrink-0 text-ink-mute">{formatDateTime(event.at)}</span>
                          </li>
                        ))}
                    </ol>
                  )}
                  {canCancelAtNovax(delivery) && novax.apiKey && (
                    <div className="border-t border-line pt-3">
                      <CancelNovaxButton orderId={order.id} />
                      <p className="mt-2 text-sm text-ink-mute">Possible until the rider collects the parcel.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {delivery?.state === "sending" && <p className="text-sm text-ink-soft">This order is being sent to NovaX. Reload the page in a moment.</p>}
                  {bookingCancelled && <p className="text-sm text-ink-soft">The booking with NovaX was cancelled. No rider will come for this parcel.</p>}
                  {!delivery && (
                    <p className="text-sm text-ink-soft">
                      {novax.autoBook && order.status === "pending"
                        ? "This order goes to NovaX when you mark it confirmed. You can also send it now."
                        : "This order has not been sent to NovaX."}
                    </p>
                  )}
                  {canSend && novaxReady(novax) ? (
                    <SendToNovaxButton
                      orderId={order.id}
                      label={failed ? "Try again" : bookingCancelled ? "Book with NovaX again" : "Send to NovaX"}
                      failure={failed ? `NovaX did not take this order: ${delivery.reply}` : ""}
                    />
                  ) : (
                    failed && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900">NovaX did not take this order: {delivery.reply}</p>
                  )}
                </div>
              )}
            </Card>
          )}

          <Card title="Update this order">
            <OrderUpdateForm
              // NovaX fills in the courier and tracking number; open the form again with them.
              key={`${delivery?.state ?? "none"}-${delivery?.sentAt ?? 0}-${order.trackingNumber}`}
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
