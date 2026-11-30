"use client";

import { Check, X, ShieldAlert, Sparkles } from "lucide-react";

interface ComparisonRow {
  aspect: string;
  traditional: string;
  importEasy: string;
}

const comparisonData: ComparisonRow[] = [
  {
    aspect: "Pagamento do artigo",
    traditional: "Cartão Visa ou Mastercard com taxas bancárias de 15% a 25% e limites baixos.",
    importEasy: "Multicaixa Express ou referência bancária em Kwanzas ao câmbio do dia.",
  },
  {
    aspect: "Desalfandegamento em Luanda",
    traditional: "Idas ao Aeroporto 4 de Fevereiro, burocracia aduaneira e taxas surpresa à chegada.",
    importEasy: "100% desalfandegado e desembaraçado pela nossa equipa de logística.",
  },
  {
    aspect: "Câmbio e imprevisibilidade",
    traditional: "Risco de desvalorização cambial entre o dia da compra e a entrega.",
    importEasy: "Preço travado na simulação. Se o câmbio subir amanhã, não pagas mais um Kwanza.",
  },
  {
    aspect: "Artigo errado ou danificado",
    traditional: "Sem canal de devolução eficaz para a China ou Europa; o dinheiro fica perdido.",
    importEasy: "Inspeção prévia no entreposto internacional e suporte de garantia local em Angola.",
  },
  {
    aspect: "Entrega da encomenda",
    traditional: "Levantamento em balcão postal ou terminais de carga com longas filas.",
    importEasy: "Entrega direta na tua morada em Luanda ou despacho expresso para as províncias.",
  },
];

export default function ComparisonSection() {
  return (
    <section
      className="py-14 sm:py-20 bg-white border-t border-ink-200"
      aria-labelledby="comparison-heading"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabeçalho */}
        <div className="max-w-3xl mb-10 sm:mb-14">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-brand-600 mb-2.5">
            Decisão Clara e Transparente
          </p>
          <h2
            id="comparison-heading"
            className="text-2xl sm:text-4xl font-semibold text-ink-950 tracking-tight leading-tight"
          >
            Importar por conta própria vs Comprar com a ImportEasy
          </h2>
          <p className="mt-3 text-sm sm:text-base text-ink-600 leading-relaxed">
            Muitos revendedores em Angola tentam importar sozinhos e acabam por gastar o dobro
            em comissões bancárias e dores de cabeça na alfândega. Vê as diferenças práticas.
          </p>
        </div>

        {/* Tabela Comparativa em Cards Mobile-First */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {/* Coluna 1: Método Tradicional Sozinho */}
          <div className="rounded-2xl border border-ink-200 bg-ink-50/50 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-500">
                    Método Tradicional
                  </span>
                  <h3 className="text-lg sm:text-xl font-semibold text-ink-900 mt-0.5">
                    Importar sozinho com cartão bancário
                  </h3>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-200 text-ink-700">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-5">
                {comparisonData.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-900">{item.aspect}</p>
                      <p className="text-xs sm:text-sm text-ink-600 mt-0.5 leading-relaxed">
                        {item.traditional}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-ink-200 text-xs text-ink-500">
              Custo real imprevisível devido a taxas cambiais e retenção alfandegária.
            </div>
          </div>

          {/* Coluna 2: ImportEasy (Destaque Premium Estilo Apple) */}
          <div className="relative rounded-2xl border-2 border-brand-600 bg-white p-6 sm:p-8 shadow-xl flex flex-col justify-between ring-4 ring-brand-500/10">
            {/* Badge de Recomendado */}
            <div className="absolute -top-3.5 right-6 inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
              <Sparkles className="h-3 w-3 text-brand-200" aria-hidden="true" />
              <span>Solução Segura e Sem Riscos</span>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    Com a ImportEasy
                  </span>
                  <h3 className="text-lg sm:text-xl font-semibold text-ink-950 mt-0.5">
                    Intermediação completa até à tua porta
                  </h3>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Check className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-5">
                {comparisonData.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-brand-900">{item.aspect}</p>
                      <p className="text-xs sm:text-sm text-ink-700 mt-0.5 leading-relaxed font-medium">
                        {item.importEasy}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-ink-100 flex items-center justify-between text-xs text-brand-800 font-medium">
              <span>Preço 100% fechado em Kwanzas antes de efetuar qualquer pagamento.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
