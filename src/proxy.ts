import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifyToken } from "@/lib/jwt";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;

  const session = token ? await verifyToken(token) : null;

  // 1. Super Admin Route Protection (/admin/*)
  if (pathname.startsWith("/admin")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== "ADMIN") {
      // Forbidden: redirect non-admin back to explore feed
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // 2. Host Portal Route Protection (/host/*)
  if (pathname.startsWith("/host")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Both HOST and ADMIN can access host operational tools
    if (session.role !== "HOST" && session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // 3. Explore & Landing Page Protection (Only GUEST role or unauthenticated users)
  if (pathname === "/") {
    if (session) {
      if (session.role === "HOST") {
        return NextResponse.redirect(new URL("/host/dashboard", request.url));
      }
      if (session.role === "ADMIN") {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/host/:path*", "/admin/:path*"],
};
