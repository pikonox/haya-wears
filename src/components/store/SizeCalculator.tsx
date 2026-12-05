"use client";

import Link from "next/link";
import { useState } from "react";

const CUPS = ["AA", "A", "B", "C", "D", "DD", "E", "F", "G"];

function calculate(underbustIn: number, bustIn: number) {
  // Band: underbust rounded to the nearest even number.
  let band = Math.round(underbustIn);
  if (band % 2 !== 0) band += 1;
  const diff = Math.round(bustIn - band);
  const cupIndex = Math.max(0, Math.min(CUPS.length - 1, diff));
  const cup = CUPS[cupIndex];
  const sisters = [
    cupIndex + 1 < CUPS.length && band - 2 >= 28 ? `${band - 2}${CUPS[cupIndex + 1]}` : null,
    cupIndex - 1 >= 0 ? `${band + 2}${CUPS[cupIndex - 1]}` : null,
  ].filter(Boolean) as string[];
  return { size: `${band}${cup}`, band, cup, sisters };
}

export function SizeCalculator() {
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [under, setUnder] = useState("");
  const [bust, setBust] = useState("");

  const toInches = (value: string) => {
    const n = Number(value.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) return null;
    return unit === "cm" ? n / 2.54 : n;
  };
  const u = toInches(under);
  const b = toInches(bust);
  const valid = u !== null && b !== null && u >= 24 && u <= 50 && b >= u && b - u <= 12;
  const result = valid ? calculate(u, b) : null;
  const problem =
    u !== null && b !== null && !valid
      ? b < u
        ? "The bust measurement should be larger than the under-bust one."
        : "Those numbers look unusual. Check the tape is level and you chose the right unit."
      : "";

  return (
    <div className="grid overflow-hidden rounded-[2rem] bg-ink text-milk md:grid-cols-2">
      <div className="p-7 md:p-10">
        <h2 className="text-4xl italic">Bra size calculator</h2>
        <p className="mt-3 text-milk/75">Measure over a thin, unpadded bra. Keep the tape level and snug, not tight.</p>

        <fieldset className="mt-6">
          <legend className="sr-only">Unit</legend>
          <div className="inline-flex rounded-full border border-white/25 p-1">
            {(["in", "cm"] as const).map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setUnit(x)}
                aria-pressed={unit === x}
                className={`h-10 rounded-full px-5 text-sm transition-colors ${unit === x ? "bg-milk text-ink" : "text-milk/80 hover:text-white"}`}
              >
                {x === "in" ? "Inches" : "Centimetres"}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="calc-under" className="label text-milk">
              Under the bust
            </label>
            <input
              id="calc-under"
              className="field"
              inputMode="decimal"
              value={under}
              onChange={(e) => setUnder(e.target.value)}
              placeholder={unit === "in" ? "e.g. 31" : "e.g. 79"}
            />
          </div>
          <div>
            <label htmlFor="calc-bust" className="label text-milk">
              Fullest part of the bust
            </label>
            <input
              id="calc-bust"
              className="field"
              inputMode="decimal"
              value={bust}
              onChange={(e) => setBust(e.target.value)}
              placeholder={unit === "in" ? "e.g. 35" : "e.g. 89"}
            />
          </div>
        </div>
        {problem ? (
          <p className="mt-3 text-sm text-blush" role="alert">
            {problem}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col justify-center bg-rose-deep p-7 md:p-10" aria-live="polite">
        {result ? (
          <>
            <p className="text-milk/80">Your size is</p>
            <p className="font-display text-[5.5rem] italic leading-none md:text-[7rem]">{result.size}</p>
            {result.sisters.length ? (
              <p className="mt-4 text-milk/85">
                If that is sold out, {result.sisters.join(" or ")} holds the same cup volume.
              </p>
            ) : null}
            <Link href={`/category/bras?size=${encodeURIComponent(result.size)}`} className="btn btn-light mt-7 self-start">
              Shop bras in {result.size}
            </Link>
          </>
        ) : (
          <>
            <p className="font-display text-5xl italic leading-tight">Two numbers. Thirty seconds.</p>
            <p className="mt-4 text-milk/80">Enter both measurements and your size appears here.</p>
          </>
        )}
      </div>
    </div>
  );
}
