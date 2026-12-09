import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { searchXianyu } from "@/lib/xianyu/service";
import { consumeRateLimit, getTrustedClientIp } from "@/lib/security/rate-limit";

export const maxDuration = 45;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const query = (req.nextUrl.searchParams.get("q") || "").trim();
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";

  const limit = await consumeRateLimit("xianyu-search", req, 20, 60 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Atingiste o limite temporário de pesquisas." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  if (!query || query.length < 2 || query.length > 120) {
    return NextResponse.json(
      { error: "Indica pelo menos 2 caracteres para pesquisar na Xianyu." },
      { status: 400 }
    );
  }

  try {
    const session = await getSession();
    const ip = getTrustedClientIp(req);
    const result = await searchXianyu({
      query,
      session,
      ip,
      forceRefresh: forceRefresh && session?.role === "admin",
    });

    if (!result.enabled) {
      return NextResponse.json(
        { ...result, error: "A pesquisa Xianyu está temporariamente desativada." },
        { status: 503 }
      );
    }

    if (!result.access.allowed) {
      return NextResponse.json(
        {
          ...result,
          error:
            result.access.reason === "SUBSCRIPTION_REQUIRED"
              ? "É necessária uma assinatura ativa para pesquisar na Xianyu."
            : result.access.periodType === "MONTHLY"
              ? "Usaste as pesquisas incluídas neste período. Volta quando os créditos renovarem ou escolhe outro plano."
              : "Usaste as duas pesquisas gratuitas de hoje. Volta amanhã ou inicia sessão para gerir um plano.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/search/xianyu] Erro:", error);
    return NextResponse.json(
      { error: "Erro temporário ao consultar a Xianyu. Tenta novamente." },
      { status: 500 }
    );
  }
}
