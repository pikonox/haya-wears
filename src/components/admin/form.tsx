"use client";

import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { IDLE, type ActionState, type FormAction } from "@/lib/admin/types";

/**
 * Admin forms keep their values in React state and submit them as one JSON
 * "payload" field. That way nothing is lost when the server sends back errors.
 */
export function useAdminForm<T>(action: FormAction, initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, IDLE);
  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  const err = (key: string): string | undefined => state.errors?.[key];
  return { values, setValues, set, state, formAction, pending, err };
}

export function Payload({ value }: { value: unknown }) {
  return <input type="hidden" name="payload" value={JSON.stringify(value)} />;
}

function FieldWrap({
  id,
  label,
  hint,
  error,
  children,
  className = "",
  aside,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
  aside?: ReactNode;
}) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="label">
          {label}
        </label>
        {aside && <span className="text-xs text-ink-mute">{aside}</span>}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-mute">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type BaseProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  /** Shows "12 / 60" beside the label. */
  countMax?: number;
};

export function TextField({
  label,
  hint,
  error,
  className,
  countMax,
  value,
  onChange,
  type = "text",
  ...rest
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "url" | "password" | "date" | "search";
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "className">) {
  const id = useId();
  return (
    <FieldWrap
      id={id}
      label={label}
      hint={hint}
      error={error}
      className={className}
      aside={countMax ? <Count length={value.length} max={countMax} /> : undefined}
    >
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`field ${error ? "border-red-400" : ""}`}
        {...rest}
      />
    </FieldWrap>
  );
}

/** Numbers stay as text while typing so an empty box is possible. */
export function NumberField({
  label,
  hint,
  error,
  className,
  value,
  onChange,
  prefix,
  suffix,
  ...rest
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "className" | "prefix">) {
  const id = useId();
  return (
    <FieldWrap id={id} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute">{prefix}</span>}
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`field ${prefix ? "pl-11" : ""} ${suffix ? "pr-12" : ""} ${error ? "border-red-400" : ""}`}
          {...rest}
        />
        {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-mute">{suffix}</span>}
      </div>
    </FieldWrap>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  countMax,
  value,
  onChange,
  rows = 4,
  mono,
  ...rest
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  mono?: boolean;
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "className" | "rows">) {
  const id = useId();
  return (
    <FieldWrap
      id={id}
      label={label}
      hint={hint}
      error={error}
      className={className}
      aside={countMax ? <Count length={value.length} max={countMax} /> : undefined}
    >
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`field resize-y leading-relaxed ${mono ? "font-mono text-[0.9rem]" : ""} ${error ? "border-red-400" : ""}`}
        {...rest}
      />
    </FieldWrap>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  value,
  onChange,
  options,
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  const ref = useRef<HTMLSelectElement>(null);
  // After a form action React resets the form, and the browser then shows the
  // first option although the chosen value has not changed. Put it back.
  useEffect(() => {
    const el = ref.current;
    const form = el?.form;
    if (!el || !form) return;
    const restore = () => setTimeout(() => (el.value = value), 0);
    form.addEventListener("reset", restore);
    return () => form.removeEventListener("reset", restore);
  }, [value]);
  return (
    <FieldWrap id={id} label={label} hint={hint} error={error} className={className}>
      <select
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={`field ${error ? "border-red-400" : ""}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldWrap>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
  className = "",
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-rose" : "bg-zinc-300"}`}
      >
        <span
          aria-hidden
          className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-[#fff] shadow-sm transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer select-none leading-snug">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-sm text-ink-mute">{hint}</span>}
      </label>
    </div>
  );
}

function Count({ length, max }: { length: number; max: number }) {
  return (
    <span className={length > max ? "font-medium text-red-700" : undefined}>
      {length} / {max}
    </span>
  );
}

/** Sticky save bar: the submit button plus the result of the last save. */
export function SaveBar({
  label,
  pending,
  state,
  children,
  plain = false,
}: {
  label: string;
  pending: boolean;
  state: ActionState;
  children?: ReactNode;
  /** Inside a card: a simple button row instead of the sticky page-wide bar. */
  plain?: boolean;
}) {
  return (
    <div
      className={
        plain
          ? "flex flex-wrap items-center gap-x-4 gap-y-2 pt-1"
          : "sticky bottom-0 z-10 -mx-4 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-card/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:bottom-3 lg:mx-0 lg:rounded-2xl lg:border lg:shadow-sm print:hidden"
      }
    >
      <button type="submit" disabled={pending} className="btn btn-rose">
        {pending ? "Saving…" : label}
      </button>
      {children}
      <p aria-live="polite" className={`min-w-0 flex-1 text-[0.95rem] ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
        {!pending && state.message}
      </p>
    </div>
  );
}

/** Submit button for small one-click forms (approve, log out…). */
export function ActionButton({
  children,
  pendingLabel,
  className = "btn btn-line min-h-10 px-4 text-sm",
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
