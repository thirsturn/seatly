"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { createSystemNotification } from "@/app/actions/notifications";

export interface SubmitReviewInput {
  restaurantId: string;
  rating: number;
  comment: string;
  confirmedVibes?: string[];
  reservationId?: string;
}

export async function submitRestaurantReview(data: SubmitReviewInput) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Please log in to leave a review." };
    }

    if (!data.rating || data.rating < 1 || data.rating > 5) {
      return { success: false, error: "Rating must be between 1 and 5 stars." };
    }

    const comment = data.comment?.trim();
    if (!comment || comment.length < 5) {
      return { success: false, error: "Review comment must be at least 5 characters long." };
    }

    // Check if reservationId already has a review
    if (data.reservationId) {
      const existing = await prisma.review.findUnique({
        where: { reservationId: data.reservationId },
      });
      if (existing) {
        return { success: false, error: "You have already reviewed this reservation." };
      }
    }

    const review = await prisma.review.create({
      data: {
        restaurantId: data.restaurantId,
        userId: session.id,
        rating: Math.round(data.rating),
        comment,
        confirmedVibes: JSON.stringify(data.confirmedVibes || []),
        reservationId: data.reservationId || null,
      },
    });

    // Notify restaurant owner
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: data.restaurantId },
      select: { slug: true, name: true, ownerId: true },
    });

    if (restaurant?.ownerId && restaurant.ownerId !== session.id) {
      try {
        await createSystemNotification({
          userId: restaurant.ownerId,
          title: "New Diner Review! ⭐",
          message: `${session.name || "A diner"} left a ${review.rating}-star review for ${restaurant.name}: "${comment.substring(0, 50)}..."`,
          type: "INFO",
          link: `/venue/${restaurant.slug}`,
        });
      } catch (notifErr) {
        console.error("Failed to notify restaurant owner:", notifErr);
      }
    }

    if (restaurant?.slug) {
      revalidatePath(`/venue/${restaurant.slug}`);
    }

    return { success: true, review };
  } catch (error: unknown) {
    console.error("Failed to submit review:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to submit review.",
    };
  }
}
