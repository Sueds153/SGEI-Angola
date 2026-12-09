import { NextResponse } from "next/server";
import { z } from "zod";
import { createOrderFromInput } from "@/lib/orders";
import type { PaymentMethod } from "@/lib/types";
import { consumeRateLimit } from "@/lib/security/rate-limit";

const createSchema = z.object({
  customerName: z.string().trim().min(2, "Nome obrigatório").max(200),
  customerEmail: z.string().email("Email inválido").optional().or(z.literal("")),
  customerPhone: z.string().trim().min(9, "Telefone obrigatório").max(30),
  customerWhatsapp: z.string().max(30).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive().optional(),
        variantId: z.number().int().positive().optional(),
        productName: z.string().trim().min(1).max(500),
        productImage: z.string().max(2048).refine((value) => value.startsWith("/") || /^https:\/\//i.test(value)).nullable().optional(),
        sourceUrl: z.string().url().max(2048).refine((value) => /^https:\/\//i.test(value)).nullable().optional(),
        sku: z.string().max(100).nullable().optional(),
        variantColor: z.string().max(100).nullable().optional(),
        variantSize: z.string().max(50).nullable().optional(),
        variantLabel: z.string().max(200).nullable().optional(),
        quantity: z.number().int().min(1).max(10),
        unitPriceCents: z.number().int().min(0).max(2_000_000_000),
        originalPriceUsd: z.number().finite().min(0).max(10_000_000).optional().nullable(),
        originalCurrency: z.string().max(10).optional().nullable(),
        priceSnapshot: z.object({
          productPriceUsd: z.number().finite().min(0).max(10_000_000),
          productCurrency: z.string().max(10).optional(),
          exchangeRate: z.number().finite().min(0).max(1_000_000),
          serviceFeeCents: z.number().int().min(0).max(2_000_000_000),
          logisticsFeeCents: z.number().int().min(0).max(2_000_000_000),
          customsFeeCents: z.number().int().min(0).max(2_000_000_000).optional(),
          deliveryFeeCents: z.number().int().min(0).max(2_000_000_000),
        }).strict().optional(),
      }).strict()
    )
    .min(1, "Adiciona pelo menos um artigo").max(50),
  address: z.object({
    province: z.string().trim().min(2, "Província obrigatória").max(100),
    municipality: z.string().trim().min(2, "Município obrigatório").max(120),
    neighborhood: z.string().max(200).optional().nullable(),
    street: z.string().max(300).optional().nullable(),
    reference: z.string().max(300).optional().nullable(),
    instructions: z.string().max(1000).optional().nullable(),
  }).strict(),
  paymentMethod: z.enum(["BANK_TRANSFER", "REFERENCE", "DIGITAL", "CASH"] as const),
  notes: z.string().max(2000).optional().nullable(),
}).strict();

export async function POST(req: Request) {
  const limit = await consumeRateLimit("order-create", req, 8, 60 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Demasiados pedidos em pouco tempo. Aguarda antes de tentar novamente." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 64 * 1024) return NextResponse.json({ error: "Pedido demasiado grande." }, { status: 413 });

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos" },
      { status: 400 }
    );
  }
  const data = parsed.data;
  try {
    const result = await createOrderFromInput({
      customerName: data.customerName,
      customerEmail: data.customerEmail || null,
      customerPhone: data.customerPhone,
      customerWhatsapp: data.customerWhatsapp || null,
      items: data.items.map((i) => ({
        ...i,
        productImage: i.productImage ?? null,
        sourceUrl: i.sourceUrl ?? null,
        sku: i.sku ?? null,
        variantColor: i.variantColor ?? null,
        variantSize: i.variantSize ?? null,
        variantLabel: i.variantLabel ?? null,
        originalPriceUsd: i.originalPriceUsd ?? null,
        originalCurrency: (i as any).originalCurrency ?? "USD",
      })),
      address: {
        province: data.address.province,
        municipality: data.address.municipality,
        neighborhood: data.address.neighborhood ?? null,
        street: data.address.street ?? null,
        reference: data.address.reference ?? null,
        instructions: data.address.instructions ?? null,
      },
      paymentMethod: data.paymentMethod as PaymentMethod,
      notes: data.notes ?? null,
    });
    return NextResponse.json({ ok: true, order: result });
  } catch (err: any) {
    console.error("create order error", err);
    return NextResponse.json(
      { error: "Erro ao criar pedido. Tenta novamente." },
      { status: 500 }
    );
  }
}
