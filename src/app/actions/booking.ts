// prevents race conditions and transactional integrity when double booking
"use server";

import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createSystemNotification } from "./notifications";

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

export async function getBookedTableIds(
  restaurantId: string,
  date: string,
  timeSlot: string
): Promise<{ success: boolean; bookedTableIds: string[]; error?: string }> {
  try {
    if (!restaurantId || !date || !timeSlot) {
      return { success: true, bookedTableIds: [] };
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { slotDurationMinutes: true },
    });

    if (!restaurant) {
      return { success: false, error: "Venue not found.", bookedTableIds: [] };
    }

    const startTime = new Date(`${date}T${timeSlot}:00Z`);
    if (isNaN(startTime.getTime())) {
      return { success: true, bookedTableIds: [] };
    }
    const durationMinutes = restaurant.slotDurationMinutes || 90;
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);

    const overlappingReservations = await prisma.reservation.findMany({
      where: {
        restaurantId,
        status: { in: ["CONFIRMED", "SEATED"] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
      select: {
        tableId: true,
      },
    });

    const bookedTableIds = Array.from(new Set(overlappingReservations.map((r) => r.tableId)));
    return { success: true, bookedTableIds };
  } catch (err: unknown) {
    console.error("Availability error:", err);
    return { success: false, bookedTableIds: [] };
  }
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

    // 0. Enforce authentication early
    const session = await getSession();
    if (!session) {
      return {
        success: false,
        error: "You must be signed in to create a reservation. Please sign in or create an account to proceed.",
      };
    }

    // 1. Fetch restaurant for slot duration
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      return { success: false, error: "Venue not found." };
    }

    // 2. Validate that the table strictly belongs to this restaurant and is active
    const table = await prisma.tableItem.findFirst({
      where: {
        id: tableId,
        restaurantId: restaurantId,
        isActive: true,
      },
      include: {
        zone: true,
      },
    });

    if (!table) {
      return {
        success: false,
        error: "The chosen table does not belong to this restaurant or is currently inactive.",
      };
    }

    if (guestCount > table.maxGuests) {
      return {
        success: false,
        error: `Selected table "${table.label}" can hold up to ${table.maxGuests} guests (you requested ${guestCount}). Please pick a larger table.`,
      };
    }

    // 3. Calculate startTime and endTime
    const startTime = new Date(`${date}T${timeSlot}:00Z`);
    const durationMinutes = restaurant.slotDurationMinutes || 90;
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);

    // 4. Generate cryptographically secure QR token
    const qrCodeToken = `SEAT-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    // 5. Atomic Double-Booking Prevention & Reservation Creation inside Serializable Transaction
    const reservation = await prisma.$transaction(
      async (tx) => {
        const overlappingReservation = await tx.reservation.findFirst({
          where: {
            tableId: tableId,
            status: { in: ["CONFIRMED", "SEATED"] },
            startTime: { lt: endTime },
            endTime: { gt: startTime },
          },
        });

        if (overlappingReservation) {
          throw new Error(
            `Table "${table.label}" was just booked by another diner for this time slot. Please choose another table or time.`
          );
        }

        return await tx.reservation.create({
          data: {
            restaurantId,
            tableId,
            guestId: session.id,
            startTime,
            endTime,
            guestCount,
            guestName: cleanName,
            guestPhone: cleanPhone,
            specialRequests: specialRequests ? specialRequests.trim() : null,
            status: "CONFIRMED",
            qrCodeToken,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    // Dispatch in-app notifications
    try {
      // 1. Notify the diner
      await createSystemNotification({
        userId: session.id,
        title: "Booking Confirmed! 🍽️",
        message: `Your reservation at ${restaurant.name} on ${date} at ${timeSlot} is confirmed. Pass Token: ${reservation.qrCodeToken}`,
        type: "BOOKING_CONFIRMED",
        link: "/bookings",
      });

      // 2. Notify restaurant host
      if (restaurant.ownerId) {
        await createSystemNotification({
          userId: restaurant.ownerId,
          title: "New Table Reservation 🛎️",
          message: `${cleanName} booked table "${table.label}" for ${guestCount} guests on ${date} at ${timeSlot}.`,
          type: "BOOKING_CONFIRMED",
          link: "/host/dashboard",
        });
      }

      // 3. Notify restaurant manager if assigned
      if (restaurant.managerId && restaurant.managerId !== restaurant.ownerId) {
        await createSystemNotification({
          userId: restaurant.managerId,
          title: "New Guest Reservation 🛎️",
          message: `${cleanName} (${guestCount} guests) - ${date} at ${timeSlot}`,
          type: "BOOKING_CONFIRMED",
          link: "/manager/dashboard",
        });
      }
    } catch (notifErr) {
      console.error("Failed to create in-app notification:", notifErr);
    }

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


// ─────────────────────────────────────────────────────────────
// NO-SHOW HANDLING: MARK RESERVATION AS NO-SHOW & RELEASE FLOOR
// ─────────────────────────────────────────────────────────────

export async function markReservationNoShow(reservationId: string) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "HOST" && session.role !== "MANAGER" && session.role !== "ADMIN")) {
      return { success: false, error: "Unauthorized: Only managers, hosts, or admins can mark no-shows." };
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        restaurant: {
          select: { id: true, name: true, ownerId: true, managerId: true },
        },
        table: {
          select: { label: true },
        },
      },
    });

    if (!reservation) {
      return { success: false, error: "Reservation not found." };
    }

    // Permission check for managers / hosts
    if (session.role !== "ADMIN") {
      const isOwner = reservation.restaurant.ownerId === session.id;
      const isManager = reservation.restaurant.managerId === session.id;
      if (!isOwner && !isManager) {
        return { success: false, error: "You do not have permission to manage reservations for this restaurant." };
      }
    }

    if (reservation.status === "NO_SHOW") {
      return { success: false, error: "Reservation is already marked as No-Show." };
    }

    if (reservation.status === "COMPLETED" || reservation.status === "SEATED") {
      return { success: false, error: "Cannot mark seated or completed diners as no-show." };
    }

    // 1. Update status to NO_SHOW (this frees the table immediately in live matrix)
    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "NO_SHOW" },
    });

    // 2. Notify the diner
    if (reservation.guestId) {
      try {
        await createSystemNotification({
          userId: reservation.guestId,
          title: "Reservation Marked as No-Show ⚠️",
          message: `Your booking at ${reservation.restaurant.name} for Table ${reservation.table.label} was marked as No-Show. The table has been released.`,
          type: "BOOKING_CANCELLED",
          link: "/bookings",
        });
      } catch (notifErr) {
        console.error("Failed to notify diner about no-show:", notifErr);
      }
    }

    revalidatePath("/manager/dashboard");
    revalidatePath("/host/dashboard");
    revalidatePath("/bookings");

    return {
      success: true,
      message: `Reservation for ${reservation.guestName} marked as No-Show. Table "${reservation.table.label}" is now vacant.`,
      reservation: updated,
    };
  } catch (err: unknown) {
    console.error("markReservationNoShow error:", err);
    return { success: false, error: err instanceof Error ? err.message : "Failed to mark as no-show." };
  }
}

// ─────────────────────────────────────────────────────────────
// AUTOMATED CRON / BATCH CHECK: PROCESS EXPIRED NO-SHOWS
// ─────────────────────────────────────────────────────────────

export async function autoProcessExpiredNoShows(restaurantId?: string) {
  try {
    const now = new Date();
    // Grace period threshold: 20 minutes past reservation startTime
    const graceThreshold = new Date(now.getTime() - 20 * 60000);

    const expiredReservations = await prisma.reservation.findMany({
      where: {
        ...(restaurantId ? { restaurantId } : {}),
        status: "CONFIRMED",
        startTime: { lt: graceThreshold },
      },
      include: {
        restaurant: {
          select: { name: true },
        },
        table: {
          select: { label: true },
        },
      },
    });

    if (expiredReservations.length === 0) {
      return { processedCount: 0, message: "No expired reservations found." };
    }

    // Batch update to NO_SHOW
    const ids = expiredReservations.map((r) => r.id);
    await prisma.reservation.updateMany({
      where: { id: { in: ids } },
      data: { status: "NO_SHOW" },
    });

    // Notify diners in background
    for (const res of expiredReservations) {
      if (res.guestId) {
        createSystemNotification({
          userId: res.guestId,
          title: "Booking Auto-Cancelled (No-Show) ⚠️",
          message: `Your table reservation at ${res.restaurant.name} was marked as No-Show after passing the grace period.`,
          type: "BOOKING_CANCELLED",
          link: "/bookings",
        }).catch(() => {});
      }
    }

    revalidatePath("/manager/dashboard");
    revalidatePath("/host/dashboard");

    return {
      processedCount: ids.length,
      message: `Successfully released ${ids.length} table(s) marked as No-Show.`,
    };
  } catch (err: unknown) {
    console.error("autoProcessExpiredNoShows error:", err);
    return { processedCount: 0, error: "Failed to process expired no-shows." };
  }
}
