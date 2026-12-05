import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PageForm, type PageValues } from "@/components/admin/PageForm";
import { Notice, PageHeader, toDateInput, todayDateInput } from "@/components/admin/ui";
import { getPage } from "@/lib/admin/queries";
import { deletePage } from "@/lib/admin/actions/content";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Page" };
export const instant = false;

export default async function PageEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  if (id === "new") {
    const type = sp.type === "post" ? "post" : "page";
    const blank: PageValues = {
      id: null,
      type,
      title: "",
      slug: "",
      excerpt: "",
      body: "",
      coverImage: "",
      isPublished: true,
      showInFooter: type === "page",
      seoTitle: "",
      seoDescription: "",
      publishedOn: todayDateInput(),
    };
    return (
      <>
        <PageHeader title={type === "post" ? "Write journal post" : "Add page"} back={{ href: "/admin/pages", label: "Pages & journal" }} />
        <PageForm initial={blank} />
      </>
    );
  }

  const pageId = Number(id);
  if (!Number.isInteger(pageId) || pageId <= 0) notFound();
  const page = await getPage(pageId);
  if (!page) notFound();
  const isPost = page.type === "post";

  const initial: PageValues = {
    id: page.id,
    type: isPost ? "post" : "page",
    title: page.title,
    slug: page.slug,
    excerpt: page.excerpt,
    body: page.body,
    coverImage: page.coverImage,
    isPublished: page.isPublished,
    showInFooter: page.showInFooter,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    publishedOn: toDateInput(page.publishedAt),
  };

  return (
    <>
      <PageHeader title={page.title} back={{ href: "/admin/pages", label: "Pages & journal" }}>
        {page.isPublished && (
          <a href={`${isPost ? "/journal/" : "/"}${page.slug}`} target="_blank" rel="noreferrer" className="btn btn-line min-h-10 px-4 text-sm">
            View in store
          </a>
        )}
      </PageHeader>

      {sp.saved && <Notice>{isPost ? "Post created." : "Page created."}</Notice>}

      <PageForm initial={initial} />

      <div className="mt-8 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Delete this {isPost ? "post" : "page"}</h2>
        <p className="mb-3 mt-0.5 text-sm text-ink-soft">Links to it from the store or from Google will stop working. To hide it for now, switch off “Published” instead.</p>
        <ConfirmButton
          action={deletePage.bind(null, page.id)}
          label={isPost ? "Delete post" : "Delete page"}
          question={`Delete “${page.title}” for good?`}
          confirmLabel="Yes, delete it"
          pendingLabel="Deleting…"
        />
      </div>
    </>
  );
}
