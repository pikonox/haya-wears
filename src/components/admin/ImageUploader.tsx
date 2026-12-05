"use client";

import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react";
import { useId, useRef, useState, useTransition } from "react";
import { getUploadTicket } from "@/lib/admin/actions/upload";
import { thumbnail } from "@/lib/cloudinary-url";
import type { UploadTicket } from "@/lib/cloudinary";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_BYTES = 10 * 1024 * 1024;

/** Sends one file from the browser straight to Cloudinary and returns its public URL. */
async function sendToCloudinary(file: File, ticket: UploadTicket): Promise<{ url?: string; error?: string }> {
  if (!TYPES.includes(file.type)) return { error: "use a JPG, PNG, WebP or AVIF image." };
  if (file.size > MAX_BYTES) return { error: "the image is larger than 10 MB." };

  const body = new FormData();
  for (const [name, value] of Object.entries(ticket.fields)) body.set(name, value);
  body.set("file", file);
  try {
    const response = await fetch(ticket.url, { method: "POST", body });
    const result: { secure_url?: unknown; error?: { message?: unknown } } = await response.json();
    if (response.ok && typeof result.secure_url === "string") return { url: result.secure_url };
    const reason = typeof result.error?.message === "string" ? result.error.message : "";
    if (/signature|api[_ ]key|cloud[_ ]name/i.test(reason)) {
      return { error: "Cloudinary did not accept the keys in .env.local. Check the cloud name, API key and API secret." };
    }
    return { error: reason || "the upload was refused." };
  } catch {
    return { error: "the upload did not go through. Check your connection and try again." };
  }
}

/**
 * Uploads photos to Cloudinary and hands back their URLs.
 * With `multiple`, the first image is the cover and the order can be changed.
 */
export function ImageUploader({
  label,
  hint,
  value,
  onChange,
  multiple = false,
  max = 12,
  error,
}: {
  label: string;
  hint?: string;
  value: string[];
  onChange: (urls: string[]) => void;
  multiple?: boolean;
  max?: number;
  error?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState("");
  const [progress, setProgress] = useState("");

  const limit = multiple ? max : 1;

  function pick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files).slice(0, multiple ? Math.max(0, limit - value.length) : 1);
    if (list.length === 0) {
      setProblem(`You can add up to ${limit} images.`);
      return;
    }
    setProblem("");
    start(async () => {
      const added: string[] = [];
      const { ticket, error } = await getUploadTicket();
      if (!ticket) {
        setProblem(error ?? "Uploads are not available right now.");
        if (input.current) input.current.value = "";
        return;
      }
      for (let i = 0; i < list.length; i++) {
        setProgress(list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : "Uploading…");
        const result = await sendToCloudinary(list[i], ticket);
        if (result.url) added.push(result.url);
        else setProblem(`${list[i].name}: ${result.error ?? "upload failed."}`);
      }
      setProgress("");
      if (added.length > 0) onChange(multiple ? [...value, ...added.filter((u) => !value.includes(u))] : [added[0]]);
      if (input.current) input.current.value = "";
    });
  }

  function move(index: number, by: number) {
    const next = [...value];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  const canAdd = value.length < limit;

  return (
    <div>
      <p className="label" id={`${id}-label`}>
        {label}
      </p>
      <ul aria-labelledby={`${id}-label`} className="flex flex-wrap gap-3">
        {value.map((url, i) => (
          <li key={url} className="relative w-28 sm:w-32">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbnail(url)} alt={`Image ${i + 1}`} className="aspect-[4/5] w-full rounded-xl border border-line bg-blush object-cover" />
            {multiple && i === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-white">Cover</span>
            )}
            <div className="mt-1.5 flex items-center justify-between gap-1">
              {multiple ? (
                <span className="flex gap-1">
                  <IconButton label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowLeft size={16} />
                  </IconButton>
                  <IconButton label={`Move image ${i + 1} later`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                    <ArrowRight size={16} />
                  </IconButton>
                </span>
              ) : (
                <span />
              )}
              <IconButton label={`Remove image ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <X size={16} />
              </IconButton>
            </div>
          </li>
        ))}
        {canAdd && (
          <li className="w-28 sm:w-32">
            <label
              htmlFor={id}
              className={`flex aspect-[4/5] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink-mute bg-milk px-2 text-center text-sm text-ink-soft transition-colors hover:border-rose hover:text-rose ${pending ? "pointer-events-none opacity-60" : ""}`}
            >
              <ImagePlus size={22} aria-hidden />
              {pending ? progress || "Uploading…" : value.length === 0 ? "Choose image" : multiple ? "Add more" : "Replace"}
            </label>
            <input
              ref={input}
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple={multiple}
              disabled={pending}
              onChange={(e) => pick(e.target.files)}
              className="sr-only"
            />
          </li>
        )}
      </ul>
      {!multiple && value.length === 1 && (
        <p className="mt-1 text-sm text-ink-mute">Remove the image to upload a different one.</p>
      )}
      {(problem || error) && (
        <p role="alert" className="mt-1.5 text-sm text-red-700">
          {problem || error}
        </p>
      )}
      {hint && !problem && !error && <p className="mt-1.5 text-sm text-ink-mute">{hint}</p>}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white text-ink-soft hover:border-rose hover:text-rose disabled:opacity-35"
    >
      {children}
    </button>
  );
}
