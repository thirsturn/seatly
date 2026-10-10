"use server";

import prisma from "@/lib/prisma";
import { getSession, hashPassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { sendManagerInviteEmail } from "@/lib/email";

interface AssignManagerInput {
  restaurantId: string;
  managerEmail: string;
  managerName?: string;
}

/**
 * Generates an easy-to-read yet secure temporary password
 * e.g. "Seatly#A8B2C4"
 */
function generateTemporaryPassword(): string {
  const randomChars = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `Seatly#${randomChars}`;
}

export async function assignRestaurantManager(input: AssignManagerInput) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "HOST" && session.role !== "ADMIN")) {
      return { success: false, error: "Unauthorized: Only hosts or admins can assign managers." };
    }

    const { restaurantId } = input;
    const cleanEmail = (input.managerEmail || "").trim().toLowerCase();
    const cleanName = (input.managerName || "").trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { success: false, error: "Please provide a valid manager email address." };
    }

    // Verify restaurant belongs to this host (or user is ADMIN)
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { manager: true },
    });

    if (!restaurant) {
      return { success: false, error: "Restaurant not found." };
    }

    if (session.role !== "ADMIN" && restaurant.ownerId !== session.id) {
      return { success: false, error: "Forbidden: You do not own this restaurant." };
    }

    // Rule: One manager has only ONE restaurant!
    // Check if this email is already assigned to a DIFFERENT restaurant
    const alreadyManaging = await prisma.restaurant.findFirst({
      where: {
        manager: { email: cleanEmail },
        NOT: { id: restaurantId },
      },
    });

    if (alreadyManaging) {
      return {
        success: false,
        error: `This manager is already assigned to "${alreadyManaging.name}". Each manager can only manage one restaurant.`,
      };
    }

    // Generate temporary password
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);

    let managerUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (managerUser) {
      // Elevate or set user role to MANAGER and update password to temporary one
      managerUser = await prisma.user.update({
        where: { id: managerUser.id },
        data: {
          role: "MANAGER",
          name: cleanName || managerUser.name || "Restaurant Manager",
          passwordHash,
          mustChangePassword: true,
          status: "ACTIVE",
        },
      });
    } else {
      // Create new manager user
      managerUser = await prisma.user.create({
        data: {
          email: cleanEmail,
          name: cleanName || "Restaurant Manager",
          passwordHash,
          role: "MANAGER",
          mustChangePassword: true,
          status: "ACTIVE",
        },
      });
    }

    // Link manager to restaurant (1-to-1)
    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        managerId: managerUser.id,
      },
    });

    // Send invitation email with temporary credentials
    await sendManagerInviteEmail({
      to: cleanEmail,
      managerName: managerUser.name,
      restaurantName: restaurant.name,
      temporaryPassword,
    });

    revalidatePath("/host/dashboard");
    return {
      success: true,
      managerEmail: cleanEmail,
      managerName: managerUser.name,
      temporaryPassword,
    };
  } catch (error: unknown) {
    console.error("assignRestaurantManager error:", error);
    const message = error instanceof Error ? error.message : "Failed to assign manager.";
    return { success: false, error: message };
  }
}

export async function removeRestaurantManager(restaurantId: string) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "HOST" && session.role !== "ADMIN")) {
      return { success: false, error: "Unauthorized: Only hosts or admins can remove managers." };
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      return { success: false, error: "Restaurant not found." };
    }

    if (session.role !== "ADMIN" && restaurant.ownerId !== session.id) {
      return { success: false, error: "Forbidden: You do not own this restaurant." };
    }

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        managerId: null,
      },
    });

    revalidatePath("/host/dashboard");
    return { success: true };
  } catch (error: unknown) {
    console.error("removeRestaurantManager error:", error);
    const message = error instanceof Error ? error.message : "Failed to remove manager.";
    return { success: false, error: message };
  }
}