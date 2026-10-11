"use server";

import prisma from "@/lib/prisma";
import {
  createSession,
  destroySession,
  getSession,
  hashPassword,
  verifyPassword,
  SessionPayload,
} from "@/lib/auth";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { Resend } from "resend";
import { loginRateLimiter, passwordResetRateLimiter } from "@/lib/rate-limit";

const resend = new Resend(process.env.RESEND_API_KEY);


export interface LoginInput {
  email?: string;
  emailOrPhone?: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword?: string;
  role: "GUEST" | "HOST";
}

function getRoleRedirect(role: string): string {
  if (role === "ADMIN") return "/admin";
  if (role === "HOST") return "/host/dashboard";
  if (role === "MANAGER") return "/manager/dashboard";
  return "/";
}

// 1. Login User Action (Email or Mobile Number)
export async function loginUser(input: LoginInput) {
  try {
    const rawIdentifier = (input.emailOrPhone || input.email || "").trim();
    const password = input.password ? input.password.trim() : "";

    if (!rawIdentifier || !password) {
      return { success: false, error: "Please enter your email or mobile number, and password." };
    }

    const cleanKey = rawIdentifier.toLowerCase();
    const rateCheck = loginRateLimiter.check(cleanKey);
    if (!rateCheck.allowed) {
      return {
        success: false,
        error: `Too many failed login attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`,
      };
    }

    const isEmail = rawIdentifier.includes("@");
    let user = null;

    if (isEmail) {
      user = await prisma.user.findUnique({
        where: { email: cleanKey },
      });
    } else {
      const cleanDigits = rawIdentifier.replace(/\D/g, "");
      if (cleanDigits.length < 7 || cleanDigits.length > 15) {
        return { success: false, error: "Please enter a valid mobile number with 7 to 15 digits." };
      }
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: rawIdentifier },
            { phone: rawIdentifier.replace(/[^\d+]/g, "") },
            { phone: { contains: cleanDigits } },
          ],
        },
      });
    }

    if (!user || !user.passwordHash) {
      loginRateLimiter.recordAttempt(cleanKey);
      return {
        success: false,
        error: isEmail
          ? "Invalid email or password. Please try again."
          : "Invalid mobile number or password. Please try again.",
      };
    }

    if (user.status === "SUSPENDED") {
      return {
        success: false,
        error: "Your account has been suspended. Please contact platform administration.",
      };
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      loginRateLimiter.recordAttempt(cleanKey);
      return {
        success: false,
        error: "Invalid email or password. Please try again.",
      };
    }

    // Reset rate limiter on successful authentication
    loginRateLimiter.reset(cleanKey);

    const sessionPayload: SessionPayload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "GUEST" | "HOST" | "ADMIN" | "MANAGER",
      status: user.status,
      mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
    };

    await createSession(sessionPayload);

    revalidatePath("/", "layout");
    return {
      success: true,
      user: sessionPayload,
      redirectUrl: getRoleRedirect(user.role),
    };
  } catch (err: unknown) {
    console.error("Login action error:", err);
    return { success: false, error: formatAuthError(err, "Authentication failed.") };
  }
}

function formatAuthError(err: unknown, defaultMsg: string): string {
  if (err && typeof err === "object") {
    const errorObj = err as { message?: string; code?: string };
    if (
      errorObj.code === "P1001" ||
      (errorObj.message && errorObj.message.includes("Can't reach database server"))
    ) {
      return "Cloud database is currently waking up. Please wait a few seconds and try again.";
    }
    if (errorObj.message) return errorObj.message;
  }
  return defaultMsg;
}

// 2. Register User Action (Diner or Host)
export async function registerUser(input: RegisterInput) {
  try {
    const name = input.name ? input.name.trim() : "";
    const email = input.email ? input.email.trim().toLowerCase() : "";
    const phone = input.phone ? input.phone.trim() : "";
    const password = input.password ? input.password.trim() : "";
    const role = input.role === "HOST" ? "HOST" : "GUEST";

    if (!name || name.length < 2) {
      return { success: false, error: "Name must be at least 2 characters." };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return { success: false, error: "Please provide a valid email address." };
    }

    if (!password || password.length < 6) {
      return { success: false, error: "Password must be at least 6 characters long." };
    }

    if (input.confirmPassword !== undefined && password !== input.confirmPassword.trim()) {
      return { success: false, error: "Passwords do not match. Please re-enter." };
    }

    if (phone) {
      const phoneDigits = phone.replace(/\D/g, "");
      if (phoneDigits.length < 7 || phoneDigits.length > 15) {
        return { success: false, error: "Mobile number must be between 7 and 15 digits." };
      }
      if (!/^\+?[0-9\s().-]{7,25}$/.test(phone)) {
        return { success: false, error: "Invalid mobile number format. Only digits and phone symbols (+, -, ()) are allowed." };
      }
    }

    // Check if email already registered
    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return {
        success: false,
        error: "An account with this email address already exists. Please sign in.",
      };
    }

    const passwordHash = await hashPassword(password);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        role,
        status: "ACTIVE",
      },
    });

    const sessionPayload: SessionPayload = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role as "GUEST" | "HOST" | "ADMIN",
      status: newUser.status,
    };

    await createSession(sessionPayload);

    revalidatePath("/", "layout");
    return {
      success: true,
      user: sessionPayload,
      redirectUrl: role === "HOST" ? "/host/onboarding" : "/",
    };
  } catch (err: unknown) {
    console.error("Register action error:", err);
    return { success: false, error: formatAuthError(err, "Registration failed.") };
  }
}

// 3. Logout User Action
export async function logoutUser() {
  try {
    await destroySession();
    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: unknown) {
    console.error("Logout error:", err);
    return { success: false, error: "Failed to sign out." };
  }
}

// 4. Retrieve Current User
export async function getCurrentUser(): Promise<SessionPayload | null> {
  return await getSession();
}




// reset password feature
// Helper to hash tokens with SHA-256 before saving to DB
function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
// 1. Request Password Reset Link
export async function requestPasswordReset(email: string) {
  try {
    const cleanEmail = email.trim().toLowerCase();

    const rateCheck = passwordResetRateLimiter.check(cleanEmail);
    if (!rateCheck.allowed) {
      return {
        success: false,
        error: `Too many password reset requests. Please wait ${rateCheck.retryAfterSeconds} seconds before requesting another reset link.`,
      };
    }
    passwordResetRateLimiter.recordAttempt(cleanEmail);

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    // Important: Always return success even if user not found to prevent account enumeration
    if (!user) {
      return { success: true, message: "If this email is registered, a reset link has been sent." };
    }
    // Generate secure random raw token
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30 minutes expiry
    // Delete any existing tokens for this email
    await prisma.passwordResetToken.deleteMany({ where: { email: cleanEmail } });
    // Store hashed token
    await prisma.passwordResetToken.create({
      data: {
        email: cleanEmail,
        tokenHash,
        expiresAt,
      },
    });
    const resetLink = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/reset-password?token=${rawToken}`;
    
    // Always log in development for easy testing
    if (process.env.NODE_ENV === "development") {
      console.log("\n🔑 [PASSWORD RESET LINK]:", resetLink, "\n");
    }

    if (process.env.RESEND_API_KEY) {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || "Seatly <onboarding@resend.dev>",
        to: cleanEmail,
        subject: "Reset your Seatly password",
        html: `<p>Click <a href="${resetLink}">here</a> to reset your password. This link expires in 30 minutes.</p>`,
      });
    }
    return { success: true, message: "If this email is registered, a reset link has been sent." };
  } catch (err) {
    console.error("requestPasswordReset error:", err);
    return { success: false, error: "Unable to process request right now." };
  }
}
// 2. Complete Password Reset
export async function resetPassword(rawToken: string, newPassword: string) {
  try {
    if (!rawToken || !newPassword || newPassword.length < 6) {
      return { success: false, error: "Password must be at least 6 characters." };
    }
    const tokenHash = hashToken(rawToken);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });
    if (!record || record.expiresAt < new Date()) {
      return { success: false, error: "Invalid or expired reset token. Please request a new one." };
    }
    const newPasswordHash = await hashPassword(newPassword);
    // Update user password and delete the token
    await prisma.$transaction([
      prisma.user.update({
        where: { email: record.email },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.passwordResetToken.delete({
        where: { id: record.id },
      }),
    ]);
    return { success: true, message: "Password updated successfully! You can now sign in." };
  } catch (err) {
    console.error("resetPassword error:", err);
    return { success: false, error: "Failed to reset password." };
  }
}