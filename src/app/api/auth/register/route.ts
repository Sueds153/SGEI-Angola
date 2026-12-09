import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users, customerProfiles } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { hashPassword, createSession } from "@/lib/auth";
import { isAcceptableNewPassword } from "@/lib/auth-role-policy";
import { seedXianyuUsageFromIp } from "@/lib/xianyu/access";
import { consumeRateLimit, getHashedClientIp } from "@/lib/security/rate-limit";

const schema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(9).max(30),
  password: z.string().refine(isAcceptableNewPassword, "A palavra-passe deve ter entre 8 e 200 caracteres."),
  website: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const limit = await consumeRateLimit("register", req, 3, 60 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "Demasiadas tentativas de registo. Tenta novamente mais tarde." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 8_192) return NextResponse.json({ error: "Pedido demasiado grande." }, { status: 413 });
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  if (parsed.data.website?.trim()) return NextResponse.json({ error: "Não foi possível concluir o registo." }, { status: 400 });
  const { name, phone, password } = parsed.data;
  if (name.trim().length < 2 || phone.trim().length < 9) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }
  const email = parsed.data.email?.trim().toLowerCase() || "";

  const existing = await db
    .select()
    .from(users)
    .where(or(eq(users.phone, phone), email ? eq(users.email, email) : undefined))
    .limit(1);
  if (existing.length > 0) {
    return NextResponse.json(
      { error: "Já existe um utilizador com este telefone ou email." },
      { status: 400 }
    );
  }
  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({
      email: email || null,
      phone,
      passwordHash,
      role: "customer",
    })
    .returning();
  await db.insert(customerProfiles).values({ userId: user.id, name });
  const ip = getHashedClientIp(req);
  await seedXianyuUsageFromIp(user.id, ip);
  await createSession({
    userId: user.id,
    role: "customer",
    email: email || undefined,
    name,
  });
  return NextResponse.json({ ok: true });
}
