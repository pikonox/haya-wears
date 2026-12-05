"use server";

import { z } from "zod";
import { db, nextId, withId } from "@/db";

export type ReviewState = { ok: boolean; message: string };

const ReviewInput = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  name: z.string().trim().min(2, "Add your first name.").max(40),
  city: z.string().trim().max(40).default(""),
  body: z.string().trim().min(10, "Tell us a little more, at least 10 characters.").max(800),
});

/** Reviews are saved unapproved and appear on the site once an admin approves them. */
export async function submitReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  if (formData.get("website")) return { ok: true, message: "Thank you. Your review will appear once it is approved." };

  const parsed = ReviewInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  }
  const input = parsed.data;

  const c = db();
  const product = await c.products.countDocuments({ _id: input.productId, isActive: true }, { limit: 1 });
  if (!product) return { ok: false, message: "This product is no longer available." };

  await c.reviews.insertOne(
    withId({
      id: await nextId("reviews"),
      productId: input.productId,
      name: input.name,
      city: input.city,
      rating: input.rating,
      body: input.body,
      isApproved: false,
      createdAt: Date.now(),
    }),
  );
  return { ok: true, message: "Thank you. Your review will appear once it is approved." };
}
