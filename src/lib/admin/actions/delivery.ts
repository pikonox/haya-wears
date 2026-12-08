"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { bookWithNovax, getNovaxConfig, isNovaxPushUrl, saveNovaxConfig } from "@/lib/novax";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, idSchema, readPayload, requiredText, text } from "../validate";

const novaxSchema = z.object({
  pushUrl: text(600),
  /** Empty keeps the saved one. */
  signingSecret: text(300),
  /** Empty keeps the saved one. */
  accessKey: text(1200),
  autoBook: z.boolean(),
  contents: requiredText(60, "Write one or two neutral words, like Garments."),
  weightGrams: z.coerce.number({ error: "Enter a number." }).int().min(100, "Use at least 100 grams.").max(30_000, "Use 30 kg or less."),
});

export async function saveNovax(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = novaxSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;

  if (d.pushUrl && !isNovaxPushUrl(d.pushUrl)) {
    return fail("Some fields need attention.", { pushUrl: "This is not the Order push URL from NovaX. Copy it again from NovaX, it starts with https://" });
  }

  try {
    const current = await getNovaxConfig();
    if (d.pushUrl && !d.signingSecret && !current.signingSecret) {
      return fail("Some fields need attention.", { signingSecret: "Paste the Signing secret from NovaX too." });
    }
    await saveNovaxConfig({
      pushUrl: d.pushUrl,
      autoBook: d.autoBook,
      contents: d.contents,
      weightGrams: d.weightGrams,
      ...(d.signingSecret ? { signingSecret: d.signingSecret } : {}),
      ...(d.accessKey ? { accessKey: d.accessKey } : {}),
      // Removing the address disconnects the store, so the old secrets go with it.
      ...(d.pushUrl ? {} : { signingSecret: "", accessKey: "" }),
    });
  } catch (error) {
    console.error("saveNovax failed", error);
    return fail("The connection could not be saved. Try again.");
  }

  refresh();
  return done(d.pushUrl ? "Saved. NovaX is connected." : "Saved. NovaX is not connected.");
}

/** The "Send to NovaX" button on an order. */
export async function sendOrderToNovax(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return fail("This order could not be found.");
  try {
    const result = await bookWithNovax(id.data);
    refresh();
    return result.ok ? done(result.message) : fail(result.message);
  } catch (error) {
    console.error("sendOrderToNovax failed", error);
    return fail("The order could not be sent. Try again.");
  }
}
