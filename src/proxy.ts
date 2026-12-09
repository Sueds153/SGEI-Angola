import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const configuredJwtSecret = process.env.JWT_SECRET;
const jwtSecret = configuredJwtSecret || (process.env.NODE_ENV === "production" ? null : "local-development-only-secret-change-before-deploy");
const JWT_SECRET = jwtSecret ? new TextEncoder().encode(jwtSecret) : null;

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // 1. Proteção de rotas do Backoffice Admin
  if (pathname.startsWith("/admin")) {
    const isLoginPage = pathname === "/admin/login";
    const sessionCookie = request.cookies.get("importeasy_session")?.value;

    let isValidAdmin = false;
    if (sessionCookie && JWT_SECRET) {
      try {
        const { payload } = await jwtVerify(sessionCookie, JWT_SECRET);
        if (payload && payload.role === "admin") {
          isValidAdmin = true;
        }
      } catch {
        isValidAdmin = false;
      }
    }

    // Se estiver na tela de login mas já for admin autenticado, vai direto para o painel
    if (isLoginPage && isValidAdmin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    // Se tentar aceder a qualquer página do painel sem autenticação, redireciona para login com HTTP 307
    if (!isLoginPage && !isValidAdmin) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  // 2. Cabeçalhos de Segurança
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://connect.facebook.net${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https: wss:",
    "frame-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https:",
    "frame-ancestors 'none'",
    ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  );

  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
