import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./schema";
import { sql } from "drizzle-orm";

/**
 * Assinaturas para pesquisa em tempo real na Xianyu (Goofish).
 * Mantido isolado das tabelas principais para não afetar pedidos existentes.
 */
export const xianyuSubscriptions = pgTable(
  "xianyu_subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    planCode: varchar("plan_code", { length: 40 }).notNull().default("PRO"),
    status: varchar("status", { length: 30 }).notNull().default("PENDING_PAYMENT"),
    dailySearchLimit: integer("daily_search_limit").notNull().default(25),
    monthlySearchLimit: integer("monthly_search_limit").notNull().default(0),
    reference: varchar("reference", { length: 120 }),
    proofUrl: text("proof_url"),
    notes: text("notes"),
    startsAt: timestamp("starts_at"),
    expiresAt: timestamp("expires_at"),
    approvedBy: integer("approved_by").references(() => users.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("xianyu_subscriptions_status_idx").on(table.status)]
);

/** Pedidos de pagamento ficam separados da assinatura activa. */
export const xianyuPaymentRequests = pgTable(
  "xianyu_payment_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    planCode: varchar("plan_code", { length: 40 }).notNull(),
    amountKz: integer("amount_kz").notNull(),
    reference: varchar("reference", { length: 120 }).notNull().unique(),
    paymentReference: varchar("payment_reference", { length: 120 }),
    proofUrl: text("proof_url"),
    notes: text("notes"),
    status: varchar("status", { length: 30 }).notNull().default("PENDING_PAYMENT"),
    reviewedBy: integer("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("xianyu_payment_requests_status_idx").on(table.status), index("xianyu_payment_requests_user_idx").on(table.userId), uniqueIndex("xianyu_payment_requests_user_pending_idx").on(table.userId).where(sql`${table.status} = 'PENDING_PAYMENT'`)]
);

/**
 * Cache persistente de resultados curados da Xianyu (12h-24h).
 */
export const xianyuSearchCache = pgTable(
  "xianyu_search_cache",
  {
    id: serial("id").primaryKey(),
    queryKey: varchar("query_key", { length: 255 }).notNull().unique(),
    originalQuery: varchar("original_query", { length: 255 }).notNull(),
    zhQuery: varchar("zh_query", { length: 255 }).notNull(),
    resultsJson: text("results_json").notNull(),
    itemCount: integer("item_count").notNull().default(0),
    providerUsed: varchar("provider_used", { length: 50 }).notNull().default("mock"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("xianyu_search_cache_expires_idx").on(table.expiresAt)]
);

/**
 * Cache individual de anúncios Xianyu para abrir /produto/externo/xianyu-<id> sem nova chamada externa.
 */
export const xianyuItems = pgTable(
  "xianyu_items",
  {
    id: serial("id").primaryKey(),
    externalId: varchar("external_id", { length: 120 }).notNull().unique(),
    sourceUrl: text("source_url").notNull(),
    titleOriginalZh: varchar("title_original_zh", { length: 500 }).notNull(),
    titlePt: varchar("title_pt", { length: 500 }).notNull(),
    descriptionPt: text("description_pt"),
    priceCny: numeric("price_cny", { precision: 12, scale: 2 }).notNull(),
    sellerName: varchar("seller_name", { length: 255 }),
    sellerCredit: varchar("seller_credit", { length: 120 }),
    sellerSales: integer("seller_sales").default(0),
    location: varchar("location", { length: 120 }),
    conditionSummary: varchar("condition_summary", { length: 255 }),
    batteryHealth: varchar("battery_health", { length: 40 }),
    riskLevel: varchar("risk_level", { length: 20 }).notNull().default("CAUTION"),
    riskAlertsJson: text("risk_alerts_json"),
    imagesJson: text("images_json"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("xianyu_items_expires_idx").on(table.expiresAt)]
);

/**
 * Contagem diária de buscas Xianyu por utilizador autenticado ou IP (para controlo de custos).
 */
export const xianyuSearchUsage = pgTable(
  "xianyu_search_usage",
  {
    id: serial("id").primaryKey(),
    actorKey: varchar("actor_key", { length: 120 }).notNull(),
    usageDate: varchar("usage_date", { length: 64 }).notNull(),
    searchCount: integer("search_count").notNull().default(0),
    lastQuery: varchar("last_query", { length: 255 }),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("xianyu_search_usage_actor_date_uidx").on(
      table.actorKey,
      table.usageDate
    ),
  ]
);
