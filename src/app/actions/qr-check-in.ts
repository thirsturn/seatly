"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createSystemNotification } from "@/app/actions/notifications";

export interface CheckInResult {
  success: boolean;
  error?: string;
  reservation?: {
    id: string;
    guestName: string;
    guestCount: number;
    startTime: Date;
    tableId: string;
    tableLabel: string;
    zoneName: string;
    specialRequests?: string | null;
  };
}

export async function verifyAndCheckInToken(token: string): Promise<CheckInResult> {
  try {
    const session = await getSession();
    if (!session || (session.role !== "HOST" && session.role !== "MANAGER" && session.role !== "ADMIN")) {
      return {
        success: false,
        error: "Unauthorized: Only Restaurant Managers and Hosts can scan and check in diner passes.",
      };
    }

    const cleanToken = token.trim().toUpperCase();

    if (!cleanToken) {
      return { success: false, error: "Please enter or scan a valid token." };
    }

    // 1. Find reservation by dynamic QR token
    const reservation = await prisma.reservation.findUnique({
      where: { qrCodeToken: cleanToken },
      include: {
        restaurant: {
          select: { name: true },
        },
        table: {
          include: {
            zone: true,
          },
        },
      },
    });

    if (!reservation) {
      return { success: false, error: `Invalid QR token: "${cleanToken}". No reservation found.` };
    }

    // 2. Tenant isolation: Host or Manager must manage the reservation's venue
    if (session.role !== "ADMIN") {
      const isAuthorizedVenue = await prisma.restaurant.findFirst({
        where: {
          id: reservation.restaurantId,
          OR: [
            { ownerId: session.id },
            { managerId: session.id },
          ],
        },
        select: { id: true },
      });

      if (!isAuthorizedVenue) {
        return {
          success: false,
          error: "Unauthorized: You do not manage the restaurant associated with this diner reservation.",
        };
      }
    }

    // 3. Handle already seated or cancelled states
    if (reservation.status === "SEATED") {
      return {
        success: false,
        error: `Guest "${reservation.guestName}" is already checked in at ${reservation.table.label}.`,
      };
    }

    if (reservation.status === "CANCELLED") {
      return {
        success: false,
        error: `This reservation for "${reservation.guestName}" was cancelled.`,
      };
    }

    // 3. Update reservation status to SEATED
    const updated = await prisma.reservation.update({
      where: { id: reservation.id },
      data: { status: "SEATED" },
    });

    // 4. Send In-App Notification to guest
    try {
      if (reservation.guestId) {
        const restaurantName = reservation.restaurant?.name || "the venue";
        await createSystemNotification({
          userId: reservation.guestId,
          title: "Checked In & Seated! 🎉",
          message: `Welcome to ${restaurantName}! You are seated at ${reservation.table.label} (${reservation.table.zone.name}). Enjoy your dining!`,
          type: "SEATED",
          link: "/bookings",
        });
      }
    } catch (notifErr) {
      console.error("Failed to dispatch check-in notification:", notifErr);
    }

    return {
      success: true,
      reservation: {
        id: updated.id,
        guestName: reservation.guestName,
        guestCount: reservation.guestCount,
        startTime: reservation.startTime,
        tableId: reservation.table.id,
        tableLabel: reservation.table.label,
        zoneName: reservation.table.zone.name,
        specialRequests: reservation.specialRequests,
      },
    };
  } catch (err: unknown) {
    console.error("QR Check-in error:", err);
    const message = err instanceof Error ? err.message : "Failed to verify check-in token.";
    return { success: false, error: message };
  }
}