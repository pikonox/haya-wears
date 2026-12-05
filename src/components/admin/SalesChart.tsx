"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatPKR } from "@/lib/pk";

const DAY = 24 * 60 * 60 * 1000;

/** `bin` is how many days one point on the line adds up. */
const RANGES = [
  { key: "7d", label: "7D", name: "7 days", days: 7, bin: 1, labelEvery: 1 },
  { key: "30d", label: "30D", name: "30 days", days: 30, bin: 1, labelEvery: 7 },
  { key: "90d", label: "90D", name: "90 days", days: 90, bin: 1, labelEvery: 15 },
  { key: "1y", label: "1Y", name: "52 weeks", days: 364, bin: 7, labelEvery: 8 },
] as const;

type Point = { time: number; revenue: number; orders: number };

const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
const WEEKDAY = utc({ weekday: "short" });
const DAY_MONTH = utc({ day: "numeric", month: "short" });
const FULL_DAY = utc({ weekday: "short", day: "numeric", month: "short" });

/** 0, 2.5K, 20K, 1.2M: short enough for an axis. */
function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}K`;
  return String(n);
}

/** The next round number above the highest point, so the axis reads 0 / 10K / 20K. */
function niceMax(value: number): number {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const lead = value / power;
  return (lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 2.5 ? 2.5 : lead <= 5 ? 5 : 10) * power;
}

/**
 * Sales over time on the dashboard's accent panel.
 * `revenue` and `orders` hold one number per day, oldest first, ending today;
 * `start` is the first day as yyyy-mm-dd; `previous` is the sales total of the
 * equally long period before each range, keyed by the range's number of days.
 */
export function SalesChart({
  start,
  revenue,
  orders,
  previous,
}: {
  start: string;
  revenue: number[];
  orders: number[];
  previous: Record<number, number>;
}) {
  const [rangeKey, setRangeKey] = useState<(typeof RANGES)[number]["key"]>("30d");
  const [active, setActive] = useState<number | null>(null);
  const range = RANGES.find((r) => r.key === rangeKey) ?? RANGES[1];

  const points = useMemo<Point[]>(() => {
    const first = Date.parse(`${start}T00:00:00Z`);
    const out: Point[] = [];
    for (let i = revenue.length - range.days; i < revenue.length; i += range.bin) {
      let r = 0;
      let o = 0;
      for (let j = i; j < i + range.bin; j++) {
        r += revenue[j] ?? 0;
        o += orders[j] ?? 0;
      }
      out.push({ time: first + i * DAY, revenue: r, orders: o });
    }
    return out;
  }, [start, revenue, orders, range]);

  const total = points.reduce((s, p) => s + p.revenue, 0);
  const totalOrders = points.reduce((s, p) => s + p.orders, 0);
  const before = previous[range.days] ?? 0;
  const change = before > 0 ? Math.round(((total - before) / before) * 100) : null;
  const top = niceMax(Math.max(...points.map((p) => p.revenue)));
  const last = points.length - 1;

  const x = (i: number) => (last > 0 ? (i / last) * 100 : 50);
  const y = (value: number) => (top > 0 ? 100 - (value / top) * 100 : 100);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(p.revenue).toFixed(2)}`).join(" ");

  const pointLabel = (p: Point) =>
    range.bin === 1 ? FULL_DAY.format(p.time) : `${DAY_MONTH.format(p.time)} to ${DAY_MONTH.format(p.time + (range.bin - 1) * DAY)}`;
  const tickLabel = (p: Point) => (range.days === 7 ? WEEKDAY.format(p.time) : DAY_MONTH.format(p.time));
  const shown = active === null ? null : points[active];

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    setActive(Math.round(share * last));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const from = active ?? last;
      setActive(Math.min(last, Math.max(0, from + (e.key === "ArrowLeft" ? -1 : 1))));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(last);
    } else if (e.key === "Escape") {
      setActive(null);
    }
  };

  return (
    <section aria-label="Sales over time" className="flex min-w-0 flex-col rounded-3xl bg-rose p-4 text-white sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h2 className="text-[0.95rem] font-normal">Sales, last {range.name}</h2>
        <div role="group" aria-label="Period" className="-mr-1 -mt-1.5 flex">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={r.key === rangeKey}
              onClick={() => {
                setRangeKey(r.key);
                setActive(null);
              }}
              className="group grid h-9 min-w-10 place-items-center px-1.5 text-[0.8rem] font-medium"
            >
              <span className={`border-b-2 pb-0.5 ${r.key === rangeKey ? "border-white" : "border-transparent opacity-85 group-hover:opacity-100"}`}>
                {r.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[2rem] font-medium leading-tight sm:text-4xl">{formatPKR(total)}</span>
        {change !== null && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[0.8rem] font-semibold text-[#17171a]">
            {change < 0 ? <ArrowDownRight size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
            {Math.abs(change)}%<span className="sr-only">{change < 0 ? " lower" : " higher"} than the {range.name} before</span>
          </span>
        )}
      </p>
      <p className="text-sm">
        {totalOrders} {totalOrders === 1 ? "order" : "orders"}
        {change !== null ? `, compared with the ${range.name} before` : ""}. Cancelled and returned orders are left out.
      </p>

      <div className="mt-5 flex min-h-44 flex-1 gap-2 sm:min-h-52">
        {/* Rupee scale */}
        <div aria-hidden className="relative w-9 shrink-0 text-[0.72rem] tabular-nums">
          {(top > 0 ? [top, top / 2, 0] : [0]).map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${y(tick)}%` }}>
              {compact(tick)}
            </span>
          ))}
        </div>

        <div
          role="group"
          tabIndex={0}
          aria-label={`Sales for each ${range.bin === 1 ? "day" : "week"}. Use the left and right arrow keys to read the values.`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
          className="relative min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-white"
        >
          {(top > 0 ? [top, top / 2, 0] : [0]).map((tick) => (
            <span key={tick} aria-hidden className="absolute inset-x-0 h-px bg-white/25" style={{ top: `${y(tick)}%` }} />
          ))}

          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id="sales-wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
                <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
              </linearGradient>
            </defs>
            {top > 0 && <path d={`${line} L100 100 L0 100 Z`} fill="url(#sales-wash)" />}
            <path d={line} fill="none" stroke="#ffd966" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {top === 0 && (
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[0.95rem]">No sales in this period yet.</p>
          )}

          {/* Today is always marked; the point being read gets the crosshair. */}
          {top > 0 && shown === null && (
            <span
              aria-hidden
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-rose"
              style={{ left: `${x(last)}%`, top: `${y(points[last].revenue)}%` }}
            />
          )}
          {shown && active !== null && (
            <>
              <span aria-hidden className="absolute inset-y-0 w-px -translate-x-1/2 bg-white/70" style={{ left: `${x(active)}%` }} />
              <span
                aria-hidden
                className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-rose"
                style={{ left: `${x(active)}%`, top: `${y(shown.revenue)}%` }}
              />
              <div
                className={`pointer-events-none absolute top-0 z-10 w-max max-w-[13rem] rounded-2xl bg-[#17171a] px-3.5 py-2.5 text-white shadow-lg ${
                  x(active) > 55 ? "-translate-x-full" : ""
                }`}
                style={{ left: `calc(${x(active)}% + ${x(active) > 55 ? "-0.75rem" : "0.75rem"})` }}
              >
                <p className="text-xs text-white/75">{pointLabel(shown)}</p>
                <p className="text-[1.05rem] font-medium leading-snug">{formatPKR(shown.revenue)}</p>
                <p className="text-xs text-white/75">
                  {shown.orders} {shown.orders === 1 ? "order" : "orders"}
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Dates */}
      <div aria-hidden className="relative ml-11 mt-2 h-4 text-[0.72rem]">
        {points.map((p, i) =>
          (last - i) % range.labelEvery === 0 ? (
            <span
              key={p.time}
              className={`absolute whitespace-nowrap leading-none ${i === last ? "-translate-x-full" : i === 0 ? "" : "-translate-x-1/2"}`}
              style={{ left: `${x(i)}%` }}
            >
              {tickLabel(p)}
            </span>
          ) : null,
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {shown ? `${pointLabel(shown)}: ${formatPKR(shown.revenue)}, ${shown.orders} orders` : ""}
      </p>
      {/* The same numbers as a table for screen readers. The wrapper does the hiding: a table ignores a 1px width. */}
      <div className="sr-only">
        <table>
          <caption>Sales, last {range.name}</caption>
          <thead>
            <tr>
              <th scope="col">{range.bin === 1 ? "Day" : "Week"}</th>
              <th scope="col">Sales</th>
              <th scope="col">Orders</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.time}>
                <th scope="row">{pointLabel(p)}</th>
                <td>{formatPKR(p.revenue)}</td>
                <td>{p.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
