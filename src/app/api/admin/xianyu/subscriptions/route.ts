import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, customerProfiles, users, xianyuPaymentRequests, xianyuSubscriptions } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { XIANYU_PLANS } from "@/lib/xianyu/types";
import { addOneCalendarMonth } from "@/lib/xianyu/credit-policy";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  paymentRequestId: z.number().int().positive(),
  action: z.enum(["APPROVE", "REJECT", "CANCEL"]),
});

export async function GET() {
  try {
    await requireAdmin();
    const rows = await db.select({
      id: xianyuPaymentRequests.id,
      userId: xianyuPaymentRequests.userId,
      planCode: xianyuPaymentRequests.planCode,
      amountKz: xianyuPaymentRequests.amountKz,
      status: xianyuPaymentRequests.status,
      reference: xianyuPaymentRequests.reference,
      paymentReference: xianyuPaymentRequests.paymentReference,
      proofUrl: xianyuPaymentRequests.proofUrl,
      notes: xianyuPaymentRequests.notes,
      createdAt: xianyuPaymentRequests.createdAt,
      reviewedAt: xianyuPaymentRequests.reviewedAt,
      reviewedBy: xianyuPaymentRequests.reviewedBy,
      email: users.email,
      phone: users.phone,
      customerName: customerProfiles.name,
      subscriptionExpiresAt: xianyuSubscriptions.expiresAt,
    }).from(xianyuPaymentRequests)
      .leftJoin(users, eq(xianyuPaymentRequests.userId, users.id))
      .leftJoin(customerProfiles, eq(xianyuPaymentRequests.userId, customerProfiles.userId))
      .leftJoin(xianyuSubscriptions, eq(xianyuPaymentRequests.userId, xianyuSubscriptions.userId))
      .orderBy(desc(xianyuPaymentRequests.createdAt));
    return NextResponse.json({ subscriptions: rows });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("[api/admin/xianyu/subscriptions] GET erro:", err);
    return NextResponse.json({ error: "Erro ao listar pedidos Xianyu." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json().catch(() => null);
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });

    const { paymentRequestId, action } = parsed.data;
    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const [request] = await tx.update(xianyuPaymentRequests).set({
        status: action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "CANCELLED",
        reviewedBy: admin.userId,
        reviewedAt: now,
        updatedAt: now,
      }).where(and(eq(xianyuPaymentRequests.id, paymentRequestId), eq(xianyuPaymentRequests.status, "PENDING_PAYMENT")))
        .returning();
      if (!request) return null;

      let expiresAt: Date | null = null;
      if (action === "APPROVE") {
        const plan = XIANYU_PLANS[request.planCode as keyof typeof XIANYU_PLANS];
        if (!plan) throw new Error("Plano de assinatura desconhecido.");
        expiresAt = addOneCalendarMonth(now);
        await tx.insert(xianyuSubscriptions).values({
          userId: request.userId,
          planCode: plan.code,
          status: "ACTIVE",
          dailySearchLimit: plan.monthlySearchLimit,
          monthlySearchLimit: plan.monthlySearchLimit,
          reference: request.reference,
          proofUrl: request.proofUrl,
          notes: request.notes,
          startsAt: now,
          expiresAt,
          approvedBy: admin.userId,
          createdAt: now,
          updatedAt: now,
        }).onConflictDoUpdate({
          target: xianyuSubscriptions.userId,
          set: {
            planCode: plan.code,
            status: "ACTIVE",
            dailySearchLimit: plan.monthlySearchLimit,
            monthlySearchLimit: plan.monthlySearchLimit,
            reference: request.reference,
            proofUrl: request.proofUrl,
            notes: request.notes,
            startsAt: now,
            expiresAt,
            approvedBy: admin.userId,
            updatedAt: now,
          },
        });
      }

      await tx.insert(auditLogs).values({
        actorId: admin.userId,
        actorEmail: admin.email || null,
        action: `XIANYU_PAYMENT_${action}`,
        entityType: "xianyu_payment_request",
        entityId: String(request.id),
        oldValue: { status: "PENDING_PAYMENT" },
        newValue: { status: action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "CANCELLED", userId: request.userId, planCode: request.planCode, amountKz: request.amountKz },
        createdAt: now,
      });
      return { request, expiresAt };
    });

    if (!result) return NextResponse.json({ error: "Este pedido já foi tratado ou não existe." }, { status: 409 });
    return NextResponse.json({ success: true, status: result.request.status, expiresAt: result.expiresAt });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("[api/admin/xianyu/subscriptions] POST erro:", err);
    return NextResponse.json({ error: "Erro ao actualizar o pedido Xianyu." }, { status: 500 });
  }
}
