import type { Metadata } from "next";
import { headers } from "next/headers";
import { NovaxForm } from "@/components/admin/DeliveryForms";
import { Card, Notice, PageHeader, formatDateTime } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getNovaxConfig, getNovaxLastMessage, novaxReady } from "@/lib/novax";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Delivery company" };
export const instant = false;

/** An address NovaX can reach: public and https. */
function publicOrigin(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const local = host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".") || /\.(local|localhost|internal|lan)$/.test(host);
    return url.protocol === "https:" && !local ? url.origin : null;
  } catch {
    return null;
  }
}

export default async function DeliveryPage() {
  await requireAdmin();
  const [config, last, h] = await Promise.all([getNovaxConfig(), getNovaxLastMessage(), headers()]);

  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? "https";
  const origin = publicOrigin(SITE_URL) ?? publicOrigin(`${proto}://${host}`);
  const connected = novaxReady(config);

  return (
    <>
      <PageHeader
        title="Delivery company"
        description="Connect NovaX Logistics. Confirmed orders go to NovaX for pickup, and the parcel's progress comes back to each order."
      />

      {connected ? (
        <Notice tone="green">
          NovaX is connected.{" "}
          {last ? `Last update from NovaX: ${formatDateTime(last.at)}.` : "No update has arrived from NovaX yet. The first one comes after NovaX books a parcel."}
        </Notice>
      ) : (
        <Notice tone="amber">NovaX is not connected yet. Do the two steps below, then save.</Notice>
      )}

      <NovaxForm
        statusUrl={origin ? `${origin}/api/novax-status` : null}
        statusKey={config.statusKey}
        initial={{ pushUrl: config.pushUrl, autoBook: config.autoBook, contents: config.contents, weightGrams: config.weightGrams }}
        hasSecret={Boolean(config.signingSecret)}
        hasAccessKey={Boolean(config.accessKey)}
      />

      {last && (
        <Card title="Last update from NovaX" className="mt-5">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-ink-mute">Received</dt>
              <dd>{formatDateTime(last.at)}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-mute">Order</dt>
              <dd>{last.matched ? last.orderNumber : last.orderNumber ? `${last.orderNumber} (not one of your orders)` : "No order number in it"}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-mute">Parcel status</dt>
              <dd>{last.status || "Not given"}</dd>
            </div>
          </dl>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-ink-soft">Show the message as NovaX sent it</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-milk p-3 font-mono text-xs">{last.body}</pre>
          </details>
        </Card>
      )}
    </>
  );
}
