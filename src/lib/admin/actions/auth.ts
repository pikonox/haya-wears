"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  clearLoginFailures,
  createSession,
  destroySession,
  hashPassword,
  loginAllowed,
  recordLoginFailure,
  requireAdmin,
  verifyPassword,
} from "@/lib/auth";
import type { ActionState } from "../types";
import { done, fail, fieldErrors, readPayload } from "../validate";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(200),
  password: z.string().min(1).max(200),
});

const WRONG = "Email or password is incorrect.";

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fail(WRONG);
  const { email, password } = parsed.data;

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  const keys = [`ip:${ip}`, `email:${email}`];
  if (!keys.every(loginAllowed)) return fail("Too many attempts. Wait 15 minutes and try again.");

  const admin = await db().admins.findOne({ email });
  // Hash even when the account is unknown so response time does not reveal which emails exist.
  const valid = admin ? await verifyPassword(password, admin.passwordHash) : (await hashPassword(password), false);
  if (!admin || !valid) {
    keys.forEach(recordLoginFailure);
    return fail(WRONG);
  }

  keys.forEach(clearLoginFailures);
  await createSession({ id: admin.id, email: admin.email, name: admin.name });
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/admin/login");
}

const passwordSchema = z.object({
  current: z.string().min(1, "Enter your current password.").max(200),
  next: z.string().min(10, "Use at least 10 characters.").max(200),
  confirm: z.string().max(200),
});

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireAdmin();
  const parsed = passwordSchema.safeParse(readPayload(formData));
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const { current, next, confirm } = parsed.data;
  if (next !== confirm) return fail("Check the highlighted fields.", { confirm: "The two new passwords do not match." });

  const admin = await db().admins.findOne({ _id: session.id });
  if (!admin || !(await verifyPassword(current, admin.passwordHash))) {
    return fail("Check the highlighted fields.", { current: "That is not your current password." });
  }
  await db().admins.updateOne({ _id: admin.id }, { $set: { passwordHash: await hashPassword(next) } });
  return done("Password changed.");
}
