"use server";

import prisma from "@/lib/prisma";

export async function cancelReservation(reservationId: string) {
  try {
    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "CANCELLED" },
    });

    return { success: true, reservation: updated };
  } catch (err: unknown) {
    console.error("Cancel reservation error:", err);
    const message = err instanceof Error ? err.message : "Failed to cancel reservation.";
    return { success: false, error: message };
  }
}