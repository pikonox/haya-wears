import type { Metadata } from "next";
import { NovaxConnectForm, NovaxDisconnectButton, NovaxPushForm, NovaxSendingForm, NovaxTestButton } from "@/components/admin/DeliveryForms";
import { Card, Notice, PageHeader, formatDateTime } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getNovaxConfig, getNovaxLastMessage, novaxMode } from "@/lib/novax";
import { storeOrigin } from "@/lib/origin";

export const metadata: Metadata = { title: "Delivery company" };
export const instant = false;

export default async function DeliveryPage() {
  await requireAdmin();
  const [config, last, origin] = await Promise.all([getNovaxConfig(), getNovaxLastMessage(), storeOrigin()]);
  const mode = novaxMode(config);
  const updatesOn = Boolean(config.webhookSecret && config.webhookUrl);
  const lastUpdate = last ? `Last update from NovaX: ${formatDateTime(last.at)}.` : "No update has arrived from NovaX yet.";

  return (
    <>
      <PageHeader
        title="Delivery company"
        description="Connect NovaX Logistics. Confirmed orders are booked with NovaX for pickup, and the parcel's progress comes back to each order."
      />

      {!mode && <Notice tone="amber">NovaX is not connected yet. Do the two steps below, then save.</Notice>}
      {mode === "push" && (
        <Notice tone="green">
          NovaX is connected with your Order push URL. {lastUpdate}
          {!last && " The first one comes after NovaX books a parcel; if none comes, check that the API key below is saved in NovaX."}
        </Notice>
      )}
      {mode === "api" && updatesOn && (
        <Notice tone="green">
          NovaX is connected{config.account ? ` to the account ${config.account}` : ""} with your API key. {lastUpdate}
          {!last && " Press Test the connection to try one."}
        </Notice>
      )}
      {mode === "api" && !updatesOn && (
        <Notice tone="amber">
          Orders can be sent to NovaX, but parcel updates are not switched on.{" "}
          {origin ? "Press Connect again below." : "Open this page on your live website (an address that starts with https://) and press Connect again."}
        </Notice>
      )}

      <div className="space-y-5">
        {mode === "api" ? (
          <Card title="Connection" description="Your store is linked to NovaX with one API key.">
            <dl className="mb-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-ink-mute">NovaX account</dt>
                <dd>{config.account || "Connected"}</dd>
              </div>
              <div>
                <dt className="text-sm text-ink-mute">API key</dt>
                <dd className="font-mono text-sm">nvx_…{config.apiKey.slice(-4)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm text-ink-mute">NovaX sends parcel updates to</dt>
                <dd className="break-all">{config.webhookUrl || "Not switched on"}</dd>
              </div>
            </dl>
            <NovaxTestButton />
            <p className="mt-2 text-sm text-ink-mute">
              The test checks your key, tries a booking that books nothing, and asks NovaX to send your store a sample update.
            </p>
            <details className="mt-5 rounded-xl border border-line px-4 py-3">
              <summary className="cursor-pointer font-medium">Change the API key, or connect again</summary>
              <div className="mt-4 space-y-5">
                <NovaxConnectForm connected />
                <div className="border-t border-line pt-4">
                  <NovaxDisconnectButton />
                </div>
              </div>
            </details>
          </Card>
        ) : (
          <>
            <Card title={mode ? "Connection" : "Connect NovaX"} description="Uses the page Your own website (API) in your NovaX account.">
              <NovaxPushForm
                statusUrl={origin ? `${origin}/api/novax-status` : null}
                statusKey={config.statusKey}
                pushUrl={config.pushUrl}
                hasSecret={Boolean(config.signingSecret)}
                hasAccessKey={Boolean(config.accessKey)}
              />
              {mode && (
                <div className="mt-5 border-t border-line pt-4">
                  <NovaxDisconnectButton />
                </div>
              )}
            </Card>
            <Card>
              <details>
                <summary className="cursor-pointer font-medium">NovaX gave you an API key that starts with nvx_live_?</summary>
                <p className="mt-3 text-[0.95rem] text-ink-soft">
                  That key is a second way to connect, and it replaces the two steps above. With it your store gets the tracking number at once, can cancel a
                  booking before pickup, and can test the connection.
                </p>
                <div className="mt-4">
                  <NovaxConnectForm connected={false} />
                </div>
              </details>
            </Card>
          </>
        )}

        <Card title="How orders are sent">
          <NovaxSendingForm initial={{ autoBook: config.autoBook, contents: config.contents, weightGrams: config.weightGrams }} />
        </Card>

        <Card title="Where NovaX delivers">
          <p className="text-[0.95rem] text-ink-soft">
            Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad, Multan, Sahiwal, Okara, Chichawatni, Harappa, Yousuf Wala and Adda Gamber. An order for any other
            city is not booked; the order page tells you, and you send it with another courier. NovaX charges Rs 225 for Karachi and Rs 250 for the other cities.
          </p>
        </Card>

        {last && (
          <Card title="Last update from NovaX">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-ink-mute">Received</dt>
                <dd>{formatDateTime(last.at)}</dd>
              </div>
              <div>
                <dt className="text-sm text-ink-mute">Order</dt>
                <dd>
                  {last.test
                    ? "A test from NovaX, no order changed"
                    : last.matched
                      ? last.orderNumber
                      : last.orderNumber
                        ? `${last.orderNumber} (not one of your orders)`
                        : "No order number in it"}
                </dd>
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
      </div>
    </>
  );
}
