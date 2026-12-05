import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/pk";

export function WhatsAppFab({ number, storeName }: { number: string; storeName: string }) {
  if (!number) return null;
  return (
    <a
      href={whatsappLink(number, `Assalam o Alaikum, I have a question about ${storeName}.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      data-fab=""
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 grid size-14 place-items-center rounded-full bg-[#1faa53] text-white shadow-lg shadow-black/20 transition-transform duration-300 ease-silk hover:scale-105 print:hidden"
    >
      <MessageCircle className="size-7" aria-hidden="true" />
    </a>
  );
}
