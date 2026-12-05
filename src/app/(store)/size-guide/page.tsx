import type { Metadata } from "next";
import { JsonLd } from "@/components/store/JsonLd";
import { Breadcrumbs } from "@/components/store/Listing";
import { SizeCalculator } from "@/components/store/SizeCalculator";
import { breadcrumbLd, faqLd } from "@/lib/seo";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Bra Size Calculator & Size Guide (Pakistan Sizes)",
  description:
    "Find your bra size in 30 seconds with our calculator, plus size charts for panties, nightwear, shapewear and men's underwear in inches and centimetres.",
  alternates: { canonical: "/size-guide" },
};

const crumbs = [
  { name: "Home", path: "/" },
  { name: "Size guide", path: "/size-guide" },
];

const WOMEN = [
  ["S", "32–34", "26–28", "36–38"],
  ["M", "34–36", "28–30", "38–40"],
  ["L", "36–38", "30–33", "40–43"],
  ["XL", "38–41", "33–36", "43–46"],
  ["XXL", "41–44", "36–40", "46–50"],
  ["3XL", "44–47", "40–44", "50–54"],
];
const MEN = [
  ["S", "28–30", "34–36"],
  ["M", "31–33", "37–39"],
  ["L", "34–36", "40–42"],
  ["XL", "37–40", "43–45"],
  ["XXL", "41–44", "46–48"],
];
const FAQS = [
  {
    q: "How do I measure my bra size at home?",
    a: "Measure snugly around your ribcage under the bust and round to the nearest even number for the band. Then measure around the fullest part of the bust. Each inch of difference between the two is one cup size: 1 inch is A, 2 is B, 3 is C, 4 is D.",
  },
  {
    q: "What is a sister size?",
    a: "Sister sizes hold the same cup volume on a different band. Go up a band and down a cup, or down a band and up a cup. For example 34C, 36B and 32D are sister sizes.",
  },
  {
    q: "I am between two sizes. Which should I choose?",
    a: "For bras, choose the smaller band, because bands stretch with wear. For panties, nightwear and shapewear, choose the larger size for comfort.",
  },
];

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[26rem] border-collapse text-left">
        <caption className="mb-4 text-left font-display text-3xl">{caption}</caption>
        <thead>
          <tr className="border-b border-ink">
            {head.map((h) => (
              <th key={h} scope="col" className="py-3 pr-4 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-line">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-3 pr-4 font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="py-3 pr-4 tabular-nums text-ink-soft">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SizeGuidePage() {
  return (
    <>
      <div className="wrap py-8 md:py-12">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-4 max-w-3xl text-5xl italic md:text-6xl">Find the size that actually fits</h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">
          You need a soft measuring tape and a mirror. All sizes on this site follow the measurements below.
        </p>
        <div className="mt-9">
          <SizeCalculator />
        </div>
      </div>

      <div className="wrap grid gap-12 py-10 md:grid-cols-2 md:gap-16 md:py-14">
        <Table caption="Women: panties, nightwear and shapewear" head={["Size", "Bust (in)", "Waist (in)", "Hip (in)"]} rows={WOMEN} />
        <Table caption="Men: boxers, briefs and vests" head={["Size", "Waist (in)", "Chest (in)"]} rows={MEN} />
      </div>

      <section className="wrap pb-16 md:pb-24" aria-labelledby="size-faq-title">
        <h2 id="size-faq-title" className="text-4xl">
          Sizing questions
        </h2>
        <dl className="mt-7 grid gap-8 md:grid-cols-3">
          {FAQS.map((f) => (
            <div key={f.q} className="border-t border-gold pt-5">
              <dt className="text-lg font-medium">{f.q}</dt>
              <dd className="mt-2 text-ink-soft">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
      <JsonLd data={faqLd(FAQS)} />
      <JsonLd data={breadcrumbLd(crumbs)} />
    </>
  );
}
