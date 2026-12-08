import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClearCart } from "@/components/store/ClearCart";
import { OrderProgress, OrderSummary } from "@/components/store/OrderSummary";
import { db } from "@/db";
import { PAYMENT_LABEL, formatPKR, trackingLink, whatsappLink, type PaymentMethod } from "@/lib/pk";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Order received",
  robots: { index: false, follow: false },
};

export default function OrderPage(props: PageProps<"/order/[number]">) {
  return (
    <div className="wrap py-10 md:py-14">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-blush/40" aria-hidden="true" />}>
        <OrderDetails {...props} />
      </Suspense>
    </div>
  );
}

async function OrderDetails({ params, searchParams }: PageProps<"/order/[number]">) {
  const [{ number }, query, settings] = await Promise.all([params, searchParams, getSettings()]);
  const token = typeof query.t === "string" ? query.t : "";

  const order = token ? await db().orders.findOne({ number, accessToken: token }) : null;

  if (!order) {
    return (
      <div className="mx-auto max-w-xl text-center">
        <h1 className="text-5xl italic">We could not open that order</h1>
        <p className="mt-4 text-lg text-ink-soft">
          The link may be incomplete. You can check any order with its number and your mobile number.
        </p>
        <Link href="/track" className="btn btn-rose mt-6">
          Track your order
        </Link>
      </div>
    );
  }

  const items = order.items;
  const { payments, store, shipping } = settings;
  const method = order.paymentMethod as PaymentMethod;
  const firstName = order.customerName.split(" ")[0];
  const account =
    method === "bank"
      ? [
          ["Bank", payments.bankName],
          ["Account title", payments.bankAccountTitle],
          ["Account number", payments.bankAccountNumber],
          ["IBAN", payments.bankIban],
        ]
      : method === "jazzcash"
        ? [
            ["JazzCash number", payments.jazzcashNumber],
            ["Account title", payments.jazzcashTitle],
          ]
        : method === "easypaisa"
          ? [
              ["Easypaisa number", payments.easypaisaNumber],
              ["Account title", payments.easypaisaTitle],
            ]
          : [];

  return (
    <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
      <ClearCart orderNumber={order.number} />
      <div>
        <p className="text-ink-soft">Order {order.number}</p>
        <h1 className="mt-2 text-5xl italic md:text-6xl">Shukriya, {firstName}. Your order is in.</h1>
        <p className="mt-5 max-w-xl text-lg text-ink-soft">
          {method === "cod"
            ? `We will call or WhatsApp ${order.phone} to confirm, then pack it in a plain box. Keep ${formatPKR(order.total)} ready for the rider.`
            : `We are verifying your ${PAYMENT_LABEL[method]} payment (reference ${order.paymentRef}). We will message ${order.phone} once it is confirmed.`}
        </p>

        <div className="mt-8">
          <OrderProgress status={order.status} />
        </div>

        {method !== "cod" && order.paymentStatus !== "paid" ? (
          <div className="mt-8 rounded-2xl border border-line bg-white p-5">
            <h2 className="font-sans text-lg font-medium tracking-normal">Payment details</h2>
            <p className="mt-1 text-ink-soft">If you have not sent the payment yet, send {formatPKR(order.total)} to:</p>
            <dl className="mt-3 space-y-1.5">
              {account
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="flex flex-wrap gap-x-3">
                    <dt className="text-ink-soft">{label}</dt>
                    <dd className="select-all font-medium">{value}</dd>
                  </div>
                ))}
            </dl>
          </div>
        ) : null}

        <dl className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="font-medium">Delivering to</dt>
            <dd className="mt-1 text-ink-soft">
              {order.customerName}
              <br />
              {order.address}
              <br />
              {order.city}
            </dd>
          </div>
          <div>
            <dt className="font-medium">Expected</dt>
            <dd className="mt-1 text-ink-soft">
              {shipping.deliveryDays} after confirmation
              {order.trackingNumber ? (
                <>
                  <br />
                  {order.courier} tracking:{" "}
                  {trackingLink(order.courier, order.trackingNumber) ? (
                    <a href={trackingLink(order.courier, order.trackingNumber)!} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      {order.trackingNumber}
                    </a>
                  ) : (
                    order.trackingNumber
                  )}
                </>
              ) : null}
            </dd>
          </div>
        </dl>

        <div className="mt-9 flex flex-wrap gap-3">
          {store.whatsapp ? (
            <a
              href={whatsappLink(store.whatsapp, `Assalam o Alaikum, I just placed order ${order.number}. Please confirm it.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-rose"
            >
              Confirm on WhatsApp
            </a>
          ) : null}
          <Link href="/shop" className="btn btn-line">
            Keep shopping
          </Link>
        </div>
        <p className="mt-5 text-sm text-ink-mute">
          Save this page or note your order number. You can check the status any time on the{" "}
          <Link href="/track" className="underline underline-offset-4">
            track order
          </Link>{" "}
          page.
        </p>
      </div>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <OrderSummary order={order} items={items} />
      </div>
    </div>
  );
}
