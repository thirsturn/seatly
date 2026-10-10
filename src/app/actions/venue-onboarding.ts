"use server";

import prisma from "@/lib/prisma";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { sanitizeVibes } from "@/lib/vibes";

export interface OnboardingInput {
  name: string;
  cuisine: string;
  city: string;
  address: string;
  description: string;
  vibes?: string[]; // e.g. ["coffee", "patio", "work"]
  photoUrl?: string;
  photos?: string[];
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
  selectedZones: string[]; // e.g. ["Indoor Dining", "Outdoor Patio"]
}

// Strict time format validator (HH:MM)
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function createVenueOnboarding(input: OnboardingInput) {
  try {
    // 1. Strict Authentication & Role Check
    const session = await getSession();
    if (!session) {
      return { 
        success: false, 
        error: "Unauthorized: Please log in or create an account to register your restaurant." 
      };
    }

    if (session.status === "SUSPENDED") {
      return { 
        success: false, 
        error: "Forbidden: Your account has been suspended. Please contact platform support." 
      };
    }

    // Ensure user has or is granted HOST role
    let ownerId = session.id;
    if (session.role === "GUEST") {
      await prisma.user.update({
        where: { id: session.id },
        data: { role: "HOST" },
      });
    }

    // 2. Strict Input Sanitization & Validation
    const name = (input.name || "").trim().slice(0, 100);
    const cuisine = (input.cuisine || "").trim().slice(0, 60);
    const city = (input.city || "").trim().slice(0, 60);
    const address = (input.address || "").trim().slice(0, 200);
    const description = (input.description || "").trim().slice(0, 2000);

    if (name.length < 2 || cuisine.length < 2 || city.length < 2) {
      return { 
        success: false, 
        error: "Please provide a valid Restaurant Name, Cuisine, and City (at least 2 characters each)." 
      };
    }

    // Validate vibes strictly against whitelist
    const validatedVibes = sanitizeVibes(input.vibes);

    // Validate time inputs
    const openTime = TIME_REGEX.test(input.openTime) ? input.openTime : "11:00";
    const closeTime = TIME_REGEX.test(input.closeTime) ? input.closeTime : "22:00";

    // Validate slot duration
    const slotDurationMinutes = Math.min(Math.max(Number(input.slotDurationMinutes) || 90, 15), 360);

    // 3. Generate secure, clean URL slug
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "restaurant";
    
    let slug = baseSlug;
    const existingSlug = await prisma.restaurant.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`;
    }

    // 4. Validate & Sanitize Photos (max 8, enforce valid image URLs/paths)
    const rawPhotos = Array.isArray(input.photos) ? input.photos : [];
    if (input.photoUrl?.trim()) {
      rawPhotos.unshift(input.photoUrl.trim());
    }

    const validPhotos = rawPhotos
      .map((p) => (typeof p === "string" ? p.trim() : ""))
      .filter((p) => {
        return (
          p.startsWith("http://") ||
          p.startsWith("https://") ||
          p.startsWith("/uploads/") ||
          p.startsWith("data:image/")
        );
      })
      .slice(0, 8);

    const photosArray =
      validPhotos.length > 0
        ? validPhotos
        : [
            "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
          ];

    // 5. Create Restaurant in PENDING_APPROVAL status
    const restaurant = await prisma.restaurant.create({
      data: {
        ownerId,
        name,
        slug,
        cuisine,
        city,
        address: address || `${city} City Center`,
        description: description || "A wonderful dining experience with curated seating atmospheres.",
        photos: JSON.stringify(photosArray),
        vibes: JSON.stringify(validatedVibes),
        slotDurationMinutes,
        openingHours: JSON.stringify([
          { day: "Everyday", open: openTime, close: closeTime },
        ]),
        status: "PENDING_APPROVAL",
        isFeatured: false,
      },
    });

    // 6. Pre-create selected seating zones (sanitize zone names, max 10 zones)
    const rawZones = Array.isArray(input.selectedZones) ? input.selectedZones : [];
    const sanitizedZones = rawZones
      .map((z) => (typeof z === "string" ? z.trim().slice(0, 50) : ""))
      .filter(Boolean)
      .slice(0, 10);

    const zonesToCreate = sanitizedZones.length > 0 ? sanitizedZones : ["Main Dining Room"];

    for (const zoneName of zonesToCreate) {
      const zone = await prisma.tableZone.create({
        data: {
          restaurantId: restaurant.id,
          name: zoneName,
          description: `Seating in our ${zoneName.toLowerCase()} area.`,
        },
      });

      // Add 2 initial tables to each zone
      await prisma.tableItem.createMany({
        data: [
          {
            restaurantId: restaurant.id,
            zoneId: zone.id,
            label: `${zoneName.split(" ")[0]} Table 1`,
            minGuests: 2,
            maxGuests: 4,
            isActive: true,
          },
          {
            restaurantId: restaurant.id,
            zoneId: zone.id,
            label: `${zoneName.split(" ")[0]} Booth 2`,
            minGuests: 2,
            maxGuests: 6,
            isActive: true,
          },
        ],
      });
    }

    revalidatePath("/admin");
    revalidatePath("/host/dashboard");
    revalidatePath("/");
    return { success: true, restaurant };
  } catch (err: unknown) {
    console.error("Onboarding error:", err);
    const message = err instanceof Error ? err.message : "Failed to register venue.";
    return { success: false, error: message };
  }
}