import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/settings";

export const alt = "Store preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default social preview, drawn from the store name, tagline and theme colours. */
export default async function OpengraphImage() {
  const { store, theme } = await getSettings();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          padding: 80,
          color: "#fff8f5",
          background: `radial-gradient(circle at 78% 30%, ${theme.rose} 0%, ${theme.roseDeep} 32%, ${theme.ink} 68%)`,
        }}
      >
        <div style={{ fontSize: 132, fontStyle: "italic", letterSpacing: -3, lineHeight: 1 }}>{store.name}</div>
        <div style={{ fontSize: 44, marginTop: 22, opacity: 0.92 }}>{store.tagline}</div>
        <div style={{ fontSize: 28, marginTop: 34, opacity: 0.75 }}>Cash on delivery across Pakistan. Plain, unmarked packaging.</div>
      </div>
    ),
    size,
  );
}
