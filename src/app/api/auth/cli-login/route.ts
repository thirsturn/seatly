import { NextRequest, NextResponse } from "next/server";
import { verifyCliAdminToken, signToken, COOKIE_NAME } from "@/lib/jwt";

export async function GET(request: NextRequest) {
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
