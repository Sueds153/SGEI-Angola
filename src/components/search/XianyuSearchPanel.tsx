"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { usePricingConfig } from "@/hooks/usePricingConfig";
import { clientCalculatePrice, formatCents } from "@/lib/pricing-client";
import type { XianyuCuratedItem, XianyuRiskLevel, XianyuSearchResponse } from "@/lib/xianyu/types";

interface XianyuSearchPanelProps {
  query: string;
  initialData?: XianyuSearchResponse | null;
}

const RISK_FILTERS: Array<{ id: "ALL" | XianyuRiskLevel; label: string }> = [
  { id: "ALL", label: "Todos os vendedores confiáveis" },
  { id: "SAFE", label: "Sem alertas" },
  { id: "CAUTION", label: "Com alertas de estado" },
];

export function XianyuSearchPanel({ query, initialData = null }: XianyuSearchPanelProps) {
  const cfg = usePricingConfig();
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-PT").replace(/\s+/g, " ");
  const [searchResult, setSearchResult] = useState<{
    query: string;
    data: XianyuSearchResponse | null;
    error: string | null;
  }>({ query: "", data: null, error: null });
  const [riskFilter, setRiskFilter] = useState<"ALL" | XianyuRiskLevel>("ALL");
  const [sortBy, setSortBy] = useState<"relevance" | "price-asc" | "price-desc">("relevance");

  const hasMatchingInitialData = Boolean(initialData && initialData.normalizedQuery === normalizedQuery);
  const data = hasMatchingInitialData
    ? initialData
    : searchResult.query === normalizedQuery
      ? searchResult.data
      : null;
  const error = searchResult.query === normalizedQuery ? searchResult.error : null;
  const loading = Boolean(normalizedQuery && !data && !error);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || hasMatchingInitialData) return;

    let cancelled = false;

    fetch(`/api/search/xianyu?q=${encodeURIComponent(trimmed)}`)
      .then(async (res) => {
        const json = (await res.json()) as XianyuSearchResponse & { error?: string };
        if (cancelled) return;
        if (!res.ok && res.status !== 403) {
          throw new Error(json.error || "Não foi possível pesquisar na Xianyu.");
        }
        setSearchResult({ query: normalizedQuery, data: json, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSearchResult({
          query: normalizedQuery,
          data: null,
          error: err instanceof Error ? err.message : "Erro ao consultar a Xianyu.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [query, normalizedQuery, hasMatchingInitialData]);

  const items = data?.items ? [...data.items] : [];
  const filteredItems = riskFilter === "ALL"
    ? items
    : items.filter((item) => item.riskLevel === riskFilter);
  if (sortBy === "price-asc") filteredItems.sort((a, b) => a.priceCny - b.priceCny);
  else if (sortBy === "price-desc") filteredItems.sort((a, b) => b.priceCny - a.priceCny);
  else filteredItems.sort((a, b) => b.relevanceScore - a.relevanceScore);

  if (!query.trim()) {
    return (
      <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-5 py-12 text-center sm:px-10">
        <Sparkles aria-hidden="true" className="mx-auto h-8 w-8 text-emerald-700" />
        <h3 className="mt-3 text-lg font-bold text-ink-900">
          Pesquisa inteligente na Xianyu (China)
        </h3>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink-600">
          Escreve o que procuras na barra acima (ex.: <span className="font-semibold">iPhone 13</span>,{" "}
          <span className="font-semibold">iPhone 12</span>, <span className="font-semibold">AirPods Pro</span> ou{" "}
          <span className="font-semibold">MacBook Air</span>). A nossa IA traduz para chinês, filtra riscos comuns e converte o preço para Kwanzas.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-ink-200 bg-white p-8 text-center shadow-sm">
        <Loader2 aria-hidden="true" className="mx-auto h-8 w-8 animate-spin text-emerald-700" />
        <p className="mt-3 text-base font-semibold text-ink-950">
          A pesquisar &ldquo;{query}&rdquo; na Xianyu...
        </p>
        <p className="mt-1 text-sm text-ink-500">
          A traduzir termos para chinês, verificar reputação dos vendedores e converter preços para Kwanzas.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-64 animate-pulse rounded-2xl bg-ink-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center text-red-900">
        <AlertTriangle aria-hidden="true" className="mx-auto h-7 w-7 text-red-700" />
        <h3 className="mt-2 text-base font-bold">{error}</h3>
        <p className="mt-1 text-sm text-red-800">
          Podes também colar diretamente o link de um produto da Goofish/Xianyu na página de importação.
        </p>
        <Link
          href="/importar"
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-red-700 px-5 text-sm font-semibold text-white transition hover:bg-red-800"
        >
          Colar link do produto <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (data && !data.access.allowed) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center sm:p-8">
        <Lock aria-hidden="true" className="mx-auto h-8 w-8 text-amber-800" />
        <h3 className="mt-3 text-lg font-bold text-amber-950">
          {data.access.reason === "SUBSCRIPTION_REQUIRED"
            ? "Pesquisa Xianyu exclusiva para assinantes ativos"
            : data.access.periodType === "MONTHLY"
              ? "Usaste as pesquisas incluídas neste período"
              : "Usaste as duas pesquisas gratuitas de hoje"}
        </h3>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-amber-900">
          {data.access.requiresLogin
            ? "Podes voltar amanhã para as tuas pesquisas gratuitas ou criar uma conta de cliente para pedir um plano mensal."
            : "A cache continua gratuita. Para mais pesquisas novas, escolhe um plano mensal na tua conta de cliente."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/conta?plano=PRO#dados-conta"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink-950 px-5 text-sm font-bold text-white transition hover:bg-ink-800"
          >
            Ver planos e entrar como cliente
          </Link>
          <Link
            href="/importar"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-300 bg-white px-5 text-sm font-semibold text-amber-950 transition hover:bg-amber-100"
          >
            Colar link diretamente
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-900">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Pesquisa traduzida e analisada
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 border border-emerald-200">
              {data.cached ? "Cache rápida" : "Análise IA concluída"}
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 border border-emerald-200">
              Restam {data.access.remainingToday} de {data.access.dailyLimit} buscas hoje
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 border border-emerald-200">
              Até 10 anúncios confiáveis
            </span>
          </div>
          {data.filteredOutCount > 0 && (
            <p className="text-xs text-emerald-900/80">
              Foram excluídos {data.filteredOutCount}{" "}
              {data.filteredOutCount === 1 ? "anúncio por confiança, relevância ou limite" : "anúncios por confiança, relevância ou limite"}.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {RISK_FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setRiskFilter(option.id)}
              className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold transition sm:w-auto sm:rounded-full sm:py-1.5 sm:text-xs ${
                riskFilter === option.id
                  ? "bg-ink-950 text-white"
                  : "bg-white text-ink-700 border border-ink-200 hover:bg-ink-50"
              }`}
            >
              {option.label}
            </button>
          ))}
          <select
            aria-label="Ordenar resultados Xianyu"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "relevance" | "price-asc" | "price-desc")}
            className="min-h-11 w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm font-semibold text-ink-800 sm:w-auto sm:rounded-full sm:py-1.5 sm:text-xs"
          >
            <option value="relevance">Mais relevantes</option>
            <option value="price-asc">Menor preço</option>
            <option value="price-desc">Maior preço</option>
          </select>
        </div>
      </div>

      {data.isDemoData && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          Resultados de pré-visualização: configura <code>APIFY_API_TOKEN</code> (ou <code>ONEBOUND_API_KEY</code>) no ambiente para consultar anúncios reais da Xianyu em tempo real.
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ink-300 bg-ink-50 px-5 py-10 text-center">
          <p className="text-base font-semibold text-ink-900">
            Nenhum anúncio elegível corresponde aos filtros selecionados.
          </p>
          <p className="mt-1 text-sm text-ink-600">
            Experimenta manter &ldquo;Todos os vendedores confiáveis&rdquo; seleccionado ou pesquisar outro modelo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <XianyuItemCard key={item.externalId} item={item} cfg={cfg} />
          ))}
        </div>
      )}
    </div>
  );
}

function XianyuItemCard({
  item,
  cfg,
}: {
  item: XianyuCuratedItem;
  cfg: ReturnType<typeof usePricingConfig>;
}) {
  const [imgError, setImgError] = useState(false);
  const cleanId = item.externalId.replace(/^xianyu-/, "");
  const totalCents = cfg
    ? clientCalculatePrice(
        {
          productPrice: item.priceCny,
          productCurrency: "CNY",
          quantity: 1,
          weightGrams: 450,
        },
        cfg
      ).totalCents
    : null;

  const riskBadge =
    item.riskLevel === "SAFE"
      ? {
          label: "Vendedor Verificado",
          classes: "bg-emerald-100 text-emerald-900 border-emerald-200",
          Icon: CheckCircle2,
        }
      : item.riskLevel === "HIGH_RISK"
        ? {
            label: "Risco Elevado",
            classes: "bg-red-100 text-red-900 border-red-200",
            Icon: ShieldAlert,
          }
        : {
            label: "Confirmar Estado",
            classes: "bg-amber-100 text-amber-900 border-amber-200",
            Icon: AlertTriangle,
          };

  const RiskIcon = riskBadge.Icon;
  const image = item.defaultImage || item.images[0];

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="relative aspect-[4/3] bg-ink-100">
        {image && !imgError ? (
          <img
            src={image}
            alt={item.titlePt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-ink-300">
            <ShoppingBag className="h-10 w-10" />
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-ink-900 shadow-sm">
            Xianyu
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${riskBadge.classes}`}
          >
            <RiskIcon className="h-3 w-3" />
            {riskBadge.label}
          </span>
        </div>

        {item.batteryHealth && (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-ink-950/85 px-2.5 py-1 text-[11px] font-semibold text-white">
            Bateria {item.batteryHealth}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-bold text-ink-950">{item.titlePt}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-ink-600">{item.conditionSummary}</p>

        <div className="mt-3 rounded-xl bg-ink-50 p-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-extrabold text-ink-950 tabular-nums">
              {totalCents != null ? formatCents(totalCents) : "A calcular..."}
            </span>
            <span className="text-xs font-semibold text-ink-500 tabular-nums">
              ¥{item.priceCny.toFixed(0)} CNY
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-ink-500">
            Estimativa com taxas, logística e entrega em Angola
          </p>
        </div>

        <div className="mt-3 space-y-1 text-xs text-ink-600">
          {item.sellerName && (
            <p className="truncate">
              Vendedor: <span className="font-medium text-ink-900">{item.sellerName}</span>
              {item.sellerCredit ? ` · ${item.sellerCredit}` : ""}
            </p>
          )}
          {(item.location || item.sellerSales > 0) && (
            <p className="text-ink-500">
              {item.location ? `${item.location} · ` : ""}
              {item.sellerSales} vendas registadas
            </p>
          )}
        </div>

        {item.riskAlerts.length > 0 && (
          <ul className="mt-2.5 space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-950">
            {item.riskAlerts.slice(0, 2).map((alert, idx) => (
              <li key={idx}>• {alert}</li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-4">
          <Link
            href={`/produto/externo/xianyu-${encodeURIComponent(cleanId)}?url=${encodeURIComponent(item.sourceUrl)}`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white transition hover:bg-primary-700"
          >
            Ver detalhes e encomendar
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
