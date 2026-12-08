import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateAdmin, authenticateCustomer, createSession } from "@/lib/auth";
import { db } from "@/db";
import { auditLogs, loginAttempts } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutos de bloqueio

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

const schema = z.object({
  email: z.string().email().optional().or(z.literal("")),
  emailOrPhone: z.string().optional(),
  password: z.string().min(4, "A palavra-passe deve conter pelo menos 4 caracteres"),
  role: z.enum(["admin", "customer"]).optional(),
});

export async function POST(req: Request) {
  const clientIp = getClientIp(req);
  const now = Date.now();

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const { password, role } = parsed.data;
  const identifier = (parsed.data.emailOrPhone || parsed.data.email || "").trim();

  try {
    const [rateLimit] = await db.select().from(loginAttempts).where(eq(loginAttempts.ip, clientIp)).limit(1);
    if (rateLimit?.lockedUntil && rateLimit.lockedUntil.getTime() > now) {
      const minutesRemaining = Math.ceil((rateLimit.lockedUntil.getTime() - now) / 60000);
      return NextResponse.json({ error: `Acesso temporariamente bloqueado. Tenta novamente dentro de ${minutesRemaining} minuto(s).` }, { status: 429 });
    }

    const recordFailedAttempt = async () => {
      const currentTime = new Date();
      const lockUntil = new Date(now + LOCKOUT_DURATION_MS);
      const [record] = await db.insert(loginAttempts).values({
        ip: clientIp,
        attempts: 1,
        lockedUntil: null,
        updatedAt: currentTime,
      }).onConflictDoUpdate({
        target: loginAttempts.ip,
        set: {
          attempts: sql`CASE WHEN ${loginAttempts.lockedUntil} IS NOT NULL AND ${loginAttempts.lockedUntil} <= ${currentTime} THEN 1 ELSE ${loginAttempts.attempts} + 1 END`,
          lockedUntil: sql`CASE WHEN ${loginAttempts.lockedUntil} IS NOT NULL AND ${loginAttempts.lockedUntil} > ${currentTime} THEN ${loginAttempts.lockedUntil} WHEN ${loginAttempts.lockedUntil} IS NULL AND ${loginAttempts.attempts} + 1 >= ${MAX_ATTEMPTS} THEN ${lockUntil} ELSE NULL END`,
          updatedAt: currentTime,
        },
      }).returning();
      return record;
    };

    if (role === "admin") {
      const admin = await authenticateAdmin(identifier, password);
      if (!admin) {
        // Incrementa tentativas falhadas
        const failed = await recordFailedAttempt();
        const currentAttempts = failed?.attempts ?? MAX_ATTEMPTS;
        const isBlocked = Boolean(failed?.lockedUntil && failed.lockedUntil.getTime() > now);

        // Trilha de Auditoria Bancária: Registro de Tentativa Não Autorizada
        try {
          await db.insert(auditLogs).values({
            action: "ADMIN_LOGIN_FAILED",
            entityType: "auth",
            entityId: identifier || "unknown",
            ip: clientIp,
            newValue: {
              attemptCount: currentAttempts,
              blocked: isBlocked,
              timestamp: new Date().toISOString(),
            },
          });
        } catch (logErr) {
          console.error("Falha ao registrar auditoria de login falhado:", logErr);
        }

        if (isBlocked) {
          return NextResponse.json(
            {
              error: "Limite de tentativas excedido. O seu IP foi temporariamente bloqueado por 15 minutos.",
            },
            { status: 429 }
          );
        }

        return NextResponse.json(
          {
            error: `Credenciais de administrador inválidas. Restam ${MAX_ATTEMPTS - currentAttempts} tentativa(s).`,
          },
          { status: 401 }
        );
      }

      // Sucesso no login de admin: limpa o rate limit
      await db.delete(loginAttempts).where(eq(loginAttempts.ip, clientIp));

      // Trilha de Auditoria: Registro de Login com Sucesso
      try {
        await db.insert(auditLogs).values({
          actorId: admin.userId,
          actorEmail: admin.email,
          action: "ADMIN_LOGIN_SUCCESS",
          entityType: "auth",
          entityId: String(admin.userId),
          ip: clientIp,
        });
      } catch (logErr) {
        console.error("Falha ao registrar auditoria de login com sucesso:", logErr);
      }

      await createSession({
        userId: admin.userId,
        role: "admin",
        email: admin.email,
        name: admin.name,
      });

      return NextResponse.json({ ok: true, role: "admin" });
    }

    // Login de Cliente Comum
    const customer = await authenticateCustomer(identifier, password);
    if (!customer) {
      const failed = await recordFailedAttempt();
      if (failed?.lockedUntil && failed.lockedUntil.getTime() > now) {
        return NextResponse.json({ error: "Limite de tentativas excedido. Acesso bloqueado por 15 minutos." }, { status: 429 });
      }

      return NextResponse.json(
        { error: "Credenciais inválidas. Verifique o seu telefone/e-mail e palavra-passe." },
        { status: 401 }
      );
    }

    // Sucesso cliente
    await db.delete(loginAttempts).where(eq(loginAttempts.ip, clientIp));
    await createSession({
      userId: customer.userId,
      role: "customer",
      email: customer.email,
      name: customer.name,
    });

    return NextResponse.json({ ok: true, role: "customer" });
  } catch (e) {
    console.error("Erro no processamento de login:", e);
    return NextResponse.json({ error: "Erro interno no servidor de autenticação." }, { status: 500 });
  }
}
