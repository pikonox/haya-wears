import Image from "next/image";
import type { Order, OrderItem } from "@/db/schema";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, formatPKR, type OrderStatus, type PaymentMethod } from "@/lib/pk";

const FLOW: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "delivered"];

export function OrderProgress({ status }: { status: string }) {
  if (status === "cancelled" || status === "returned") {
    return (
      <p className="rounded-2xl bg-blush/60 p-4 font-medium">
        This order was {status === "cancelled" ? "cancelled" : "returned"}.
      </p>
    );
  }
  const current = Math.max(0, FLOW.indexOf(status as OrderStatus));
  return (
    <ol className="grid grid-cols-5 gap-1.5">
      {FLOW.map((step, i) => (
        <li key={step} aria-current={i === current ? "step" : undefined}>
          <span className={`block h-1.5 rounded-full ${i <= current ? "bg-rose" : "bg-line"}`} />
          <span className={`mt-2 block text-xs sm:text-sm ${i === current ? "font-medium" : "text-ink-mute"}`}>
            {ORDER_STATUS_LABEL[step]}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OrderSummary({ order, items }: { order: Order; items: OrderItem[] }) {
  return (
    <div className="rounded-3xl bg-blush/50 p-5 md:p-6">
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3">
            <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg bg-white">
              {item.image ? <Image src={item.image} alt="" fill sizes="56px" className="object-cover" /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[0.95rem]">{item.name}</p>
              <p className="text-sm text-ink-mute">
                {[item.color, item.size].filter(Boolean).join(", ")}
                {item.qty > 1 ? ` × ${item.qty}` : ""}
              </p>
            </div>
            <span className="shrink-0 text-[0.95rem]">{formatPKR(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 border-t border-ink/10 pt-5">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatPKR(order.subtotal)}</dd>
        </div>
        {order.discount > 0 ? (
          <div className="flex justify-between text-rose-deep">
            <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
            <dd>-{formatPKR(order.discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd>{order.shipping === 0 ? "Free" : formatPKR(order.shipping)}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-ink/10 pt-3 font-medium">
          <dt>Total</dt>
          <dd className="text-2xl">{formatPKR(order.total)}</dd>
        </div>
        <div className="flex justify-between text-ink-soft">
          <dt>Payment</dt>
          <dd>{PAYMENT_LABEL[order.paymentMethod as PaymentMethod] ?? order.paymentMethod}</dd>
        </div>
      </dl>
    </div>
  );
}
