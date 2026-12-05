"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Print slip" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-rose min-h-10 px-4 text-sm">
      <Printer size={16} aria-hidden /> {label}
    </button>
  );
}
