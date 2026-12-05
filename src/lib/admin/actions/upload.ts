"use server";

import { requireAdmin } from "@/lib/auth";
import { cloudinaryConfig, createUploadTicket, type UploadTicket } from "@/lib/cloudinary";

export type UploadTicketResult = { ticket?: UploadTicket; error?: string };

/** Signs a Cloudinary upload for a logged-in admin. The browser then sends the file to Cloudinary itself. */
export async function getUploadTicket(): Promise<UploadTicketResult> {
  await requireAdmin();
  const config = cloudinaryConfig();
  if (!config) {
    return { error: "Image uploads are not set up yet. Add your Cloudinary keys to .env.local and restart the site." };
  }
  return { ticket: createUploadTicket(config) };
}
