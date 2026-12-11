import { auth } from "@/auth";
import type { NextAuthRequest } from "next-auth";
import type { NextFetchEvent, NextMiddleware, NextRequest } from "next/server";
import { NextResponse } from "next/server";

const authenticatedProxy: NextMiddleware = auth((request: NextAuthRequest, _event: NextFetchEvent) => {
  void _event;
  const isProtected =
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/customer") ||
    request.nextUrl.pathname.startsWith("/admin") ||
    request.nextUrl.pathname.startsWith("/staff");

  if (isProtected && !request.auth) {
    const login = new URL("/login", request.nextUrl.origin);
    login.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
});

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  const isAuthRequest = request.nextUrl.pathname.startsWith("/api/auth/") &&
    request.nextUrl.pathname !== "/api/auth/register";
  if (
    process.env.DEMO_MODE === "true" &&
    !["GET", "HEAD"].includes(request.method) &&
    !isAuthRequest
  ) {
    return NextResponse.json({ error: "This synthetic-data demo is read-only." }, { status: 403 });
  }

  return authenticatedProxy(request, event);
}

export const config = {
  matcher: [
    "/api/:path*",
    "/dashboard/:path*",
    "/customer/:path*",
    "/admin/:path*",
    "/staff/:path*",
  ],
};
