import Image from "next/image";
import Link from "next/link";
import type { HeroSettings } from "@/lib/settings-schema";
import { HeroSilk } from "./HeroSilk";

export function Hero({ hero, deliveryNote }: { hero: HeroSettings; deliveryNote: string }) {
  const words = hero.headline.split(/\s+/).filter(Boolean);
  // Small text sitting on a photo gets a soft shadow so it stays readable over light areas.
  const onPhoto = "[text-shadow:0_1px_12px_rgb(0_0_0/0.55)]";
  return (
    <section className="relative isolate overflow-hidden bg-ink text-milk">
      {/* Backdrop shown before the cloth loads and where WebGL is unavailable. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 55% at 78% 38%, color-mix(in oklab, var(--rose) 62%, transparent), transparent 70%), radial-gradient(45% 50% at 58% 78%, color-mix(in oklab, var(--rose-deep) 80%, transparent), transparent 72%)",
        }}
      />
      <div className="absolute inset-0 -z-10">
        {hero.image ? (
          <Image
            src={hero.image}
            alt=""
            fill
            priority
            // On phones a wide photo is cropped to a tall frame, so it is drawn far wider than the screen.
            sizes="(max-width: 767px) 250vw, 100vw"
            className="object-cover object-[72%_center] md:object-center"
          />
        ) : hero.show3d ? (
          <HeroSilk />
        ) : null}
      </div>
      {/*
        Keeps the copy readable. Over a photo this is a neutral shadow only
        behind the text (bottom on phones, left on desktop), so the rest of the
        picture keeps its true colours. Over the silk it is the brand ink.
      */}
      <div
        aria-hidden="true"
        className={
          hero.image
            ? "absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(0_0_0/0.8)_0%,rgb(0_0_0/0.45)_40%,transparent_66%)] md:bg-[linear-gradient(to_right,rgb(0_0_0/0.6)_0%,rgb(0_0_0/0.44)_32%,rgb(0_0_0/0.16)_48%,transparent_60%)]"
            : "absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/55 to-transparent md:bg-gradient-to-r md:from-ink md:via-ink/70 md:to-transparent"
        }
      />

      <div className="wrap flex min-h-[calc(100svh-6.5rem)] flex-col justify-end pb-10 pt-52 md:min-h-[min(46rem,calc(100svh-6.75rem))] md:justify-center md:py-24">
        <div className="max-w-[40rem]">
          <h1 className="hero-rise text-[clamp(2.9rem,11.5vw,6rem)] italic leading-[0.98]">
            {words.map((word, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
                <span className="hero-word inline-block" style={{ animationDelay: `${120 + i * 70}ms` }}>
                  {word}
                  {i < words.length - 1 ? " " : ""}
                </span>
              </span>
            ))}
          </h1>
          <p className={`hero-fade mt-6 max-w-[34rem] text-[1.075rem] leading-relaxed md:text-lg ${hero.image ? `text-milk ${onPhoto}` : "text-milk/85"}`} style={{ animationDelay: "620ms" }}>
            {hero.subtext}
          </p>
          <div className="hero-fade mt-8 flex flex-wrap gap-3" style={{ animationDelay: "760ms" }}>
            {hero.ctaLabel ? (
              <Link href={hero.ctaHref || "/shop"} className="btn btn-rose min-w-44">
                {hero.ctaLabel}
              </Link>
            ) : null}
            {hero.secondaryLabel ? (
              <Link href={hero.secondaryHref || "/size-guide"} className="btn btn-light">
                {hero.secondaryLabel}
              </Link>
            ) : null}
          </div>
          {deliveryNote ? (
            <p className={`hero-fade mt-7 text-sm ${hero.image ? `text-milk/90 ${onPhoto}` : "text-milk/65"}`} style={{ animationDelay: "900ms" }}>
              {deliveryNote}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
