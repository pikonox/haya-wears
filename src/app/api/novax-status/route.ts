import { revalidateTag } from "next/cache";
import { applyNovaxStatus, getNovaxConfig, sameSecret, validNovaxSignature, validPlainSignature } from "@/lib/novax";

/**
 * NovaX Logistics posts every parcel status change here. A message is accepted
 * when it proves it comes from NovaX in one of the ways the store is connected:
 * signed with the secret of the Merchant API, signed with the signing secret of
 * NovaX's portal, or carrying the store's own key (shown under Delivery company)
 * as a Bearer token.
 */
export async function POST(request: Request) {
  // The signature covers the exact bytes, so the body is read as text before anything else.
  const raw = await request.text();
  if (raw.length > 64_000) return Response.json({ ok: false, error: "Message too large." }, { status: 413 });

  let config;
  try {
    config = await getNovaxConfig();
  } catch (error) {
    console.error("novax-status: settings could not be read", error);
    return Response.json({ ok: false, error: "Temporarily unavailable." }, { status: 503 });
  }

  const timestamp = request.headers.get("x-novax-timestamp") ?? "";
  const signature = request.headers.get("x-novax-signature") ?? "";
  const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim() || (request.headers.get("x-api-key") ?? "").trim();
  const genuine =
    validNovaxSignature(config.webhookSecret, timestamp, raw, signature) ||
    validNovaxSignature(config.signingSecret, timestamp, raw, signature) ||
    validPlainSignature(config.signingSecret, raw, signature) ||
    sameSecret(bearer, config.statusKey);
  if (!genuine) return Response.json({ ok: false, error: "Wrong or missing API key or signature." }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "Send JSON." }, { status: 400 });
  }

  try {
    const result = await applyNovaxStatus(body, raw, request.headers.get("x-novax-delivery") ?? "");
    // A returned parcel puts its pieces back on sale.
    if (result.stockChanged) revalidateTag("catalog", "max");
    // A parcel we do not know is still answered with 200, so NovaX does not keep retrying it.
    return Response.json({ ok: true, matched: result.matched });
  } catch (error) {
    console.error("novax-status failed", error);
    // NovaX sends the message again after a failure.
    return Response.json({ ok: false, error: "Could not save the update. Send it again." }, { status: 500 });
  }
}

/** Lets anyone check the address is live by opening it in a browser. */
export function GET() {
  return Response.json({ ok: true, service: "NovaX status updates", method: "POST" });
}
