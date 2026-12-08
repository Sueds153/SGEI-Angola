-- Limites mensais, pedidos de pagamento separados e rate limit de AUTH partilhado.
ALTER TABLE "xianyu_subscriptions"
  ADD COLUMN IF NOT EXISTS "monthly_search_limit" integer NOT NULL DEFAULT 0;

UPDATE "xianyu_subscriptions"
SET "monthly_search_limit" = CASE "plan_code"
  WHEN 'BASIC' THEN 40
  WHEN 'PRO' THEN 120
  WHEN 'RESELLER' THEN 300
  ELSE 0
END
WHERE "monthly_search_limit" = 0 AND "status" = 'ACTIVE';

UPDATE "xianyu_subscriptions"
SET "starts_at" = COALESCE("starts_at", "expires_at" - interval '1 month', now()),
    "expires_at" = COALESCE("expires_at", now() + interval '1 month')
WHERE "status" = 'ACTIVE';

ALTER TABLE "xianyu_search_usage"
  ALTER COLUMN "usage_date" TYPE varchar(64);

-- Preserva o consumo diário do ciclo activo ao mudar para a chave mensal.
INSERT INTO "xianyu_search_usage" ("actor_key", "usage_date", "search_count", "last_query", "updated_at")
SELECT 'user:' || s."user_id",
       'paid:' || to_char(s."starts_at", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
       SUM(u."search_count"), MAX(u."last_query"), now()
FROM "xianyu_subscriptions" s
JOIN "xianyu_search_usage" u ON u."actor_key" = 'user:' || s."user_id"
  AND length(u."usage_date") = 10
  AND u."usage_date" >= s."starts_at"::date::text
  AND u."usage_date" <= CURRENT_DATE::text
WHERE s."status" = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1 FROM "xianyu_search_usage" current_usage
    WHERE current_usage."actor_key" = 'user:' || s."user_id"
      AND current_usage."usage_date" = 'paid:' || to_char(s."starts_at", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
GROUP BY s."user_id", s."starts_at";

CREATE TABLE IF NOT EXISTS "xianyu_payment_requests" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "plan_code" varchar(40) NOT NULL,
  "amount_kz" integer NOT NULL,
  "reference" varchar(120) NOT NULL UNIQUE,
  "payment_reference" varchar(120),
  "proof_url" text,
  "notes" text,
  "status" varchar(30) NOT NULL DEFAULT 'PENDING_PAYMENT',
  "reviewed_by" integer REFERENCES "users"("id"),
  "reviewed_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "xianyu_payment_requests_status_idx" ON "xianyu_payment_requests" ("status");
CREATE INDEX IF NOT EXISTS "xianyu_payment_requests_user_idx" ON "xianyu_payment_requests" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "xianyu_payment_requests_user_pending_idx"
  ON "xianyu_payment_requests" ("user_id") WHERE "status" = 'PENDING_PAYMENT';

-- Converte pedidos pendentes do modelo antigo para o histórico novo sem revogar planos activos.
INSERT INTO "xianyu_payment_requests" (
  "user_id", "plan_code", "amount_kz", "reference", "payment_reference", "proof_url", "notes", "status", "created_at", "updated_at"
)
SELECT s."user_id", s."plan_code",
  CASE s."plan_code" WHEN 'BASIC' THEN 5000 WHEN 'PRO' THEN 12000 WHEN 'RESELLER' THEN 25000 ELSE 12000 END,
  'LEGACY-XY-' || s."id", s."reference", s."proof_url", s."notes", 'PENDING_PAYMENT', s."created_at", now()
FROM "xianyu_subscriptions" s
WHERE s."status" = 'PENDING_PAYMENT'
ON CONFLICT ("reference") DO NOTHING;

CREATE TABLE IF NOT EXISTS "login_attempts" (
  "ip" varchar(64) PRIMARY KEY,
  "attempts" integer NOT NULL DEFAULT 0,
  "locked_until" timestamp,
  "updated_at" timestamp NOT NULL DEFAULT now()
);
