import { thumbnail } from "@/lib/cloudinary-url";
import Link from "next/link";
import type { ReactNode } from "react";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, type OrderStatus } from "@/lib/pk";

/** Presentational pieces shared by admin pages. No client code here. */

export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 print:hidden">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-block text-sm text-ink-mute hover:text-flame">
            ‹ {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-semibold leading-tight sm:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[0.95rem] text-ink-soft">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Card({
  title,
  description,
  children,
  className = "",
  actions,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-4 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold leading-snug">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-ink-soft">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

type Tone = "neutral" | "amber" | "blue" | "green" | "red" | "rose";

const TONES: Record<Tone, string> = {
  neutral: "bg-white/10 text-ink-soft",
  amber: "bg-amber-400/15 text-amber-300",
  blue: "bg-sky-400/15 text-sky-300",
  green: "bg-emerald-400/15 text-emerald-300",
  red: "bg-red-400/15 text-red-300",
  rose: "bg-rose/20 text-flame",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8rem] font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

const ORDER_TONE: Record<string, Tone> = {
  pending: "amber",
  confirmed: "blue",
  packed: "blue",
  shipped: "rose",
  delivered: "green",
  cancelled: "red",
  returned: "neutral",
};

/** Admin wording differs slightly from the customer-facing labels. */
export const ADMIN_STATUS_LABEL: Record<string, string> = {
  ...ORDER_STATUS_LABEL,
  pending: "New",
  shipped: "Shipped",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={ORDER_TONE[status] ?? "neutral"}>{ADMIN_STATUS_LABEL[status as OrderStatus] ?? status}</Badge>;
}

const PAYMENT_TONE: Record<string, Tone> = {
  unpaid: "neutral",
  awaiting_verification: "amber",
  paid: "green",
  refunded: "red",
};

export const ADMIN_PAYMENT_LABEL: Record<string, string> = {
  ...PAYMENT_STATUS_LABEL,
  unpaid: "Not paid yet",
  awaiting_verification: "Check payment",
};

export function PaymentBadge({ status }: { status: string }) {
  return <Badge tone={PAYMENT_TONE[status] ?? "neutral"}>{ADMIN_PAYMENT_LABEL[status] ?? status}</Badge>;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-card px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-ink-soft">{text}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "green", children }: { tone?: "green" | "amber" | "red"; children: ReactNode }) {
  const styles = {
    green: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
    amber: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    red: "border-red-400/30 bg-red-400/10 text-red-200",
  }[tone];
  return (
    <div role="status" className={`mb-5 rounded-xl border px-4 py-3 text-[0.95rem] print:hidden ${styles}`}>
      {children}
    </div>
  );
}

/** Thumbnail that also works for external https images. */
export function Thumb({ src, alt = "", size = 48 }: { src: string; alt?: string; size?: number }) {
  if (!src) {
    return <span aria-hidden className="block shrink-0 rounded-lg bg-blush" style={{ width: size, height: size * 1.25 }} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={thumbnail(src, size * 3)}
      alt={alt}
      width={size}
      height={size * 1.25}
      loading="lazy"
      className="shrink-0 rounded-lg bg-blush object-cover"
      style={{ width: size, height: size * 1.25 }}
    />
  );
}

export function Pagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="btn btn-line min-h-10 px-4 text-sm">
          Newer
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-ink-soft">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className="btn btn-line min-h-10 px-4 text-sm">
          Older
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** Date in Pakistan time, e.g. "4 Dec 2026, 3:15 pm". */
export function formatDateTime(ms: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ms));
}

export function formatDate(ms: number): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" }).format(
    new Date(ms),
  );
}

/** yyyy-mm-dd in Pakistan time, for <input type="date">. */
export function toDateInput(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(ms),
  );
}

export function todayDateInput(): string {
  return toDateInput(Date.now());
}
