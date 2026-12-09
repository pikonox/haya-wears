import "server-only";
import { headers } from "next/headers";
import { SITE_URL } from "./site";

/** The origin of an address another company's server can reach: public and https. */
function publicOrigin(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const local = host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".") || /\.(local|localhost|internal|lan)$/.test(host);
    return url.protocol === "https:" && !local && !url.port ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * The store's public origin, or null on a developer's computer.
 * The address the admin is using right now comes first: it is the one that
 * answers without a redirect (www or not), and a redirect would lose a POST.
 */
export async function storeOrigin(): Promise<string | null> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  return (host ? publicOrigin(`${proto}://${host}`) : null) ?? publicOrigin(SITE_URL);
}
