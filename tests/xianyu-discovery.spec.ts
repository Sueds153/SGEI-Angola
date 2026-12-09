import { expect, test } from "@playwright/test";
import { extractProductId, isSupportedPlatform } from "../src/lib/scraping";
import { curateXianyuItems, translateAndOptimizeXianyuQuery } from "../src/lib/xianyu/ai-curator";
import { fetchXianyuSearchResults } from "../src/lib/xianyu/client";
import {
  detectHeuristicRisk,
  filterTrustedXianyuItems,
  normalizeXianyuQueryKey,
  preFilterXianyuItems,
} from "../src/lib/xianyu/pre-filter";
import type { XianyuRawItem } from "../src/lib/xianyu/types";

test("normaliza chaves de pesquisa Xianyu sem duplicar cache", () => {
  expect(normalizeXianyuQueryKey("  iPhone   12  ")).toBe("iphone 12");
  expect(normalizeXianyuQueryKey("iPhone 13 Usado")).toBe("iphone 13 usado");
});

test("mostra apenas vendedores Xianyu com reputação forte e pelo menos cinco vendas", () => {
  const items: XianyuRawItem[] = [
    { externalId: "trusted", sourceUrl: "https://www.goofish.com/item?id=100000011", titleZh: "iPhone 13", priceCny: 1200, images: [], sellerCredit: "信用极好", sellerSales: 5 },
    { externalId: "few-sales", sourceUrl: "https://www.goofish.com/item?id=100000012", titleZh: "iPhone 13", priceCny: 1200, images: [], sellerCredit: "信用极好", sellerSales: 4 },
    { externalId: "unknown", sourceUrl: "https://www.goofish.com/item?id=100000013", titleZh: "iPhone 13", priceCny: 1200, images: [], sellerSales: 50 },
  ];

  expect(filterTrustedXianyuItems(items).map((item) => item.externalId)).toEqual(["trusted"]);
});

test("pré-filtro Xianyu remove caixas vazias, bloqueados e preços isco para 'iPhone 12'", () => {
  const items: XianyuRawItem[] = [
    {
      externalId: "1",
      sourceUrl: "https://www.goofish.com/item?id=100000001",
      titleZh: "iPhone 12 128G 国行 无锁 电池效率91%",
      priceCny: 1380,
      images: [],
      sellerCredit: "信用极好",
      sellerSales: 20,
    },
    {
      externalId: "2",
      sourceUrl: "https://www.goofish.com/item?id=100000002",
      titleZh: "iPhone 12 原装空盒 仅盒子",
      priceCny: 35,
      images: [],
    },
    {
      externalId: "3",
      sourceUrl: "https://www.goofish.com/item?id=100000003",
      titleZh: "iPhone 12 美版有锁 卡贴机",
      priceCny: 980,
      images: [],
    },
    {
      externalId: "4",
      sourceUrl: "https://www.goofish.com/item?id=100000004",
      titleZh: "iPhone 12 256G 纯原 国行",
      priceCny: 1620,
      images: [],
    },
  ];

  const { kept, removedCount } = preFilterXianyuItems("iPhone 12", items);
  expect(kept.map((item) => item.externalId)).toEqual(["1", "4"]);
  expect(removedCount).toBe(2);
});

test("pré-filtro mantém acessórios quando o utilizador pede capa", () => {
  const items: XianyuRawItem[] = [
    {
      externalId: "10",
      sourceUrl: "https://www.goofish.com/item?id=100000010",
      titleZh: "iPhone 12 手机壳 透明防摔",
      priceCny: 18,
      images: [],
    },
  ];

  const { kept } = preFilterXianyuItems("capa iphone 12", items);
  expect(kept).toHaveLength(1);
});

test("deteta riscos de iCloud/operadora/FaceID e saúde da bateria", () => {
  const risk = detectHeuristicRisk({
    externalId: "99",
    sourceUrl: "https://www.goofish.com/item?id=990000001",
    titleZh: "iPhone 13 无面容 电池效率88% 国行",
    priceCny: 1550,
    images: [],
  });

  expect(risk.batteryHealth).toBe("88%");
  expect(risk.riskLevel).toBe("CAUTION");
  expect(risk.alerts.length).toBeGreaterThan(0);
});

test("reconhece URLs da Goofish/Xianyu sem quebrar plataformas existentes", () => {
  expect(isSupportedPlatform("https://www.goofish.com/item?id=8012345601")).toBe("xianyu");
  expect(extractProductId("https://www.goofish.com/item?id=8012345601")).toEqual({
    platform: "xianyu",
    id: "8012345601",
  });
  expect(isSupportedPlatform("https://m.tb.cn/h.5abc123")).toBe("xianyu");
  expect(isSupportedPlatform("https://www.vinted.pt/items/1234567")).toBe("vinted");
});

test("usa a segunda IA como fallback automático quando Gemini falha", async () => {
  const prevFetch = globalThis.fetch;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevFallback = process.env.FALLBACK_AI_API_KEY;
  const prevBase = process.env.FALLBACK_AI_BASE_URL;
  const calls: string[] = [];

  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.FALLBACK_AI_API_KEY = "test-fallback-key";
  process.env.FALLBACK_AI_BASE_URL = "https://fallback-ai.example/v1";

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("generativelanguage.googleapis.com")) {
      return new Response(JSON.stringify({ error: "quota" }), { status: 429 });
    }
    if (url.includes("fallback-ai.example/v1/chat/completions")) {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({ zhQuery: "iPhone 13 国行 无锁 个人" }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  try {
    const zh = await translateAndOptimizeXianyuQuery("iPhone 13 usado");
    expect(zh).toBe("iPhone 13 国行 无锁 个人");
    expect(calls.some((u) => u.includes("generativelanguage.googleapis.com"))).toBe(true);
    expect(calls.some((u) => u.includes("fallback-ai.example/v1/chat/completions"))).toBe(true);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevFallback === undefined) delete process.env.FALLBACK_AI_API_KEY;
    else process.env.FALLBACK_AI_API_KEY = prevFallback;
    if (prevBase === undefined) delete process.env.FALLBACK_AI_BASE_URL;
    else process.env.FALLBACK_AI_BASE_URL = prevBase;
  }
});

test("fallback local não apresenta texto chinês nos campos visíveis", async () => {
  const envKeys = [
    "GEMINI_API_KEY", "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "GROQ_API_KEY", "FALLBACK_AI_API_KEY",
  ] as const;
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  envKeys.forEach((key) => delete process.env[key]);

  try {
    const [item] = await curateXianyuItems("iPhone 13", [{
      externalId: "translation-fallback",
      sourceUrl: "https://www.goofish.com/item?id=100000014",
      titleZh: "iPhone 13 128G 国行 无锁 电池效率91%",
      descriptionZh: "支持验机，功能全正常。",
      priceCny: 1400,
      images: [],
      sellerName: "深圳卖家",
      sellerCredit: "信用极好",
      sellerSales: 20,
      location: "深圳",
    }]);

    for (const value of [item.titlePt, item.descriptionPt, item.conditionSummary, item.sellerName || "", item.sellerCredit || "", item.location || "", item.batteryHealth || ""]) {
      expect(value).not.toMatch(/[\u3400-\u9fff]/);
    }
  } finally {
    for (const key of envKeys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("prefere DeepSeek como fallback mesmo com um fallback genérico configurado", async () => {
  const prevFetch = globalThis.fetch;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevDeepseek = process.env.DEEPSEEK_API_KEY;
  const prevGeneric = process.env.FALLBACK_AI_API_KEY;
  const prevGenericUrl = process.env.FALLBACK_AI_BASE_URL;
  const calls: string[] = [];
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.DEEPSEEK_API_KEY = "test-deepseek-key";
  process.env.FALLBACK_AI_API_KEY = "test-generic-key";
  process.env.FALLBACK_AI_BASE_URL = "https://generic-fallback.example/v1";

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("generativelanguage.googleapis.com")) return new Response("{}", { status: 429 });
    if (url.includes("api.deepseek.com/chat/completions")) {
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ zhQuery: "iPhone 13 国行" }) } }] }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  try {
    expect(await translateAndOptimizeXianyuQuery("iPhone 13 usado")).toBe("iPhone 13 国行");
    expect(calls.some((url) => url.includes("api.deepseek.com/chat/completions"))).toBe(true);
    expect(calls.some((url) => url.includes("generic-fallback.example"))).toBe(false);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevGemini;
    if (prevDeepseek === undefined) delete process.env.DEEPSEEK_API_KEY; else process.env.DEEPSEEK_API_KEY = prevDeepseek;
    if (prevGeneric === undefined) delete process.env.FALLBACK_AI_API_KEY; else process.env.FALLBACK_AI_API_KEY = prevGeneric;
    if (prevGenericUrl === undefined) delete process.env.FALLBACK_AI_BASE_URL; else process.env.FALLBACK_AI_BASE_URL = prevGenericUrl;
  }
});

test("chama Onebound goodfish e curadoria mantém fallback limpo", async () => {
  const prevFetch = globalThis.fetch;
  const prevKey = process.env.ONEBOUND_API_KEY;
  const prevSecret = process.env.ONEBOUND_API_SECRET;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevFallback = process.env.FALLBACK_AI_API_KEY;
  const prevOpenai = process.env.OPENAI_API_KEY;
  const prevGroq = process.env.GROQ_API_KEY;
  let calledUrl = "";

  process.env.ONEBOUND_API_KEY = "ob-key";
  process.env.ONEBOUND_API_SECRET = "ob-secret";
  delete process.env.GEMINI_API_KEY;
  delete process.env.FALLBACK_AI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GROQ_API_KEY;

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calledUrl = String(input);
    return new Response(
      JSON.stringify({
        error_code: "0000",
        items: {
          item: [
            {
              num_iid: "777888999",
              title: "iPhone 13 128G 国行 无锁 电池效率90%",
              price: "1950",
              pic_url: "https://img.alicdn.com/test.jpg",
              detail_url: "https://www.goofish.com/item?id=777888999",
              nick: "VendedorTeste",
              zhima_credit: "信用极好",
              sold_count: 15,
              area: "深圳",
            },
          ],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await fetchXianyuSearchResults("iPhone 13", "iPhone 13 国行 无锁");
    expect(calledUrl).toContain("api-gw.onebound.cn/goodfish/item_search/");
    expect(res.providerUsed).toBe("onebound");
    expect(res.isDemoData).toBe(false);
    expect(res.items).toHaveLength(1);

    const curated = await curateXianyuItems("iPhone 13", res.items);
    expect(curated[0].batteryHealth).toBe("90%");
    expect(curated[0].riskLevel).toBe("SAFE");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.ONEBOUND_API_KEY;
    else process.env.ONEBOUND_API_KEY = prevKey;
    if (prevSecret === undefined) delete process.env.ONEBOUND_API_SECRET;
    else process.env.ONEBOUND_API_SECRET = prevSecret;
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevFallback !== undefined) process.env.FALLBACK_AI_API_KEY = prevFallback;
    if (prevOpenai !== undefined) process.env.OPENAI_API_KEY = prevOpenai;
    if (prevGroq !== undefined) process.env.GROQ_API_KEY = prevGroq;
  }
});

test("chama Apify Goofish e normaliza seller, fotos e localização", async () => {
  const prevFetch = globalThis.fetch;
  const prevToken = process.env.APIFY_API_TOKEN;
  const prevActor = process.env.XIANYU_APIFY_ACTOR_ID;
  const prevMaxItems = process.env.XIANYU_APIFY_MAX_ITEMS;
  let calledUrl = "";
  let sentMaxItems = 0;

  process.env.APIFY_API_TOKEN = "apify_test_token";
  process.env.XIANYU_APIFY_ACTOR_ID = "pizani/xianyu-goofish-search-scraper";
  process.env.XIANYU_APIFY_MAX_ITEMS = "40";

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calledUrl = String(input);
    sentMaxItems = JSON.parse(String(init?.body)).maxItems;
    return new Response(
      JSON.stringify([
        {
          itemId: "1021492407753",
          title: "iPhone 13 256g白色 全网通 国行 电池85%",
          price: 700,
          currency: "CNY",
          city: "广西",
          imageUrl: "https://img.alicdn.com/bao/uploaded/i1/test.jpg",
          url: "https://www.goofish.com/item?id=1021492407753",
        },
      ]),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await fetchXianyuSearchResults("iPhone 13", "iPhone 13 国行 无锁");
    expect(calledUrl).toContain(
      "api.apify.com/v2/acts/pizani~xianyu-goofish-search-scraper/run-sync-get-dataset-items"
    );
    expect(calledUrl).toContain("maxItems=40");
    expect(sentMaxItems).toBe(40);
    expect(res.providerUsed).toBe("apify");
    expect(res.isDemoData).toBe(false);
    expect(res.items[0].externalId).toBe("1021492407753");
    expect(res.items[0].images).toEqual(["https://img.alicdn.com/bao/uploaded/i1/test.jpg"]);
    expect(res.items[0].location).toBe("广西");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevToken === undefined) delete process.env.APIFY_API_TOKEN;
    else process.env.APIFY_API_TOKEN = prevToken;
    if (prevActor === undefined) delete process.env.XIANYU_APIFY_ACTOR_ID;
    else process.env.XIANYU_APIFY_ACTOR_ID = prevActor;
    if (prevMaxItems === undefined) delete process.env.XIANYU_APIFY_MAX_ITEMS;
    else process.env.XIANYU_APIFY_MAX_ITEMS = prevMaxItems;
  }
});

test("tradução local Xianyu mantém categoria, modelo e capacidade em pesquisas de acessórios", async () => {
  const envKeys = ["GEMINI_API_KEY", "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "GROQ_API_KEY", "FALLBACK_AI_API_KEY"] as const;
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  envKeys.forEach((key) => delete process.env[key]);

  try {
    const query = await translateAndOptimizeXianyuQuery("capa iPhone 13 128 GB");
    expect(query).toContain("手机壳");
    expect(query).toContain("iPhone 13");
    expect(query).toContain("128 GB");
    expect(query).not.toContain("国行 无锁");
  } finally {
    for (const key of envKeys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
