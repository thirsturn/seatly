"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// Centralized ownership verification for Table Builder
async function verifyRestaurantOwnership(restaurantId: string) {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: Please sign in to manage floor plans.");
  }

  if (session.role === "ADMIN") {
    throw new Error("Forbidden: Super Admins cannot configure restaurant floor plans or tables. This is restricted to Hosts.");
  }

  if (session.role !== "HOST") {
    throw new Error("Forbidden: Only Restaurant Hosts can modify table layouts.");
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { ownerId: true },
  });

  if (!restaurant || restaurant.ownerId !== session.id) {
    throw new Error("Forbidden: You do not have permission to modify this restaurant's tables.");
  }

  return session;
}

// 1. Create a new Dining Zone (e.g. Patio, Rooftop)
export async function createZone(input: {
  restaurantId: string;
  name: string;
  description?: string;
}) {
  try {
    const { restaurantId, name, description } = input;
    await verifyRestaurantOwnership(restaurantId);

    if (!name || !name.trim()) {
      return { success: false, error: "Zone name is required." };
    }

    const zone = await prisma.tableZone.create({
      data: {
        restaurantId,
        name: name.trim(),
        description: description?.trim() || null,
      },
    });

    revalidatePath("/host/tables");
    revalidatePath("/host/dashboard");
    return { success: true, zone };
  } catch (err: unknown) {
    console.error("Create zone error:", err);
    const message = err instanceof Error ? err.message : "Failed to create zone.";
    return { success: false, error: message };
  }
}

// 2. Delete a Dining Zone (and its associated tables)
export async function deleteZone(zoneId: string) {
  try {
    const zone = await prisma.tableZone.findUnique({
      where: { id: zoneId },
      select: { restaurantId: true },
    });

    if (!zone) {
      return { success: false, error: "Zone not found." };
    }

    await verifyRestaurantOwnership(zone.restaurantId);

    await prisma.tableZone.delete({
      where: { id: zoneId },
    });

    revalidatePath("/host/tables");
    revalidatePath("/host/dashboard");
    return { success: true };
  } catch (err: unknown) {
    console.error("Delete zone error:", err);
    const message = err instanceof Error ? err.message : "Failed to delete zone.";
    return { success: false, error: message };
  }
}

// 3. Create a new Custom Table inside a Zone
export async function createTable(input: {
  restaurantId: string;
  zoneId: string;
  label: string;
  minGuests: number;
  maxGuests: number;
}) {
  try {
    const { restaurantId, zoneId, label, minGuests, maxGuests } = input;
    await verifyRestaurantOwnership(restaurantId);

    if (!label || !label.trim()) {
      return { success: false, error: "Table label is required (e.g. Booth 4)." };
    }
    if (minGuests > maxGuests) {
      return { success: false, error: "Minimum guests cannot exceed maximum capacity." };
    }

    // Verify that the zone belongs to this specific restaurant
    const zone = await prisma.tableZone.findUnique({
      where: { id: zoneId },
      select: { restaurantId: true },
    });

    if (!zone || zone.restaurantId !== restaurantId) {
      return { success: false, error: "Target zone does not belong to this restaurant." };
    }

    const table = await prisma.tableItem.create({
      data: {
        restaurantId,
        zoneId,
        label: label.trim(),
        minGuests: Number(minGuests),
        maxGuests: Number(maxGuests),
        isActive: true,
      },
    });

    revalidatePath("/host/tables");
    revalidatePath("/host/dashboard");
    return { success: true, table };
  } catch (err: unknown) {
    console.error("Create table error:", err);
    const message = err instanceof Error ? err.message : "Failed to create table.";
    return { success: false, error: message };
  }
}

// 4. Toggle table active/maintenance state
export async function toggleTableActive(tableId: string, isActive: boolean) {
  try {
    const table = await prisma.tableItem.findUnique({
      where: { id: tableId },
      select: { restaurantId: true },
    });

    if (!table) {
      return { success: false, error: "Table not found." };
    }

    await verifyRestaurantOwnership(table.restaurantId);

    const updated = await prisma.tableItem.update({
      where: { id: tableId },
      data: { isActive },
    });

    revalidatePath("/host/tables");
    revalidatePath("/host/dashboard");
    return { success: true, table: updated };
  } catch (err: unknown) {
    console.error("Toggle table error:", err);
    const message = err instanceof Error ? err.message : "Failed to toggle table.";
    return { success: false, error: message };
  }
}

// 5. Delete a Table
export async function deleteTable(tableId: string) {
  try {
    const table = await prisma.tableItem.findUnique({
      where: { id: tableId },
      select: { restaurantId: true },
    });

    if (!table) {
      return { success: false, error: "Table not found." };
    }

    await verifyRestaurantOwnership(table.restaurantId);

    await prisma.tableItem.delete({
      where: { id: tableId },
    });

    revalidatePath("/host/tables");
    revalidatePath("/host/dashboard");
    return { success: true };
  } catch (err: unknown) {
    console.error("Delete table error:", err);
    const message = err instanceof Error ? err.message : "Failed to delete table.";
    return { success: false, error: message };
  }
}