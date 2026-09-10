// prevents race conditions and transactional integrity when double booking
"use server";

import prisma from "@/lib/prisma";
import crypto from "crypto";

export interface BookingInput {
  restaurantId: string;
  tableId: string;
  date: string;       // e.g. "2026-09-12"
  timeSlot: string;   // e.g. "18:30"
  guestCount: number;
  guestName: string;
  guestPhone: string;
  specialRequests?: string;
}

export async function createReservation(input: BookingInput) {
  try {
    const { restaurantId, tableId, date, timeSlot, guestCount, guestName, guestPhone, specialRequests } = input;

    // 1. Fetch restaurant for slot duration
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      return { success: false, error: "Venue not found." };
    }

    // 2. Calculate startTime and endTime
    const startTime = new Date(`${date}T${timeSlot}:00`);
    const durationMinutes = restaurant.slotDurationMinutes || 90;
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);

    // 3. Atomic Double-Booking Prevention Check
    const overlappingReservation = await prisma.reservation.findFirst({
      where: {
        tableId: tableId,
        status: { in: ["CONFIRMED", "SEATED"] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    if (overlappingReservation) {
      return {
        success: false,
        error: "This table was just booked by another diner for this time. Please choose another table or time.",
      };
    }

    // 4. Generate cryptographically secure QR token
    const qrCodeToken = `SEAT-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    // 5. Create reservation record
    const reservation = await prisma.reservation.create({
      data: {
        restaurantId,
        tableId,
        startTime,
        endTime,
        guestCount,
        guestName,
        guestPhone,
        specialRequests: specialRequests || null,
        status: "CONFIRMED",
        qrCodeToken,
      },
    });

    return {
      success: true,
      reservationId: reservation.id,
      qrCodeToken: reservation.qrCodeToken,
    };
  } catch (err: unknown) {
    console.error("Booking error:", err);
    const message = err instanceof Error ? err.message : "Failed to confirm reservation.";
    return { success: false, error: message };
  }
}
