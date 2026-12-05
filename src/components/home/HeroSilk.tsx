"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const SilkCanvas = dynamic(() => import("./SilkCanvas"), { ssr: false });

/**
 * Loads the WebGL cloth only after the page is idle, so the headline paints
 * first. Until then (and on devices without WebGL) the CSS backdrop shows.
 */
export function HeroSilk() {
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 350));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => setMount(true), { timeout: 1500 });
    return () => cancel(id as number);
  }, []);

  return (
    <div
      className={`absolute inset-0 transition-opacity duration-[1400ms] ease-silk ${ready ? "opacity-100" : "opacity-0"}`}
    >
      {mount ? <SilkCanvas onReady={() => setReady(true)} /> : null}
    </div>
  );
}
