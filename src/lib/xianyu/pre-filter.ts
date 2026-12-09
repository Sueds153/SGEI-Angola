import type { XianyuRawItem } from "./types";

export const XIANYU_MAX_SEARCH_RESULTS = 10;
// Buscar mais candidatos antes dos filtros permite devolver até 10 anúncios
// relevantes de vendedores verificados, mesmo quando o fornecedor ordena
// resultados sem reputação primeiro.
export const XIANYU_CANDIDATE_LIMIT = 50;

const ACCESSORY_INTENT_RE =
  /\b(capa|capinha|pel[ií]cula|carregador|cabo|bateria|caixa|ecr[aã]|tela|pe[cç]a|pe[cç]as|placa|funda|bracelete|correia|case|charger|screen|part|parts|shell)\b/i;

const ZH_ACCESSORY_OR_TRAP_RE =
  /手机壳|保护壳|钢化膜|空盒|包装盒|仅盒子|尸体|配件|拆机件|主板|有锁|卡贴机|ID机|隐藏ID|妖机|模型机|展示机|定金|补差价|拍前联系/;

const ZH_CRITICAL_DEFECT_RE = /无面容|不开机|碎屏|漏液|黑屏|进水|烧主板/;

export function normalizeXianyuQueryKey(query: string): string {
  return query
    .trim()
    .toLocaleLowerCase("pt-PT")
    .replace(/\s+/g, " ");
}

export function userWantsAccessoryOrParts(ptQuery: string): boolean {
  return ACCESSORY_INTENT_RE.test(ptQuery);
}

export function isTrustedXianyuSeller(item: Pick<XianyuRawItem, "sellerCredit" | "sellerSales">): boolean {
  return Boolean(item.sellerCredit && /极好|优秀|良好|good|excellent|great|boa reputação|reputação excelente/i.test(item.sellerCredit)) &&
    (item.sellerSales ?? 0) >= 5;
}

/** Devolve apenas anúncios de vendedores com reputação e histórico comprovados. */
export function filterTrustedXianyuItems(items: XianyuRawItem[]): XianyuRawItem[] {
  return items.filter(isTrustedXianyuSeller);
}

/**
 * Filtro determinístico de custo zero executado antes da IA.
 * Remove preços-isco (ex.: ¥1, ¥9) e anúncios óbvios de capas/caixas/peças/bloqueados
 * quando o utilizador procura um equipamento inteiro (ex.: "iPhone 12").
 */
export function preFilterXianyuItems(
  ptQuery: string,
  rawItems: XianyuRawItem[]
): { kept: XianyuRawItem[]; removedCount: number } {
  if (rawItems.length === 0) return { kept: [], removedCount: 0 };

  const wantsAccessory = userWantsAccessoryOrParts(ptQuery);
  const prices = rawItems
    .map((item) => item.priceCny)
    .filter((p) => Number.isFinite(p) && p > 10)
    .sort((a, b) => a - b);

  const medianPrice = prices.length > 0 ? prices[Math.floor(prices.length / 2)] : 0;
  // Se a mediana for significativa (ex.: telemóveis > ¥300), preços abaixo de 18% da mediana são quase sempre iscos/capas.
  const minReasonablePrice = !wantsAccessory && medianPrice >= 300 ? Math.max(80, medianPrice * 0.18) : 5;

  const kept: XianyuRawItem[] = [];
  for (const item of rawItems) {
    if (!Number.isFinite(item.priceCny) || item.priceCny < minReasonablePrice) {
      continue;
    }

    const combinedText = `${item.titleZh} ${item.descriptionZh || ""}`;
    if (!wantsAccessory && ZH_ACCESSORY_OR_TRAP_RE.test(combinedText)) {
      continue;
    }

    kept.push(item);
  }

  // Se o filtro for demasiado agressivo e zerar tudo, mantém os itens acima de ¥10 para a IA decidir.
  if (kept.length === 0 && rawItems.length > 0) {
    const fallback = rawItems.filter((item) => item.priceCny > 10);
    return {
      kept: fallback,
      removedCount: rawItems.length - fallback.length,
    };
  }

  return {
    kept,
    removedCount: rawItems.length - kept.length,
  };
}

export function detectHeuristicRisk(item: XianyuRawItem): {
  riskLevel: "SAFE" | "CAUTION" | "HIGH_RISK";
  alerts: string[];
  batteryHealth: string | null;
} {
  const text = `${item.titleZh} ${item.descriptionZh || ""}`;
  const alerts: string[] = [];

  if (/有锁|卡贴/.test(text)) alerts.push("Possível bloqueio de operadora");
  if (/ID机|隐藏ID/.test(text)) alerts.push("Possível bloqueio iCloud/ID");
  if (/无面容/.test(text)) alerts.push("Face ID poderá não funcionar");
  if (/空盒|仅盒/.test(text)) alerts.push("Atenção: pode ser apenas a caixa vazia");
  if (/配件|尸体|不开机/.test(text)) alerts.push("Artigo possivelmente para peças ou avariado");
  if (ZH_CRITICAL_DEFECT_RE.test(text) && !/无面容/.test(text)) {
    alerts.push("Defeito físico ou técnico indicado no anúncio");
  }

  const batteryMatch = text.match(/(?:电池|效率|健康)\s*[:：]?\s*(\d{2,3})\s*%/);
  const batteryHealth = batteryMatch ? `${batteryMatch[1]}%` : null;

  const highRisk =
    /有锁|卡贴|ID机|隐藏ID|空盒|仅盒|尸体|不开机/.test(text) || alerts.length >= 2;

  if (highRisk) {
    return { riskLevel: "HIGH_RISK", alerts, batteryHealth };
  }

  const isGoodCredit = isTrustedXianyuSeller(item);

  if (alerts.length > 0 || !isGoodCredit) {
    if (!isGoodCredit && alerts.length === 0) {
      alerts.push("Confirmar fotos e vídeo de teste antes da compra");
    }
    return { riskLevel: "CAUTION", alerts, batteryHealth };
  }

  return { riskLevel: "SAFE", alerts: [], batteryHealth };
}
