import "server-only";
import { z } from "zod";
import type { ActionState } from "./types";

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function fail(message: string, errors?: Record<string, string>): ActionState {
  return { ok: false, message, errors, at: Date.now() };
}

export function done(message: string): ActionState {
  return { ok: true, message, at: Date.now() };
}

/** Admin forms submit their whole state as JSON in a hidden "payload" input. */
export function readPayload(formData: FormData): unknown {
  const raw = formData.get("payload");
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
export const requiredText = (max: number, message = "This is required.") => text(max).min(1, message);

/** Whole rupees from a text input. */
export const rupees = z.coerce
  .number({ error: "Enter a number." })
  .int("Use whole rupees.")
  .min(0, "Cannot be negative.")
  .max(100_000_000, "That amount is too large.");

/** Empty input means "not set". */
export const optionalInt = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.number({ error: "Enter a number." }).int("Use a whole number.").min(0, "Cannot be negative.").nullable(),
);

/** A Cloudinary (or other https) image URL, a bundled demo picture, or empty. */
export const imageUrl = z
  .string()
  .trim()
  .max(500)
  .regex(/^$|^\/demo\/[a-zA-Z0-9._-]+$|^https:\/\/[^\s"'<>]+$/, "Upload the image again.");

export const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #c8245c.");

export const internalOrHttpsLink = z
  .string()
  .trim()
  .max(300)
  .regex(/^$|^\/[^\s]*$|^https:\/\/[^\s"'<>]+$/, "Use a link that starts with / or https://");

export const idSchema = z.coerce.number().int().positive();
