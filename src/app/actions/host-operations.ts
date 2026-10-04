"use server";

import prisma from "@/lib/prisma";
import crypto from "crypto";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// Helper to verify caller is the authorized venue owner (strictly Host role)
async function verifyRestaurantOwnership(restaurantId: string) {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: Please sign in to manage tables.");
  }

  if (session.role === "ADMIN") {
    throw new Error("Forbidden: Super Admins cannot modify table seating or perform host operations.");
  }

  if (session.role !== "HOST") {
    throw new Error("Forbidden: Only Restaurant Hosts can perform table seating operations.");
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { ownerId: true },
  });

  if (!restaurant || restaurant.ownerId !== session.id) {
    throw new Error("Forbidden: You do not own or manage this restaurant.");
  }

  return session;
}

// 1. Seat a booked guest CONFIRMED -> SEATED
export async function seatGuest(reservationId: string) {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { restaurantId: true, status: true },
    });

    if (!reservation) {
      return { success: false, error: "Reservation not found." };
    }

    await verifyRestaurantOwnership(reservation.restaurantId);

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "SEATED" },
    });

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

    await verifyRestaurantOwnership(reservation.restaurantId);

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "COMPLETED" },
    });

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
    await verifyRestaurantOwnership(restaurantId);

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

    revalidatePath("/host/dashboard");
    return { success: true, reservation };
  } catch (err: unknown) {
    console.error("Walk-in seating error:", err);
    const message = err instanceof Error ? err.message : "Failed to seat walk-in.";
    return { success: false, error: message };
  }
}