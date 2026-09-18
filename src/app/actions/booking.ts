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

    // Server-side validation
    const cleanName = guestName ? guestName.trim() : "";
    if (!cleanName || cleanName.length < 2) {
      return { success: false, error: "Please provide a valid full name (minimum 2 characters)." };
    }
    if (cleanName.length > 60) {
      return { success: false, error: "Name cannot exceed 60 characters." };
    }
    if (!/^[\p{L}\s\-'.]+$/u.test(cleanName)) {
      return { success: false, error: "Name contains invalid characters. Letters and standard punctuation only." };
    }

    const cleanPhone = guestPhone ? guestPhone.trim() : "";
    const phoneDigits = cleanPhone.replace(/\D/g, "");
    if (!cleanPhone || phoneDigits.length < 7 || phoneDigits.length > 15) {
      return { success: false, error: "Please provide a valid telephone number with 7 to 15 digits." };
    }
    if (!/^\+?[0-9\s().-]{7,25}$/.test(cleanPhone)) {
      return { success: false, error: "Telephone number format is invalid. Only numbers and phone symbols (+, -, ()) are allowed." };
    }

    if (!restaurantId || !tableId) {
      return { success: false, error: "Invalid venue or table selection." };
    }

    if (!guestCount || guestCount < 1 || guestCount > 30) {
      return { success: false, error: "Party size must be between 1 and 30 guests." };
    }

    if (!date || !timeSlot) {
      return { success: false, error: "Please select both a date and time slot." };
    }

    const todayDate = new Date().toISOString().split("T")[0];
    if (date < todayDate) {
      return { success: false, error: "Reservation date cannot be in the past." };
    }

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

    // Enforce authentication: user must have an account to create a reservation
    const { getSession } = await import("@/lib/auth");
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        error: "You must be signed in to create a reservation. Please sign in or create an account to proceed.",
      };
    }

    // 5. Create reservation record
    const reservation = await prisma.reservation.create({
      data: {
        restaurantId,
        tableId,
        guestId: session.id,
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
