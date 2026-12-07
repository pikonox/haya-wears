import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Store admin", template: "%s | Store admin" },
  robots: { index: false, follow: false },
};

/** Admin has its own colours (see .admin-theme in globals.css) and uses plain sans headings instead of the storefront display face. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-theme min-h-dvh flex-1 bg-milk font-sans text-ink [&_h1]:font-sans [&_h1]:tracking-normal [&_h2]:font-sans [&_h2]:tracking-normal [&_h3]:font-sans [&_h3]:tracking-normal print:bg-white">
      {children}
    </div>
  );
}
