import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { xianyuSubscriptions } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getXianyuAccessStatus } from "@/lib/xianyu/access";
import { XIANYU_PLANS } from "@/lib/xianyu/types";

export const dynamic = "force-dynamic";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

const requestSchema = z.object({
  planCode: z.enum(["BASIC", "PRO", "RESELLER"]),
  reference: z.string().max(120).optional(),
  proofUrl: z.string().max(1000).optional(),
  notes: z.string().max(500).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const access = await getXianyuAccessStatus(session, getClientIp(req));

    let subscription = null;
    if (session?.userId) {
      const rows = await db
        .select()
        .from(xianyuSubscriptions)
        .where(eq(xianyuSubscriptions.userId, session.userId))
        .limit(1);
      subscription = rows[0] || null;
    }

    return NextResponse.json({
      authenticated: Boolean(session?.userId),
      access,
      subscription,
      plans: Object.values(XIANYU_PLANS),
    });
  } catch (error) {
    console.error("[api/xianyu/subscription] GET erro:", error);
    return NextResponse.json({ error: "Erro ao carregar assinatura." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.userId) {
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
  const ref =
    parsed.data.reference?.trim() ||
    `XY-${session.userId}-${Date.now().toString().slice(-6)}`;

  try {
    const existing = await db
      .select()
      .from(xianyuSubscriptions)
      .where(eq(xianyuSubscriptions.userId, session.userId))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(xianyuSubscriptions)
        .set({
          planCode: plan.code,
          status: "PENDING_PAYMENT",
          dailySearchLimit: plan.dailySearchLimit,
          reference: ref,
          proofUrl: parsed.data.proofUrl?.trim() || existing[0].proofUrl,
          notes: parsed.data.notes?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(xianyuSubscriptions.userId, session.userId));
    } else {
      await db.insert(xianyuSubscriptions).values({
        userId: session.userId,
        planCode: plan.code,
        status: "PENDING_PAYMENT",
        dailySearchLimit: plan.dailySearchLimit,
        reference: ref,
        proofUrl: parsed.data.proofUrl?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return NextResponse.json({
      success: true,
      reference: ref,
      plan,
      status: "PENDING_PAYMENT",
    });
  } catch (error) {
    console.error("[api/xianyu/subscription] POST erro:", error);
    return NextResponse.json(
      { error: "Não foi possível registar o pedido de assinatura." },
      { status: 500 }
    );
  }
}
