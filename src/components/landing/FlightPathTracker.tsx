"use client";

import { useEffect, useRef, useState } from "react";
import { Plane, PackageCheck, ShieldCheck, Truck, ArrowRight } from "lucide-react";
import Link from "next/link";

interface RouteStep {
  id: string;
  badge: string;
  location: string;
  title: string;
  description: string;
  guarantee: string;
  icon: typeof Plane;
}

const routeSteps: RouteStep[] = [
  {
    id: "step-1",
    badge: "Etapa 01",
    location: "Guangzhou · Lisboa · Madrid",
    title: "Compra segura e conferência internacional",
    description:
      "A nossa equipa adquire o artigo diretamente na loja oficial (SHEIN, AliExpress ou Vinted) e verifica o estado do pacote no entreposto internacional.",
    guarantee: "Conferência visual antes de embarcar",
    icon: PackageCheck,
  },
  {
    id: "step-2",
    badge: "Etapa 02",
    location: "Voo de Linha Regular de Carga",
    title: "Transporte aéreo prioritário",
    description:
      "As encomendas são acondicionadas em sacos de segurança selados e embarcadas em rotas aéreas regulares com destino direto a Luanda.",
    guarantee: "Rastreio em tempo real com código único",
    icon: Plane,
  },
  {
    id: "step-3",
    badge: "Etapa 03",
    location: "Aeroporto 4 de Fevereiro · Luanda",
    title: "Desalfandegamento 100% tratado por nós",
    description:
      "Não precisas de ir ao aeroporto nem lidar com a burocracia aduaneira. A nossa equipa de despacho regulariza todas as taxas da alfândega.",
    guarantee: "Custo fechado: zero cobranças surpresa à chegada",
    icon: ShieldCheck,
  },
  {
    id: "step-4",
    badge: "Etapa 04",
    location: "Luanda e 17 Províncias",
    title: "Entrega em mão ou envio interprovincial",
    description:
      "Recebes a caixa selada na tua morada em Luanda ou via parceiro de logística rodoviária para Benguela, Huambo, Lubango, Cabinda e demais províncias.",
    guarantee: "Pagamento confirmado antes da entrega final",
    icon: Truck,
  },
];

export default function FlightPathTracker() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={containerRef}
      className="py-14 sm:py-20 bg-ink-50/60 border-t border-ink-200"
      aria-labelledby="route-heading"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabeçalho da Secção */}
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-brand-600 mb-2.5">
            Logística e Desalfandegamento
          </p>
          <h2
            id="route-heading"
            className="text-2xl sm:text-4xl font-semibold text-ink-950 tracking-tight leading-tight"
          >
            O trajeto da tua encomenda até às tuas mãos em Angola
          </h2>
          <p className="mt-3 text-sm sm:text-base text-ink-600 leading-relaxed">
            Sem intermediários misteriosos nem retenções aduaneiras por resolver. Vê exatamente
            por onde passa a tua carga desde o fornecedor no estrangeiro até à tua porta.
          </p>
        </div>

        {/* Stepper Vertical / Grid Mobile-First */}
        <div className="relative">
          {/* Linha vertical contínua estilo Apple */}
          <div
            className="hidden lg:block absolute top-12 bottom-12 left-1/2 -translate-x-1/2 w-0.5 bg-ink-200"
            aria-hidden="true"
          />

          <div className="space-y-4 sm:space-y-6">
            {routeSteps.map((step, idx) => {
              const Icon = step.icon;
              const isSelected = activeStep === idx;

              return (
                <div
                  key={step.id}
                  onClick={() => setActiveStep(idx)}
                  className={`group relative rounded-2xl border p-5 sm:p-7 transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? "bg-white border-brand-500 shadow-md ring-1 ring-brand-500/20"
                      : "bg-white/80 border-ink-200 hover:border-ink-300 hover:bg-white"
                  }`}
                  style={{
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? "translateY(0)" : "translateY(16px)",
                    transition: "opacity 0.6s cubic-bezier(0.16,1,0.3,1), transform 0.6s cubic-bezier(0.16,1,0.3,1), border-color 0.2s, box-shadow 0.2s",
                    transitionDelay: `${idx * 90}ms`,
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      {/* Ícone com badge visual de etapa */}
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          isSelected
                            ? "bg-brand-600 text-white shadow-sm"
                            : "bg-ink-100 text-ink-700 group-hover:bg-ink-200"
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-[11px] font-bold tracking-wider uppercase text-brand-600">
                            {step.badge}
                          </span>
                          <span className="text-ink-300" aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-ink-500">
                            {step.location}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-semibold text-ink-950 tracking-tight">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-xs sm:text-sm text-ink-600 leading-relaxed max-w-2xl">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    {/* Selo de Garantia da Etapa */}
                    <div className="sm:self-center shrink-0">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        <span>{step.guarantee}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chamada para Ação no Fim da Rota */}
        <div className="mt-10 sm:mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-brand-200/80 bg-brand-50/50 p-5 sm:p-6">
          <div>
            <h4 className="text-sm sm:text-base font-semibold text-ink-950">
              Queres saber quanto custa colocar o teu produto em Luanda?
            </h4>
            <p className="text-xs sm:text-sm text-ink-600 mt-0.5">
              Insere o link no simulador e tem a cotação exata em Kwanzas com frete e alfândega incluídos.
            </p>
          </div>
          <Link
            href="/importar"
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-[0.98]"
          >
            <span>Simular Envio de Link</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
