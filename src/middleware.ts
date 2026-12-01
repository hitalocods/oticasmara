import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "otica_marra_session";

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/brand/logo"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Permitir assets estáticos internos do Next.js
  if (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname.startsWith("/icons/") ||
    PUBLIC_PATHS.has(pathname)
  ) {
    return NextResponse.next();
  }

  const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!hasCookie) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Acesso não autorizado. Faça login para continuar." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
