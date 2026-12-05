import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Jost } from "next/font/google";
import { getSettings } from "@/lib/settings";
import { shareImage } from "@/lib/cloudinary-url";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { seo, store } = await getSettings();
  const ogImage = seo.ogImage ? shareImage(seo.ogImage) : "/opengraph-image";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seo.defaultTitle, template: seo.titleTemplate },
    description: seo.defaultDescription,
    keywords: seo.keywords,
    applicationName: store.name,
    alternates: { canonical: "/" },
    robots: seo.indexable ? { index: true, follow: true } : { index: false, follow: false },
    verification: seo.googleVerification ? { google: seo.googleVerification } : undefined,
    openGraph: {
      type: "website",
      siteName: store.name,
      locale: "en_PK",
      url: SITE_URL,
      title: seo.defaultTitle,
      description: seo.defaultDescription,
      images: [{ url: ogImage, width: 1200, height: 630, alt: store.name }],
    },
    twitter: { card: "summary_large_image", title: seo.defaultTitle, description: seo.defaultDescription },
    other: { "geo.region": "PK", "geo.placename": store.city },
    formatDetection: { telephone: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getSettings();
  return { themeColor: theme.ink, width: "device-width", initialScale: 1 };
}

const HEX = /^#[0-9a-fA-F]{3,8}$/;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { theme } = await getSettings();
  const safe = (value: string, fallback: string) => (HEX.test(value) ? value : fallback);
  const vars = {
    "--ink": safe(theme.ink, "#2a0f1f"),
    "--rose": safe(theme.rose, "#c8245c"),
    "--rose-deep": safe(theme.roseDeep, "#8e1340"),
    "--blush": safe(theme.blush, "#f8dcdc"),
    "--milk": safe(theme.milk, "#fff8f5"),
    "--gold": safe(theme.gold, "#b98a3e"),
  } as React.CSSProperties;

  return (
    <html lang="en-PK" className={`${bodoni.variable} ${jost.variable} h-full antialiased`} style={vars}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
