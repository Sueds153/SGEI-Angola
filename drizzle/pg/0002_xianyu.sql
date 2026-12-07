-- Tabelas aditivas para integração de pesquisa Xianyu (Goofish).
-- Aplicar em bases já existentes: psql "$DATABASE_URL" -f drizzle/pg/0002_xianyu.sql

CREATE TABLE IF NOT EXISTS "xianyu_subscriptions" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "plan_code" varchar(40) NOT NULL DEFAULT 'PRO',
  "status" varchar(30) NOT NULL DEFAULT 'PENDING_PAYMENT',
  "daily_search_limit" integer NOT NULL DEFAULT 25,
  "reference" varchar(120),
  "proof_url" text,
  "notes" text,
  "starts_at" timestamp,
  "expires_at" timestamp,
  "approved_by" integer REFERENCES "users"("id"),
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "xianyu_subscriptions_status_idx" ON "xianyu_subscriptions" ("status");

CREATE TABLE IF NOT EXISTS "xianyu_search_cache" (
  "id" serial PRIMARY KEY,
  "query_key" varchar(255) NOT NULL UNIQUE,
  "original_query" varchar(255) NOT NULL,
  "zh_query" varchar(255) NOT NULL,
  "results_json" text NOT NULL,
  "item_count" integer NOT NULL DEFAULT 0,
  "provider_used" varchar(50) NOT NULL DEFAULT 'mock',
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "xianyu_search_cache_expires_idx" ON "xianyu_search_cache" ("expires_at");

CREATE TABLE IF NOT EXISTS "xianyu_items" (
  "id" serial PRIMARY KEY,
  "external_id" varchar(120) NOT NULL UNIQUE,
  "source_url" text NOT NULL,
  "title_original_zh" varchar(500) NOT NULL,
  "title_pt" varchar(500) NOT NULL,
  "description_pt" text,
  "price_cny" numeric(12, 2) NOT NULL,
  "seller_name" varchar(255),
  "seller_credit" varchar(120),
  "seller_sales" integer DEFAULT 0,
  "location" varchar(120),
  "condition_summary" varchar(255),
  "battery_health" varchar(40),
  "risk_level" varchar(20) NOT NULL DEFAULT 'CAUTION',
  "risk_alerts_json" text,
  "images_json" text,
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "xianyu_items_expires_idx" ON "xianyu_items" ("expires_at");

CREATE TABLE IF NOT EXISTS "xianyu_search_usage" (
  "id" serial PRIMARY KEY,
  "actor_key" varchar(120) NOT NULL,
  "usage_date" varchar(10) NOT NULL,
  "search_count" integer NOT NULL DEFAULT 0,
  "last_query" varchar(255),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "xianyu_search_usage_actor_date_uidx"
  ON "xianyu_search_usage" ("actor_key", "usage_date");
