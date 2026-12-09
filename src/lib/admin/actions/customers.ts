"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getMailConfig, saveMailConfig, sendMail } from "@/lib/mail";
import { getSettingsFresh } from "@/lib/settings";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, readPayload, text } from "../validate";

const mailSchema = z.object({
  /** Empty keeps the saved one. */
  apiKey: text(300).regex(/^[\x21-\x7e]*$/, "A key has no spaces. Copy it again from Resend."),
  fromEmail: z.union([z.literal(""), z.email("That email address does not look right.")]),
});

export async function saveMail(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = mailSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;
  try {
    const current = await getMailConfig();
    // Clearing the sender address switches the emails off, and the key goes with it.
    if (!d.fromEmail) {
      await saveMailConfig({ fromEmail: "", apiKey: "" });
    } else {
      if (!d.apiKey && !current.apiKey) return fail("Some fields need attention.", { apiKey: "Paste the API key from Resend. It starts with re_" });
      await saveMailConfig({ fromEmail: d.fromEmail.toLowerCase(), ...(d.apiKey ? { apiKey: d.apiKey } : {}) });
    }
  } catch (error) {
    console.error("saveMail failed", error);
    return fail("The email settings could not be saved. Try again.");
  }
  // The checkout page shows or hides "Fill in your details with your email".
  updateTag("settings");
  refresh();
  return done(d.fromEmail ? "Saved. Send yourself a test email below." : "Saved. Email codes are switched off.");
}

const testSchema = z.object({ to: z.email("Enter the email address to send the test to.") });

export async function sendTestMail(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = testSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Check the address.", fieldErrors(parsed.error));
  try {
    const { store } = await getSettingsFresh();
    const result = await sendMail({
      to: parsed.data.to,
      fromName: store.name,
      subject: `Test email from ${store.name}`,
      text: `This is a test. Your store can send emails, so returning customers can get their code.\n\n${store.name}`,
      html: `<p style="font-family:Arial,Helvetica,sans-serif;font-size:16px">This is a test. Your store can send emails, so returning customers can get their code.</p>`,
    });
    return result.ok ? done(`Sent to ${parsed.data.to}. Check the inbox, and the spam folder.`) : fail(result.message);
  } catch (error) {
    console.error("sendTestMail failed", error);
    return fail("The test email could not be sent. Try again.");
  }
}
