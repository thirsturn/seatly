"use server";

import prisma from "@/lib/prisma";
import crypto from "crypto";
import { revalidatePath } from "next/cache";

export interface OnboardingInput {
  name: string;
  cuisine: string;
  city: string;
  address: string;
  description: string;
  photoUrl?: string;
  photos?: string[];
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
  selectedZones: string[]; // e.g. ["Indoor Dining", "Outdoor Patio"]
}

export async function createVenueOnboarding(input: OnboardingInput) {
  try {
    const { 
      name, 
      cuisine, 
      city, 
      address, 
      description, 
      photoUrl, 
      photos,
      openTime, 
      closeTime, 
      slotDurationMinutes, 
      selectedZones 
    } = input;

    if (!name.trim() || !cuisine.trim() || !city.trim()) {
      return { success: false, error: "Please fill in all required venue details." };
    }

    // 1. Generate clean URL slug
    let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const existingSlug = await prisma.restaurant.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
    }

    // 2. Associate with Host user (or default demo host)
    let host = await prisma.user.findFirst({
      where: { role: "HOST" },
    });

    if (!host) {
      host = await prisma.user.create({
        data: {
          email: `host-${crypto.randomBytes(3).toString("hex")}@seatly.com`,
          name: "Restaurant Owner",
          role: "HOST",
        },
      });
    }

    // 3. Prepare photos array JSON
    const validPhotos = (photos || []).map((p) => p.trim()).filter(Boolean);
    const photosArray =
      validPhotos.length > 0
        ? validPhotos
        : [
            photoUrl?.trim() ||
              "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
          ];

    // 4. Create Restaurant in PENDING_APPROVAL status
    const restaurant = await prisma.restaurant.create({
      data: {
        ownerId: host.id,
        name: name.trim(),
        slug,
        cuisine: cuisine.trim(),
        city: city.trim(),
        address: address.trim() || `${city} City Center`,
        description: description.trim() || "A wonderful dining experience with curated seating atmospheres.",
        photos: JSON.stringify(photosArray),
        slotDurationMinutes: Number(slotDurationMinutes) || 90,
        openingHours: JSON.stringify([
          { day: "Everyday", open: openTime || "11:00", close: closeTime || "22:00" },
        ]),
        status: "PENDING_APPROVAL",
        isFeatured: false,
      },
    });

    // 5. Pre-create selected seating zones and starter tables
    const zonesToCreate = selectedZones.length > 0 ? selectedZones : ["Main Dining"];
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
    return { success: true, restaurant };
  } catch (err: unknown) {
    console.error("Onboarding error:", err);
    const message = err instanceof Error ? err.message : "Failed to register venue.";
    return { success: false, error: message };
  }
}