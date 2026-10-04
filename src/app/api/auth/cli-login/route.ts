import { NextRequest, NextResponse } from "next/server";
import { verifyCliAdminToken, signToken, COOKIE_NAME } from "@/lib/jwt";

export async function GET(request: NextRequest) {
  // Production Security Guard:
  // CLI Login is permitted during local development. In production cloud environments,
  // it is disabled by default to prevent unauthorized token exchange unless explicitly allowed.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_CLI_LOGIN !== "true") {
    return NextResponse.json(
      { error: "Forbidden: CLI Magic Login is disabled in production environment for security." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json(
      { error: "Missing admin CLI login token." },
      { status: 400 }
    );
  }

  const payload = await verifyCliAdminToken(token);

  if (!payload || payload.role !== "ADMIN") {
    return NextResponse.redirect(
      new URL("/login?error=Invalid+or+expired+CLI+admin+token", request.url)
    );
  }

  // Generate standard 7-day session token for browser
  const sessionToken = await signToken(payload);

  const redirectResponse = NextResponse.redirect(
    new URL("/admin", request.url)
  );

  redirectResponse.cookies.set(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  });

  return redirectResponse;
}
