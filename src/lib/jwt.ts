import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "seatly_session";
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "seatly-super-secure-jwt-secret-key-2026-production"
);

export interface SessionPayload {
  id: string;
  email: string;
  name: string;
  role: "GUEST" | "HOST" | "ADMIN" | "MANAGER";
  status: string;
  mustChangePassword?: boolean;
}

// 1. Sign JWT
export async function signToken(payload: SessionPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

// 2. Verify JWT (Edge & Node runtime safe)
export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      algorithms: ["HS256"],
    });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

// 3. Sign short-lived CLI Magic Login Token (valid for 15 minutes)
export async function signCliAdminToken(payload: SessionPayload): Promise<string> {
  return await new SignJWT({ ...payload, purpose: "cli_admin_login" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(JWT_SECRET);
}

// 4. Verify CLI Magic Login Token
export async function verifyCliAdminToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (payload.purpose !== "cli_admin_login" || payload.role !== "ADMIN") {
      return null;
    }
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
