"use client";

import { updateOrder } from "@/lib/admin/actions/orders";
import { COURIERS, ORDER_STATUSES, type OrderStatus } from "@/lib/pk";
import { Payload, SaveBar, SelectField, TextAreaField, TextField, useAdminForm } from "./form";
import { ADMIN_PAYMENT_LABEL, ADMIN_STATUS_LABEL } from "./ui";

export type OrderUpdateValues = {
  id: number;
  status: OrderStatus;
  paymentStatus: string;
  courier: string;
  trackingNumber: string;
  adminNotes: string;
};

const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  pending: { to: "confirmed", label: "Mark as confirmed" },
  confirmed: { to: "packed", label: "Mark as packed" },
  packed: { to: "shipped", label: "Mark as shipped" },
  shipped: { to: "delivered", label: "Mark as delivered" },
};

export function OrderUpdateForm({ initial }: { initial: OrderUpdateValues }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(updateOrder, initial);
  const step = NEXT_STEP[initial.status];
  const releasing = ["cancelled", "returned"].includes(values.status) && !["cancelled", "returned"].includes(initial.status);
  const reclaiming = !["cancelled", "returned"].includes(values.status) && ["cancelled", "returned"].includes(initial.status);

  return (
    <form action={formAction} className="space-y-4">
      <Payload value={values} />

      {step && values.status === initial.status && (
        <button type="button" onClick={() => set("status", step.to)} className="btn btn-line w-full">
          {step.label}
        </button>
      )}

      <SelectField
        label="Order status"
        value={values.status}
        onChange={(v) => set("status", v as OrderStatus)}
        options={ORDER_STATUSES.map((s) => ({ value: s, label: ADMIN_STATUS_LABEL[s] }))}
        error={err("status")}
        hint={
          releasing
            ? "Saving will put these items back into stock."
            : reclaiming
              ? "Saving will take these items out of stock again."
              : undefined
        }
      />
      <SelectField
        label="Payment"
        value={values.paymentStatus}
        onChange={(v) => set("paymentStatus", v)}
        options={["unpaid", "awaiting_verification", "paid", "refunded"].map((s) => ({ value: s, label: ADMIN_PAYMENT_LABEL[s] }))}
        error={err("paymentStatus")}
      />
      <TextField
        label="Courier"
        value={values.courier}
        onChange={(v) => set("courier", v)}
        list="courier-options"
        placeholder="Pick or type a courier"
        error={err("courier")}
      />
      <datalist id="courier-options">
        {COURIERS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <TextField
        label="Tracking number"
        value={values.trackingNumber}
        onChange={(v) => set("trackingNumber", v)}
        error={err("trackingNumber")}
        hint="Shown to the customer on the Track order page."
      />
      <TextAreaField
        label="Private notes"
        value={values.adminNotes}
        onChange={(v) => set("adminNotes", v)}
        rows={3}
        error={err("adminNotes")}
        hint="Only visible here."
      />
      <SaveBar plain label="Save order" pending={pending} state={state} />
    </form>
  );
}
