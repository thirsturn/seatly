"use server"

import prisma from "@/lib/prisma"
import crypto from "crypto";

// 1. Seat a booked guest CONFIRMED -> SEATED
export async function seatGuest(reservationId: string) {
  try {
    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "SEATED" },
    });
    return { success: true, reservation: updated };
  } catch (err: unknown) {
    console.error("Seat guest error:", err);
    const message = err instanceof Error ? err.message : "Failed to seat guest.";
    return { success: false, error: message };
  }
}

// 2. Clear table upon dining completion (SEATED -> VACATED)
export async function clearTable(reservationId: string) {
  try {
    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "COMPLETED" },
    });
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
    const now = new Date();
    const endTime = new Date(now.getTime() + 90 * 60000); // 90 min default
    const qrCodeToken = `WALK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const reservation = await prisma.reservation.create({
      data: {
        restaurantId,
        tableId,
        guestName: guestName || "Walk-in Guest",
        guestPhone: "Walk-in",
        guestCount,
        startTime: now,
        endTime,
        status: "SEATED",
        qrCodeToken,
      },
    });
    return { success: true, reservation };
  } catch (err: unknown) {
    console.error("Walk-in seating error:", err);
    const message = err instanceof Error ? err.message : "Failed to seat walk-in.";
    return { success: false, error: message };
  }
}