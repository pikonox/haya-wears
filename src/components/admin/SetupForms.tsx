"use client";

import { Plus, Trash2 } from "lucide-react";
import { savePayments, saveShipping } from "@/lib/admin/actions/content";
import { CITIES, formatPKR } from "@/lib/pk";
import type { PaymentSettings, ShippingSettings } from "@/lib/settings-schema";
import { NumberField, Payload, SaveBar, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

/* ----------------------------------- Shipping ---------------------------------- */

type ShippingValues = {
  defaultRate: string;
  freeOver: string;
  cityRates: { city: string; rate: string }[];
  deliveryDays: string;
  codFee: string;
  exchangeDays: string;
};

export function ShippingForm({ initial }: { initial: ShippingSettings }) {
  const { values, set, state, formAction, pending, err } = useAdminForm<ShippingValues>(saveShipping, {
    defaultRate: String(initial.defaultRate),
    freeOver: String(initial.freeOver),
    cityRates: initial.cityRates.map((r) => ({ city: r.city, rate: String(r.rate) })),
    deliveryDays: initial.deliveryDays,
    codFee: String(initial.codFee),
    exchangeDays: String(initial.exchangeDays),
  });

  const used = new Set(values.cityRates.map((r) => r.city));
  const nextCity = CITIES.find((c) => !used.has(c.name))?.name ?? "";
  const freeOver = Number(values.freeOver) || 0;
  const updateRate = (index: number, patch: Partial<{ city: string; rate: string }>) =>
    set(
      "cityRates",
      values.cityRates.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    );

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      <Card title="Delivery charges">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Standard delivery charge"
            prefix="Rs."
            value={values.defaultRate}
            onChange={(v) => set("defaultRate", v)}
            error={err("defaultRate")}
            hint="Used for every city that has no special rate below."
          />
          <NumberField
            label="Free delivery on orders over"
            prefix="Rs."
            value={values.freeOver}
            onChange={(v) => set("freeOver", v)}
            error={err("freeOver")}
            hint={freeOver > 0 ? `Orders of ${formatPKR(freeOver)} or more ship free.` : "0 switches free delivery off."}
          />
          <NumberField
            label="Extra fee for cash on delivery"
            prefix="Rs."
            value={values.codFee}
            onChange={(v) => set("codFee", v)}
            error={err("codFee")}
            hint="0 for no extra fee."
          />
        </div>
      </Card>

      <Card title="City rates" description="Charge a different amount for specific cities, for example less for your own city.">
        {values.cityRates.length === 0 ? (
          <p className="mb-3 text-ink-mute">No special rates. Every city pays the standard charge.</p>
        ) : (
          <ul className="space-y-2">
            {values.cityRates.map((r, i) => {
              const rowError = err(`cityRates.${i}.city`) ?? err(`cityRates.${i}.rate`);
              return (
                <li key={i}>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`City, row ${i + 1}`}
                      value={r.city}
                      onChange={(e) => updateRate(i, { city: e.target.value })}
                      className="field min-w-0 flex-1"
                    >
                      {!CITIES.some((c) => c.name === r.city) && <option value={r.city}>{r.city || "Choose a city"}</option>}
                      {CITIES.map((c) => (
                        <option key={c.name} value={c.name} disabled={used.has(c.name) && c.name !== r.city}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <div className="relative w-32 shrink-0">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute">Rs.</span>
                      <input
                        aria-label={`Rate for ${r.city || `row ${i + 1}`}`}
                        inputMode="numeric"
                        value={r.rate}
                        onChange={(e) => updateRate(i, { rate: e.target.value.replace(/[^\d]/g, "") })}
                        className="field pl-10 tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${r.city || `row ${i + 1}`}`}
                      title="Remove this city"
                      onClick={() => set("cityRates", values.cityRates.filter((_, j) => j !== i))}
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-card text-ink-soft hover:border-red-400 hover:text-red-300"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {rowError && <p className="mt-1 text-sm text-red-300">{rowError}</p>}
                </li>
              );
            })}
          </ul>
        )}
        {nextCity && (
          <button
            type="button"
            onClick={() => set("cityRates", [...values.cityRates, { city: nextCity, rate: values.defaultRate || "0" }])}
            className="btn btn-line mt-3 min-h-10 px-4 text-sm"
          >
            <Plus size={16} aria-hidden /> Add city rate
          </button>
        )}
      </Card>

      <Card title="What customers are told">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Delivery time"
            value={values.deliveryDays}
            onChange={(v) => set("deliveryDays", v)}
            error={err("deliveryDays")}
            hint="Shown on product pages and at checkout, for example “2 to 4 working days”."
          />
          <NumberField
            label="Exchange window"
            suffix="days"
            value={values.exchangeDays}
            onChange={(v) => set("exchangeDays", v)}
            error={err("exchangeDays")}
            hint="Days after delivery in which a size can be exchanged."
          />
        </div>
      </Card>

      <SaveBar label="Save delivery settings" pending={pending} state={state} />
    </form>
  );
}

/* ----------------------------------- Payments ---------------------------------- */

type PaymentValues = Omit<PaymentSettings, "advanceDiscountPercent"> & { advanceDiscountPercent: string };

export function PaymentsForm({ initial }: { initial: PaymentSettings }) {
  const { values, set, state, formAction, pending, err } = useAdminForm<PaymentValues>(savePayments, {
    ...initial,
    advanceDiscountPercent: String(initial.advanceDiscountPercent),
  });
  const anyAdvance = values.bankEnabled || values.jazzcashEnabled || values.easypaisaEnabled;
  const noneOn = !values.codEnabled && !anyAdvance;

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      {noneOn && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-red-200">
          Every payment method is switched off. Switch at least one on, otherwise nobody can check out.
        </p>
      )}

      <Card title="Cash on delivery">
        <Toggle
          label="Accept cash on delivery"
          hint="The customer pays the rider. Most orders in Pakistan are placed this way."
          checked={values.codEnabled}
          onChange={(v) => set("codEnabled", v)}
        />
      </Card>

      <Card title="Bank transfer" description="The customer transfers the amount and types the transaction reference at checkout. You then confirm it on the order.">
        <div className="space-y-4">
          <Toggle label="Accept bank transfer" checked={values.bankEnabled} onChange={(v) => set("bankEnabled", v)} />
          {values.bankEnabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Bank name" value={values.bankName} onChange={(v) => set("bankName", v)} error={err("bankName")} placeholder="Meezan Bank" />
              <TextField label="Account title" value={values.bankAccountTitle} onChange={(v) => set("bankAccountTitle", v)} error={err("bankAccountTitle")} />
              <TextField label="Account number" value={values.bankAccountNumber} onChange={(v) => set("bankAccountNumber", v)} error={err("bankAccountNumber")} inputMode="numeric" />
              <TextField label="IBAN" value={values.bankIban} onChange={(v) => set("bankIban", v.toUpperCase())} error={err("bankIban")} placeholder="PK00XXXX0000000000000000" />
            </div>
          )}
        </div>
      </Card>

      <Card title="JazzCash">
        <div className="space-y-4">
          <Toggle label="Accept JazzCash" checked={values.jazzcashEnabled} onChange={(v) => set("jazzcashEnabled", v)} />
          {values.jazzcashEnabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="JazzCash number" type="tel" value={values.jazzcashNumber} onChange={(v) => set("jazzcashNumber", v)} error={err("jazzcashNumber")} placeholder="03001234567" />
              <TextField label="Account name" value={values.jazzcashTitle} onChange={(v) => set("jazzcashTitle", v)} error={err("jazzcashTitle")} />
            </div>
          )}
        </div>
      </Card>

      <Card title="Easypaisa">
        <div className="space-y-4">
          <Toggle label="Accept Easypaisa" checked={values.easypaisaEnabled} onChange={(v) => set("easypaisaEnabled", v)} />
          {values.easypaisaEnabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Easypaisa number" type="tel" value={values.easypaisaNumber} onChange={(v) => set("easypaisaNumber", v)} error={err("easypaisaNumber")} placeholder="03451234567" />
              <TextField label="Account name" value={values.easypaisaTitle} onChange={(v) => set("easypaisaTitle", v)} error={err("easypaisaTitle")} />
            </div>
          )}
        </div>
      </Card>

      <Card title="Reward for paying in advance" description="Advance payments mean fewer refused parcels. A small discount encourages them.">
        <NumberField
          className="max-w-xs"
          label="Discount on advance payment"
          suffix="%"
          value={values.advanceDiscountPercent}
          onChange={(v) => set("advanceDiscountPercent", v)}
          error={err("advanceDiscountPercent")}
          hint={anyAdvance ? "0 for no discount. Applies to bank transfer, JazzCash and Easypaisa." : "Switch on bank transfer, JazzCash or Easypaisa for this to apply."}
        />
      </Card>

      <SaveBar label="Save payment settings" pending={pending} state={state} />
    </form>
  );
}
