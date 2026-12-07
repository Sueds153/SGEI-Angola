import { expect, test } from "@playwright/test";
import { extractProductId, isSupportedPlatform } from "../src/lib/scraping";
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
