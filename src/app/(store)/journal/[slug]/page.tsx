import { shareImage } from "@/lib/cloudinary-url";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/store/JsonLd";
import { Breadcrumbs } from "@/components/store/Listing";
import { ProductGrid } from "@/components/store/ProductCard";
import { getPageBySlug, getPosts, getProductCards } from "@/lib/data";
import { renderMarkdown } from "@/lib/markdown";
import { articleLd, breadcrumbLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

// Fully prerendered per URL. A URL that is not built yet waits for its page (so unknown slugs return a real 404).
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/journal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPageBySlug(slug, "post");
  if (!post) return { title: "Article not found", robots: { index: false } };
  const description = post.seoDescription || post.excerpt;
  return {
    title: post.seoTitle ? { absolute: post.seoTitle } : post.title,
    description,
    alternates: { canonical: `/journal/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: `/journal/${post.slug}`,
      publishedTime: new Date(post.publishedAt).toISOString(),
      modifiedTime: new Date(post.updatedAt).toISOString(),
      images: post.coverImage ? [{ url: shareImage(post.coverImage) }] : undefined,
    },
  };
}

export default async function PostPage({ params }: PageProps<"/journal/[slug]">) {
  const { slug } = await params;
  const [post, settings, products] = await Promise.all([getPageBySlug(slug, "post"), getSettings(), getProductCards()]);
  if (!post) notFound();
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Journal", path: "/journal" },
    { name: post.title, path: `/journal/${post.slug}` },
  ];
  const published = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" }).format(
    post.publishedAt,
  );
  return (
    <>
      <article className="wrap py-8 md:py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mt-5 max-w-3xl">
          <h1 className="text-[2.6rem] md:text-6xl">{post.title}</h1>
          <p className="mt-4 text-ink-mute">
            <time dateTime={new Date(post.publishedAt).toISOString()}>{published}</time>
          </p>
          {post.excerpt ? <p className="mt-5 text-xl text-ink-soft">{post.excerpt}</p> : null}
        </header>
        {post.coverImage ? (
          <div className="relative mt-8 aspect-[16/8] max-w-5xl overflow-hidden rounded-[2rem] bg-blush">
            <Image src={post.coverImage} alt="" fill priority sizes="(min-width: 1100px) 1024px, 100vw" className="object-cover" />
          </div>
        ) : null}
        <div className="prose-store mt-10" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
      </article>
      <section className="wrap pb-16 md:pb-24" aria-labelledby="post-products-title">
        <h2 id="post-products-title" className="mb-8 text-4xl">
          Pieces our customers reorder
        </h2>
        <ProductGrid products={products.filter((p) => p.isBestSeller).slice(0, 4)} />
      </section>
      <JsonLd data={articleLd(post, settings)} />
      <JsonLd data={breadcrumbLd(crumbs)} />
    </>
  );
}
