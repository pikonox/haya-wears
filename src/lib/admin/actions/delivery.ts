"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { bookWithNovax, cancelNovaxBooking, connectNovax, disconnectNovax, getNovaxConfig, isNovaxPushUrl, saveNovaxConfig, testNovax } from "@/lib/novax";
import { storeOrigin } from "@/lib/origin";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, idSchema, readPayload, requiredText, text } from "../validate";

const keySchema = z.object({
  /** Empty connects again with the saved key. */
  apiKey: text(300).regex(/^[\x21-\x7e]*$/, "A key has no spaces. Copy it again from NovaX."),
});

/** Checks the key with NovaX and tells NovaX where to send parcel updates. */
export async function connectNovaxAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = keySchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Check the key.", fieldErrors(parsed.error));

  try {
    const apiKey = parsed.data.apiKey || (await getNovaxConfig()).apiKey;
    if (!apiKey) return fail("Check the key.", { apiKey: "Paste the API key NovaX gave you. It starts with nvx_live_" });

    const origin = await storeOrigin();
    const result = await connectNovax(apiKey, origin ? `${origin}/api/novax-status` : null);
    refresh();
    if (result.badKey) return fail("Check the key.", { apiKey: result.message });
    return result.ok ? done(result.message) : fail(result.message);
  } catch (error) {
    console.error("connectNovaxAction failed", error);
    return fail("NovaX could not be connected. Try again.");
  }
}

const pushSchema = z.object({
  pushUrl: text(600),
  /** Empty keeps the saved one. */
  signingSecret: text(300),
  /** Empty keeps the saved one. */
  accessKey: text(1200),
});

/** Saves the Order push URL and Signing secret from NovaX's page "Your own website (API)". */
export async function saveNovaxPush(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = pushSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  const d = parsed.data;
  if (!d.pushUrl) return fail("Some fields need attention.", { pushUrl: "Paste the Order push URL from NovaX." });
  if (!isNovaxPushUrl(d.pushUrl)) {
    return fail("Some fields need attention.", { pushUrl: "This is not the Order push URL from NovaX. Copy it again from NovaX, it starts with https://" });
  }
  try {
    const current = await getNovaxConfig();
    if (!d.signingSecret && !current.signingSecret) return fail("Some fields need attention.", { signingSecret: "Paste the Signing secret from NovaX too." });
    await saveNovaxConfig({
      pushUrl: d.pushUrl,
      ...(d.signingSecret ? { signingSecret: d.signingSecret } : {}),
      ...(d.accessKey ? { accessKey: d.accessKey } : {}),
    });
  } catch (error) {
    console.error("saveNovaxPush failed", error);
    return fail("The connection could not be saved. Try again.");
  }
  refresh();
  return done("Saved. NovaX is connected.");
}

export async function disconnectNovaxAction(): Promise<ActionState> {
  await requireAdmin();
  try {
    await disconnectNovax();
  } catch (error) {
    console.error("disconnectNovaxAction failed", error);
    return fail("NovaX could not be disconnected. Try again.");
  }
  refresh();
  return done("NovaX is disconnected. Orders are no longer sent to it.");
}

export async function testNovaxAction(): Promise<ActionState> {
  await requireAdmin();
  try {
    const result = await testNovax();
    refresh();
    return result.ok ? done(result.message) : fail(result.message);
  } catch (error) {
    console.error("testNovaxAction failed", error);
    return fail("The test could not be run. Try again.");
  }
}

const sendingSchema = z.object({
  autoBook: z.boolean(),
  contents: requiredText(60, "Write one or two neutral words, like Garments."),
  weightGrams: z.coerce.number({ error: "Enter a number." }).int().min(100, "Use at least 100 grams.").max(30_000, "Use 30 kg or less."),
});

export async function saveNovaxSending(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = sendingSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Some fields need attention.", fieldErrors(parsed.error));
  try {
    await saveNovaxConfig(parsed.data);
  } catch (error) {
    console.error("saveNovaxSending failed", error);
    return fail("The settings could not be saved. Try again.");
  }
  refresh();
  return done("Saved.");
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

/** The "Cancel NovaX booking" button on an order that the rider has not collected yet. */
export async function cancelOrderAtNovax(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return fail("This order could not be found.");
  try {
    const result = await cancelNovaxBooking(id.data);
    refresh();
    return result.ok ? done(result.message) : fail(result.message);
  } catch (error) {
    console.error("cancelOrderAtNovax failed", error);
    return fail("The booking could not be cancelled. Try again.");
  }
}
