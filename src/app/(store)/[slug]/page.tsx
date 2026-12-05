import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/store/JsonLd";
import { Breadcrumbs } from "@/components/store/Listing";
import { getPageBySlug, getPageLinks } from "@/lib/data";
import { plainText, renderMarkdown } from "@/lib/markdown";
import { whatsappLink } from "@/lib/pk";
import { breadcrumbLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

// Fully prerendered per URL. A URL that is not built yet waits for its page (so unknown slugs return a real 404).
export const ensureStatic = "navigation";
export const instant = false;

/** Info and policy pages written in Admin > Pages (About, Shipping, Returns, Privacy, Terms, Contact…). */
export async function generateStaticParams() {
  const pages = await getPageLinks();
  return pages.length ? pages.map((p) => ({ slug: p.slug })) : [{ slug: "about" }];
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageBySlug(slug, "page");
  if (!page) return { title: "Page not found", robots: { index: false } };
  return {
    title: page.seoTitle ? { absolute: page.seoTitle } : page.title,
    description: page.seoDescription || page.excerpt || plainText(page.body),
    alternates: { canonical: `/${page.slug}` },
  };
}

export default async function ContentPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const [page, settings] = await Promise.all([getPageBySlug(slug, "page"), getSettings()]);
  if (!page) notFound();
  const { store } = settings;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: page.title, path: `/${page.slug}` },
  ];
  return (
    <div className="wrap py-8 md:py-12">
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-4 text-5xl italic md:text-6xl">{page.title}</h1>
      <div className="prose-store mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
      {page.slug === "contact" ? (
        <ul className="mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
          {store.whatsapp ? (
            <li className="rounded-2xl bg-blush/55 p-5">
              <p className="font-medium">WhatsApp</p>
              <a href={whatsappLink(store.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-rose underline underline-offset-4">
                Start a chat
              </a>
            </li>
          ) : null}
          {store.phone ? (
            <li className="rounded-2xl bg-blush/55 p-5">
              <p className="font-medium">Phone</p>
              <a href={`tel:${store.phone.replace(/\s+/g, "")}`} className="text-rose underline underline-offset-4">
                {store.phone}
              </a>
            </li>
          ) : null}
          {store.email ? (
            <li className="rounded-2xl bg-blush/55 p-5">
              <p className="font-medium">Email</p>
              <a href={`mailto:${store.email}`} className="text-rose underline underline-offset-4">
                {store.email}
              </a>
            </li>
          ) : null}
          {store.address || store.city ? (
            <li className="rounded-2xl bg-blush/55 p-5">
              <p className="font-medium">Office</p>
              <p className="text-ink-soft">{[store.address, store.city, "Pakistan"].filter(Boolean).join(", ")}</p>
            </li>
          ) : null}
        </ul>
      ) : null}
      <JsonLd data={breadcrumbLd(crumbs)} />
    </div>
  );
}
