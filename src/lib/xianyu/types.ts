export type XianyuRiskLevel = "SAFE" | "CAUTION" | "HIGH_RISK";

export type XianyuPlanCode = "FREE" | "BASIC" | "PRO" | "RESELLER";

export interface XianyuPlanDefinition {
  code: XianyuPlanCode;
  name: string;
  priceKz: number;
  dailySearchLimit: number;
  description: string;
}

export const XIANYU_PLANS: Record<Exclude<XianyuPlanCode, "FREE">, XianyuPlanDefinition> = {
  BASIC: {
    code: "BASIC",
    name: "Plano Básico Xianyu",
    priceKz: 5000,
    dailySearchLimit: 15,
    description: "Até 15 novas pesquisas por dia na Xianyu com filtro anti-golpe.",
  },
  PRO: {
    code: "PRO",
    name: "Plano Pro Xianyu",
    priceKz: 12000,
    dailySearchLimit: 50,
    description: "Até 50 novas pesquisas por dia, ideal para importação frequente.",
  },
  RESELLER: {
    code: "RESELLER",
    name: "Plano Revendedor",
    priceKz: 25000,
    dailySearchLimit: 150,
    description: "Até 150 novas pesquisas por dia para lojistas e revendedores.",
  },
};

export interface XianyuRawItem {
  externalId: string;
  sourceUrl: string;
  titleZh: string;
  descriptionZh?: string;
  priceCny: number;
  images: string[];
  sellerName?: string;
  sellerCredit?: string;
  sellerSales?: number;
  location?: string;
}

export interface XianyuCuratedItem {
  externalId: string;
  sourceUrl: string;
  titleOriginalZh: string;
  titlePt: string;
  descriptionPt: string;
  priceCny: number;
  images: string[];
  defaultImage: string | null;
  sellerName: string | null;
  sellerCredit: string | null;
  sellerSales: number;
  location: string | null;
  conditionSummary: string;
  batteryHealth: string | null;
  riskLevel: XianyuRiskLevel;
  riskAlerts: string[];
  relevanceScore: number;
}

export interface XianyuAccessStatus {
  allowed: boolean;
  reason?: "SUBSCRIPTION_REQUIRED" | "DAILY_LIMIT_REACHED" | "DISABLED";
  planCode: XianyuPlanCode;
  subscriptionStatus: string;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  requiresLogin: boolean;
  expiresAt: string | null;
}

export interface XianyuSearchResponse {
  enabled: boolean;
  query: string;
  normalizedQuery: string;
  zhQuery: string;
  cached: boolean;
  providerUsed: string;
  isDemoData: boolean;
  access: XianyuAccessStatus;
  items: XianyuCuratedItem[];
  totalBeforeFilter: number;
  filteredOutCount: number;
}
