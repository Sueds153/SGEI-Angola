"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Link as LinkIcon } from "lucide-react";

export default function StickyCTA() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const anchor = document.getElementById("hero-form-anchor");
    if (!anchor || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        // Mostra o botão flutuante apenas quando o formulário do Hero tiver subido além do topo da janela
        const isPastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        setVisible(isPastHero);
      },
      {
        threshold: 0,
        rootMargin: "-20px 0px 0px 0px",
      }
    );

    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  const handleClick = () => {
    const input = document.getElementById("hero-product-url") as HTMLInputElement | null;
    if (input) {
      input.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => input.focus(), 350);
    } else {
      router.push("/importar");
    }
  };

  return (
    <aside
      aria-label="Acesso rápido ao simulador"
      className={`fixed bottom-0 left-0 right-0 z-40 sm:hidden border-t border-ink-200/80 bg-white/95 backdrop-blur-md shadow-[0_-8px_24px_rgba(0,0,0,0.08)] px-4 pt-3 safe-area-bottom transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? "translate-y-0 opacity-100 pointer-events-auto"
          : "translate-y-full opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex items-center gap-3 pb-2.5">
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 active:bg-brand-800 active:scale-[0.985] text-white font-semibold text-sm flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(37,99,235,0.25)] transition-all duration-150 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <LinkIcon className="w-4 h-4 text-white/80 shrink-0" aria-hidden="true" />
            <span className="truncate">Calcular Preço em Kwanzas</span>
          </span>
          <span className="flex items-center gap-1 text-xs font-medium text-white/90 shrink-0">
            <span>Começar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>
      </div>
    </aside>
  );
}
