"use client";

import { useActionState } from "react";
import { trackOrder, type TrackState } from "@/app/(store)/track/actions";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, trackingLink, type OrderStatus } from "@/lib/pk";
import { OrderProgress, OrderSummary } from "./OrderSummary";

const initial: TrackState = { message: "" };

export function TrackForm() {
  const [state, action, pending] = useActionState(trackOrder, initial);
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
      <form action={action} className="h-fit space-y-4">
        <div>
          <label className="label" htmlFor="track-number">
            Order number
          </label>
          <input id="track-number" name="number" className="field uppercase placeholder:normal-case" placeholder="For example HW-10023" required autoComplete="off" />
        </div>
        <div>
          <label className="label" htmlFor="track-phone">
            Mobile number on the order
          </label>
          <input id="track-phone" name="phone" className="field" type="tel" inputMode="tel" placeholder="03XX XXXXXXX" required autoComplete="tel" />
        </div>
        {state.message ? (
          <p role="alert" className="font-medium text-rose-deep">
            {state.message}
          </p>
        ) : null}
        <button type="submit" className="btn btn-rose" disabled={pending}>
          {pending ? "Looking…" : "Check status"}
        </button>
      </form>

      <div aria-live="polite">
        {state.order && state.items ? (
          <div className="space-y-6">
            <div>
              <p className="text-ink-soft">Order {state.order.number}</p>
              <p className="mt-1 font-display text-4xl italic">
                {ORDER_STATUS_LABEL[state.order.status as OrderStatus] ?? state.order.status}
              </p>
              <p className="mt-2 text-ink-soft">
                {PAYMENT_STATUS_LABEL[state.order.paymentStatus] ?? ""}
                {state.order.trackingNumber ? `. ${state.order.courier} tracking number ${state.order.trackingNumber}` : ""}
              </p>
              {trackingLink(state.order.courier, state.order.trackingNumber) ? (
                <p className="mt-2">
                  <a
                    href={trackingLink(state.order.courier, state.order.trackingNumber)!}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-rose-deep underline underline-offset-2"
                  >
                    Follow the parcel with {state.order.courier}
                  </a>
                </p>
              ) : null}
            </div>
            <OrderProgress status={state.order.status} />
            <OrderSummary order={state.order} items={state.items} />
          </div>
        ) : (
          <div className="rounded-3xl bg-blush/50 p-6 text-ink-soft md:p-8">
            Your order number is on the confirmation page and in the WhatsApp message we sent when you ordered.
          </div>
        )}
      </div>
    </div>
  );
}
