"use client";

import { saveCoupon } from "@/lib/admin/actions/catalog";
import { formatPKR } from "@/lib/pk";
import { NumberField, Payload, SaveBar, SelectField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export type CouponValues = {
  id: number | null;
  code: string;
  type: "percent" | "fixed";
  value: string;
  minSubtotal: string;
  maxUses: string;
  expiresOn: string;
  isActive: boolean;
};

export function CouponForm({ initial, usedCount }: { initial: CouponValues; usedCount: number }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveCoupon, initial);
  const amount = Number(values.value) || 0;
  const min = Number(values.minSubtotal) || 0;
  const summary =
    amount > 0
      ? `${values.code || "This code"} takes ${values.type === "percent" ? `${amount}%` : formatPKR(amount)} off${min > 0 ? ` orders of ${formatPKR(min)} or more` : " any order"}.`
      : "";

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />
      <Card title="Coupon">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Code"
            value={values.code}
            onChange={(v) => set("code", v.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
            error={err("code")}
            hint="What the customer types at checkout."
            autoCapitalize="characters"
            required
          />
          <SelectField
            label="Discount type"
            value={values.type}
            onChange={(v) => set("type", v === "fixed" ? "fixed" : "percent")}
            options={[
              { value: "percent", label: "Percentage off" },
              { value: "fixed", label: "Fixed amount off" },
            ]}
            error={err("type")}
          />
          <NumberField
            label="Discount"
            value={values.value}
            onChange={(v) => set("value", v)}
            prefix={values.type === "fixed" ? "Rs." : undefined}
            suffix={values.type === "percent" ? "%" : undefined}
            error={err("value")}
            required
          />
          <NumberField label="Minimum order" prefix="Rs." value={values.minSubtotal} onChange={(v) => set("minSubtotal", v)} error={err("minSubtotal")} hint="0 means no minimum." />
          <NumberField
            label="Total uses allowed"
            value={values.maxUses}
            onChange={(v) => set("maxUses", v)}
            error={err("maxUses")}
            hint={`Leave empty for unlimited. Used ${usedCount} ${usedCount === 1 ? "time" : "times"} so far.`}
          />
          <TextField label="Last valid day" type="date" value={values.expiresOn} onChange={(v) => set("expiresOn", v)} error={err("expiresOn")} hint="Leave empty for no expiry." />
          <Toggle className="sm:col-span-2" label="Coupon is active" hint="Switch off to stop the code working without deleting it." checked={values.isActive} onChange={(v) => set("isActive", v)} />
        </div>
        {summary && <p className="mt-4 rounded-xl bg-milk px-4 py-3 text-ink-soft">{summary}</p>}
      </Card>
      <SaveBar label={values.id ? "Save coupon" : "Create coupon"} pending={pending} state={state} />
    </form>
  );
}
