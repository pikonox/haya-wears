import { revalidateTag } from "next/cache";
import { applyNovaxStatus, getNovaxConfig, sameSecret } from "@/lib/novax";

/**
 * NovaX Logistics posts every parcel status change here. The address and the
 * API key it must send are shown in the admin panel under Delivery company.
 */
export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const given = header.replace(/^Bearer\s+/i, "").trim() || (request.headers.get("x-api-key") ?? "").trim();

  let config;
  try {
    config = await getNovaxConfig();
  } catch (error) {
    console.error("novax-status: settings could not be read", error);
    return Response.json({ ok: false, error: "Temporarily unavailable." }, { status: 503 });
  }
  if (!sameSecret(given, config.statusKey)) {
    return Response.json({ ok: false, error: "Wrong or missing API key." }, { status: 401 });
  }

  const raw = await request.text();
  if (raw.length > 64_000) return Response.json({ ok: false, error: "Message too large." }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "Send JSON." }, { status: 400 });
  }

  try {
    const result = await applyNovaxStatus(body, raw);
    // A returned parcel puts its pieces back on sale.
    if (result.stockChanged) revalidateTag("catalog", "max");
    // An order we do not know is still answered with 200, so NovaX does not keep retrying it.
    return Response.json({ ok: true, matched: result.matched });
  } catch (error) {
    console.error("novax-status failed", error);
    return Response.json({ ok: false, error: "Could not save the update. Send it again." }, { status: 500 });
  }
}

/** Lets anyone check the address is live by opening it in a browser. */
export function GET() {
  return Response.json({ ok: true, service: "NovaX status updates", method: "POST" });
}
