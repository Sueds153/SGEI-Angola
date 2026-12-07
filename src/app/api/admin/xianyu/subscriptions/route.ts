import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customerProfiles, users, xianyuSubscriptions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { XIANYU_PLANS } from "@/lib/xianyu/types";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  subscriptionId: z.number().int().positive(),
  action: z.enum(["APPROVE", "EXPIRE", "CANCEL"]),
  days: z.number().int().min(1).max(365).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const rows = await db
      .select({
        id: xianyuSubscriptions.id,
        userId: xianyuSubscriptions.userId,
        planCode: xianyuSubscriptions.planCode,
        status: xianyuSubscriptions.status,
        dailySearchLimit: xianyuSubscriptions.dailySearchLimit,
        reference: xianyuSubscriptions.reference,
        proofUrl: xianyuSubscriptions.proofUrl,
        notes: xianyuSubscriptions.notes,
        startsAt: xianyuSubscriptions.startsAt,
        expiresAt: xianyuSubscriptions.expiresAt,
        updatedAt: xianyuSubscriptions.updatedAt,
        email: users.email,
        phone: users.phone,
        customerName: customerProfiles.name,
      })
      .from(xianyuSubscriptions)
      .leftJoin(users, eq(xianyuSubscriptions.userId, users.id))
      .leftJoin(customerProfiles, eq(xianyuSubscriptions.userId, customerProfiles.userId))
      .orderBy(desc(xianyuSubscriptions.updatedAt));

    return NextResponse.json({ subscriptions: rows });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("[api/admin/xianyu/subscriptions] GET erro:", err);
    return NextResponse.json({ error: "Erro ao listar assinaturas." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json().catch(() => null);
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
    }

    const { subscriptionId, action, days = 30 } = parsed.data;
    const rows = await db
      .select()
      .from(xianyuSubscriptions)
      .where(eq(xianyuSubscriptions.id, subscriptionId))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
    }

    if (action === "APPROVE") {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      const plan =
        XIANYU_PLANS[existing.planCode as keyof typeof XIANYU_PLANS] || XIANYU_PLANS.PRO;

      await db
        .update(xianyuSubscriptions)
        .set({
          status: "ACTIVE",
          dailySearchLimit: plan.dailySearchLimit,
          startsAt: now,
          expiresAt,
          approvedBy: admin.userId,
          updatedAt: now,
        })
        .where(eq(xianyuSubscriptions.id, subscriptionId));

      return NextResponse.json({ success: true, status: "ACTIVE", expiresAt });
    }

    const nextStatus = action === "EXPIRE" ? "EXPIRED" : "CANCELLED";
    await db
      .update(xianyuSubscriptions)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(xianyuSubscriptions.id, subscriptionId));

    return NextResponse.json({ success: true, status: nextStatus });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("[api/admin/xianyu/subscriptions] POST erro:", err);
    return NextResponse.json({ error: "Erro ao atualizar assinatura." }, { status: 500 });
  }
}
