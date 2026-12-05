import { Analytics } from "@/components/store/Analytics";
import { CartDrawer } from "@/components/store/CartDrawer";
import { Footer } from "@/components/store/Footer";
import { Header } from "@/components/store/Header";
import { JsonLd } from "@/components/store/JsonLd";
import { WhatsAppFab } from "@/components/store/WhatsAppFab";
import { organizationLd, websiteLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <CartDrawer freeOver={settings.shipping.freeOver} />
      <WhatsAppFab number={settings.store.whatsapp} storeName={settings.store.name} />
      <JsonLd data={organizationLd(settings)} />
      <JsonLd data={websiteLd(settings)} />
      <Analytics
        ga4Id={settings.seo.ga4Id}
        metaPixelId={settings.seo.metaPixelId}
        tiktokPixelId={settings.seo.tiktokPixelId}
      />
    </>
  );
}
