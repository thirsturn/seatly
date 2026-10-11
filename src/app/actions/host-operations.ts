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

// Helper to verify venue operator permissions (Host Owner, Assigned Manager, or Super Admin)
async function verifyVenueOperator(restaurantId: string) {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: Please log in.");
  }

  if (session.role === "ADMIN") return session;

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { ownerId: true, managerId: true },
  });

  if (!restaurant) {
    throw new Error("Restaurant not found.");
  }

  if (session.role === "HOST" && restaurant.ownerId === session.id) {
    return session;
  }

  if (session.role === "MANAGER" && restaurant.managerId === session.id) {
    return session;
  }

  throw new Error("Forbidden: You are not authorized to manage tables for this restaurant.");
}

// 1. Seat a booked guest (CONFIRMED -> SEATED)
export async function seatGuest(reservationId: string) {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { restaurantId: true, status: true },
    });

    if (!reservation) {
      return { success: false, error: "Reservation not found." };
    }

    await verifyVenueOperator(reservation.restaurantId);

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "SEATED" },
    });

    revalidatePath("/manager/dashboard");
    revalidatePath("/host/dashboard");
    return { success: true, reservation: updated };
  } catch (err: unknown) {
    console.error("Seat guest error:", err);
    const message = err instanceof Error ? err.message : "Failed to seat guest.";
    return { success: false, error: message };
  }
}

// 2. Clear table upon dining completion (SEATED -> COMPLETED)
export async function clearTable(reservationId: string) {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { restaurantId: true },
    });

    if (!reservation) {
      return { success: false, error: "Reservation not found." };
    }

    await verifyVenueOperator(reservation.restaurantId);

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "COMPLETED" },
    });

    revalidatePath("/manager/dashboard");
    revalidatePath("/host/dashboard");
    return { success: true, reservation: updated };
  } catch (err: unknown) {
    console.error("Clear table error:", err);
    const message = err instanceof Error ? err.message : "Failed to clear table.";
    return { success: false, error: message };
  }
}

// 3. Quick-seat a walk-in diner without pre-booking
export async function seatWalkIn(input: {
  restaurantId: string;
  tableId: string;
  guestCount: number;
  guestName: string;
}) {
  try {
    const { restaurantId, tableId, guestCount, guestName } = input;
    await verifyVenueOperator(restaurantId);

    const now = new Date();
    const endTime = new Date(now.getTime() + 90 * 60000); // 90 min default
    const qrCodeToken = `WALK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const reservation = await prisma.reservation.create({
      data: {
        restaurantId,
        tableId,
        guestName: guestName.trim() || "Walk-in Guest",
        guestPhone: "Walk-in",
        guestCount: Number(guestCount) || 2,
        startTime: now,
        endTime,
        status: "SEATED",
        qrCodeToken,
      },
    });

    revalidatePath("/manager/dashboard");
    revalidatePath("/host/dashboard");
    return { success: true, reservation };
  } catch (err: unknown) {
    console.error("Walk-in seating error:", err);
    const message = err instanceof Error ? err.message : "Failed to seat walk-in.";
    return { success: false, error: message };
  }
}

// 4. Manager password update action (for first login or password change)
export async function updateManagerPassword(newPassword: string) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Unauthorized: Please log in." };
    }

    const cleanPass = (newPassword || "").trim();
    if (cleanPass.length < 6) {
      return { success: false, error: "Password must be at least 6 characters long." };
    }

    const newHash = await hashPassword(cleanPass);
    await prisma.user.update({
      where: { id: session.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    });

    revalidatePath("/manager/dashboard");
    return { success: true, message: "Password updated successfully!" };
  } catch (err: unknown) {
    console.error("Update password error:", err);
    const message = err instanceof Error ? err.message : "Failed to update password.";
    return { success: false, error: message };
  }
}

// 5. Live Floor Polling Action for Host/Manager
export async function getLiveFloorStatus(restaurantId: string) {
  try {
    await verifyVenueOperator(restaurantId);

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        zones: {
          include: {
            tables: {
              where: { isActive: true },
            },
          },
        },
        reservations: {
          where: {
            status: { in: ["CONFIRMED", "SEATED"] },
          },
          orderBy: {
            startTime: "asc",
          },
        },
      },
    });

    if (!restaurant) {
      return { success: false, error: "Restaurant not found." };
    }

    const tablesWithStatus = [];

    for (const zone of restaurant.zones) {
      for (const table of zone.tables) {
        const activeRes = restaurant.reservations.find(
          (r) => r.tableId === table.id && (r.status === "CONFIRMED" || r.status === "SEATED")
        );

        let status: "VACANT" | "RESERVED" | "SEATED" = "VACANT";
        if (activeRes) {
          if (activeRes.status === "SEATED") {
            status = "SEATED";
          } else if (activeRes.status === "CONFIRMED") {
            status = "RESERVED";
          }
        }

        tablesWithStatus.push({
          id: table.id,
          label: table.label,
          minGuests: table.minGuests,
          maxGuests: table.maxGuests,
          zoneId: zone.id,
          zoneName: zone.name,
          status,
          activeReservation: activeRes
            ? {
                id: activeRes.id,
                guestName: activeRes.guestName,
                guestCount: activeRes.guestCount,
                startTime: activeRes.startTime,
                endTime: activeRes.endTime,
                specialRequests: activeRes.specialRequests,
              }
            : undefined,
        });
      }
    }

    return { success: true, tables: tablesWithStatus };
  } catch (err: unknown) {
    console.error("Live floor status error:", err);
    return { success: false, error: "Failed to fetch live floor status." };
  }
}