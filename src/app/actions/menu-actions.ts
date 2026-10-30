"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// Helper: Ensure current user owns this restaurant (or is ADMIN)
async function verifyRestaurantOwnership(restaurantId: string) {
  const session = await getSession();
  if (!session || session.status === "SUSPENDED") {
    throw new Error("Unauthorized");
  }

  if (session.role === "ADMIN") {
    return { session, isAdmin: true };
  }

  const restaurant = await prisma.restaurant.findFirst({
    where: {
      id: restaurantId,
      ownerId: session.id,
    },
  });

  if (!restaurant) {
    throw new Error("You do not have permission to manage this restaurant");
  }

  return { session, isAdmin: false };
}

// ─────────────────────────────────────────────────────────────
// 1. MENU CATEGORY ACTIONS
// ─────────────────────────────────────────────────────────────

export async function createMenuCategory(data: { restaurantId: string; name: string }) {
  try {
    await verifyRestaurantOwnership(data.restaurantId);

    const name = data.name.trim();
    if (!name) {
      return { success: false, error: "Category name is required" };
    }

    const category = await prisma.menuCategory.create({
      data: {
        restaurantId: data.restaurantId,
        name,
      },
    });

    revalidatePath("/host/menu");
    return { success: true, category };
  } catch (error: unknown) {
    console.error("Failed to create menu category:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to create category" };
  }
}

export async function deleteMenuCategory(data: { categoryId: string; restaurantId: string }) {
  try {
    await verifyRestaurantOwnership(data.restaurantId);

    await prisma.menuCategory.delete({
      where: {
        id: data.categoryId,
        restaurantId: data.restaurantId,
      },
    });

    revalidatePath("/host/menu");
    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to delete menu category:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete category" };
  }
}

// ─────────────────────────────────────────────────────────────
// 2. MENU ITEM ACTIONS (WITH INGREDIENTS & ALLERGENS)
// ─────────────────────────────────────────────────────────────

export interface MenuItemInput {
  id?: string;
  restaurantId: string;
  menuCategoryId: string;
  name: string;
  description?: string;
  price: number;
  ingredients?: string;
  photoUrl?: string;
  isVegetarian?: boolean;
  isVegan?: boolean;
  isHalal?: boolean;
  isGlutenFree?: boolean;
  isDairyFree?: boolean;
  isPeanutFree?: boolean;
  isAvailable?: boolean;
}

export async function saveMenuItem(data: MenuItemInput) {
  try {
    await verifyRestaurantOwnership(data.restaurantId);

    const name = data.name.trim();
    if (!name) {
      return { success: false, error: "Item name is required" };
    }
    if (isNaN(data.price) || data.price < 0) {
      return { success: false, error: "Valid price is required" };
    }

    if (data.id) {
      // Update existing item
      const item = await prisma.menuItem.update({
        where: { id: data.id, restaurantId: data.restaurantId },
        data: {
          name,
          description: data.description?.trim() || null,
          price: Number(data.price),
          ingredients: data.ingredients?.trim() || null,
          photoUrl: data.photoUrl?.trim() || null,
          menuCategoryId: data.menuCategoryId,
          isVegetarian: Boolean(data.isVegetarian),
          isVegan: Boolean(data.isVegan),
          isHalal: Boolean(data.isHalal),
          isGlutenFree: Boolean(data.isGlutenFree),
          isDairyFree: Boolean(data.isDairyFree),
          isPeanutFree: data.isPeanutFree !== undefined ? Boolean(data.isPeanutFree) : true,
          isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
        },
      });

      revalidatePath("/host/menu");
      return { success: true, item };
    } else {
      // Create new item
      const item = await prisma.menuItem.create({
        data: {
          restaurantId: data.restaurantId,
          menuCategoryId: data.menuCategoryId,
          name,
          description: data.description?.trim() || null,
          price: Number(data.price),
          ingredients: data.ingredients?.trim() || null,
          photoUrl: data.photoUrl?.trim() || null,
          isVegetarian: Boolean(data.isVegetarian),
          isVegan: Boolean(data.isVegan),
          isHalal: Boolean(data.isHalal),
          isGlutenFree: Boolean(data.isGlutenFree),
          isDairyFree: Boolean(data.isDairyFree),
          isPeanutFree: data.isPeanutFree !== undefined ? Boolean(data.isPeanutFree) : true,
          isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
        },
      });

      revalidatePath("/host/menu");
      return { success: true, item };
    }
  } catch (error: unknown) {
    console.error("Failed to save menu item:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to save item" };
  }
}

export async function deleteMenuItem(data: { itemId: string; restaurantId: string }) {
  try {
    await verifyRestaurantOwnership(data.restaurantId);

    await prisma.menuItem.delete({
      where: {
        id: data.itemId,
        restaurantId: data.restaurantId,
      },
    });

    revalidatePath("/host/menu");
    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to delete menu item:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete item" };
  }
}

// ─────────────────────────────────────────────────────────────
// 3. RESTAURANT POLICIES & FAQS ACTIONS
// ─────────────────────────────────────────────────────────────

export interface RestaurantPolicyInput {
  restaurantId: string;
  hasParking: boolean;
  parkingDetails?: string;
  isPetFriendly: boolean;
  petPolicyDetails?: string;
  corkageFeeAllowed: boolean;
  corkageFeeDetails?: string;
  dressCode: string;
  faqs: { q: string; a: string }[];
}

export async function saveRestaurantPolicies(data: RestaurantPolicyInput) {
  try {
    await verifyRestaurantOwnership(data.restaurantId);

    const faqsJson = JSON.stringify(data.faqs || []);

    const policy = await prisma.restaurantPolicy.upsert({
      where: { restaurantId: data.restaurantId },
      create: {
        restaurantId: data.restaurantId,
        hasParking: Boolean(data.hasParking),
        parkingDetails: data.parkingDetails?.trim() || null,
        isPetFriendly: Boolean(data.isPetFriendly),
        petPolicyDetails: data.petPolicyDetails?.trim() || null,
        corkageFeeAllowed: Boolean(data.corkageFeeAllowed),
        corkageFeeDetails: data.corkageFeeDetails?.trim() || null,
        dressCode: data.dressCode || "Casual",
        faqs: faqsJson,
      },
      update: {
        hasParking: Boolean(data.hasParking),
        parkingDetails: data.parkingDetails?.trim() || null,
        isPetFriendly: Boolean(data.isPetFriendly),
        petPolicyDetails: data.petPolicyDetails?.trim() || null,
        corkageFeeAllowed: Boolean(data.corkageFeeAllowed),
        corkageFeeDetails: data.corkageFeeDetails?.trim() || null,
        dressCode: data.dressCode || "Casual",
        faqs: faqsJson,
      },
    });

    revalidatePath("/host/menu");
    return { success: true, policy };
  } catch (error: unknown) {
    console.error("Failed to save restaurant policies:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to save policies" };
  }
}
