import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

export function getTrustedClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && /^[0-9a-fA-F:.]{3,64}$/.test(realIp)) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  const lastForwardedIp = forwarded?.split(",").at(-1)?.trim();
  if (lastForwardedIp && /^[0-9a-fA-F:.]{3,64}$/.test(lastForwardedIp)) return lastForwardedIp;

  return process.env.NODE_ENV === "production" ? "unknown" : "127.0.0.1";
}

export function getHashedClientIp(request: Request): string {
  return `sha256:${createHash("sha256").update(getTrustedClientIp(request)).digest("hex").slice(0, 32)}`;
}

/** Incremento atómico na base de dados para que o limite seja comum a todas as instâncias. */
export async function consumeRateLimit(
  scope: string,
  request: Request,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);
  const key = `${scope}:${getHashedClientIp(request).slice(7)}`;
  const [row] = await db
    .insert(loginAttempts)
    .values({ ip: key, attempts: 1, lockedUntil: nextReset, updatedAt: now })
    .onConflictDoUpdate({
      target: loginAttempts.ip,
      set: {
        attempts: sql`CASE WHEN ${loginAttempts.lockedUntil} <= ${now} THEN 1 ELSE ${loginAttempts.attempts} + 1 END`,
        lockedUntil: sql`CASE WHEN ${loginAttempts.lockedUntil} <= ${now} THEN ${nextReset} ELSE ${loginAttempts.lockedUntil} END`,
        updatedAt: now,
      },
    })
    .returning({ count: loginAttempts.attempts, resetAt: loginAttempts.lockedUntil });

  const resetAt = row?.resetAt ?? nextReset;
  return {
    allowed: (row?.count ?? limit + 1) <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)),
  };
}
