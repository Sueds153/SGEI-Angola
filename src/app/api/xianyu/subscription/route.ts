import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { xianyuPaymentRequests, xianyuSubscriptions } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getXianyuAccessStatus } from "@/lib/xianyu/access";
import { XIANYU_PLANS } from "@/lib/xianyu/types";
import { consumeRateLimit, getTrustedClientIp } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  planCode: z.enum(["BASIC", "PRO", "RESELLER"]),
  reference: z.string().max(120).optional(),
  proofUrl: z.string().max(1000).optional(),
  notes: z.string().max(500).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (session?.role === "admin") {
      return NextResponse.json({ error: "Esta área é exclusiva para contas de cliente." }, { status: 403 });
    }
    const access = await getXianyuAccessStatus(session, getTrustedClientIp(req));

    let subscription = null;
    let paymentRequest = null;
    if (session?.userId) {
      const rows = await db
        .select()
        .from(xianyuSubscriptions)
        .where(eq(xianyuSubscriptions.userId, session.userId))
        .limit(1);
      subscription = rows[0] || null;
      const requests = await db.select().from(xianyuPaymentRequests)
        .where(eq(xianyuPaymentRequests.userId, session.userId))
        .orderBy(desc(xianyuPaymentRequests.createdAt)).limit(1);
      paymentRequest = requests[0] || null;
    }

    return NextResponse.json({
      authenticated: Boolean(session?.userId),
      access,
      subscription,
      paymentRequest,
      plans: Object.values(XIANYU_PLANS),
    });
  } catch (error) {
    console.error("[api/xianyu/subscription] GET erro:", error);
    return NextResponse.json({ error: "Erro ao carregar assinatura." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const limit = await consumeRateLimit("xianyu-subscription", req, 5, 60 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Demasiados pedidos de assinatura." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 8_192) return NextResponse.json({ error: "Pedido demasiado grande." }, { status: 413 });
  const session = await getSession();
  if (!session?.userId || session.role !== "customer") {
    return NextResponse.json(
      { error: "Inicia sessão na tua conta para pedir ativação de plano." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados do plano inválidos." },
      { status: 400 }
    );
  }

  const plan = XIANYU_PLANS[parsed.data.planCode];
  const ref = `XY-${session.userId}-${Date.now().toString().slice(-8)}`;

  try {
    const pending = await db.select({ id: xianyuPaymentRequests.id })
      .from(xianyuPaymentRequests)
      .where(and(eq(xianyuPaymentRequests.userId, session.userId), eq(xianyuPaymentRequests.status, "PENDING_PAYMENT")))
      .limit(1);
    if (pending.length > 0) {
      return NextResponse.json({ error: "Já existe um pedido de pagamento em validação." }, { status: 409 });
    }

    await db.insert(xianyuPaymentRequests).values({
      userId: session.userId,
      planCode: plan.code,
      amountKz: plan.priceKz,
      reference: ref,
      paymentReference: parsed.data.reference?.trim() || null,
      proofUrl: parsed.data.proofUrl?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      status: "PENDING_PAYMENT",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      reference: ref,
      plan,
      status: "PENDING_PAYMENT",
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && ["23505", "SQLITE_CONSTRAINT_UNIQUE", "SQLITE_CONSTRAINT"].includes(String((error as { code: unknown }).code))) {
      return NextResponse.json({ error: "Já existe um pedido de pagamento em validação." }, { status: 409 });
    }
    console.error("[api/xianyu/subscription] POST erro:", error);
    return NextResponse.json(
      { error: "Não foi possível registar o pedido de assinatura." },
      { status: 500 }
    );
  }
}
