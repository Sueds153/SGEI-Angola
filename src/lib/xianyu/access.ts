import crypto from "crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { xianyuSearchUsage, xianyuSubscriptions } from "@/db/schema";
import type { SessionPayload } from "@/lib/auth";
import type { XianyuAccessStatus, XianyuPlanCode } from "./types";
import { XIANYU_PLANS } from "./types";
import { canReserveXianyuCredit, getXianyuMonthlyPeriodKey, addOneCalendarMonth, XIANYU_FREE_DAILY_SEARCH_LIMIT } from "./credit-policy";

const DAILY_FREE_LIMIT = XIANYU_FREE_DAILY_SEARCH_LIMIT;

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isXianyuEnabled(): boolean {
  const flag = process.env.XIANYU_ENABLED ?? process.env.NEXT_PUBLIC_XIANYU_ENABLED;
  return flag !== "false";
}

function isSubscriptionStrictlyRequired(): boolean {
  return process.env.XIANYU_REQUIRE_SUBSCRIPTION === "true";
}

export function buildActorKey(session: SessionPayload | null, ip: string): string {
  if (session?.userId) return `user:${session.userId}`;
  const hash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
  return `ip:${hash}`;
}

function paidUsagePeriod(startsAt: Date | null | undefined): { key: string; endsAt: Date } {
  const start = startsAt ? new Date(startsAt) : new Date();
  return { key: getXianyuMonthlyPeriodKey(start), endsAt: addOneCalendarMonth(start) };
}

async function resolveQuota(session: SessionPayload | null, ip: string) {
  const actorKey = buildActorKey(session, ip);
  if (session?.role === "admin") {
    return { actorKey, bucket: getTodayIsoDate(), planCode: "RESELLER" as XianyuPlanCode, status: "ACTIVE", limit: 999, used: 0, periodType: "DAILY" as const, periodEndsAt: null as Date | null, startsAt: null as Date | null };
  }

  let planCode: XianyuPlanCode = "FREE";
  let status = "NONE";
  let limit = DAILY_FREE_LIMIT;
  let periodType: "DAILY" | "MONTHLY" = "DAILY";
  let periodEndsAt: Date | null = null;
  let startsAt: Date | null = null;
  let bucket = getTodayIsoDate();

  if (session?.userId) {
    const rows = await db.select().from(xianyuSubscriptions).where(eq(xianyuSubscriptions.userId, session.userId)).limit(1);
    const sub = rows[0];
    if (sub) {
      status = sub.status;
      const active = sub.status === "ACTIVE" && (!sub.expiresAt || new Date(sub.expiresAt).getTime() > Date.now());
      if (active) {
        planCode = (sub.planCode as XianyuPlanCode) || "PRO";
        limit = sub.monthlySearchLimit || XIANYU_PLANS[planCode as keyof typeof XIANYU_PLANS]?.monthlySearchLimit || 0;
        periodType = "MONTHLY";
        startsAt = sub.startsAt || sub.createdAt;
        const period = paidUsagePeriod(startsAt);
        bucket = period.key;
        periodEndsAt = sub.expiresAt ? new Date(sub.expiresAt) : period.endsAt;
      } else if (sub.status === "ACTIVE") {
        status = "EXPIRED";
      }
    }
  }

  const rows = await db.select({ searchCount: xianyuSearchUsage.searchCount })
    .from(xianyuSearchUsage)
    .where(and(eq(xianyuSearchUsage.actorKey, actorKey), eq(xianyuSearchUsage.usageDate, bucket)))
    .limit(1);
  return { actorKey, bucket, planCode, status, limit, used: rows[0]?.searchCount ?? 0, periodType, periodEndsAt, startsAt };
}

function toAccessStatus(quota: Awaited<ReturnType<typeof resolveQuota>>, session: SessionPayload | null): XianyuAccessStatus {
  const subscriptionRequired = isSubscriptionStrictlyRequired() && quota.status !== "ACTIVE";
  const remaining = Math.max(0, quota.limit - quota.used);
  const allowed = !subscriptionRequired && remaining > 0;
  return {
    allowed,
    reason: subscriptionRequired ? "SUBSCRIPTION_REQUIRED" : allowed ? undefined : "DAILY_LIMIT_REACHED",
    planCode: quota.planCode,
    subscriptionStatus: quota.status,
    dailyLimit: quota.limit,
    usedToday: quota.used,
    remainingToday: remaining,
    periodType: quota.periodType,
    periodLimit: quota.limit,
    usedInPeriod: quota.used,
    remainingInPeriod: remaining,
    periodEndsAt: quota.periodEndsAt?.toISOString() || null,
    requiresLogin: !session?.userId,
    expiresAt: quota.periodEndsAt?.toISOString() || null,
  };
}

export async function getXianyuAccessStatus(session: SessionPayload | null, ip: string): Promise<XianyuAccessStatus> {
  if (!isXianyuEnabled()) {
    return {
      allowed: false, reason: "DISABLED", planCode: "FREE", subscriptionStatus: "DISABLED",
      dailyLimit: 0, usedToday: 0, remainingToday: 0, periodType: "DAILY", periodLimit: 0,
      usedInPeriod: 0, remainingInPeriod: 0, periodEndsAt: null, requiresLogin: false, expiresAt: null,
    };
  }
  return toAccessStatus(await resolveQuota(session, ip), session);
}

/** Reserva um crédito com UPSERT condicional; concorrência nunca ultrapassa o limite. */
export async function reserveXianyuSearch(session: SessionPayload | null, ip: string, query: string): Promise<boolean> {
  if (session?.role === "admin") return true;
  const quota = await resolveQuota(session, ip);
  if (isSubscriptionStrictlyRequired() && quota.status !== "ACTIVE") return false;
  if (!canReserveXianyuCredit(quota.used, quota.limit)) return false;

  const now = new Date();
  const rows = await db.insert(xianyuSearchUsage).values({
    actorKey: quota.actorKey,
    usageDate: quota.bucket,
    searchCount: 1,
    lastQuery: query.slice(0, 255),
    updatedAt: now,
  }).onConflictDoUpdate({
    target: [xianyuSearchUsage.actorKey, xianyuSearchUsage.usageDate],
    set: {
      searchCount: sql`${xianyuSearchUsage.searchCount} + 1`,
      lastQuery: query.slice(0, 255),
      updatedAt: now,
    },
    setWhere: lt(xianyuSearchUsage.searchCount, quota.limit),
  }).returning({ id: xianyuSearchUsage.id });
  return rows.length > 0;
}

/** Devolve a reserva se nenhum fornecedor real respondeu. */
export async function releaseXianyuSearch(session: SessionPayload | null, ip: string): Promise<void> {
  if (session?.role === "admin") return;
  const quota = await resolveQuota(session, ip);
  await db.update(xianyuSearchUsage).set({
    searchCount: sql`CASE WHEN ${xianyuSearchUsage.searchCount} > 0 THEN ${xianyuSearchUsage.searchCount} - 1 ELSE 0 END`,
    updatedAt: new Date(),
  }).where(and(eq(xianyuSearchUsage.actorKey, quota.actorKey), eq(xianyuSearchUsage.usageDate, quota.bucket)));
}

/** Transfere para a conta nova as pesquisas de visitante já feitas hoje no mesmo IP. */
export async function seedXianyuUsageFromIp(userId: number, ip: string): Promise<void> {
  const guestActorKey = buildActorKey(null, ip);
  const today = getTodayIsoDate();
  const guest = await db.select({ searchCount: xianyuSearchUsage.searchCount })
    .from(xianyuSearchUsage)
    .where(and(eq(xianyuSearchUsage.actorKey, guestActorKey), eq(xianyuSearchUsage.usageDate, today)))
    .limit(1);
  const used = guest[0]?.searchCount ?? 0;
  if (!used) return;

  await db.insert(xianyuSearchUsage).values({
    actorKey: `user:${userId}`, usageDate: today, searchCount: used, lastQuery: null, updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: [xianyuSearchUsage.actorKey, xianyuSearchUsage.usageDate],
    set: {
      searchCount: sql`CASE WHEN ${xianyuSearchUsage.searchCount} < ${used} THEN ${used} ELSE ${xianyuSearchUsage.searchCount} END`,
      updatedAt: new Date(),
    },
  });
}

/** Mantida para compatibilidade com chamadas antigas enquanto se migram testes e scripts. */
export async function incrementXianyuUsage(session: SessionPayload | null, ip: string, query: string): Promise<void> {
  await reserveXianyuSearch(session, ip, query);
}
