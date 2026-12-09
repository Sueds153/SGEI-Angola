import type { XianyuRawItem } from "./types";
import { XIANYU_CANDIDATE_LIMIT, XIANYU_MAX_SEARCH_RESULTS } from "./pre-filter";

const XIANYU_HOSTS = [
  "goofish.com",
  "h5.m.goofish.com",
  "www.goofish.com",
  "2.taobao.com",
  "market.m.taobao.com",
  "m.tb.cn",
];

export function isXianyuUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return XIANYU_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

export function extractXianyuItemId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const idFromQuery =
      parsed.searchParams.get("id") ||
      parsed.searchParams.get("itemId") ||
      parsed.searchParams.get("item_id");
    if (idFromQuery && /^\d{6,}$/.test(idFromQuery)) {
      return idFromQuery;
    }

    const pathMatch = parsed.pathname.match(/\/item\/(\d{6,})/i) || url.match(/(\d{9,})/);
    return pathMatch ? pathMatch[1] : null;
  } catch {
    return null;
  }
}

function normalizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://")) return trimmed.replace("http://", "https://");
  return trimmed.startsWith("https://") || trimmed.startsWith("/") ? trimmed : null;
}

function mapExternalRecord(record: Record<string, unknown>, idx: number): XianyuRawItem | null {
  const sellerObj =
    record.seller && typeof record.seller === "object"
      ? (record.seller as Record<string, unknown>)
      : null;
  const detailObj =
    record.detail && typeof record.detail === "object"
      ? (record.detail as Record<string, unknown>)
      : null;

  const id = String(
    record.item_id ?? record.num_iid ?? record.itemId ?? record.id ?? ""
  ).trim();
  const titleZh = String(record.title ?? record.subject ?? record.name ?? "").trim();
  const priceRaw = Number(
    record.price ??
      record.promotion_price ??
      record.sold_price ??
      record.orginal_price ??
      record.sale_price ??
      0
  );

  if (!titleZh || !Number.isFinite(priceRaw) || priceRaw <= 0) {
    return null;
  }

  const externalId = id || `xy-${Date.now()}-${idx}`;
  const rawImages: unknown[] = Array.isArray(record.images)
    ? record.images
    : Array.isArray(detailObj?.photos)
      ? (detailObj.photos as unknown[])
      : Array.isArray(record.pics)
        ? record.pics
        : [
            record.imageUrl,
            record.pic_url,
            record.picUrl,
            record.pic,
            record.image,
            record.img,
          ];

  const images = rawImages
    .map(normalizeImageUrl)
    .filter((img): img is string => Boolean(img));

  const candidateUrl =
    typeof record.detail_url === "string"
      ? record.detail_url
      : typeof record.itemUrl === "string"
        ? record.itemUrl
        : typeof record.url === "string"
          ? record.url
          : "";
  const sourceUrl = candidateUrl.startsWith("http")
    ? candidateUrl
    : `https://www.goofish.com/item?id=${externalId}`;

  const apifyLocation = [record.province, record.city]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" · ");

  return {
    externalId,
    sourceUrl,
    titleZh,
    descriptionZh:
      typeof record.desc === "string"
        ? record.desc
        : typeof record.description === "string"
          ? record.description
          : typeof detailObj?.description === "string"
            ? detailObj.description
            : undefined,
    priceCny: priceRaw,
    images,
    sellerName:
      typeof record.nick === "string"
        ? record.nick
        : typeof record.seller_nick === "string"
          ? record.seller_nick
          : typeof sellerObj?.nickName === "string"
            ? sellerObj.nickName
            : typeof sellerObj?.name === "string"
              ? sellerObj.name
              : undefined,
    sellerCredit:
      typeof record.zhima_credit === "string"
        ? record.zhima_credit
        : typeof record.seller_credit === "string"
          ? record.seller_credit
          : typeof sellerObj?.zhimaScore === "string"
            ? sellerObj.zhimaScore
            : typeof sellerObj?.reputation === "string"
              ? sellerObj.reputation
              : undefined,
    sellerSales:
      Number(
        record.sold_count ??
          record.sales ??
          record.num ??
          record.wantCount ??
          detailObj?.wants ??
          0
      ) || 0,
    location:
      typeof record.area === "string"
        ? record.area
        : typeof record.location === "string"
          ? record.location
          : apifyLocation || undefined,
  };
}

async function searchViaRapidApi(zhQuery: string): Promise<XianyuRawItem[] | null> {
  const apiKey = process.env.XIANYU_RAPIDAPI_KEY || process.env.RAPIDAPI_KEY;
  const host = process.env.XIANYU_RAPIDAPI_HOST;
  if (!apiKey || !host) return null;

  const endpointPath = process.env.XIANYU_RAPIDAPI_SEARCH_PATH || "/search";
  const url = `https://${host}${endpointPath}?q=${encodeURIComponent(zhQuery)}&page=1`;

  const res = await fetch(url, {
    headers: {
      "x-rapidapi-key": apiKey,
      "x-rapidapi-host": host,
    },
    signal: AbortSignal.timeout(7500),
  });
  if (!res.ok) return null;

  const payload = await res.json();
  const list =
    payload?.items ||
    payload?.data?.items ||
    payload?.result?.items ||
    payload?.results ||
    [];
  if (!Array.isArray(list)) return null;

  return list
    .map((entry: unknown, idx: number) =>
      entry && typeof entry === "object"
        ? mapExternalRecord(entry as Record<string, unknown>, idx)
        : null
    )
    .filter((item): item is XianyuRawItem => item !== null);
}

async function searchViaOnebound(zhQuery: string): Promise<XianyuRawItem[] | null> {
  const key = process.env.ONEBOUND_API_KEY;
  const secret = process.env.ONEBOUND_API_SECRET;
  if (!key || !secret) return null;

  const platform = process.env.ONEBOUND_PLATFORM || "goodfish";
  const url = `https://api-gw.onebound.cn/${encodeURIComponent(
    platform
  )}/item_search/?key=${encodeURIComponent(key)}&secret=${encodeURIComponent(
    secret
  )}&q=${encodeURIComponent(zhQuery)}&page=1&cache=yes`;

  const res = await fetch(url, { signal: AbortSignal.timeout(7500) });
  if (!res.ok) return null;

  const payload = await res.json();
  if (payload?.error_code && String(payload.error_code) !== "0000") {
    console.warn("[xianyu-client] Onebound error:", payload.error_code, payload.reason);
    return null;
  }

  const list = payload?.items?.item || payload?.items || [];
  if (!Array.isArray(list)) return null;

  return list
    .map((entry: unknown, idx: number) =>
      entry && typeof entry === "object"
        ? mapExternalRecord(entry as Record<string, unknown>, idx)
        : null
    )
    .filter((item): item is XianyuRawItem => item !== null);
}

function buildDemoXianyuResults(ptQuery: string, zhQuery: string): XianyuRawItem[] {
  const lower = ptQuery.toLowerCase();
  const isIphone12 = /iphone\s*12/.test(lower);
  const isIphone13 = /iphone\s*13/.test(lower);
  const isIphone = /iphone/.test(lower);

  if (isIphone) {
    const model = isIphone12 ? "iPhone 12" : isIphone13 ? "iPhone 13" : "iPhone 14";
    const basePrice = isIphone12 ? 1380 : isIphone13 ? 1980 : 2650;
    return [
      {
        externalId: `demo-${model.replace(/\s+/g, "").toLowerCase()}-101`,
        sourceUrl: "https://www.goofish.com/item?id=8012345601",
        titleZh: `${model} 128G 国行 无锁 纯原 95新 电池效率91%`,
        descriptionZh: "个人自用国行双卡无锁，爱思全绿，支持验机，功能全正常。",
        priceCny: basePrice,
        images: ["/images/placeholders/iphone-demo.png"],
        sellerName: "深圳数码小哥",
        sellerCredit: "信用极好",
        sellerSales: 48,
        location: "深圳",
      },
      {
        externalId: `demo-${model.replace(/\s+/g, "").toLowerCase()}-102`,
        sourceUrl: "https://www.goofish.com/item?id=8012345602",
        titleZh: `${model} 256G 国行 99新 电池效率94% 箱说全`,
        descriptionZh: "女生自用成色极新，无拆无修，全套原装配件。",
        priceCny: basePrice + 260,
        images: ["/images/placeholders/iphone-demo.png"],
        sellerName: "杭州优选数码",
        sellerCredit: "信用极好",
        sellerSales: 92,
        location: "杭州",
      },
      {
        externalId: `demo-${model.replace(/\s+/g, "").toLowerCase()}-103`,
        sourceUrl: "https://www.goofish.com/item?id=8012345603",
        titleZh: `${model} 128G 美版有锁 卡贴机 电池85%`,
        descriptionZh: "美版有锁需配合卡贴使用，介意勿拍。",
        priceCny: basePrice - 420,
        images: ["/images/placeholders/iphone-demo.png"],
        sellerName: "广州快修店",
        sellerCredit: "信用中等",
        sellerSales: 4,
        location: "广州",
      },
      {
        externalId: `demo-${model.replace(/\s+/g, "").toLowerCase()}-104`,
        sourceUrl: "https://www.goofish.com/item?id=8012345604",
        titleZh: `${model} 原装空盒 仅盒子 无手机`,
        descriptionZh: "仅包装盒和说明书，不含手机。",
        priceCny: 35,
        images: ["/images/placeholders/iphone-demo.png"],
        sellerName: "杂货铺88",
        sellerCredit: "信用良好",
        sellerSales: 12,
        location: "东莞",
      },
      {
        externalId: `demo-${model.replace(/\s+/g, "").toLowerCase()}-105`,
        sourceUrl: "https://www.goofish.com/item?id=8012345605",
        titleZh: `${model} 128G 换过电池 无面容 国行`,
        descriptionZh: "主板无修，面容不可用，其余功能正常。",
        priceCny: basePrice - 350,
        images: ["/images/placeholders/iphone-demo.png"],
        sellerName: "华强北阿杰",
        sellerCredit: "信用良好",
        sellerSales: 19,
        location: "深圳",
      },
    ];
  }

  return [
    {
      externalId: `demo-xy-${Buffer.from(ptQuery).toString("hex").slice(0, 8)}-1`,
      sourceUrl: "https://www.goofish.com/item?id=8099887701",
      titleZh: `${zhQuery} 正品 95新 个人闲置 支持验货`,
      descriptionZh: "成色很好，正常使用痕迹，支持平台验货。",
      priceCny: 420,
      images: [],
      sellerName: "上海闲置优品",
      sellerCredit: "信用极好",
      sellerSales: 31,
      location: "上海",
    },
    {
      externalId: `demo-xy-${Buffer.from(ptQuery).toString("hex").slice(0, 8)}-2`,
      sourceUrl: "https://www.goofish.com/item?id=8099887702",
      titleZh: `${zhQuery} 全新未拆封 现货速发`,
      descriptionZh: "全新闲置转让，支持拍前看实拍图。",
      priceCny: 560,
      images: [],
      sellerName: "北京精选屋",
      sellerCredit: "信用极好",
      sellerSales: 67,
      location: "北京",
    },
  ];
}

async function searchViaApify(zhQuery: string): Promise<XianyuRawItem[] | null> {
  const token = process.env.APIFY_API_TOKEN;
  if (!token) return null;

  const rawActor =
    process.env.XIANYU_APIFY_ACTOR_ID || "pizani~xianyu-goofish-search-scraper";
  const actorId = rawActor.replace("/", "~").trim();
  const configuredMaxItems = Number(process.env.XIANYU_APIFY_MAX_ITEMS ?? XIANYU_CANDIDATE_LIMIT);
  const maxItemsRaw = configuredMaxItems < XIANYU_MAX_SEARCH_RESULTS
    ? XIANYU_CANDIDATE_LIMIT
    : configuredMaxItems;
  const maxItems = Number.isFinite(maxItemsRaw) && maxItemsRaw > 0
    ? Math.min(XIANYU_CANDIDATE_LIMIT, maxItemsRaw)
    : XIANYU_CANDIDATE_LIMIT;

  const inputPayload = actorId.includes("pizani")
    ? { keywords: [zhQuery], maxItems, detailLevel: "summary" }
    : { keyword: zhQuery, keywords: [zhQuery], maxItems, includeItemRecord: false };

  const url = `https://api.apify.com/v2/acts/${encodeURIComponent(
    actorId
  )}/run-sync-get-dataset-items?token=${encodeURIComponent(
    token
  )}&timeout=22&maxItems=${maxItems}&format=json`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(inputPayload),
    signal: AbortSignal.timeout(24_000),
  });

  if (!res.ok) {
    console.warn(`[xianyu-client] Apify HTTP ${res.status}`);
    return null;
  }

  const list = await res.json();
  if (!Array.isArray(list)) return null;

  return list
    .map((entry: unknown, idx: number) =>
      entry && typeof entry === "object"
        ? mapExternalRecord(entry as Record<string, unknown>, idx)
        : null
    )
    .filter((item): item is XianyuRawItem => item !== null);
}

export async function fetchXianyuSearchResults(
  ptQuery: string,
  zhQuery: string
): Promise<{
  items: XianyuRawItem[];
  providerUsed: string;
  isDemoData: boolean;
}> {
  try {
    const apifyItems = await searchViaApify(zhQuery);
    if (apifyItems && apifyItems.length > 0) {
      return { items: apifyItems.slice(0, XIANYU_CANDIDATE_LIMIT), providerUsed: "apify", isDemoData: false };
    }
  } catch (err) {
    console.warn("[xianyu-client] Apify falhou, a tentar fallback:", err);
  }

  try {
    const oneboundItems = await searchViaOnebound(zhQuery);
    if (oneboundItems && oneboundItems.length > 0) {
      return { items: oneboundItems.slice(0, XIANYU_CANDIDATE_LIMIT), providerUsed: "onebound", isDemoData: false };
    }
  } catch (err) {
    console.warn("[xianyu-client] Onebound falhou, a tentar fallback:", err);
  }

  try {
    const rapidItems = await searchViaRapidApi(zhQuery);
    if (rapidItems && rapidItems.length > 0) {
      return { items: rapidItems.slice(0, XIANYU_CANDIDATE_LIMIT), providerUsed: "rapidapi", isDemoData: false };
    }
  } catch (err) {
    console.warn("[xianyu-client] RapidAPI falhou, a tentar fallback:", err);
  }

  return {
    items: buildDemoXianyuResults(ptQuery, zhQuery).slice(0, XIANYU_MAX_SEARCH_RESULTS),
    providerUsed: "demo",
    isDemoData: true,
  };
}
