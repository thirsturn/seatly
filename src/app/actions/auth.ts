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

export interface LoginInput {
  email: string;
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
  return "/";
}

// 1. Login User Action
export async function loginUser(input: LoginInput) {
  try {
    const email = input.email ? input.email.trim().toLowerCase() : "";
    const password = input.password ? input.password.trim() : "";

    if (!email || !password) {
      return { success: false, error: "Please enter both email and password." };
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.passwordHash) {
      return {
        success: false,
        error: "Invalid email or password. Please try again.",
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
      return {
        success: false,
        error: "Invalid email or password. Please try again.",
      };
    }

    const sessionPayload: SessionPayload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "GUEST" | "HOST" | "ADMIN",
      status: user.status,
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
    const message = err instanceof Error ? err.message : "Authentication failed.";
    return { success: false, error: message };
  }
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
    const message = err instanceof Error ? err.message : "Registration failed.";
    return { success: false, error: message };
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
