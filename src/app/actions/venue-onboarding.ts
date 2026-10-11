"use server";

import prisma from "@/lib/prisma";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { sanitizeVibes } from "@/lib/vibes";

export interface ConfiguredTableInput {
  label: string;
  minGuests: number;
  maxGuests: number;
}

export interface ConfiguredZoneInput {
  name: string;
  description?: string;
  tables?: ConfiguredTableInput[];
}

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
  selectedZones?: string[]; // legacy fallback
  configuredZones?: ConfiguredZoneInput[]; // unique custom zones & tables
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
    const ownerId = session.id;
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

    // 6. Pre-create custom seating zones & tables unique to this restaurant
    if (Array.isArray(input.configuredZones) && input.configuredZones.length > 0) {
      const sanitizedConfiguredZones = input.configuredZones
        .filter((z) => z && typeof z.name === "string" && z.name.trim().length > 0)
        .slice(0, 15);

      for (const zoneInput of sanitizedConfiguredZones) {
        const zoneName = zoneInput.name.trim().slice(0, 50);
        const zoneDesc = (zoneInput.description || `Seating in our ${zoneName.toLowerCase()} area.`).trim().slice(0, 200);

        const zone = await prisma.tableZone.create({
          data: {
            restaurantId: restaurant.id,
            name: zoneName,
            description: zoneDesc,
          },
        });

        // Add custom tables if configured
        const tablesInput = Array.isArray(zoneInput.tables) ? zoneInput.tables : [];
        if (tablesInput.length > 0) {
          const sanitizedTables = tablesInput
            .filter((t) => t && typeof t.label === "string" && t.label.trim().length > 0)
            .slice(0, 50)
            .map((t, idx) => {
              const label = t.label.trim().slice(0, 30);
              const minGuests = Math.max(1, Math.min(Number(t.minGuests) || 2, 20));
              const maxGuests = Math.max(minGuests, Math.min(Number(t.maxGuests) || 4, 50));
              return {
                restaurantId: restaurant.id,
                zoneId: zone.id,
                label: label || `${zoneName.split(" ")[0]} T${idx + 1}`,
                minGuests,
                maxGuests,
                isActive: true,
              };
            });

          if (sanitizedTables.length > 0) {
            await prisma.tableItem.createMany({
              data: sanitizedTables,
            });
          }
        } else {
          // Default starter tables if zone was added without table list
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
      }
    } else {
      // Fallback: Legacy selectedZones array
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