import "server-only";
import { createHash } from "node:crypto";

/**
 * Photos are uploaded straight from the admin's browser to Cloudinary. The
 * server only signs the request, so the API secret never leaves the server and
 * large phone photos do not pass through this app.
 */

type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

/** Reads CLOUDINARY_URL (cloudinary://key:secret@cloud) or the three separate variables. */
export function cloudinaryConfig(): CloudinaryConfig | null {
  const url = /^cloudinary:\/\/([^:]+):([^@]+)@([^/?\s]+)/.exec((process.env.CLOUDINARY_URL ?? "").trim());
  if (url) return { apiKey: url[1], apiSecret: url[2], cloudName: url[3] };

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

/** Cloudinary's signature: the signed fields sorted by name, joined like a query string, then the secret, hashed with SHA-1. */
export function signFields(fields: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

export type UploadTicket = { url: string; fields: Record<string, string> };

/** Everything the browser needs to upload images for the next hour. */
export function createUploadTicket(config: CloudinaryConfig): UploadTicket {
  const signed = {
    allowed_formats: "jpg,png,webp,avif",
    folder: (process.env.CLOUDINARY_FOLDER ?? "store").replace(/[^a-zA-Z0-9_/-]/g, "") || "store",
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    fields: { ...signed, api_key: config.apiKey, signature: signFields(signed, config.apiSecret) },
  };
}
