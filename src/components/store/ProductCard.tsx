import Image from "next/image";
import Link from "next/link";
import type { ProductCard as Card } from "@/lib/data";
import { percentOff } from "@/lib/pricing";
import { Price } from "./Price";
import { Stars } from "./Stars";

export function ProductCard({ product, priority = false }: { product: Card; priority?: boolean }) {
  const off = percentOff(product.price, product.compareAtPrice);
  return (
    <article className="group relative">
      <Link href={`/product/${product.slug}`} className="block" prefetch={false}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-blush">
          {product.image ? (
            <Image
              src={product.image}
              alt={`${product.name}${product.colors[0] ? ` in ${product.colors[0].name}` : ""}`}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              priority={priority}
              className={`object-cover transition-[transform,opacity] duration-700 ease-silk group-hover:scale-[1.04] ${
                product.hoverImage ? "group-hover:opacity-0" : ""
              }`}
            />
          ) : null}
          {product.hoverImage ? (
            <Image
              src={product.hoverImage}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              loading="lazy"
              className="object-cover opacity-0 transition-[transform,opacity] duration-700 ease-silk group-hover:scale-[1.04] group-hover:opacity-100"
            />
          ) : null}
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {!product.inStock ? (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-ink">Sold out</span>
            ) : off > 0 ? (
              <span className="rounded-full bg-rose px-2.5 py-1 text-xs font-medium text-white">{off}% off</span>
            ) : product.isNew ? (
              <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-milk">New</span>
            ) : null}
          </div>
        </div>
        <div className="mt-3 space-y-1">
          <h3 className="font-sans text-[0.975rem] font-normal leading-snug tracking-normal">{product.name}</h3>
          <Price price={product.price} compareAt={product.compareAtPrice} from={product.priceVaries} />
        </div>
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        {product.colors.length > 1 ? (
          <ul className="flex items-center gap-1.5" aria-label="Colours">
            {product.colors.slice(0, 5).map((c) => (
              <li
                key={c.name}
                title={c.name}
                className="size-3.5 rounded-full border border-black/10"
                style={{ backgroundColor: c.hex || "#ccc" }}
              >
                <span className="sr-only">{c.name}</span>
              </li>
            ))}
            {product.colors.length > 5 ? <li className="text-xs text-ink-mute">+{product.colors.length - 5}</li> : null}
          </ul>
        ) : (
          <span />
        )}
        {product.reviewCount > 0 ? <Stars rating={product.rating} count={product.reviewCount} size={12} /> : null}
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Card[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3.5 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
