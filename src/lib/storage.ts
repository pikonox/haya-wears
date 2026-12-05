import "server-only";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Uploaded images are stored on disk under data/uploads and served by the
 * /media route. On a host without a persistent disk (for example Vercel) swap
 * this module for an object-storage upload that returns a public URL.
 */
export const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export class UploadError extends Error {}

export async function saveImage(file: File, maxSide = 1800): Promise<string> {
  if (!ALLOWED.has(file.type)) throw new UploadError("Use a JPG, PNG, WebP or AVIF image.");
  if (file.size > MAX_BYTES) throw new UploadError("Image is larger than 8 MB.");

  const input = Buffer.from(await file.arrayBuffer());
  let output: Buffer;
  try {
    output = await sharp(input)
      .rotate()
      .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
  } catch {
    throw new UploadError("That file could not be read as an image.");
  }

  const hash = createHash("sha256").update(output).digest("hex").slice(0, 20);
  const folder = hash.slice(0, 2);
  await mkdir(path.join(UPLOAD_DIR, folder), { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, folder, `${hash}.webp`), output);
  return `/media/${folder}/${hash}.webp`;
}
