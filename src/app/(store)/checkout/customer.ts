"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { redeemCustomerCode, requestCustomerCode, type CustomerDetails } from "@/lib/customers";
import { getMailConfig, mailReady, sendMail } from "@/lib/mail";
import { getSettingsFresh } from "@/lib/settings";

export type CodeState = { ok: boolean; message: string; details?: CustomerDetails };

const emailSchema = z.email().max(200);

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/**
 * Emails a 6-digit code to a returning customer. The answer is the same for an
 * email we know and one we do not, and the email leaves after the answer is sent,
 * so neither the words nor the waiting time tell an outsider who has shopped here.
 */
export async function sendCustomerCode(emailInput: string): Promise<CodeState> {
  const parsed = emailSchema.safeParse(String(emailInput ?? "").trim());
  if (!parsed.success) return { ok: false, message: "Enter your email address first." };
  const email = parsed.data;

  try {
    if (!mailReady(await getMailConfig())) return { ok: false, message: "This is not available right now. Please fill in your details below." };
    const h = await headers();
    const address = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || (h.get("x-real-ip") ?? "");
    const request = await requestCustomerCode(email, address);
    if (request.status === "wait") return { ok: false, message: "We just sent a code. Wait a minute before asking for another one." };
    if (request.status === "busy") return { ok: false, message: "Too many codes were asked for. Try again in an hour, or fill in your details below." };

    const code = request.code;
    if (code) {
      after(async () => {
        const { store } = await getSettingsFresh();
        const result = await sendMail({
          to: email,
          fromName: store.name,
          subject: `${code} is your ${store.name} code`,
          text: `Your code is ${code}\n\nEnter it at checkout to fill in the details from your last order. It works for 10 minutes, once.\n\nIf you did not ask for this, ignore this email. Nobody can see your details without this code.\n\n${store.name}`,
          html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1f1a17;max-width:480px">
<p>Your code is</p>
<p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:8px 0 16px">${code}</p>
<p>Enter it at checkout to fill in the details from your last order. It works for 10 minutes, once.</p>
<p style="color:#6b635d">If you did not ask for this, ignore this email. Nobody can see your details without this code.</p>
<p>${escapeHtml(store.name)}</p>
</div>`,
        });
        if (!result.ok) console.error("Customer code email was not sent:", result.message);
      });
    }
    return { ok: true, message: "If you have ordered with this email before, a 6-digit code is on its way to it. Check your inbox, and the spam folder." };
  } catch (error) {
    console.error("sendCustomerCode failed", error);
    return { ok: false, message: "We could not send a code right now. Please fill in your details below." };
  }
}

/** Gives the saved details to someone who has the code from the customer's mailbox. */
export async function fillFromCode(emailInput: string, codeInput: string): Promise<CodeState> {
  const parsed = emailSchema.safeParse(String(emailInput ?? "").trim());
  if (!parsed.success) return { ok: false, message: "Enter your email address first." };
  try {
    const details = await redeemCustomerCode(parsed.data, String(codeInput ?? "").slice(0, 20));
    if (!details) return { ok: false, message: "That code is not right, or it has expired. Check the email, or ask for a new code." };
    return { ok: true, message: "Your details are filled in. Please check them before you order.", details };
  } catch (error) {
    console.error("fillFromCode failed", error);
    return { ok: false, message: "We could not check the code right now. Please fill in your details below." };
  }
}
