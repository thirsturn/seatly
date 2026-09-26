"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";

async function requireAdmin(){
  const session = await getSession();
  if (!session || session.role !== "ADMIN" || session.status === "SUSPENDED") {
    throw new Error("Unauthorized: Super Admin privilages required...");
  }
  return session;
}

// 1. Approve, Reject, or Suspend a Venue
export async function updateVenueStatus(
  restaurantId: string,
  status: "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "SUSPENDED"
) {
  try {
    await requireAdmin();
    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: { status },
    });

    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true, venue: updated };
  } catch (err: unknown) {
    console.error("Update venue status error:", err);
    const message = err instanceof Error ? err.message : "Failed to update venue status.";
    return { success: false, error: message };
  }
}

// 2. Toggle Featured Badge (gives it priority on the Explore Feed)
export async function toggleVenueFeatured(restaurantId: string, isFeatured: boolean) {
  try {
    await requireAdmin();
    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: { isFeatured },
    });

    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true, venue: updated };
  } catch (err: unknown) {
    console.error("Toggle featured error:", err);
    const message = err instanceof Error ? err.message : "Failed to toggle featured state.";
    return { success: false, error: message };
  }
}

// 3. Update User Role (GUEST <-> HOST <-> ADMIN)
export async function updateUserRole(userId: string, role: string) {
  try {
    await requireAdmin();
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
    });

    revalidatePath("/admin");
    return { success: true, user: updated };
  } catch (err: unknown) {
    console.error("Update user role error:", err);
    const message = err instanceof Error ? err.message : "Failed to update user role.";
    return { success: false, error: message };
  }
}

// 4. Suspend or Activate a User
export async function updateUserStatus(userId: string, status: "ACTIVE" | "SUSPENDED") {
  try {
    await requireAdmin();
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
    });

    revalidatePath("/admin");
    return { success: true, user: updated };
  } catch (err: unknown) {
    console.error("Update user status error:", err);
    const message = err instanceof Error ? err.message : "Failed to update user status.";
    return { success: false, error: message };
  }
}