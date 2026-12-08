"use client";

import { Check, Copy } from "lucide-react";
import { useActionState, useState } from "react";
import { saveNovax, sendOrderToNovax } from "@/lib/admin/actions/delivery";
import { IDLE, type ActionState } from "@/lib/admin/types";
import { NumberField, Payload, SaveBar, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

/** A value the admin copies into NovaX, with a Copy button. */
function CopyRow({ label, value, hint, secret = false }: { label: string; value: string; hint?: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(!secret);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: show the value so it can be selected and copied by hand.
      setShown(true);
    }
  };
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-2">
        <input
          readOnly
          aria-label={label}
          type={shown ? "text" : "password"}
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="field min-w-0 flex-1 font-mono text-sm"
        />
        {secret && (
          <button type="button" onClick={() => setShown((s) => !s)} aria-pressed={shown} className="btn btn-line min-h-11 px-4 text-sm">
            {shown ? "Hide" : "Show"}
          </button>
        )}
        <button type="button" onClick={copy} className="btn btn-ink min-h-11 gap-2 px-4 text-sm">
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      {hint && <p className="mt-1 text-sm text-ink-mute">{hint}</p>}
    </div>
  );
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-milk">
        {number}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

type NovaxValues = {
  pushUrl: string;
  signingSecret: string;
  accessKey: string;
  autoBook: boolean;
  contents: string;
  weightGrams: string;
};

export function NovaxForm({
  statusUrl,
  statusKey,
  initial,
  hasSecret,
  hasAccessKey,
}: {
  /** Null while the admin is opened on a computer address NovaX cannot reach. */
  statusUrl: string | null;
  statusKey: string;
  initial: { pushUrl: string; autoBook: boolean; contents: string; weightGrams: number };
  hasSecret: boolean;
  hasAccessKey: boolean;
}) {
  const { values, set, state, formAction, pending, err } = useAdminForm<NovaxValues>(saveNovax, {
    pushUrl: initial.pushUrl,
    signingSecret: "",
    accessKey: "",
    autoBook: initial.autoBook,
    contents: initial.contents,
    weightGrams: String(initial.weightGrams),
  });

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      <Card title="Step 1. Give NovaX your store's address" description="NovaX uses it to tell your store where each parcel is.">
        <ol className="mb-5 space-y-2 text-[0.95rem] text-ink-soft">
          <Step number={1}>
            In NovaX, open <b className="font-semibold text-ink">Your own website (API)</b>.
          </Step>
          <Step number={2}>Copy the two values below into the two boxes there.</Step>
          <Step number={3}>
            Press <b className="font-semibold text-ink">Save connection</b>. NovaX then shows an Order push URL and a Signing secret.
          </Step>
        </ol>
        {statusUrl ? (
          <div className="space-y-4">
            <CopyRow label="Status update URL" value={statusUrl} />
            <CopyRow label="API key" value={statusKey} secret hint="NovaX sends this key with every update, so nobody else can change your orders." />
          </div>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[0.95rem] text-amber-900">
            You have opened the admin panel on your own computer. NovaX can only reach your live website. Open this page on your live site
            (an address that starts with https://) and the two values will appear here.
          </p>
        )}
      </Card>

      <Card title="Step 2. Paste what NovaX gave you" description="NovaX shows these after you press Save connection.">
        <div className="grid gap-4">
          <TextField
            label="Order push URL"
            type="url"
            value={values.pushUrl}
            onChange={(v) => set("pushUrl", v.trim())}
            placeholder="https://…"
            autoComplete="off"
            spellCheck={false}
            error={err("pushUrl")}
            hint="Clear this box and save to disconnect NovaX."
          />
          <TextField
            label="Signing secret"
            type="password"
            value={values.signingSecret}
            onChange={(v) => set("signingSecret", v.trim())}
            placeholder={hasSecret ? "Saved. Paste a new one only to replace it." : ""}
            autoComplete="off"
            spellCheck={false}
            error={err("signingSecret")}
          />
          <details className="rounded-xl border border-line px-4 py-3">
            <summary className="cursor-pointer font-medium">NovaX also gave you an access key?</summary>
            <div className="mt-3">
              <TextField
                label="Access key (optional)"
                type="password"
                value={values.accessKey}
                onChange={(v) => set("accessKey", v.trim())}
                placeholder={hasAccessKey ? "Saved. Paste a new one only to replace it." : ""}
                autoComplete="off"
                spellCheck={false}
                error={err("accessKey")}
                hint="Leave empty unless NovaX support gives you one. It is sent with every order."
              />
            </div>
          </details>
        </div>
      </Card>

      <Card title="How orders are sent">
        <div className="grid gap-5">
          <Toggle
            label="Send an order to NovaX when I mark it confirmed"
            hint="Switched off, you press Send to NovaX on each order yourself."
            checked={values.autoBook}
            onChange={(v) => set("autoBook", v)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="What NovaX is told is inside"
              value={values.contents}
              onChange={(v) => set("contents", v)}
              error={err("contents")}
              hint="Printed on the courier label. Product names are never sent."
            />
            <NumberField
              label="Usual parcel weight"
              value={values.weightGrams}
              onChange={(v) => set("weightGrams", v)}
              suffix="g"
              error={err("weightGrams")}
              hint="NovaX corrects the charge after weighing the parcel."
            />
          </div>
        </div>
      </Card>

      <SaveBar label="Save connection" pending={pending} state={state} />
    </form>
  );
}

/** The button on an order that sends it to NovaX, with the reason the last try failed. */
export function SendToNovaxButton({ orderId, label, failure = "" }: { orderId: number; label: string; failure?: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(sendOrderToNovax, IDLE);
  const problem = pending ? "" : state.message && !state.ok ? state.message : failure;
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <p aria-live="polite" className={problem ? "rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900" : "sr-only"}>
        {problem}
      </p>
      <button type="submit" disabled={pending} className="btn btn-rose w-full">
        {pending ? "Sending…" : label}
      </button>
    </form>
  );
}
