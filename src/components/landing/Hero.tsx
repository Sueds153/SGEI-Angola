"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Clipboard, Check, Search, Link2 } from "lucide-react";

function looksLikeUrl(value: string): boolean {
  const v = value.trim();
  if (!v || /\s/.test(v)) return false;
  return /^https?:\/\//i.test(v) || /^(www\.)?[a-z0-9-]+(\.[a-z]{2,})(\/|\?|$)/i.test(v);
}

// Lojas disponíveis
const stores = [
  { name: "SHEIN" },
  { name: "AliExpress" },
  { name: "Zara" },
  { name: "Vinted" },
  { name: "Xianyu", href: "/pesquisa?store=XIANYU" },
  { name: "Amazon" },
];

// Trust badges abaixo do CTA
const badges = [
  { label: "Pagamento em Kwanzas", sub: "Multicaixa Express ou banco" },
  { label: "Preço final travado", sub: "Sem surpresas na alfândega" },
  { label: "Entrega em Angola", sub: "Luanda e províncias" },
];

// Hook: detecta se um elemento entrou no viewport
function useInView(ref: React.RefObject<Element | null>, options = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.disconnect();
      }
    }, { threshold: 0.1, ...options });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

export default function Hero() {
  const router = useRouter();
  const [heroMode, setHeroMode] = useState<"link" | "xianyu">("link");
  const [productUrl, setProductUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [focused, setFocused] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Scroll-linked parallax
  const heroRef = useRef<HTMLElement>(null);
  const [scrollY, setScrollY] = useState(0);

  // Badge counter animation
  const badgesRef = useRef<HTMLDivElement>(null);
  const badgesInView = useInView(badgesRef);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Scroll parallax — apenas desktop (não prejudica UX mobile)
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleSimulate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = productUrl.trim();
    if (!trimmed) {
      router.push(heroMode === "xianyu" ? "/pesquisa?store=XIANYU" : "/importar");
      return;
    }
    if (heroMode === "xianyu" || !looksLikeUrl(trimmed)) {
      router.push(`/pesquisa?q=${encodeURIComponent(trimmed)}&store=XIANYU`);
      return;
    }
    router.push(`/importar?url=${encodeURIComponent(trimmed)}`);
  };

  const handlePaste = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setProductUrl(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }
    } catch {
      // Clipboard bloqueado
    }
  };

  // Parallax suave: headline sobe levemente ao scroll (estilo Apple)
  const parallaxY = typeof window !== "undefined" && window.innerWidth >= 768
    ? Math.min(scrollY * 0.18, 60)
    : 0;

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden bg-white pt-10 pb-12 sm:pt-16 sm:pb-20 border-b border-ink-100"
      aria-label="Importar produtos internacionais para Angola"
    >
      {/* Fundo decorativo subtil — gradiente radial estilo Apple */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full opacity-[0.035]"
          style={{
            background: "radial-gradient(ellipse at center, #2563eb 0%, transparent 70%)",
          }}
        />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── HEADLINE BLOCK com parallax ── */}
        <div
          className="max-w-3xl mb-8 sm:mb-10"
          style={{
            transform: mounted ? `translateY(-${parallaxY}px)` : undefined,
            transition: "transform 0.1s linear",
            willChange: "transform",
          }}
        >
          {/* Overline sóbrio e editorial */}
          <p
            className="text-xs font-semibold tracking-[0.14em] uppercase text-ink-500 mb-3"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateY(0)" : "translateY(10px)",
              transition: "opacity 0.6s cubic-bezier(0.22,1,0.36,1), transform 0.6s cubic-bezier(0.22,1,0.36,1)",
              transitionDelay: "60ms",
            }}
          >
            Importação para Angola
          </p>

          {/* H1 — máximo impacto visual */}
          <h1
            className="apple-headline text-ink-950 mb-4"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateY(0) scale(1)" : "translateY(28px) scale(0.98)",
              filter: mounted ? "blur(0px)" : "blur(6px)",
              transition: "opacity 0.75s cubic-bezier(0.22,1,0.36,1), transform 0.75s cubic-bezier(0.22,1,0.36,1), filter 0.75s cubic-bezier(0.22,1,0.36,1)",
              transitionDelay: "140ms",
            }}
          >
            Compra lá fora.{" "}
            <span
              className="text-brand-600"
              style={{ display: "inline-block" }}
            >
              Recebe em Angola.
            </span>
          </h1>

          {/* Subtítulo */}
          <p
            className="text-base sm:text-lg text-ink-600 max-w-2xl leading-relaxed"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? "translateY(0)" : "translateY(16px)",
              transition: "opacity 0.65s cubic-bezier(0.22,1,0.36,1), transform 0.65s cubic-bezier(0.22,1,0.36,1)",
              transitionDelay: "240ms",
            }}
          >
            Sem cartão internacional. Paga em Kwanzas por Multicaixa e nós
            compramos, desalfandegamos e entregamos.
          </p>
        </div>

        {/* ── FORM CARD — principal CTA ── */}
        <div
          id="hero-form-anchor"
          style={{
            opacity: mounted ? 1 : 0,
            transform: mounted ? "translateY(0) scale(1)" : "translateY(20px) scale(0.98)",
            transition: "opacity 0.65s cubic-bezier(0.22,1,0.36,1), transform 0.65s cubic-bezier(0.22,1,0.36,1)",
            transitionDelay: "320ms",
          }}
        >
          <div
            className="bg-white rounded-2xl border max-w-xl transition-shadow duration-300"
            style={{
              borderColor: focused ? "var(--color-brand-400)" : "var(--color-ink-200)",
              boxShadow: focused
                ? "0 0 0 4px rgba(37,99,235,0.08), 0 4px 24px rgba(0,0,0,0.06)"
                : "0 2px 12px rgba(0,0,0,0.04)",
            }}
          >
            <form onSubmit={handleSimulate} className="p-3 sm:p-4 flex flex-col gap-2.5">
              {/* Alternador: Colar Link vs Pesquisa por Palavras (Xianyu) */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1" role="tablist" aria-label="Modo de pesquisa">
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroMode === "link"}
                  onClick={() => setHeroMode("link")}
                  className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                    heroMode === "link"
                      ? "bg-white text-ink-950 shadow-sm"
                      : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Colar Link
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroMode === "xianyu"}
                  onClick={() => setHeroMode("xianyu")}
                  className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                    heroMode === "xianyu"
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  Pesquisar na Xianyu
                </button>
              </div>

              {/* Input URL ou Palavra-chave */}
              <label htmlFor="hero-product-url" className="sr-only">
                {heroMode === "xianyu"
                  ? "Escreve o produto que queres pesquisar na Xianyu"
                  : "Link do produto ou palavra-chave que pretende importar"}
              </label>
              <div className="relative flex items-center rounded-xl border border-ink-200 bg-ink-50 focus-within:bg-white focus-within:border-brand-400 transition-colors duration-200">
                <input
                  id="hero-product-url"
                  type="text"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder={
                    heroMode === "xianyu"
                      ? "Ex.: iPhone 13, AirPods Pro, MacBook Air…"
                      : "Cola um link ou escreve um produto (ex.: iPhone 13)…"
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full py-3.5 pl-4 pr-20 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 outline-none"
                />
                {heroMode === "link" && (
                  <button
                    type="button"
                    onClick={handlePaste}
                    className="absolute right-2 h-9 px-2.5 rounded-lg border border-ink-200 bg-white text-xs font-semibold text-ink-700 hover:bg-ink-50 active:scale-95 flex items-center gap-1.5 transition-all duration-150"
                    title="Colar da área de transferência"
                  >
                    {copied
                      ? <Check className="w-3.5 h-3.5 text-emerald-600" />
                      : <Clipboard className="w-3.5 h-3.5 text-ink-500" />}
                    <span aria-live="polite" aria-atomic="true">
                      {copied ? "Copiado" : "Colar"}
                    </span>
                  </button>
                )}
              </div>

              {/* Botão CTA principal */}
              <button
                type="submit"
                className="group relative w-full py-4 px-6 rounded-xl bg-brand-600 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 overflow-hidden transition-all duration-200 hover:bg-brand-700 active:scale-[0.985] active:bg-brand-800"
                style={{
                  boxShadow: "0 2px 12px rgba(37,99,235,0.3), inset 0 1px 0 rgba(255,255,255,0.08)",
                }}
              >
                {/* Shimmer hover ao estilo Apple */}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  style={{
                    background: "linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.08) 50%, transparent 80%)",
                  }}
                />
                <span className="relative">
                  {heroMode === "xianyu" ? "Pesquisar por palavras na Xianyu" : "Ver preço total em Kwanzas"}
                </span>
                <ArrowRight className="relative cta-arrow w-4 h-4" />
              </button>

              {/* Texto de reassurance */}
              <p className="text-center text-xs text-ink-500">
                O valor final é confirmado <strong className="font-medium text-ink-700">antes de qualquer pagamento</strong>
              </p>
            </form>

            {/* Lojas disponíveis */}
            <div className="px-3 sm:px-4 pb-3.5 flex items-center gap-3 border-t border-ink-100 pt-3">
              <span className="text-[11px] font-medium text-ink-400 shrink-0">Lojas:</span>
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Lojas disponíveis">
                {stores.map((store, i) => (
                  <li
                    key={store.name}
                    className="flex items-center gap-3 text-[11px] font-semibold text-ink-600"
                    style={{
                      opacity: mounted ? 1 : 0,
                      transition: "opacity 0.4s ease",
                      transitionDelay: `${400 + i * 60}ms`,
                    }}
                  >
                    {i > 0 && <span aria-hidden="true" className="h-2.5 w-px bg-ink-200" />}
                    {store.href ? (
                      <Link href={store.href} className="text-emerald-700 underline underline-offset-2 hover:text-emerald-800">
                        {store.name}
                      </Link>
                    ) : (
                      store.name
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* ── TRUST BADGES com stagger ── */}
        <div
          ref={badgesRef}
          className="mt-6 grid grid-cols-3 gap-2 max-w-xl"
        >
          {badges.map((badge, i) => (
            <div
              key={badge.label}
              className="flex flex-col py-3 border-t border-ink-200"
              style={{
                opacity: badgesInView ? 1 : 0,
                transform: badgesInView ? "translateY(0)" : "translateY(12px)",
                transition: "opacity 0.5s cubic-bezier(0.22,1,0.36,1), transform 0.5s cubic-bezier(0.22,1,0.36,1)",
                transitionDelay: `${i * 100}ms`,
              }}
            >
              <strong className="text-xs font-semibold text-ink-900 leading-tight">
                {badge.label}
              </strong>
              <span className="text-[11px] text-ink-500 mt-0.5 leading-tight">
                {badge.sub}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
