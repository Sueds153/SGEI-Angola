"use client";

import { useState } from "react";
import { TrendingUp, Calculator, ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { formatKzAmount } from "@/lib/money";

interface PresetCategory {
  id: string;
  name: string;
  avgItemCostKz: number;      // Custo médio por peça já com frete e alfândega
  avgRetailPriceKz: number;    // Preço típico de revenda no mercado angolano
}

const categories: PresetCategory[] = [
  {
    id: "shein-clothing",
    name: "Vestuário Feminino SHEIN",
    avgItemCostKz: 9500,
    avgRetailPriceKz: 22000,
  },
  {
    id: "shoes-sneakers",
    name: "Calçado e Sapatilhas",
    avgItemCostKz: 18500,
    avgRetailPriceKz: 42000,
  },
  {
    id: "bags-accessories",
    name: "Bolsas e Acessórios",
    avgItemCostKz: 7500,
    avgRetailPriceKz: 19000,
  },
  {
    id: "electronics",
    name: "Gadgets e Relógios",
    avgItemCostKz: 14000,
    avgRetailPriceKz: 32000,
  },
];

export default function ResellerProfitCalculator() {
  const [selectedCatId, setSelectedCatId] = useState(categories[0].id);
  const [quantity, setQuantity] = useState(10);

  const activeCategory = categories.find((c) => c.id === selectedCatId) || categories[0];

  const totalCostKz = activeCategory.avgItemCostKz * quantity;
  const totalRevenueKz = activeCategory.avgRetailPriceKz * quantity;
  const netProfitKz = totalRevenueKz - totalCostKz;
  const roiPercentage = Math.round((netProfitKz / totalCostKz) * 100);

  return (
    <section
      className="py-14 sm:py-20 bg-ink-50/70 border-t border-ink-200"
      aria-labelledby="calculator-heading"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabeçalho */}
        <div className="max-w-3xl mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 mb-3">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Feito para Lojistas e Empreendedores Angolanos</span>
          </div>
          <h2
            id="calculator-heading"
            className="text-2xl sm:text-4xl font-semibold text-ink-950 tracking-tight leading-tight"
          >
            Simulador de Lucro para Revenda em Angola
          </h2>
          <p className="mt-3 text-sm sm:text-base text-ink-600 leading-relaxed">
            Descobre quanto podes lucrar ao importar produtos procurados no estrangeiro e revendê-los
            no teu negócio em Luanda ou nas províncias.
          </p>
        </div>

        {/* Card Interativo Principal */}
        <div className="rounded-2xl border border-ink-200 bg-white p-6 sm:p-10 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Controlos: Categoria e Quantidade */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-500 mb-3">
                  Escolhe o nicho de produto
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {categories.map((cat) => {
                    const isSelected = cat.id === selectedCatId;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatId(cat.id)}
                        className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-brand-600 bg-brand-50/70 text-brand-950 ring-1 ring-brand-500 font-semibold"
                            : "border-ink-200 bg-white text-ink-700 hover:border-ink-300"
                        }`}
                      >
                        <span className="block text-xs sm:text-sm">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slider de Quantidade */}
              <div>
                <div className="flex items-center justify-between gap-4 mb-2">
                  <label htmlFor="quantity-slider" className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                    Quantidade de artigos a importar
                  </label>
                  <span className="text-sm font-bold text-brand-600 tabular-nums">
                    {quantity} unidades
                  </span>
                </div>
                <input
                  id="quantity-slider"
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full h-2 bg-ink-200 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
                <div className="flex justify-between text-[11px] text-ink-400 mt-1">
                  <span>5 peças (teste)</span>
                  <span>50 peças</span>
                  <span>100 peças (lote)</span>
                </div>
              </div>

              <div className="pt-2 text-xs text-ink-500 leading-relaxed">
                Valores calculados com base nas cotações médias praticadas nas principais lojas de revenda
                em Luanda (Instagram, WhatsApp e mercados urbanos).
              </div>
            </div>

            {/* Painel de Resultados (Estilo Apple Finance / Lucro Projetado) */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-ink-200 bg-ink-50 p-6 sm:p-8 space-y-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-500">
                    Projeção de Lucro Líquido
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl sm:text-4xl font-extrabold text-emerald-600 tracking-tight tabular-nums">
                      {formatKzAmount(netProfitKz)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      +{roiPercentage}%
                    </span>
                  </div>
                  <p className="text-xs text-ink-500 mt-1">
                    Retorno líquido estimado para {quantity} unidades revendidas em Angola.
                  </p>
                </div>

                {/* Discriminação de Custos */}
                <div className="border-t border-ink-200 pt-4 space-y-3 text-xs sm:text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-600">Custo Total ImportEasy (frete e taxas incluídos):</span>
                    <span className="font-semibold text-ink-900 tabular-nums">
                      {formatKzAmount(totalCostKz)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-ink-600">Faturação Estimada de Revenda:</span>
                    <span className="font-semibold text-ink-900 tabular-nums">
                      {formatKzAmount(totalRevenueKz)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-ink-200 pt-2 font-semibold">
                    <span className="text-brand-900">Lucro por Peça Estimado:</span>
                    <span className="text-emerald-700 tabular-nums">
                      +{formatKzAmount(Math.round(netProfitKz / quantity))} / peça
                    </span>
                  </div>
                </div>

                <Link
                  href="/importar"
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-[0.985] text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
                >
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                  <span>Simular os teus Produtos Reais</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
