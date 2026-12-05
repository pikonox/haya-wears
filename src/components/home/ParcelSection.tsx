"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Shows what actually arrives at the door. As the section scrolls into view the
 * box is taped shut and the plain label lands on it.
 */
export function ParcelSection({ title, text, sender }: { title: string; text: string; sender: string }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: { trigger: ".parcel", start: "top 82%", end: "center 45%", scrub: 0.6 },
        });
        tl.from(".parcel", { y: 60, rotate: -5, scale: 0.92, duration: 1 })
          .from(".parcel-tape", { scaleX: 0, duration: 0.8 }, 0.25)
          .from(".parcel-label", { y: -70, rotate: -16, opacity: 0, duration: 0.7 }, 0.7)
          .from(".parcel-row", { opacity: 0, x: -10, stagger: 0.12, duration: 0.3 }, 1.15)
          .from(".parcel-stamp", { scale: 1.8, opacity: 0, rotate: 8, duration: 0.35, ease: "back.out(2)" }, 1.55);
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="overflow-hidden bg-ink py-16 text-milk md:py-24" aria-labelledby="parcel-title">
      <div className="wrap grid items-center gap-12 md:grid-cols-2 md:gap-16">
        <div className="max-w-xl">
          <h2 id="parcel-title" className="text-4xl italic md:text-[3.4rem]">
            {title}
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-milk/80">{text}</p>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="parcel relative aspect-[5/4] rounded-[0.6rem] bg-[#c39a6b] shadow-[0_40px_70px_-28px_rgba(0,0,0,0.75)]">
            {/* cardboard grain and the seam between the flaps */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[0.6rem] opacity-40"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(0,0,0,0.05) 0 1px, transparent 1px 5px), linear-gradient(180deg, rgba(255,255,255,0.18), transparent 40%, rgba(0,0,0,0.12))",
              }}
            />
            <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
            <div
              aria-hidden="true"
              className="parcel-tape absolute inset-x-0 top-1/2 h-[17%] origin-left -translate-y-1/2 bg-[#ecdcbb]/85 shadow-sm"
            />
            <div className="parcel-label absolute right-[7%] top-[9%] w-[58%] -rotate-3 rounded-[0.3rem] bg-white p-3.5 text-ink shadow-md sm:p-4">
              <dl className="space-y-2 text-[0.8rem] leading-tight sm:text-sm">
                <div className="parcel-row flex gap-2 border-b border-dashed border-line pb-2">
                  <dt className="w-16 shrink-0 text-ink-mute">From</dt>
                  <dd className="font-medium">{sender}</dd>
                </div>
                <div className="parcel-row flex gap-2 border-b border-dashed border-line pb-2">
                  <dt className="w-16 shrink-0 text-ink-mute">To</dt>
                  <dd className="font-medium">Your name and address</dd>
                </div>
                <div className="parcel-row flex gap-2">
                  <dt className="w-16 shrink-0 text-ink-mute">Contents</dt>
                  <dd className="font-medium">Not written</dd>
                </div>
              </dl>
            </div>
            <p className="parcel-stamp absolute bottom-[10%] left-[8%] -rotate-6 rounded-md border-2 border-rose-deep px-3 py-1.5 text-sm font-medium text-rose-deep">
              No brand name outside
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
