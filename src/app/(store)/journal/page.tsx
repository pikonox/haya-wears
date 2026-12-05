import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/store/Listing";
import { getPosts } from "@/lib/data";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Journal: Fit, Fabric & Care Guides",
  description: "Plain advice on bra sizing, fabrics for Pakistani weather and caring for your intimates.",
  alternates: { canonical: "/journal" },
};

export default async function JournalPage() {
  const posts = await getPosts();
  return (
    <div className="wrap py-8 md:py-12">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Journal", path: "/journal" },
        ]}
      />
      <h1 className="mt-4 text-5xl italic md:text-6xl">Journal</h1>
      <p className="mt-4 max-w-xl text-lg text-ink-soft">Fit, fabric and care, explained without the awkwardness.</p>
      {posts.length ? (
        <ul className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, i) => (
            <li key={post.slug}>
              <Link href={`/journal/${post.slug}`} className="group block">
                <div className="relative aspect-[16/11] overflow-hidden rounded-3xl bg-blush">
                  {post.coverImage ? (
                    <Image
                      src={post.coverImage}
                      alt=""
                      fill
                      priority={i < 2}
                      sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 100vw"
                      className="object-cover transition-transform duration-700 ease-silk group-hover:scale-105"
                    />
                  ) : null}
                </div>
                <h2 className="mt-5 text-[1.7rem] group-hover:text-rose">{post.title}</h2>
                <p className="mt-2 text-ink-soft">{post.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 rounded-3xl bg-blush/50 p-8 text-ink-soft">The first articles are being written.</p>
      )}
    </div>
  );
}
