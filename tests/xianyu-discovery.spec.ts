import { expect, test } from "@playwright/test";
import { extractProductId, isSupportedPlatform } from "../src/lib/scraping";
import { curateXianyuItems, translateAndOptimizeXianyuQuery } from "../src/lib/xianyu/ai-curator";
import { fetchXianyuSearchResults } from "../src/lib/xianyu/client";
import {
  detectHeuristicRisk,
  normalizeXianyuQueryKey,
  preFilterXianyuItems,
} from "../src/lib/xianyu/pre-filter";
import type { XianyuRawItem } from "../src/lib/xianyu/types";

test("normaliza chaves de pesquisa Xianyu sem duplicar cache", () => {
  expect(normalizeXianyuQueryKey("  iPhone   12  ")).toBe("iphone 12");
  expect(normalizeXianyuQueryKey("iPhone 13 Usado")).toBe("iphone 13 usado");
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
  let calledUrl = "";

  process.env.APIFY_API_TOKEN = "apify_test_token";
  process.env.XIANYU_APIFY_ACTOR_ID = "pizani/xianyu-goofish-search-scraper";

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calledUrl = String(input);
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
  }
});
