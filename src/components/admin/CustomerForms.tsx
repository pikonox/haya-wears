"use client";

import { useState } from "react";
import { saveMail, sendTestMail } from "@/lib/admin/actions/customers";
import { Payload, SaveBar, TextField, useAdminForm } from "./form";

export function MailForm({ fromEmail, hasKey, domain }: { fromEmail: string; hasKey: boolean; domain: string }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveMail, { apiKey: "", fromEmail });
  // Once saved, the key leaves the page.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) set("apiKey", "");
  }
  return (
    <form action={formAction} className="grid gap-4">
      <Payload value={values} />
      <TextField
        label="Send emails from"
        type="email"
        value={values.fromEmail}
        onChange={(v) => set("fromEmail", v.trim())}
        placeholder={`orders@${domain}`}
        autoComplete="off"
        spellCheck={false}
        error={err("fromEmail")}
        hint={`Any name before @${domain} works once the domain is verified in Resend. Clear this box and save to switch the emails off.`}
      />
      <TextField
        label="Resend API key"
        type="password"
        value={values.apiKey}
        onChange={(v) => set("apiKey", v.trim())}
        placeholder={hasKey ? "Saved. Paste a new one only to replace it." : "re_…"}
        autoComplete="off"
        spellCheck={false}
        error={err("apiKey")}
        hint="Kept on your store's server and never shown again."
      />
      <SaveBar label="Save" pending={pending} state={state} plain />
    </form>
  );
}

export function TestMailForm() {
  const { values, set, state, formAction, pending, err } = useAdminForm(sendTestMail, { to: "" });
  return (
    <form action={formAction} className="grid gap-4">
      <Payload value={values} />
      <TextField
        label="Send a test email to"
        type="email"
        value={values.to}
        onChange={(v) => set("to", v.trim())}
        placeholder="your own email address"
        autoComplete="email"
        spellCheck={false}
        error={err("to")}
      />
      <SaveBar label="Send test email" pending={pending} state={state} plain />
    </form>
  );
}
