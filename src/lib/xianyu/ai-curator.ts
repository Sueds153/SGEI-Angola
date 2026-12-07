import { detectHeuristicRisk, userWantsAccessoryOrParts } from "./pre-filter";
import type { XianyuCuratedItem, XianyuRawItem, XianyuRiskLevel } from "./types";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const COMMON_TERM_MAP: Array<[RegExp, string]> = [
  [/\biphone\s*15\s*pro\s*max\b/i, "iPhone 15 Pro Max 国行 无锁"],
  [/\biphone\s*15\s*pro\b/i, "iPhone 15 Pro 国行 无锁"],
  [/\biphone\s*15\b/i, "iPhone 15 国行 无锁"],
  [/\biphone\s*14\s*pro\s*max\b/i, "iPhone 14 Pro Max 国行 无锁"],
  [/\biphone\s*14\s*pro\b/i, "iPhone 14 Pro 国行 无锁"],
  [/\biphone\s*14\b/i, "iPhone 14 国行 无锁"],
  [/\biphone\s*13\s*pro\s*max\b/i, "iPhone 13 Pro Max 国行 无锁"],
  [/\biphone\s*13\s*pro\b/i, "iPhone 13 Pro 国行 无锁"],
  [/\biphone\s*13\b/i, "iPhone 13 国行 无锁"],
  [/\biphone\s*12\s*pro\b/i, "iPhone 12 Pro 国行 无锁"],
  [/\biphone\s*12\b/i, "iPhone 12 国行 无锁"],
  [/\biphone\s*11\b/i, "iPhone 11 国行 无锁"],
  [/\bairpods\s*pro\b/i, "AirPods Pro 正品"],
  [/\bapple\s*watch\b/i, "Apple Watch 国行"],
  [/\bmacbook\s*air\b/i, "MacBook Air 国行"],
  [/\bmacbook\s*pro\b/i, "MacBook Pro 国行"],
  [/\bipad\b/i, "iPad 国行"],
  [/\bplaystation\s*5|ps5\b/i, "PS5 国行 港版"],
  [/\bsmartwatch\b/i, "智能手表"],
  [/\bauriculares|fones\b/i, "蓝牙耳机"],
  [/\brel[oó]gio\b/i, "机械手表"],
];

function heuristicTranslateToZh(ptQuery: string): string {
  const clean = ptQuery
    .replace(/\b(usado|seminovo|barato|original|angola|desbloqueado|china)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const wantsAccessory = userWantsAccessoryOrParts(ptQuery);
  for (const [pattern, zh] of COMMON_TERM_MAP) {
    if (pattern.test(clean)) {
      return wantsAccessory ? clean : zh;
    }
  }
  return clean || ptQuery.trim();
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

async function callGeminiJson<T>(prompt: string, timeoutMs = 5500): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      console.warn(`[xianyu-ai] Gemini HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(stripJsonCodeFence(text)) as T;
  } catch (err) {
    console.warn("[xianyu-ai] Gemini falhou, a tentar IA secundária:", err);
    return null;
  }
}

function resolveSecondaryAiConfig(): {
  apiKey: string;
  baseUrl: string;
  model: string;
  providerLabel: string;
} | null {
  if (process.env.FALLBACK_AI_API_KEY) {
    return {
      apiKey: process.env.FALLBACK_AI_API_KEY,
      baseUrl: (process.env.FALLBACK_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
      model: process.env.FALLBACK_AI_MODEL || "gpt-4o-mini",
      providerLabel: "fallback-ai",
    };
  }
  if (process.env.DEEPSEEK_API_KEY) {
    return {
      apiKey: process.env.DEEPSEEK_API_KEY,
      baseUrl: "https://api.deepseek.com",
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      providerLabel: "deepseek",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: "https://api.openai.com/v1",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      providerLabel: "openai",
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: "https://api.groq.com/openai/v1",
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      providerLabel: "groq",
    };
  }
  return null;
}

async function callSecondaryOpenAiCompatibleJson<T>(
  prompt: string,
  timeoutMs = 5500
): Promise<{ data: T; provider: string } | null> {
  const cfg = resolveSecondaryAiConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Responde exclusivamente com JSON válido, sem texto fora do objeto JSON.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      console.warn(`[xianyu-ai] ${cfg.providerLabel} HTTP ${res.status}`);
      return null;
    }
    const payload = await res.json();
    const content: string | undefined = payload?.choices?.[0]?.message?.content;
    if (!content) return null;
    return {
      data: JSON.parse(stripJsonCodeFence(content)) as T,
      provider: cfg.providerLabel,
    };
  } catch (err) {
    console.warn(`[xianyu-ai] ${cfg.providerLabel} falhou:`, err);
    return null;
  }
}

/**
 * Executa a chamada JSON com 2 IAs em cascata:
 * 1) IA principal (Gemini por defeito, ou secundária se PRIMARY_AI_PROVIDER=secondary)
 * 2) IA de fallback automática quando a primeira falha ou não está configurada.
 */
async function callDualAiJson<T>(
  prompt: string,
  timeoutMs = 5500
): Promise<{ data: T; aiProvider: string } | null> {
  const preferSecondaryFirst = process.env.PRIMARY_AI_PROVIDER === "secondary";

  if (preferSecondaryFirst) {
    const secondary = await callSecondaryOpenAiCompatibleJson<T>(prompt, timeoutMs);
    if (secondary) return { data: secondary.data, aiProvider: secondary.provider };

    const gemini = await callGeminiJson<T>(prompt, timeoutMs);
    if (gemini) return { data: gemini, aiProvider: "gemini" };
    return null;
  }

  const gemini = await callGeminiJson<T>(prompt, timeoutMs);
  if (gemini) return { data: gemini, aiProvider: "gemini" };

  const secondary = await callSecondaryOpenAiCompatibleJson<T>(prompt, timeoutMs);
  if (secondary) return { data: secondary.data, aiProvider: secondary.provider };

  return null;
}

export async function translateAndOptimizeXianyuQuery(ptQuery: string): Promise<string> {
  const fallbackZh = heuristicTranslateToZh(ptQuery);
  const prompt = [
    "És um especialista em compras na plataforma chinesa Xianyu (Goofish).",
    "Converte a pesquisa de um cliente em Angola para uma query curta e eficaz em chinês simplificado (ou termos mistos usados na Xianyu como 'iPhone 13 国行 无锁').",
    "Regras:",
    "- Se o cliente procura um telemóvel/equipamento inteiro sem pedir acessórios, inclui termos que priorizem versões desbloqueadas na China (ex.: 国行 无锁) e evita palavras de capa/peças.",
    "- Responde APENAS JSON válido no formato: {\"zhQuery\": \"...\"}.",
    `Pesquisa do cliente: "${ptQuery}"`,
  ].join("\n");

  const result = await callDualAiJson<{ zhQuery?: string }>(prompt, 3500);
  const candidate = result?.data?.zhQuery?.trim();
  return candidate && candidate.length >= 2 ? candidate : fallbackZh;
}

interface AiItemOutput {
  externalId: string;
  titlePt: string;
  descriptionPt: string;
  conditionSummary: string;
  batteryHealth: string | null;
  riskLevel: XianyuRiskLevel;
  riskAlerts: string[];
  relevanceScore: number;
}

function heuristicCurate(item: XianyuRawItem): XianyuCuratedItem {
  const risk = detectHeuristicRisk(item);
  const titleClean = item.titleZh
    .replace(/国行/g, "Versão China")
    .replace(/无锁/g, "Desbloqueado")
    .replace(/纯原/g, "Peças Originais")
    .replace(/九五新|95新/g, "95% Novo")
    .replace(/九九新|99新/g, "Como Novo (99%)")
    .replace(/电池效率|电池健康/g, "Bateria")
    .trim();

  return {
    externalId: item.externalId,
    sourceUrl: item.sourceUrl,
    titleOriginalZh: item.titleZh,
    titlePt: titleClean || item.titleZh,
    descriptionPt:
      item.descriptionZh ||
      "Anúncio localizado na Xianyu. Recomenda-se confirmar fotos reais e estado antes da compra.",
    priceCny: item.priceCny,
    images: item.images,
    defaultImage: item.images[0] || null,
    sellerName: item.sellerName || null,
    sellerCredit: item.sellerCredit || null,
    sellerSales: item.sellerSales ?? 0,
    location: item.location || null,
    conditionSummary:
      risk.riskLevel === "SAFE"
        ? "Vendedor com bom histórico"
        : "Verificar detalhes antes da compra",
    batteryHealth: risk.batteryHealth,
    riskLevel: risk.riskLevel,
    riskAlerts: risk.alerts,
    relevanceScore: risk.riskLevel === "SAFE" ? 85 : risk.riskLevel === "CAUTION" ? 65 : 25,
  };
}

/**
 * Analisa e traduz em lote os melhores candidatos da Xianyu usando duas IAs em fallback
 * (Gemini -> OpenAI/Groq/OpenAI-compatible -> heurística local).
 */
export async function curateXianyuItems(
  ptQuery: string,
  rawItems: XianyuRawItem[]
): Promise<XianyuCuratedItem[]> {
  const batch = rawItems.slice(0, 16);
  if (batch.length === 0) return [];

  const heuristicList = batch.map(heuristicCurate);
  const compactInput = batch.map((item) => ({
    externalId: item.externalId,
    titleZh: item.titleZh,
    descriptionZh: item.descriptionZh || "",
    priceCny: item.priceCny,
    sellerCredit: item.sellerCredit || "",
    sellerSales: item.sellerSales ?? 0,
    location: item.location || "",
  }));

  const prompt = [
    "És um auditor especialista da Xianyu (Goofish) para compradores em Angola.",
    "Recebes uma pesquisa em português e anúncios em chinês. Para CADA anúncio, traduz para Português de Portugal claro e deteta riscos.",
    "Sinais de ALTO RISCO (riskLevel='HIGH_RISK'): caixa vazia (空盒/仅盒), bloqueado (有锁/卡贴/ID机), sem Face ID (无面容), para peças/avariado (尸体/配件/不开机), preço isco (定金).",
    "Responde APENAS JSON válido no formato: {\"items\": [{ \"externalId\": string, \"titlePt\": string, \"descriptionPt\": string, \"conditionSummary\": string, \"batteryHealth\": string | null, \"riskLevel\": \"SAFE\" | \"CAUTION\" | \"HIGH_RISK\", \"riskAlerts\": string[], \"relevanceScore\": number }]}",
    `Pesquisa do cliente: "${ptQuery}"`,
    `Anúncios: ${JSON.stringify(compactInput)}`,
  ].join("\n");

  const aiResult = await callDualAiJson<{ items?: AiItemOutput[] }>(prompt, 6500);
  const aiResponse = aiResult?.data;
  if (!aiResponse?.items || !Array.isArray(aiResponse.items)) {
    return heuristicList.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  const aiById = new Map(aiResponse.items.map((entry) => [String(entry.externalId), entry]));
  const merged = heuristicList.map((base) => {
    const ai = aiById.get(base.externalId);
    if (!ai) return base;

    const validRisk: XianyuRiskLevel =
      ai.riskLevel === "SAFE" || ai.riskLevel === "CAUTION" || ai.riskLevel === "HIGH_RISK"
        ? ai.riskLevel
        : base.riskLevel;

    const combinedAlerts = Array.from(
      new Set([...(Array.isArray(ai.riskAlerts) ? ai.riskAlerts : []), ...base.riskAlerts])
    );

    return {
      ...base,
      titlePt: ai.titlePt?.trim() || base.titlePt,
      descriptionPt: ai.descriptionPt?.trim() || base.descriptionPt,
      conditionSummary: ai.conditionSummary?.trim() || base.conditionSummary,
      batteryHealth: ai.batteryHealth ?? base.batteryHealth,
      riskLevel: base.riskLevel === "HIGH_RISK" ? "HIGH_RISK" : validRisk,
      riskAlerts: combinedAlerts,
      relevanceScore:
        typeof ai.relevanceScore === "number" && Number.isFinite(ai.relevanceScore)
          ? Math.max(0, Math.min(100, Math.round(ai.relevanceScore)))
          : base.relevanceScore,
    };
  });

  return merged.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
