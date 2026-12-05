"use client";

import { useActionState, useState } from "react";
import { submitReview, type ReviewState } from "@/app/(store)/product/[slug]/actions";

const initial: ReviewState = { ok: false, message: "" };

export function ReviewForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState(submitReview, initial);
  const [rating, setRating] = useState(5);
  const [open, setOpen] = useState(false);

  if (state.ok) {
    return <p className="rounded-2xl bg-blush/60 p-5">{state.message}</p>;
  }
  if (!open) {
    return (
      <button type="button" className="btn btn-line" onClick={() => setOpen(true)}>
        Write a review
      </button>
    );
  }
  return (
    <form action={action} className="max-w-xl space-y-4 rounded-2xl bg-blush/45 p-5 md:p-6">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      {/* Hidden from people; bots tend to fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <fieldset>
        <legend className="label">Your rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              aria-pressed={rating === n}
              className="grid size-10 place-items-center rounded-full hover:bg-white"
            >
              <svg viewBox="0 0 20 20" width="24" height="24" className={n <= rating ? "text-gold" : "text-line"} aria-hidden="true">
                <path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.8L10 1.5z" fill="currentColor" />
              </svg>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="review-name">
            First name
          </label>
          <input id="review-name" name="name" className="field" required maxLength={40} autoComplete="given-name" />
        </div>
        <div>
          <label className="label" htmlFor="review-city">
            City
          </label>
          <input id="review-city" name="city" className="field" maxLength={40} autoComplete="address-level2" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="review-body">
          How was the fit and fabric?
        </label>
        <textarea id="review-body" name="body" className="field min-h-28" required minLength={10} maxLength={800} />
      </div>
      {state.message ? (
        <p className="text-sm font-medium text-rose-deep" role="alert">
          {state.message}
        </p>
      ) : null}
      <button type="submit" className="btn btn-rose" disabled={pending}>
        {pending ? "Sending…" : "Send review"}
      </button>
    </form>
  );
}
