import { eq } from "drizzle-orm";
import { db } from "@/db";
import { xianyuItems, xianyuSearchCache } from "@/db/schema";
import type { SessionPayload } from "@/lib/auth";
import type { NormalizedProduct } from "@/lib/types";
import { getXianyuAccessStatus, isXianyuEnabled, releaseXianyuSearch, reserveXianyuSearch } from "./access";
import { curateXianyuItems, translateAndOptimizeXianyuQuery } from "./ai-curator";
import { fetchXianyuSearchResults } from "./client";
import {
  filterTrustedXianyuItems,
  isTrustedXianyuSeller,
  normalizeXianyuQueryKey,
  preFilterXianyuItems,
  XIANYU_MAX_SEARCH_RESULTS,
} from "./pre-filter";
import type { XianyuCuratedItem, XianyuRiskLevel, XianyuSearchResponse } from "./types";

const SEARCH_CACHE_TTL_MS = 1000 * 60 * 60 * 18; // 18 horas
const ITEM_CACHE_TTL_MS = 1000 * 60 * 60 * 48; // 48 horas

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function xianyuItemToNormalizedProduct(item: XianyuCuratedItem): NormalizedProduct {
  const cleanId = item.externalId.replace(/^xianyu-/, "");
  const alertsText =
    item.riskAlerts.length > 0
      ? `\n\nAlertas de verificação: ${item.riskAlerts.join(" · ")}`
      : "";
  const sellerText = item.sellerName
    ? `\nVendedor: ${item.sellerName}${item.sellerCredit ? ` (${item.sellerCredit})` : ""}${
        item.location ? ` · ${item.location}` : ""
      }`
    : "";

  return {
    id: `xianyu-${cleanId}`,
    externalId: cleanId,
    source: "XIANYU",
    sourceUrl: item.sourceUrl,
    name: item.titlePt,
    slug: `xianyu-${cleanId}`,
    description: `${item.descriptionPt}${sellerText}${alertsText}\n\nArtigo único em segunda mão na Xianyu (China). A disponibilidade e o estado real são confirmados pela equipa antes da compra.`,
    category: {
      id: 0,
      name: "Xianyu China",
      slug: "xianyu",
    },
    images: item.images,
    defaultImage: item.defaultImage,
    originalPriceUsd: item.priceCny,
    currency: "CNY",
    availability: "IN_STOCK",
    status: "ACTIVE",
    sku: `XY-${cleanId}`,
    variants: [],
    rating: item.riskLevel === "SAFE" ? 4.8 : item.riskLevel === "CAUTION" ? 4.2 : 3.0,
    reviewCount: item.sellerSales,
    weightGrams: 450,
    badge:
      item.riskLevel === "SAFE"
        ? "Vendedor Verificado"
        : item.riskLevel === "HIGH_RISK"
          ? "Risco Elevado"
          : "Confirmar Estado",
    verifiedSupplier: item.riskLevel === "SAFE",
    freeShipping: false,
    batteryHealth: item.batteryHealth,
    xianyuMeta: {
      titleOriginalZh: item.titleOriginalZh,
      sellerName: item.sellerName,
      sellerCredit: item.sellerCredit,
      sellerSales: item.sellerSales,
      location: item.location,
      conditionSummary: item.conditionSummary,
      riskLevel: item.riskLevel,
      riskAlerts: item.riskAlerts,
    },
  };
}

async function persistXianyuItems(items: XianyuCuratedItem[]): Promise<void> {
  const expiresAt = new Date(Date.now() + ITEM_CACHE_TTL_MS);

  for (const item of items) {
    const cleanId = item.externalId.replace(/^xianyu-/, "");
    const payload = {
      externalId: cleanId,
      sourceUrl: item.sourceUrl,
      titleOriginalZh: item.titleOriginalZh.slice(0, 500),
      titlePt: item.titlePt.slice(0, 500),
      descriptionPt: item.descriptionPt,
      priceCny: item.priceCny.toFixed(2),
      sellerName: item.sellerName ? item.sellerName.slice(0, 255) : null,
      sellerCredit: item.sellerCredit ? item.sellerCredit.slice(0, 120) : null,
      sellerSales: item.sellerSales,
      location: item.location ? item.location.slice(0, 120) : null,
      conditionSummary: item.conditionSummary ? item.conditionSummary.slice(0, 255) : null,
      batteryHealth: item.batteryHealth ? item.batteryHealth.slice(0, 40) : null,
      riskLevel: item.riskLevel,
      riskAlertsJson: JSON.stringify(item.riskAlerts),
      imagesJson: JSON.stringify(item.images),
      expiresAt,
      updatedAt: new Date(),
    };

    try {
      const existing = await db
        .select({ id: xianyuItems.id })
        .from(xianyuItems)
        .where(eq(xianyuItems.externalId, cleanId))
        .limit(1);

      if (existing.length > 0) {
        await db.update(xianyuItems).set(payload).where(eq(xianyuItems.id, existing[0].id));
      } else {
        await db.insert(xianyuItems).values({ ...payload, createdAt: new Date() });
      }
    } catch (err) {
      console.warn("[xianyu] Falha ao guardar item em cache:", cleanId, err);
    }
  }
}

export async function getCachedXianyuSearch(rawQuery: string): Promise<{
  zhQuery: string;
  providerUsed: string;
  items: XianyuCuratedItem[];
} | null> {
  const queryKey = normalizeXianyuQueryKey(rawQuery);
  if (!queryKey) return null;

  try {
    const rows = await db
      .select()
      .from(xianyuSearchCache)
      .where(eq(xianyuSearchCache.queryKey, queryKey))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    if (new Date(row.expiresAt).getTime() <= Date.now()) return null;

    const items = safeJsonParse<XianyuCuratedItem[]>(row.resultsJson, []);
    // Ignora caches anteriores à validação de tradução para refazer a curadoria
    // quando ainda contêm texto chinês visível ao cliente.
    const hasUntranslatedDisplayText = items.some((item) =>
      [item.titlePt, item.descriptionPt, item.sellerName || "", item.sellerCredit || "", item.location || ""]
        .some((value) => /[\u3400-\u9fff]/.test(value))
    );
    if (hasUntranslatedDisplayText) return null;

    const safeItems = items.filter((item) =>
      isTrustedXianyuSeller({ sellerCredit: item.sellerCredit || undefined, sellerSales: item.sellerSales })
    ).slice(0, XIANYU_MAX_SEARCH_RESULTS);

    return {
      zhQuery: row.zhQuery,
      providerUsed: row.providerUsed,
      items: safeItems,
    };
  } catch (err) {
    console.warn("[xianyu] Erro ao ler cache de pesquisa:", err);
    return null;
  }
}

export async function getXianyuProductByExternalId(
  externalIdOrSlug: string
): Promise<NormalizedProduct | null> {
  const cleanId = externalIdOrSlug.replace(/^xianyu-/, "").trim();
  if (!cleanId) return null;

  try {
    const rows = await db
      .select()
      .from(xianyuItems)
      .where(eq(xianyuItems.externalId, cleanId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const item: XianyuCuratedItem = {
      externalId: row.externalId,
      sourceUrl: row.sourceUrl,
      titleOriginalZh: row.titleOriginalZh,
      titlePt: row.titlePt,
      descriptionPt: row.descriptionPt || "",
      priceCny: Number(row.priceCny) || 0,
      images: safeJsonParse<string[]>(row.imagesJson, []),
      defaultImage: safeJsonParse<string[]>(row.imagesJson, [])[0] || null,
      sellerName: row.sellerName || null,
      sellerCredit: row.sellerCredit || null,
      sellerSales: row.sellerSales ?? 0,
      location: row.location || null,
      conditionSummary: row.conditionSummary || "Confirmar estado antes da compra",
      batteryHealth: row.batteryHealth || null,
      riskLevel: (row.riskLevel as XianyuRiskLevel) || "CAUTION",
      riskAlerts: safeJsonParse<string[]>(row.riskAlertsJson, []),
      relevanceScore: 80,
    };

    return xianyuItemToNormalizedProduct(item);
  } catch (err) {
    console.warn("[xianyu] Erro ao carregar item Xianyu por ID:", err);
    return null;
  }
}

export async function searchXianyu(params: {
  query: string;
  session: SessionPayload | null;
  ip: string;
  forceRefresh?: boolean;
}): Promise<XianyuSearchResponse> {
  const normalizedQuery = normalizeXianyuQueryKey(params.query);
  const access = await getXianyuAccessStatus(params.session, params.ip);

  if (!isXianyuEnabled()) {
    return {
      enabled: false,
      query: params.query,
      normalizedQuery,
      zhQuery: "",
      cached: false,
      providerUsed: "disabled",
      isDemoData: false,
      access,
      items: [],
      totalBeforeFilter: 0,
      filteredOutCount: 0,
    };
  }

  if (!normalizedQuery) {
    return {
      enabled: true,
      query: params.query,
      normalizedQuery: "",
      zhQuery: "",
      cached: false,
      providerUsed: "none",
      isDemoData: false,
      access,
      items: [],
      totalBeforeFilter: 0,
      filteredOutCount: 0,
    };
  }

  if (!params.forceRefresh) {
    const cached = await getCachedXianyuSearch(normalizedQuery);
    if (cached) {
      return {
        enabled: true,
        query: params.query,
        normalizedQuery,
        zhQuery: cached.zhQuery,
        cached: true,
        providerUsed: cached.providerUsed,
        isDemoData: cached.providerUsed === "demo",
        access: access.allowed ? access : { ...access, allowed: true, reason: undefined },
        items: cached.items,
        totalBeforeFilter: cached.items.length,
        filteredOutCount: 0,
      };
    }
  }

  if (!access.allowed) {
    return {
      enabled: true,
      query: params.query,
      normalizedQuery,
      zhQuery: "",
      cached: false,
      providerUsed: "blocked",
      isDemoData: false,
      access,
      items: [],
      totalBeforeFilter: 0,
      filteredOutCount: 0,
    };
  }

  const reserved = await reserveXianyuSearch(params.session, params.ip, normalizedQuery);
  if (!reserved) {
    const latestAccess = await getXianyuAccessStatus(params.session, params.ip);
    return {
      enabled: true,
      query: params.query,
      normalizedQuery,
      zhQuery: "",
      cached: false,
      providerUsed: "blocked",
      isDemoData: false,
      access: latestAccess,
      items: [],
      totalBeforeFilter: 0,
      filteredOutCount: 0,
    };
  }

  let creditReserved = true;
  try {
    // 1. Traduz e otimiza a query PT -> ZH
    const zhQuery = await translateAndOptimizeXianyuQuery(params.query);

    // 2. Consulta API chinesa (ou modo demo quando sem chaves externas)
    const fetched = await fetchXianyuSearchResults(params.query, zhQuery);
    if (fetched.isDemoData) {
      await releaseXianyuSearch(params.session, params.ip);
      creditReserved = false;
    }

    // 3. Pré-filtro determinístico (custo zero)
    const { kept: preFiltered, removedCount: preFilteredCount } = preFilterXianyuItems(params.query, fetched.items);
    const kept = filterTrustedXianyuItems(preFiltered).slice(0, XIANYU_MAX_SEARCH_RESULTS);
    const removedCount = preFilteredCount + preFiltered.length - kept.length;

    // 4. Curadoria em lote pela IA (Gemini Flash JSON + fallback heurístico)
    const curated = await curateXianyuItems(params.query, kept, { skipAi: fetched.isDemoData });

  // 5. Guarda cache da busca + itens individuais + contabiliza quota diária
    const expiresAt = new Date(Date.now() + SEARCH_CACHE_TTL_MS);
    if (!fetched.isDemoData) try {
    const existingCache = await db
      .select({ id: xianyuSearchCache.id })
      .from(xianyuSearchCache)
      .where(eq(xianyuSearchCache.queryKey, normalizedQuery))
      .limit(1);

    const cachePayload = {
      queryKey: normalizedQuery,
      originalQuery: params.query.slice(0, 255),
      zhQuery: zhQuery.slice(0, 255),
      resultsJson: JSON.stringify(curated),
      itemCount: curated.length,
      providerUsed: fetched.providerUsed,
      expiresAt,
      updatedAt: new Date(),
    };

    if (existingCache.length > 0) {
      await db
        .update(xianyuSearchCache)
        .set(cachePayload)
        .where(eq(xianyuSearchCache.id, existingCache[0].id));
    } else {
      await db
        .insert(xianyuSearchCache)
        .values({ ...cachePayload, createdAt: new Date() });
    }
    } catch (err) {
      console.warn("[xianyu] Falha ao guardar cache de busca:", err);
    }

    if (!fetched.isDemoData) await persistXianyuItems(curated);
    const updatedAccess = await getXianyuAccessStatus(params.session, params.ip);

    return {
    enabled: true,
    query: params.query,
    normalizedQuery,
    zhQuery,
    cached: false,
    providerUsed: fetched.providerUsed,
    isDemoData: fetched.isDemoData,
    access: updatedAccess,
    items: curated,
    totalBeforeFilter: fetched.items.length,
      filteredOutCount: removedCount,
    };
  } catch (error) {
    if (creditReserved) {
      await releaseXianyuSearch(params.session, params.ip).catch((releaseError) => {
        console.error("[xianyu] Falha ao devolver crédito reservado:", releaseError);
      });
    }
    throw error;
  }
}
