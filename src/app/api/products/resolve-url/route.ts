import { NextResponse } from "next/server";
import { z } from "zod";
import { robustResolveProductUrl } from "@/lib/scraping/robust-resolver";
import { queueForManualReview } from "@/lib/scraping/robust-resolver";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { isAllowedMarketplaceUrl } from "@/lib/security/marketplace-url";

const schema = z.object({
  url: z.string().url().max(2048).refine(isAllowedMarketplaceUrl, "Usa um link HTTPS da SHEIN, AliExpress ou Vinted."),
}).strict();

export async function POST(req: Request) {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 8_192) return NextResponse.json({ status: "error", error: "Pedido demasiado grande." }, { status: 413 });
  try {
    const body = await req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ status: "unsupported", error: "Por favor insira um link válido." }, { status: 400 });
    }

    const limit = await consumeRateLimit("resolve-product", req, 12, 15 * 60 * 1000);
    if (!limit.allowed) return NextResponse.json({ status: "rate_limited", error: "Demasiadas pesquisas. Tenta novamente mais tarde." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

    const { url } = parsed.data;

    // Resolução robusta com múltiplas camadas de fallback
    const result = await robustResolveProductUrl(url);

    // Se precisa de revisão manual, adiciona à fila
    if (result.requiresManualReview) {
      await queueForManualReview(url, result.reviewReason || "Automated resolution failed");
    }

    if (!result.success) {
      const statusCode = result.status === "unsupported" ? 400 : 
                         result.status === "rate_limited" ? 429 :
                         result.status === "blocked" ? 503 : 500;
      
      return NextResponse.json(
        { 
          status: result.status, 
          error: result.error || "Não foi possível processar o link.",
          errorCode: result.errorCode,
          platform: result.platform,
          requiresManualReview: result.requiresManualReview,
        },
        { status: statusCode }
      );
    }

    // Para status "needs_price", retorna sucesso mas com flag para UI pedir preço manual
    return NextResponse.json({
      ...result,
      success: true,
    });
  } catch (error: any) {
    console.error("[resolve-url] Erro:", error);
    return NextResponse.json(
      { status: "error", error: "Erro temporário ao processar o link. Tente novamente.", errorCode: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
