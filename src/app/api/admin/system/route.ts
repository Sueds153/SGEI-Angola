import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateExchangeRatesInDb, getExchangeRates, clearExchangeRateCache } from "@/lib/exchange-rates";
import { clearScrapingCache, getCacheStats } from "@/lib/scraping";
import { z } from "zod";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("update-rates") }).strict(),
  z.object({ action: z.literal("clear-cache"), productId: z.string().max(255).optional() }).strict(),
  z.object({
    action: z.literal("set-rates"),
    USD_TO_AOA: z.coerce.number().finite().min(1).max(1_000_000),
    EUR_TO_AOA: z.coerce.number().finite().min(1).max(1_000_000),
    CNY_TO_AOA: z.coerce.number().finite().min(1).max(1_000_000),
  }).strict(),
]);

// GET: Retorna status do sistema
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const rates = await getExchangeRates();
  const cacheStats = getCacheStats();

  return NextResponse.json({
    exchangeRates: {
      USD_TO_AOA: rates.USD_TO_AOA,
      EUR_TO_AOA: rates.EUR_TO_AOA,
      CNY_TO_AOA: rates.CNY_TO_AOA,
      updatedAt: rates.updatedAt,
    },
    cache: cacheStats,
    providers: {
      scrapingbee: !!process.env.SCRAPINGBEE_API_KEY,
      zenrows: !!process.env.ZENROWS_API_KEY,
      rapidapi: !!process.env.RAPIDAPI_KEY,
    },
  });
}

// POST: Ações de admin
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const data = parsed.data;

  switch (data.action) {
    case "update-rates":
      const updated = await updateExchangeRatesInDb();
      return NextResponse.json({
        success: updated,
        message: updated ? "Taxas atualizadas com sucesso" : "Falha ao atualizar taxas",
        rates: await getExchangeRates(),
      });

    case "clear-cache":
      const productId = data.productId;
      clearScrapingCache(productId || undefined);
      return NextResponse.json({
        success: true,
        message: productId ? `Cache limpo para ${productId}` : "Cache limpo completamente",
      });

    case "set-rates":
      const { USD_TO_AOA, EUR_TO_AOA, CNY_TO_AOA } = data;
      
      const { setPricingConfig } = await import("@/lib/pricing");
      await setPricingConfig("exchangeRateUsdToAoa", String(USD_TO_AOA));
      await setPricingConfig("exchangeRateEurToAoa", String(EUR_TO_AOA));
      await setPricingConfig("exchangeRateCnyToAoa", String(CNY_TO_AOA));
      await setPricingConfig("exchangeRatesUpdatedAt", new Date().toISOString());
      
      clearExchangeRateCache();
      
      return NextResponse.json({
        success: true,
        message: "Taxas atualizadas manualmente",
        rates: { USD_TO_AOA, EUR_TO_AOA, CNY_TO_AOA },
      });

  }
  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}
