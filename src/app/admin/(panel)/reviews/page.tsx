import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { ActionButton } from "@/components/admin/form";
import { Badge, EmptyState, PageHeader, formatDate } from "@/components/admin/ui";
import { deleteReview, setReviewApproved } from "@/lib/admin/actions/catalog";
import { listReviews } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Reviews" };
export const instant = false;

export default async function ReviewsPage() {
  await requireAdmin();
  const reviews = await listReviews();
  const pending = reviews.filter((r) => !r.isApproved).length;

  return (
    <>
      <PageHeader
        title="Reviews"
        description={
          pending > 0
            ? `${pending} ${pending === 1 ? "review is" : "reviews are"} waiting. Only approved reviews show in the store.`
            : "Only approved reviews show in the store. New ones wait here until you approve them."
        }
      />

      {reviews.length === 0 ? (
        <EmptyState title="No reviews yet" text="Reviews that customers write on product pages will wait here for your approval." />
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className={`rounded-2xl border bg-card p-4 sm:p-5 ${r.isApproved ? "border-line" : "border-amber-400/50"}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-gold" role="img" aria-label={`${r.rating} out of 5 stars`}>
                  {"★".repeat(r.rating)}
                  <span className="text-line">{"★".repeat(5 - r.rating)}</span>
                </span>
                <span className="font-medium">{r.name}</span>
                {r.city && <span className="text-sm text-ink-mute">{r.city}</span>}
                <span className="text-sm text-ink-mute">{formatDate(r.createdAt)}</span>
                {r.isApproved ? <Badge tone="green">Showing in store</Badge> : <Badge tone="amber">Waiting for approval</Badge>}
              </div>
              <p className="mt-2 whitespace-pre-line break-words">{r.body}</p>
              <p className="mt-2 text-sm text-ink-soft">
                On{" "}
                {r.productName ? (
                  <Link href={`/admin/products/${r.productId}`} className="font-medium text-flame hover:underline">
                    {r.productName}
                  </Link>
                ) : (
                  "a deleted product"
                )}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <form action={setReviewApproved.bind(null, r.id, !r.isApproved)}>
                  {r.isApproved ? (
                    <ActionButton pendingLabel="Hiding…">Hide from store</ActionButton>
                  ) : (
                    <ActionButton pendingLabel="Approving…" className="btn btn-rose min-h-10 px-4 text-sm">
                      Approve review
                    </ActionButton>
                  )}
                </form>
                <ConfirmButton
                  action={deleteReview.bind(null, r.id)}
                  label="Delete"
                  question="Delete this review for good?"
                  confirmLabel="Yes, delete review"
                  pendingLabel="Deleting…"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
