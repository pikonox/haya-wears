"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * Two-step button for actions that cannot be undone. The first press asks,
 * the second runs the server action.
 */
export function ConfirmButton({
  action,
  label,
  question,
  confirmLabel,
  pendingLabel = "Working…",
  className = "btn btn-line min-h-10 px-4 text-sm text-red-300",
}: {
  action: () => Promise<void>;
  label: string;
  question: string;
  confirmLabel: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className={className}>
        {label}
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2">
      <span className="text-sm text-red-200">{question}</span>
      <Confirm label={confirmLabel} pendingLabel={pendingLabel} />
      <button type="button" onClick={() => setArmed(false)} className="btn btn-line min-h-9 px-3 text-sm">
        Keep it
      </button>
    </form>
  );
}

function Confirm({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} autoFocus className="btn min-h-9 bg-red-700 px-3 text-sm text-white hover:bg-red-800">
      {pending ? pendingLabel : label}
    </button>
  );
}
