"use client";

import type { ImageLoaderProps } from "next/image";
import { cloudinaryImage, isCloudinaryImage } from "./cloudinary-url";

/**
 * Used by every next/image on the site (see next.config.ts). Cloudinary photos
 * are resized by Cloudinary to the width the browser asks for and sent as
 * AVIF or WebP where supported. Local files (demo pictures) are small already
 * and are served as they are.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (isCloudinaryImage(src)) return cloudinaryImage(src, `f_auto,q_${quality ?? "auto"},c_limit,w_${width}`);
  if (src.startsWith("/")) return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
  return src;
}
