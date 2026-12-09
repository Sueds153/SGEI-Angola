import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { isHighEntropyOrderReference } from "@/lib/utils";
import { consumeRateLimit } from "@/lib/security/rate-limit";

export async function GET(req: Request) {
  const limit = await consumeRateLimit("order-lookup", req, 60, 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Demasiadas consultas. Tenta novamente dentro de instantes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const { searchParams } = new URL(req.url);
  const reference = searchParams.get("reference");
  const phone = searchParams.get("phone");

  if (reference) {
    const ref = reference.trim().toUpperCase();
    const normalizedRef = ref.startsWith("SG-") ? ref : `SG-${ref.replace(/^SG/, "")}`;
    if (ref.length > 30 || !/^SG-[a-z0-9-]{1,27}$/i.test(ref)) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    const [order] = await db
      .select({ id: orders.id, reference: orders.reference, status: orders.status, customerId: orders.customerId })
      .from(orders)
      .where(eq(orders.reference, normalizedRef))
      .limit(1);
    if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
    if (!isHighEntropyOrderReference(order.reference)) {
      const session = await getSession();
      if (session?.role !== "admin" && session?.userId !== order.customerId) {
        return NextResponse.json({ error: "not found" }, { status: 404 });
      }
    }
    return NextResponse.json({ order: { id: order.id, reference: order.reference, status: order.status } });
  }

  // A pesquisa apenas por telefone revelava referências e nomes sem autenticação.
  if (phone) return NextResponse.json({ error: "Pesquisa por telefone indisponível." }, { status: 400 });

  return NextResponse.json({ error: "no params" }, { status: 400 });
}
