import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";

/**
 * Outgoing email through Resend (resend.com). The key and the sender address
 * are saved from the admin panel (Customers), never in the code.
 */

const RESEND = (process.env.RESEND_BASE || "https://api.resend.com").replace(/\/+$/, "");
const CONFIG_ID = "mail";

export type MailConfig = {
  /** From Resend. Never sent to the browser. */
  apiKey: string;
  /** An address on a domain verified in Resend, e.g. orders@hayawears.store. */
  fromEmail: string;
};

export async function getMailConfig(): Promise<MailConfig> {
  const row = await db().settings.findOne({ _id: CONFIG_ID });
  const saved = (row?.value ?? {}) as Partial<MailConfig>;
  return { apiKey: saved.apiKey ?? "", fromEmail: saved.fromEmail ?? "" };
}

export async function saveMailConfig(patch: Partial<MailConfig>): Promise<void> {
  const set: Record<string, unknown> = { updatedAt: Date.now() };
  for (const [key, value] of Object.entries(patch)) set[`value.${key}`] = value;
  await db().settings.updateOne({ _id: CONFIG_ID }, { $set: set }, { upsert: true });
}

export function mailReady(config: MailConfig): boolean {
  return Boolean(config.apiKey && config.fromEmail);
}

/** Whether the store can email a code, for pages that are cached. Refreshed when the settings are saved. */
export async function mailIsOn(): Promise<boolean> {
  "use cache";
  cacheLife("max");
  cacheTag("settings");
  return mailReady(await getMailConfig());
}

export type MailResult = { ok: boolean; message: string };

export async function sendMail(mail: { to: string; fromName: string; subject: string; text: string; html: string }): Promise<MailResult> {
  const config = await getMailConfig();
  if (!mailReady(config)) return { ok: false, message: "Email is not set up yet." };
  // A display name may not carry the characters that end it.
  const name = mail.fromName.replace(/[<>"\r\n]/g, "").trim() || "Store";
  try {
    const response = await fetch(`${RESEND}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${name} <${config.fromEmail}>`, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (response.ok) return { ok: true, message: "Sent." };
    const text = await response.text();
    let reason = "";
    try {
      const json = JSON.parse(text) as { message?: unknown };
      if (typeof json.message === "string") reason = json.message;
    } catch {
      // Not JSON.
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: `Resend refused the email${reason ? `: ${reason}` : ""}. Check the API key, and that the sender's domain is verified in Resend.` };
    }
    return { ok: false, message: reason ? `Resend refused the email: ${reason}` : `Resend answered with code ${response.status}.` };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    if (!timeout) console.error("sendMail failed", error);
    return { ok: false, message: timeout ? "Resend did not answer in 15 seconds. Try again." : "Resend could not be reached. Try again." };
  }
}
