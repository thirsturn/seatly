"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { createSystemNotification } from "@/app/actions/notifications";

export async function cancelReservation(reservationId: string) {
  try {
    // 1. Authenticate user
    const session = await getSession();
    if (!session) {
      return { success: false, error: "You must be signed in to manage reservations." };
    }

    if (!reservationId || typeof reservationId !== "string") {
      return { success: false, error: "Invalid reservation ID." };
    }

    // 2. Fetch target reservation and its restaurant owner
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        restaurant: {
          select: { ownerId: true, name: true, managerId: true },
        },
      },
    });

    if (!reservation) {
      return { success: false, error: "Reservation not found." };
    }

    // 3. Authorization Check:
    // Only the Diner who booked it, the Restaurant Host who owns the venue, or a Super Admin can cancel
    const isGuest = reservation.guestId === session.id;
    const isHost = reservation.restaurant?.ownerId === session.id;
    const isAdmin = session.role === "ADMIN";

    if (!isGuest && !isHost && !isAdmin) {
      return {
        success: false,
        error: "Unauthorized: You do not have permission to cancel this reservation.",
      };
    }

    // 4. State Validation (Prevent cancelling already finished or cancelled reservations)
    if (reservation.status === "CANCELLED") {
      return { success: false, error: "This reservation is already cancelled." };
    }

    if (reservation.status === "COMPLETED") {
      return { success: false, error: "Cannot cancel a completed dining session." };
    }

    // 5. Update Status
    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "CANCELLED" },
    });

    // 6. Send In-App Notifications
    try {
      const restaurantName = reservation.restaurant?.name || "the restaurant";

      // If guest cancelled, notify host
      if (reservation.restaurant?.ownerId && reservation.restaurant.ownerId !== session.id) {
        await createSystemNotification({
          userId: reservation.restaurant.ownerId,
          title: "Reservation Cancelled ❌",
          message: `Booking for ${reservation.guestName} (${reservation.guestCount} guests) at ${restaurantName} was cancelled.`,
          type: "BOOKING_CANCELLED",
          link: "/host/dashboard",
        });
      }

      // If host or admin cancelled, notify guest
      if (reservation.guestId && reservation.guestId !== session.id) {
        await createSystemNotification({
          userId: reservation.guestId,
          title: "Reservation Cancelled ❌",
          message: `Your reservation at ${restaurantName} was cancelled.`,
          type: "BOOKING_CANCELLED",
          link: "/bookings",
        });
      }
    } catch (notifErr) {
      console.error("Failed to dispatch cancel notification:", notifErr);
    }

    // Revalidate affected pages
    revalidatePath("/bookings");
    revalidatePath("/host/dashboard");

    return { success: true, reservation: updated };
  } catch (err: unknown) {
    console.error("Cancel reservation error:", err);
    const message = err instanceof Error ? err.message : "Failed to cancel reservation.";
    return { success: false, error: message };
  }
}