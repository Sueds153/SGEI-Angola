export type XianyuRiskLevel = "SAFE" | "CAUTION" | "HIGH_RISK";

export type XianyuPlanCode = "FREE" | "BASIC" | "PRO" | "RESELLER";

export interface XianyuPlanDefinition {
  code: XianyuPlanCode;
  name: string;
  priceKz: number;
  monthlySearchLimit: number;
  description: string;
}

export const XIANYU_PLANS: Record<Exclude<XianyuPlanCode, "FREE">, XianyuPlanDefinition> = {
  BASIC: {
    code: "BASIC",
    name: "Plano Básico Xianyu",
    priceKz: 5000,
    monthlySearchLimit: 40,
    description: "40 pesquisas novas por mês na Xianyu, com filtro de confiança.",
  },
  PRO: {
    code: "PRO",
    name: "Plano Pro Xianyu",
    priceKz: 12000,
    monthlySearchLimit: 120,
    description: "120 pesquisas novas por mês, ideal para utilização frequente.",
  },
  RESELLER: {
    code: "RESELLER",
    name: "Plano Revendedor",
    priceKz: 25000,
    monthlySearchLimit: 300,
    description: "300 pesquisas novas por mês para lojistas e revendedores.",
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
  periodType: "DAILY" | "MONTHLY";
  periodLimit: number;
  usedInPeriod: number;
  remainingInPeriod: number;
  periodEndsAt: string | null;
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
