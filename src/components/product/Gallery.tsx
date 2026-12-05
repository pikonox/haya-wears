"use client";

import Image from "next/image";
import { useRef, useState } from "react";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  if (!images.length) {
    return <div className="aspect-[4/5] rounded-[1.5rem] bg-blush" />;
  }

  const go = (i: number) => {
    setActive(i);
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
  };

  return (
    <div className="md:grid md:grid-cols-[4.75rem_1fr] md:gap-4">
      {images.length > 1 ? (
        <ul className="hidden flex-col gap-3 md:flex">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-current={active === i}
                className={`relative block aspect-[4/5] w-full overflow-hidden rounded-xl bg-blush ring-offset-2 ring-offset-milk transition-shadow ${
                  active === i ? "ring-2 ring-ink" : "hover:ring-1 hover:ring-ink-mute"
                }`}
              >
                <Image src={src} alt="" fill sizes="76px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <span className="hidden md:block" />
      )}

      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            if (i !== active) setActive(i);
          }}
          className="no-scrollbar -mx-[1.125rem] flex snap-x snap-mandatory overflow-x-auto md:mx-0 md:rounded-[1.5rem]"
        >
          {images.map((src, i) => (
            <div key={src} className="relative aspect-[4/5] w-full shrink-0 snap-center bg-blush">
              <Image
                src={src}
                alt={i === 0 ? name : `${name}, photo ${i + 1}`}
                fill
                priority={i === 0}
                loading={i === 0 ? undefined : "lazy"}
                sizes="(min-width: 1024px) 46vw, (min-width: 768px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
        {images.length > 1 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
            {images.map((src, i) => (
              <span key={src} className={`h-1.5 rounded-full bg-white transition-all ${active === i ? "w-5" : "w-1.5 opacity-60"}`} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
