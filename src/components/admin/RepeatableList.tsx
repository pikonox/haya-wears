"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

/** Editor for an array of rows: add, remove, reorder. */
export function RepeatableList<T>({
  items,
  onChange,
  blank,
  render,
  addLabel,
  itemLabel,
  max = 50,
  emptyText,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  blank: () => T;
  render: (item: T, update: (patch: Partial<T> | T) => void, index: number) => ReactNode;
  addLabel: string;
  /** Used for accessible button names, e.g. "question". */
  itemLabel: string;
  max?: number;
  emptyText?: string;
}) {
  function update(index: number, patch: Partial<T> | T) {
    onChange(
      items.map((item, i) => {
        if (i !== index) return item;
        return typeof item === "object" && item !== null ? { ...item, ...(patch as Partial<T>) } : (patch as T);
      }),
    );
  }

  function move(index: number, by: number) {
    const target = index + by;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div>
      {items.length === 0 && emptyText && <p className="mb-3 text-ink-mute">{emptyText}</p>}
      <ol className="space-y-3">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 rounded-xl border border-line bg-milk/60 p-3 sm:gap-3 sm:p-4">
            <div className="min-w-0 flex-1">{render(item, (patch) => update(i, patch), i)}</div>
            <div className="flex shrink-0 flex-col gap-1">
              <RowButton label={`Move ${itemLabel} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={16} />
              </RowButton>
              <RowButton label={`Move ${itemLabel} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown size={16} />
              </RowButton>
              <RowButton label={`Remove ${itemLabel} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} danger>
                <Trash2 size={16} />
              </RowButton>
            </div>
          </li>
        ))}
      </ol>
      {items.length < max && (
        <button type="button" onClick={() => onChange([...items, blank()])} className="btn btn-line mt-3 min-h-10 px-4 text-sm">
          <Plus size={16} aria-hidden /> {addLabel}
        </button>
      )}
    </div>
  );
}

function RowButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-lg border border-line bg-card text-ink-soft disabled:opacity-35 ${danger ? "hover:border-red-400 hover:text-red-700" : "hover:border-rose hover:text-flame"}`}
    >
      {children}
    </button>
  );
}
