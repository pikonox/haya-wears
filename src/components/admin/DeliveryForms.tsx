"use client";

import { Check, Copy } from "lucide-react";
import { useActionState, useState } from "react";
import {
  cancelOrderAtNovax,
  connectNovaxAction,
  disconnectNovaxAction,
  saveNovaxPush,
  saveNovaxSending,
  sendOrderToNovax,
  testNovaxAction,
} from "@/lib/admin/actions/delivery";
import { IDLE, type ActionState, type FormAction } from "@/lib/admin/types";
import { NumberField, Payload, SaveBar, TextField, Toggle, useAdminForm } from "./form";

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

function Result({ state, pending }: { state: ActionState; pending: boolean }) {
  const text = pending ? "" : state.message;
  return (
    <p aria-live="polite" className={text ? `rounded-xl px-3 py-2 text-[0.95rem] ${state.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}` : "sr-only"}>
      {text}
    </p>
  );
}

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
          <button type="button" onClick={() => setShown((v) => !v)} aria-pressed={shown} className="btn btn-line min-h-11 px-4 text-sm">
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

type PushValues = { pushUrl: string; signingSecret: string; accessKey: string };

/** The connection through NovaX's page "Your own website (API)": two values go to NovaX, two come back. */
export function NovaxPushForm({
  statusUrl,
  statusKey,
  pushUrl,
  hasSecret,
  hasAccessKey,
}: {
  /** Null while the admin is opened on a computer address NovaX cannot reach. */
  statusUrl: string | null;
  statusKey: string;
  pushUrl: string;
  hasSecret: boolean;
  hasAccessKey: boolean;
}) {
  const { values, set, state, formAction, pending, err } = useAdminForm<PushValues>(saveNovaxPush, { pushUrl, signingSecret: "", accessKey: "" });
  return (
    <form action={formAction} className="space-y-6">
      <Payload value={values} />
      <div>
        <h3 className="mb-1 font-semibold">1. Copy these two into NovaX</h3>
        <p className="mb-4 text-[0.95rem] text-ink-soft">
          In NovaX, open <b className="font-semibold text-ink">Your own website (API)</b>, paste both, and press{" "}
          <b className="font-semibold text-ink">Save connection</b>. Without the API key your store refuses NovaX&rsquo;s parcel updates.
        </p>
        {statusUrl ? (
          <div className="space-y-4">
            <CopyRow label="Status update URL" value={statusUrl} />
            <CopyRow label="API key" value={statusKey} secret hint="NovaX sends this key with every update, so nobody else can change your orders." />
          </div>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[0.95rem] text-amber-900">
            You have opened the admin panel on your own computer. NovaX can only reach your live website. Open this page on your live site (an address that
            starts with https://) and the two values will appear here.
          </p>
        )}
      </div>
      <div>
        <h3 className="mb-1 font-semibold">2. Paste what NovaX shows you</h3>
        <p className="mb-4 text-[0.95rem] text-ink-soft">NovaX shows these under &ldquo;Give these to your developer&rdquo;.</p>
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
      </div>
      <SaveBar label="Save connection" pending={pending} state={state} plain />
    </form>
  );
}

/** The box where the API key from NovaX is pasted. The saved key is never shown again. */
export function NovaxConnectForm({ connected }: { connected: boolean }) {
  const { values, set, state, formAction, pending, err } = useAdminForm<{ apiKey: string }>(connectNovaxAction, { apiKey: "" });
  return (
    <form action={formAction} className="space-y-4">
      <Payload value={values} />
      {!connected && (
        <ol className="space-y-2 text-[0.95rem] text-ink-soft">
          <Step number={1}>
            Ask NovaX on WhatsApp 0312 3922558 for your <b className="font-semibold text-ink">Merchant API key</b>. It starts with{" "}
            <span className="font-mono text-sm">nvx_live_</span>.
          </Step>
          <Step number={2}>
            Paste it below and press <b className="font-semibold text-ink">Connect NovaX</b>. Your store does the rest.
          </Step>
        </ol>
      )}
      <TextField
        label={connected ? "New API key" : "API key from NovaX"}
        type="password"
        value={values.apiKey}
        onChange={(v) => set("apiKey", v.trim())}
        placeholder={connected ? "Leave empty to connect again with the saved key" : "nvx_live_…"}
        autoComplete="off"
        spellCheck={false}
        error={err("apiKey")}
        hint="Keep this key private, like a password. It is stored on your store's server and never shown again."
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-rose">
          {pending ? "Connecting…" : connected ? "Connect again" : "Connect NovaX"}
        </button>
      </div>
      <Result state={state} pending={pending} />
    </form>
  );
}

/** One button that runs an action and shows what came of it. */
function OneClick({
  action,
  label,
  pendingLabel,
  className,
  confirmText,
}: {
  action: FormAction;
  label: string;
  pendingLabel: string;
  className: string;
  confirmText?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, IDLE);
  return (
    <form action={formAction} className="space-y-3">
      <button
        type="submit"
        disabled={pending}
        className={className}
        onClick={(e) => {
          if (confirmText && !window.confirm(confirmText)) e.preventDefault();
        }}
      >
        {pending ? pendingLabel : label}
      </button>
      <Result state={state} pending={pending} />
    </form>
  );
}

export function NovaxTestButton() {
  return <OneClick action={testNovaxAction} label="Test the connection" pendingLabel="Testing… this takes a few seconds" className="btn btn-ink" />;
}

export function NovaxDisconnectButton() {
  return (
    <OneClick
      action={disconnectNovaxAction}
      label="Disconnect NovaX"
      pendingLabel="Disconnecting…"
      className="btn btn-line min-h-10 px-4 text-sm"
      confirmText="Disconnect NovaX? Orders will no longer be sent to it, and parcel updates will stop."
    />
  );
}

type SendingValues = { autoBook: boolean; contents: string; weightGrams: string };

export function NovaxSendingForm({ initial }: { initial: { autoBook: boolean; contents: string; weightGrams: number } }) {
  const { values, set, state, formAction, pending, err } = useAdminForm<SendingValues>(saveNovaxSending, {
    autoBook: initial.autoBook,
    contents: initial.contents,
    weightGrams: String(initial.weightGrams),
  });
  return (
    <form action={formAction} className="grid gap-5">
      <Payload value={values} />
      <Toggle
        label="Send an order to NovaX when I mark it confirmed"
        hint="Switched off, you press Send to NovaX on each order yourself."
        checked={values.autoBook}
        onChange={(v) => set("autoBook", v)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="What the label says is inside"
          value={values.contents}
          onChange={(v) => set("contents", v)}
          error={err("contents")}
          hint="Printed on the courier label with the number of pieces. Product names are never sent."
        />
        <NumberField
          label="Usual parcel weight"
          value={values.weightGrams}
          onChange={(v) => set("weightGrams", v)}
          suffix="g"
          error={err("weightGrams")}
          hint="NovaX charges Rs 85 for each kg over the first."
        />
      </div>
      <SaveBar label="Save" pending={pending} state={state} plain />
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

/** Cancels the booking at NovaX while the rider has not collected the parcel. */
export function CancelNovaxButton({ orderId }: { orderId: number }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(cancelOrderAtNovax, IDLE);
  const problem = pending || state.ok ? "" : state.message;
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <p aria-live="polite" className={problem ? "rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900" : "sr-only"}>
        {problem}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="btn btn-line min-h-10 w-full px-4 text-sm"
        onClick={(e) => {
          if (!window.confirm("Cancel this booking at NovaX? No rider will come for the parcel.")) e.preventDefault();
        }}
      >
        {pending ? "Cancelling…" : "Cancel the NovaX booking"}
      </button>
    </form>
  );
}
