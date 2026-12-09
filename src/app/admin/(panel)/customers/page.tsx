import type { Metadata } from "next";
import { MailForm, TestMailForm } from "@/components/admin/CustomerForms";
import { Card, EmptyState, Notice, PageHeader, formatDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/customers";
import { getMailConfig, mailReady } from "@/lib/mail";
import { whatsappLink } from "@/lib/pk";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Customers" };
export const instant = false;

function storeDomain(): string {
  try {
    return new URL(SITE_URL).hostname.replace(/^www\./, "");
  } catch {
    return "yourstore.com";
  }
}

export default async function CustomersPage() {
  await requireAdmin();
  const [{ total, customers }, mail] = await Promise.all([listCustomers(), getMailConfig()]);
  const ready = mailReady(mail);
  const domain = storeDomain();

  return (
    <>
      <PageHeader
        title="Customers"
        description="Customers who gave their email at checkout. Their details are saved so their next order can be filled in for them."
      />

      {ready ? (
        <Notice tone="green">
          Email codes are on. A returning customer on a new phone types her email at checkout, gets a 6-digit code, and her details fill in.
        </Notice>
      ) : (
        <Notice tone="amber">
          Email codes are off. Customers still get their details filled in on the same phone they ordered from. Set up the email below so it also works on
          a new phone.
        </Notice>
      )}

      <div className="space-y-5">
        <Card
          title={`Saved customers (${total})`}
          description="Nobody can look these up with an email alone. They are shown only to someone who enters the code sent to that email."
        >
          {customers.length === 0 ? (
            <EmptyState title="No saved customers yet" text="A customer is saved when she places an order and fills in the email box." />
          ) : (
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[640px] text-left text-[0.95rem]">
                <thead className="text-sm text-ink-mute">
                  <tr className="border-b border-line">
                    <th scope="col" className="px-4 py-2 font-medium sm:pl-0">Customer</th>
                    <th scope="col" className="px-4 py-2 font-medium">Phone</th>
                    <th scope="col" className="px-4 py-2 font-medium">City</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Orders</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium sm:pr-0">Last order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {customers.map((customer) => (
                    <tr key={customer._id}>
                      <td className="px-4 py-3 sm:pl-0">
                        <span className="block font-medium">{customer.name}</span>
                        <span className="block break-all text-sm text-ink-mute">{customer.email}</span>
                      </td>
                      <td className="px-4 py-3">
                        <a href={whatsappLink(customer.phone)} target="_blank" rel="noreferrer" className="text-flame hover:underline">
                          {customer.phone}
                        </a>
                      </td>
                      <td className="px-4 py-3">{customer.city}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{customer.orders}</td>
                      <td className="px-4 py-3 text-right sm:pr-0">{formatDate(customer.lastOrderAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > customers.length && <p className="mt-3 px-4 text-sm text-ink-mute sm:px-0">Showing the latest {customers.length}.</p>}
            </div>
          )}
        </Card>

        <Card title="Email for the 6-digit code" description="Your store sends the code through Resend, a free email service (3,000 emails a month).">
          <ol className="mb-5 list-decimal space-y-2 pl-5 text-[0.95rem] text-ink-soft">
            <li>
              Open <span className="font-medium text-ink">resend.com</span> and create a free account.
            </li>
            <li>
              In Resend, open <span className="font-medium text-ink">Domains</span>, add <span className="font-medium text-ink">{domain}</span>, and add the DNS
              records it shows where you bought your domain. Wait until Resend says Verified.
            </li>
            <li>
              In Resend, open <span className="font-medium text-ink">API Keys</span>, create a key, and paste it below with the address to send from.
            </li>
          </ol>
          <MailForm fromEmail={mail.fromEmail} hasKey={Boolean(mail.apiKey)} domain={domain} />
        </Card>

        {ready && (
          <Card title="Check that emails arrive">
            <TestMailForm />
          </Card>
        )}
      </div>
    </>
  );
}
