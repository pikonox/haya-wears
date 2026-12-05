import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { store, theme } = await getSettings();
  return {
    name: store.name,
    short_name: store.name,
    description: store.description,
    start_url: "/",
    display: "standalone",
    background_color: theme.milk,
    theme_color: theme.ink,
    lang: "en-PK",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
