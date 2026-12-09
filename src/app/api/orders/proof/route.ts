import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, payments, trackingEvents, auditLogs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { consumeRateLimit, getHashedClientIp } from "@/lib/security/rate-limit";
import { getSession } from "@/lib/auth";
import { isHighEntropyOrderReference } from "@/lib/utils";

function normalizeOrderReference(reference: string): string {
  const cleanRef = reference.trim().toUpperCase().replace(/^#/, "");
  return cleanRef.startsWith("SG-") ? cleanRef : `SG-${cleanRef.replace(/^SG/, "")}`;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

// Validação Estrita de Magic Bytes para Segurança Bancária
function validateMagicBytes(buffer: Buffer): { valid: boolean; ext: string; mime: string } {
  if (buffer.length < 4) return { valid: false, ext: "", mime: "" };

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, ext: ".jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { valid: true, ext: ".png", mime: "image/png" };
  }

  // PDF: 25 50 44 46 (%PDF)
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { valid: true, ext: ".pdf", mime: "application/pdf" };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { valid: true, ext: ".webp", mime: "image/webp" };
  }

  return { valid: false, ext: "", mime: "" };
}

export async function GET(req: Request) {
  const limit = await consumeRateLimit("proof-read", req, 30, 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Demasiadas consultas." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  try {
    const { searchParams } = new URL(req.url);
    const refParam = searchParams.get("ref");
    if (!refParam) {
      return NextResponse.json({ error: "Referência em falta." }, { status: 400 });
    }

    const normalizedRef = normalizeOrderReference(refParam);
    const [order] = await db
      .select({ id: orders.id, reference: orders.reference, customerId: orders.customerId, paymentProofUrl: orders.paymentProofUrl })
      .from(orders)
      .where(eq(orders.reference, normalizedRef))
      .limit(1);

    if (!order) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    if (!isHighEntropyOrderReference(order.reference)) {
      const session = await getSession();
      if (session?.role !== "admin" && session?.userId !== order.customerId) {
        return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
      }
    }

    const [payment] = await db
      .select({ proofUrl: payments.proofUrl })
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);

    const candidates = [payment?.proofUrl, order.paymentProofUrl].filter(
      (value): value is string => typeof value === "string" && value.length > 0
    );

    for (const candidate of candidates) {
      const match = candidate.match(/^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,(.+)$/);
      if (match) {
        const mime = match[1];
        const ext = MIME_TO_EXT[mime] || "";
        const buffer = Buffer.from(match[2], "base64");
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": mime,
            "Content-Disposition": `inline; filename="comprovativo-${order.reference.replace(/[^A-Z0-9-]/gi, "")}${ext}"`,
            "Cache-Control": "private, max-age=300",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      if (candidate.startsWith("https://") || candidate.startsWith("http://")) {
        return NextResponse.redirect(candidate);
      }
    }

    return NextResponse.json({ error: "Comprovativo não encontrado." }, { status: 404 });
  } catch (err) {
    console.error("Erro ao carregar comprovativo:", err);
    return NextResponse.json({ error: "Erro ao carregar comprovativo." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 11 * 1024 * 1024) {
    return NextResponse.json({ error: "Pedido demasiado grande (máximo 10 MB)." }, { status: 413 });
  }
  const limit = await consumeRateLimit("proof-upload", req, 10, 15 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Limite de tentativas de envio atingido." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const clientIp = getHashedClientIp(req);

  try {
    const formData = await req.formData();
    const reference = formData.get("reference")?.toString()?.trim();
    const transactionCode = formData.get("transactionCode")?.toString()?.trim() || "";
    const notes = formData.get("notes")?.toString()?.trim() || "";
    const file = formData.get("file") as File | null;

    if (!reference) {
      return NextResponse.json({ error: "Referência do pedido é obrigatória." }, { status: 400 });
    }
    if (reference.length > 40 || transactionCode.length > 120 || notes.length > 1000) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const normalizedRef = normalizeOrderReference(reference);

    // Procura o pedido no banco
    const [order] = await db.select().from(orders).where(eq(orders.reference, normalizedRef)).limit(1);
    if (!order) {
      return NextResponse.json({ error: "Pedido não encontrado no sistema." }, { status: 404 });
    }
    if (!isHighEntropyOrderReference(order.reference)) {
      const session = await getSession();
      if (session?.role !== "admin" && session?.userId !== order.customerId) {
        return NextResponse.json({ error: "Pedido não encontrado no sistema." }, { status: 404 });
      }
    }

    let proofUrl = order.paymentProofUrl || "";
    let storedProofData: string | null = null;
    let fileMeta: { mimeType: string; sizeBytes: number } | null = null;

    if (file && file.size > 0) {
      // Bloqueio de tamanho máximo: 10MB
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "O ficheiro é demasiado grande (máximo 10MB)." }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // Verificação Estrita de Cibersegurança: Magic Bytes (Impede scripts executáveis camuflados)
      const magicCheck = validateMagicBytes(buffer);
      if (!magicCheck.valid) {
        return NextResponse.json(
          { error: "Ficheiro inválido ou não seguro. Envia apenas uma foto real (JPG, PNG, WEBP) ou documento PDF legítimo do talão." },
          { status: 400 }
        );
      }

      // Persistir diretamente em base64 na base de dados (compatível com Vercel serverless sem filesystem gravável)
      // e expor via endpoint HTTP seguro para visualização em <img> e nova aba (incluindo PDF).
      storedProofData = `data:${magicCheck.mime};base64,${buffer.toString("base64")}`;
      const proofType = magicCheck.ext === ".pdf" ? "pdf" : "image";
      proofUrl = `/api/orders/proof?ref=${encodeURIComponent(order.reference)}&type=${proofType}&v=${Date.now()}`;
      fileMeta = { mimeType: magicCheck.mime, sizeBytes: buffer.length };
    } else if (!proofUrl && !transactionCode) {
      return NextResponse.json(
        { error: "Por favor anexa a foto do talão ou digita o código da transação do Express." },
        { status: 400 }
      );
    }

    // Atualiza o pedido
    await db
      .update(orders)
      .set({
        paymentProofUrl: proofUrl || null,
        paymentStatus: "REVIEW",
        status: order.status === "PENDING_PAYMENT" ? "PAYMENT_REVIEW" : order.status,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    // Atualiza ou cria o registo de pagamento correspondente
    const [existingPayment] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);

    if (existingPayment) {
      const paymentUpdates: Record<string, any> = {
        status: "REVIEW",
        updatedAt: new Date(),
      };
      if (storedProofData) {
        paymentUpdates.proofUrl = storedProofData;
      } else if (proofUrl) {
        paymentUpdates.proofUrl = proofUrl;
      }
      if (transactionCode) paymentUpdates.reference = transactionCode;

      await db.update(payments).set(paymentUpdates).where(eq(payments.orderId, order.id));
    } else {
      await db.insert(payments).values({
        orderId: order.id,
        amountCents: order.totalCents,
        method: (order.paymentMethod as any) || "DIGITAL",
        status: "REVIEW",
        reference: transactionCode || `PG-${order.reference}`,
        proofUrl: storedProofData || proofUrl || null,
      });
    }

    // Adiciona evento na timeline do cliente
    await db.insert(trackingEvents).values({
      orderId: order.id,
      status: "PAYMENT_REVIEW",
      title: "Comprovativo Recebido no Sistema",
      description: transactionCode
        ? `Talão submetido com sucesso (Cód: ${transactionCode}). A nossa equipa financeira está a bater o valor no banco para validar a tua carga.`
        : "Talão submetido com sucesso. A nossa equipa financeira está a conferir o valor no banco para validar a tua carga.",
      eventDate: new Date(),
      isPublic: true,
    });

    // Trilha de Auditoria Bancária com IP (não-bloqueante se a tabela não existir num ambiente local)
    try {
      await db.insert(auditLogs).values({
        action: "PAYMENT_PROOF_SUBMITTED",
        entityType: "order",
        entityId: String(order.id),
        ip: clientIp,
        newValue: { proofUrl, transactionCode, notes, ...fileMeta },
      });
    } catch (auditErr) {
      console.warn("Audit log de comprovativo ignorado:", auditErr);
    }

    return NextResponse.json({
      ok: true,
      proofUrl,
      reference: order.reference,
      message: "Comprovativo recebido com sucesso! A nossa equipa está a conferir no banco para despachar a tua encomenda.",
    });
  } catch (err: any) {
    console.error("Erro ao processar comprovativo:", err);
    return NextResponse.json({ error: "Erro interno no servidor ao guardar comprovativo." }, { status: 500 });
  }
}
