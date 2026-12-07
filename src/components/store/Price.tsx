import { formatPKR } from "@/lib/pk";
import { percentOff } from "@/lib/pricing";

export function Price({
  price,
  compareAt,
  size = "md",
  from = false,
}: {
  price: number;
  compareAt?: number | null;
  size?: "md" | "lg";
  /** The product has dearer colours too, so this is its lowest price. */
  from?: boolean;
}) {
  const off = percentOff(price, compareAt);
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${size === "lg" ? "text-2xl" : "text-[0.95rem]"}`}>
      <span className="font-medium">
        {from ? <span className="font-normal text-ink-mute">From </span> : null}
        {formatPKR(price)}
      </span>
      {off > 0 && compareAt ? (
        <>
          <s className={`text-ink-mute ${size === "lg" ? "text-base" : "text-sm"}`}>
            <span className="sr-only">Was </span>
            {formatPKR(compareAt)}
          </s>
          <span className={`font-medium text-rose ${size === "lg" ? "text-base" : "text-sm"}`}>{off}% off</span>
        </>
      ) : null}
    </span>
  );
}
