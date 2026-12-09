"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { checkCoupon, placeOrder, type CheckoutState, type CouponState } from "@/app/(store)/checkout/actions";
import { fillFromCode, sendCustomerCode } from "@/app/(store)/checkout/customer";
import { cartSubtotal, useCart } from "@/lib/cart";
import { CITIES, PAYMENT_LABEL, formatPKR, type PaymentMethod } from "@/lib/pk";
import { calcDiscount, calcShipping } from "@/lib/pricing";
import type { PaymentSettings, ShippingSettings } from "@/lib/settings-schema";

const initial: CheckoutState = { message: "" };
const SORTED_CITIES = [...CITIES].sort((a, b) => a.name.localeCompare(b.name));
const CITY_NAMES = new Set(CITIES.map((c) => c.name));

/** The delivery details of the last order, remembered in this browser only. */
type Details = { name: string; phone: string; email: string; city: string; address: string };
const DETAIL_KEYS = ["name", "phone", "email", "city", "address"] as const;
const REMEMBERED = "haya-checkout-details";

function readRemembered(): Partial<Details> {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(REMEMBERED) ?? "null");
    if (!raw || typeof raw !== "object") return {};
    const out: Partial<Details> = {};
    for (const key of DETAIL_KEYS) {
      const value = (raw as Record<string, unknown>)[key];
      if (typeof value === "string" && value) out[key] = value.slice(0, 400);
    }
    return out;
  } catch {
    // Private window or storage switched off: nothing is remembered.
    return {};
  }
}

function remember(details: Partial<Details> | null) {
  try {
    if (details) window.localStorage.setItem(REMEMBERED, JSON.stringify(details));
    else window.localStorage.removeItem(REMEMBERED);
  } catch {
    // Not remembered; the order itself is not affected.
  }
}

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function CheckoutForm({
  shipping,
  payments,
  lookup,
}: {
  shipping: ShippingSettings;
  payments: PaymentSettings;
  /** The store can email a code, so a returning customer can fetch their details on a new device. */
  lookup: boolean;
}) {
  const hydrated = useHydrated();
  const items = useCart();
  const [state, formAction, pending] = useActionState(placeOrder, initial);

  const methods = (
    [
      payments.codEnabled && "cod",
      payments.jazzcashEnabled && "jazzcash",
      payments.easypaisaEnabled && "easypaisa",
      payments.bankEnabled && "bank",
    ] as (PaymentMethod | false)[]
  ).filter(Boolean) as PaymentMethod[];

  const [method, setMethod] = useState<PaymentMethod>(methods[0] ?? "cod");
  const formRef = useRef<HTMLFormElement>(null);
  // Read once, in the browser. The form itself is drawn only after hydration, so the server never needs these.
  const [remembered, setRemembered] = useState<Partial<Details>>(() => (typeof window === "undefined" ? {} : readRemembered()));
  const [filledNote, setFilledNote] = useState("");
  const [city, setCity] = useState(remembered.city && CITY_NAMES.has(remembered.city) ? remembered.city : "");
  const fromDevice = Object.keys(remembered).length > 0;
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<CouponState | null>(null);
  const [checking, startChecking] = useTransition();

  const subtotal = cartSubtotal(items);
  const couponDiscount =
    coupon?.ok && coupon.type && coupon.value !== undefined
      ? calcDiscount({ type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal ?? 0 }, subtotal)
      : 0;
  const advancePercent = method === "cod" ? 0 : payments.advanceDiscountPercent;
  const advanceDiscount = Math.round(((subtotal - couponDiscount) * advancePercent) / 100);
  const discount = couponDiscount + advanceDiscount;
  const delivery = city
    ? calcShipping(shipping, city, subtotal - discount) + (method === "cod" ? shipping.codFee : 0)
    : null;
  const total = subtotal - discount + (delivery ?? 0);
  // An error stays until the customer edits that field again.
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    setEdited(new Set());
  }
  const fieldError = (name: string) => (edited.has(name) ? undefined : state.fields?.[name]);
  const kept = (name: string) => state.values?.[name] ?? remembered[name as keyof Details] ?? "";

  /** Puts details into the delivery fields; empty details clear them. */
  const fill = (details: Partial<Details>) => {
    const form = formRef.current;
    if (!form) return;
    for (const key of ["name", "phone", "email", "address"] as const) {
      const field = form.elements.namedItem(key);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = details[key] ?? "";
    }
    setCity(details.city && CITY_NAMES.has(details.city) ? details.city : "");
  };

  // After an order that could not be placed React resets the form, and the browser then
  // shows "Choose your city" although a city is chosen. Put the choice back.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const restore = () =>
      setTimeout(() => {
        const select = form.elements.namedItem("city");
        if (select instanceof HTMLSelectElement) select.value = city;
      }, 0);
    form.addEventListener("reset", restore);
    return () => form.removeEventListener("reset", restore);
  }, [city, hydrated, items.length]);
  const unavailable = new Set(state.unavailable ?? []);

  const applyCoupon = () => {
    startChecking(async () => {
      setCoupon(await checkCoupon(couponInput, subtotal));
    });
  };

  if (!hydrated) {
    return <div className="mt-8 h-96 animate-pulse rounded-3xl bg-blush/40" aria-hidden="true" />;
  }

  if (!items.length) {
    return (
      <div className="mt-8 rounded-3xl bg-blush/50 px-6 py-16 text-center">
        <p className="text-lg">Your bag is empty, so there is nothing to check out yet.</p>
        <Link href="/shop" className="btn btn-rose mt-5">
          Browse the shop
        </Link>
      </div>
    );
  }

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
    <form
      ref={formRef}
      action={formAction}
      className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16"
      noValidate
      onSubmit={(e) => {
        // Remembered in this browser only, so the next order here needs no typing.
        const data = new FormData(e.currentTarget);
        const details: Partial<Details> = {};
        for (const key of DETAIL_KEYS) {
          const value = String(data.get(key) ?? "").trim();
          if (value) details[key] = value.slice(0, 400);
        }
        remember(details);
      }}
      onChange={(e) => {
        const name = (e.target as unknown as HTMLInputElement).name;
        if (name && state.fields?.[name] && !edited.has(name)) setEdited(new Set(edited).add(name));
      }}
    >
      <input type="hidden" name="items" value={JSON.stringify(items.map((i) => ({ variantId: i.variantId, qty: i.qty })))} />
      <input type="hidden" name="coupon" value={coupon?.ok ? (coupon.code ?? "") : ""} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <div className="space-y-10">
        {state.message ? (
          <div role="alert" className="rounded-2xl border border-rose/40 bg-rose/10 p-4 font-medium text-rose-deep">
            {state.message}
            {unavailable.size ? (
              <>
                {" "}
                <Link href="/cart" className="underline underline-offset-4">
                  Edit bag
                </Link>
              </>
            ) : null}
          </div>
        ) : null}

        <section aria-labelledby="delivery-title">
          <h2 id="delivery-title" className="text-3xl">
            Where should we deliver?
          </h2>
          {fromDevice ? (
            <p className="mt-3 text-[0.95rem] text-ink-soft">
              Filled in from your last order on this device.{" "}
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => {
                  remember(null);
                  setRemembered({});
                  setFilledNote("");
                  fill({});
                }}
              >
                Not you? Clear
              </button>
            </p>
          ) : lookup ? (
            <ReturningCustomer
              note={filledNote}
              onFill={(details, message) => {
                fill(details);
                setFilledNote(message);
              }}
            />
          ) : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" name="name" error={fieldError("name")}>
              <input id="name" name="name" defaultValue={kept("name")} className="field" autoComplete="name" required aria-invalid={Boolean(fieldError("name"))} />
            </Field>
            <Field label="Mobile number" name="phone" error={fieldError("phone")} hint="We call or WhatsApp this number to confirm the order.">
              <input
                id="phone"
                name="phone"
                defaultValue={kept("phone")}
                className="field"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="03XX XXXXXXX"
                required
                aria-invalid={Boolean(fieldError("phone"))}
              />
            </Field>
            <Field label="City" name="city" error={fieldError("city")}>
              <select
                id="city"
                name="city"
                className="field"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                aria-invalid={Boolean(fieldError("city"))}
              >
                <option value="">Choose your city</option>
                {SORTED_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Email (optional)" name="email" error={fieldError("email")} hint={lookup ? "With your email, we can fill in these details for you next time." : undefined}>
              <input id="email" name="email" defaultValue={kept("email")} className="field" type="email" autoComplete="email" aria-invalid={Boolean(fieldError("email"))} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Full address" name="address" error={fieldError("address")} hint="House or flat number, street, area and a nearby landmark.">
                <textarea
                  id="address"
                  name="address"
                  defaultValue={kept("address")}
                  className="field min-h-24"
                  autoComplete="street-address"
                  required
                  aria-invalid={Boolean(fieldError("address"))}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Note for delivery (optional)" name="notes" error={fieldError("notes")}>
                <input id="notes" name="notes" defaultValue={kept("notes")} className="field" maxLength={300} placeholder="For example: call before delivery" />
              </Field>
            </div>
          </div>
        </section>

        <section aria-labelledby="payment-title">
          <h2 id="payment-title" className="text-3xl">
            How would you like to pay?
          </h2>
          <fieldset className="mt-5 space-y-3">
            <legend className="sr-only">Payment method</legend>
            {methods.map((m) => (
              <label
                key={m}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                  method === m ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink-mute"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m}
                  checked={method === m}
                  onChange={() => setMethod(m)}
                  className="mt-1 size-4 accent-[var(--rose)]"
                />
                <span>
                  <span className="block font-medium">{PAYMENT_LABEL[m]}</span>
                  <span className="text-sm text-ink-soft">
                    {m === "cod"
                      ? `Pay the rider in cash when your parcel arrives.${shipping.codFee > 0 ? ` Adds ${formatPKR(shipping.codFee)}.` : ""}`
                      : `Send the amount now and enter the transaction ID below.${
                          payments.advanceDiscountPercent > 0 ? ` Saves ${payments.advanceDiscountPercent}%.` : ""
                        }`}
                  </span>
                </span>
              </label>
            ))}
            {fieldError("paymentMethod") ? <p className="text-sm font-medium text-rose-deep">{fieldError("paymentMethod")}</p> : null}
          </fieldset>

          {method !== "cod" ? (
            <div className="mt-4 rounded-2xl bg-blush/55 p-5">
              <p className="font-medium">
                Send {formatPKR(total)} to this account{city ? "" : " (choose your city first to see the final amount)"}
              </p>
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
              <div className="mt-4">
                <Field label="Transaction ID" name="paymentRef" error={fieldError("paymentRef")} hint="The reference number shown after you send the payment.">
                  <input id="paymentRef" name="paymentRef" defaultValue={kept("paymentRef")} className="field" maxLength={60} autoComplete="off" aria-invalid={Boolean(fieldError("paymentRef"))} />
                </Field>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <aside className="h-fit rounded-3xl bg-blush/50 p-5 md:p-6 lg:sticky lg:top-28">
        <h2 className="text-2xl">Your order</h2>
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.variantId} className="flex items-center gap-3">
              <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg bg-white">
                {item.image ? <Image src={item.image} alt="" fill sizes="56px" className="object-cover" /> : null}
                <span className="absolute -right-0 -top-0 grid min-w-5 place-items-center rounded-bl-lg bg-ink px-1 text-xs leading-5 text-milk">
                  {item.qty}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.95rem]">{item.name}</p>
                <p className="text-sm text-ink-mute">{[item.color, item.size].filter(Boolean).join(", ")}</p>
                {unavailable.has(item.variantId) ? <p className="text-sm font-medium text-rose-deep">Not enough stock</p> : null}
              </div>
              <span className="shrink-0 text-[0.95rem]">{formatPKR(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 border-t border-ink/10 pt-5">
          <label className="label" htmlFor="coupon-input">
            Discount code
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-input"
              className="field min-w-0 uppercase placeholder:normal-case"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value);
                if (coupon) setCoupon(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCoupon();
                }
              }}
              placeholder="Enter code"
              autoComplete="off"
            />
            <button type="button" className="btn btn-ink" onClick={applyCoupon} disabled={checking || !couponInput.trim()}>
              {checking ? "Checking…" : "Apply"}
            </button>
          </div>
          <p className="mt-1.5 min-h-5 text-sm" aria-live="polite">
            {fieldError("coupon") ? (
              <span className="font-medium text-rose-deep">{fieldError("coupon")}</span>
            ) : coupon ? (
              <span className={coupon.ok ? "text-ink" : "font-medium text-rose-deep"}>{coupon.message}</span>
            ) : null}
          </p>
        </div>

        <dl className="mt-3 space-y-2 border-t border-ink/10 pt-5">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatPKR(subtotal)}</dd>
          </div>
          {couponDiscount > 0 ? (
            <div className="flex justify-between text-rose-deep">
              <dt>Discount ({coupon?.code})</dt>
              <dd>-{formatPKR(couponDiscount)}</dd>
            </div>
          ) : null}
          {advanceDiscount > 0 ? (
            <div className="flex justify-between text-rose-deep">
              <dt>Advance payment saving</dt>
              <dd>-{formatPKR(advanceDiscount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Delivery{city ? ` to ${city}` : ""}</dt>
            <dd>{delivery === null ? "Choose a city" : delivery === 0 ? "Free" : formatPKR(delivery)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-ink/10 pt-3 text-lg font-medium">
            <dt>Total</dt>
            <dd className="text-2xl">{formatPKR(total)}</dd>
          </div>
        </dl>

        <button type="submit" className="btn btn-rose mt-5 h-14 w-full text-base" disabled={pending}>
          {pending ? "Placing your order…" : method === "cod" ? "Place order, pay on delivery" : "Place order"}
        </button>
        <p className="mt-3 text-center text-sm text-ink-soft">
          Ships in a plain box within one working day. Arrives in {shipping.deliveryDays}.
        </p>
      </aside>
    </form>
  );
}

/** A returning customer on a new device: a code sent to their email fetches the details of their last order. */
function ReturningCustomer({ note, onFill }: { note: string; onFill: (details: Details, message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, startBusy] = useTransition();

  const send = () => {
    if (busy) return;
    startBusy(async () => {
      const result = await sendCustomerCode(email);
      setMessage({ ok: result.ok, text: result.message });
      if (result.ok) {
        setSent(true);
        setCode("");
      }
    });
  };
  const check = () => {
    if (busy) return;
    startBusy(async () => {
      const result = await fillFromCode(email, code);
      if (result.ok && result.details) {
        onFill(result.details, result.message);
        setOpen(false);
        setSent(false);
        setCode("");
        setMessage(null);
      } else {
        setMessage({ ok: false, text: result.message });
      }
    });
  };
  /** These boxes sit inside the order form; Enter must not place the order. */
  const onEnter = (action: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      action();
    }
  };

  if (!open) {
    return (
      <p className="mt-3 text-[0.95rem] text-ink-soft" aria-live="polite">
        {note ? (
          <span className="font-medium text-ink">{note}</span>
        ) : (
          <>
            Ordered with us before?{" "}
            <button type="button" className="underline underline-offset-4" onClick={() => setOpen(true)}>
              Fill in your details with your email
            </button>
          </>
        )}
      </p>
    );
  }

  return (
    <div className="mt-4 rounded-2xl bg-blush/55 p-5">
      <p className="font-medium">Welcome back</p>
      <p className="mt-1 text-[0.95rem] text-ink-soft">
        We email you a 6-digit code. Only someone who can open your email can see your saved details.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="returning-email">
            Email you ordered with
          </label>
          <input
            id="returning-email"
            className="field"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              // A code belongs to one email.
              if (sent) setSent(false);
            }}
            onKeyDown={onEnter(send)}
          />
        </div>
        <button type="button" className="btn btn-ink" onClick={send} disabled={busy || !email.trim()}>
          {busy && !sent ? "Sending…" : sent ? "Send a new code" : "Email me a code"}
        </button>
      </div>
      {sent ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="returning-code">
              6-digit code from the email
            </label>
            <input
              id="returning-code"
              className="field tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={onEnter(check)}
            />
          </div>
          <button type="button" className="btn btn-rose" onClick={check} disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Fill in my details"}
          </button>
        </div>
      ) : null}
      <p className={`mt-3 min-h-5 text-sm ${message && !message.ok ? "font-medium text-rose-deep" : "text-ink"}`} aria-live="polite">
        {message?.text}
      </p>
      <button type="button" className="mt-1 text-sm text-ink-soft underline underline-offset-4" onClick={() => setOpen(false)}>
        Close, I will type my details
      </button>
    </div>
  );
}

function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-sm font-medium text-rose-deep">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-ink-mute">{hint}</p>
      ) : null}
    </div>
  );
}
