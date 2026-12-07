import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { xianyuSearchUsage, xianyuSubscriptions } from "@/db/schema";
import type { SessionPayload } from "@/lib/auth";
import type { XianyuAccessStatus, XianyuPlanCode } from "./types";

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isXianyuEnabled(): boolean {
  const flag = process.env.XIANYU_ENABLED ?? process.env.NEXT_PUBLIC_XIANYU_ENABLED;
  // Ativo por defeito quando não estiver explicitamente desligado ("false").
  return flag !== "false";
}

function isSubscriptionStrictlyRequired(): boolean {
  return process.env.XIANYU_REQUIRE_SUBSCRIPTION === "true";
}

function getGuestDailyLimit(): number {
  const n = Number(process.env.XIANYU_GUEST_DAILY_LIMIT ?? 2);
  return Number.isFinite(n) && n >= 0 ? n : 2;
}

function getFreeUserDailyLimit(): number {
  const n = Number(process.env.XIANYU_FREE_DAILY_LIMIT ?? 5);
  return Number.isFinite(n) && n >= 0 ? n : 5;
}

export function buildActorKey(session: SessionPayload | null, ip: string): string {
  if (session?.userId) return `user:${session.userId}`;
  const hash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
  return `ip:${hash}`;
}

export async function getXianyuAccessStatus(
  session: SessionPayload | null,
  ip: string
): Promise<XianyuAccessStatus> {
  if (!isXianyuEnabled()) {
    return {
      allowed: false,
      reason: "DISABLED",
      planCode: "FREE",
      subscriptionStatus: "DISABLED",
      dailyLimit: 0,
      usedToday: 0,
      remainingToday: 0,
      requiresLogin: false,
      expiresAt: null,
    };
  }

  const today = getTodayIsoDate();
  const actorKey = buildActorKey(session, ip);

  // Admins nunca ficam bloqueados
  if (session?.role === "admin") {
    return {
      allowed: true,
      planCode: "RESELLER",
      subscriptionStatus: "ACTIVE",
      dailyLimit: 999,
      usedToday: 0,
      remainingToday: 999,
      requiresLogin: false,
      expiresAt: null,
    };
  }

  const usageRows = await db
    .select()
    .from(xianyuSearchUsage)
    .where(
      and(
        eq(xianyuSearchUsage.actorKey, actorKey),
        eq(xianyuSearchUsage.usageDate, today)
      )
    )
    .limit(1);

  const usedToday = usageRows[0]?.searchCount ?? 0;

  let planCode: XianyuPlanCode = "FREE";
  let subscriptionStatus = "NONE";
  let dailyLimit = session ? getFreeUserDailyLimit() : getGuestDailyLimit();
  let expiresAt: string | null = null;

  if (session?.userId) {
    const subRows = await db
      .select()
      .from(xianyuSubscriptions)
      .where(eq(xianyuSubscriptions.userId, session.userId))
      .limit(1);

    const sub = subRows[0];
    if (sub) {
      subscriptionStatus = sub.status;
      expiresAt = sub.expiresAt ? new Date(sub.expiresAt).toISOString() : null;
      const isNotExpired = !sub.expiresAt || new Date(sub.expiresAt).getTime() > Date.now();

      if (sub.status === "ACTIVE" && isNotExpired) {
        planCode = (sub.planCode as XianyuPlanCode) || "PRO";
        dailyLimit = sub.dailySearchLimit || 25;
      } else if (sub.status === "ACTIVE" && !isNotExpired) {
        subscriptionStatus = "EXPIRED";
      }
    }
  }

  if (isSubscriptionStrictlyRequired() && subscriptionStatus !== "ACTIVE") {
    return {
      allowed: false,
      reason: "SUBSCRIPTION_REQUIRED",
      planCode,
      subscriptionStatus,
      dailyLimit: 0,
      usedToday,
      remainingToday: 0,
      requiresLogin: !session?.userId,
      expiresAt,
    };
  }

  const remainingToday = Math.max(0, dailyLimit - usedToday);
  if (remainingToday <= 0) {
    return {
      allowed: false,
      reason: "DAILY_LIMIT_REACHED",
      planCode,
      subscriptionStatus,
      dailyLimit,
      usedToday,
      remainingToday: 0,
      requiresLogin: !session?.userId,
      expiresAt,
    };
  }

  return {
    allowed: true,
    planCode,
    subscriptionStatus,
    dailyLimit,
    usedToday,
    remainingToday,
    requiresLogin: false,
    expiresAt,
  };
}

export async function incrementXianyuUsage(
  session: SessionPayload | null,
  ip: string,
  query: string
): Promise<void> {
  if (session?.role === "admin") return;

  const today = getTodayIsoDate();
  const actorKey = buildActorKey(session, ip);
  const existing = await db
    .select()
    .from(xianyuSearchUsage)
    .where(
      and(
        eq(xianyuSearchUsage.actorKey, actorKey),
        eq(xianyuSearchUsage.usageDate, today)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(xianyuSearchUsage)
      .set({
        searchCount: existing[0].searchCount + 1,
        lastQuery: query.slice(0, 255),
        updatedAt: new Date(),
      })
      .where(eq(xianyuSearchUsage.id, existing[0].id));
  } else {
    await db.insert(xianyuSearchUsage).values({
      actorKey,
      usageDate: today,
      searchCount: 1,
      lastQuery: query.slice(0, 255),
      updatedAt: new Date(),
    });
  }
}
