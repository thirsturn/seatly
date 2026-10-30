import { tool } from "ai";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { createSystemNotification } from "@/app/actions/notifications";

// Helper to safely parse JSON strings
function safeJsonParse<T>(jsonStr: string | null | undefined, fallback: T): T {
  if (!jsonStr) return fallback;
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    return fallback;
  }
}

// ─────────────────────────────────────────────────────────────
// TOOL 1: SEARCH DINING KNOWLEDGE (RAG: MENUS, POLICIES, REVIEWS)
// ─────────────────────────────────────────────────────────────
export const searchDiningKnowledge = tool({
  description:
    "Search restaurants in Nook using natural language query, dishes, ingredients, dietary flags (vegan, halal, gluten-free, peanut-free), policies (parking, pet-friendly, corkage), or diner vibes.",
  inputSchema: z.object({
    query: z
      .string()
      .optional()
      .describe("Food, dish name, ingredient, ambiance keyword e.g. 'pasta', 'truffle', 'sunset view', 'romantic'"),
    city: z.string().optional().describe("City filter e.g. 'Colombo', 'Kandy'"),
    cuisine: z.string().optional().describe("Cuisine type e.g. 'Italian', 'Sri Lankan', 'Cafe'"),
    dietary: z
      .object({
        isVegetarian: z.boolean().optional(),
        isVegan: z.boolean().optional(),
        isHalal: z.boolean().optional(),
        isGlutenFree: z.boolean().optional(),
        isDairyFree: z.boolean().optional(),
        isPeanutFree: z.boolean().optional(),
      })
      .optional()
      .describe("Dietary requirements and allergen safety preferences"),
    amenities: z
      .object({
        requiresParking: z.boolean().optional(),
        requiresPetFriendly: z.boolean().optional(),
        requiresCorkage: z.boolean().optional(),
      })
      .optional()
      .describe("Dining policies and amenity preferences"),
    vibe: z.string().optional().describe("Atmosphere or vibe e.g. 'romantic', 'sunset', 'quiet'"),
  }),
  execute: async ({ query, city, cuisine, dietary, amenities, vibe }) => {
    try {
      const q = query ? query.toLowerCase().trim() : "";

      // 1. Fetch approved restaurants with their full knowledge
      const restaurants = await prisma.restaurant.findMany({
        where: {
          status: "APPROVED",
          ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
          ...(cuisine ? { cuisine: { contains: cuisine, mode: "insensitive" } } : {}),
        },
        include: {
          menuCategories: {
            include: {
              menuItems: {
                where: { isAvailable: true },
              },
            },
          },
          policy: true,
          reviews: {
            take: 5,
            orderBy: { createdAt: "desc" },
            include: {
              user: {
                select: { name: true },
              },
            },
          },
          zones: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        take: 10,
      });

      if (restaurants.length === 0) {
        return {
          found: false,
          message: "No restaurants found matching the initial location or cuisine criteria.",
          results: [],
        };
      }

      // 2. Score and filter venues based on Menus, Policies, Dietary, and Vibes
      const scoredResults = restaurants
        .map((venue) => {
          let score = 0;
          const matchedHighlights: string[] = [];

          // All menu items across categories
          const allMenuItems = venue.menuCategories.flatMap((c) => c.menuItems);

          // Policy check
          const policy = venue.policy;
          if (amenities?.requiresParking) {
            if (policy?.hasParking) {
              score += 2;
              matchedHighlights.push(`🚗 Parking available: ${policy.parkingDetails || "On-site"}`);
            } else {
              score -= 5; // doesn't match requirement
            }
          }

          if (amenities?.requiresPetFriendly) {
            if (policy?.isPetFriendly) {
              score += 2;
              matchedHighlights.push(`🐾 Pet-Friendly: ${policy.petPolicyDetails || "Allowed"}`);
            } else {
              score -= 5;
            }
          }

          if (amenities?.requiresCorkage) {
            if (policy?.corkageFeeAllowed) {
              score += 2;
              matchedHighlights.push(`🍷 Corkage/BYOB permitted: ${policy.corkageFeeDetails || "Allowed"}`);
            } else {
              score -= 3;
            }
          }

          // Dietary matches
          let matchedDishes = allMenuItems;
          if (dietary?.isVegan) {
            matchedDishes = matchedDishes.filter((m) => m.isVegan);
            if (matchedDishes.length > 0) matchedHighlights.push(`🌿 ${matchedDishes.length} Vegan options available`);
          }
          if (dietary?.isVegetarian) {
            matchedDishes = matchedDishes.filter((m) => m.isVegetarian || m.isVegan);
            if (matchedDishes.length > 0) matchedHighlights.push(`🌱 Vegetarian dishes available`);
          }
          if (dietary?.isHalal) {
            matchedDishes = matchedDishes.filter((m) => m.isHalal);
            if (matchedDishes.length > 0) matchedHighlights.push(`🥩 Halal prepared options available`);
          }
          if (dietary?.isGlutenFree) {
            matchedDishes = matchedDishes.filter((m) => m.isGlutenFree);
            if (matchedDishes.length > 0) matchedHighlights.push(`🌾 Gluten-free options available`);
          }
          if (dietary?.isPeanutFree) {
            matchedDishes = matchedDishes.filter((m) => m.isPeanutFree);
            if (matchedDishes.length > 0) matchedHighlights.push(`🚫🥜 Peanut-free kitchen standards`);
          }

          // Query matching in dishes, descriptions, and ingredients
          if (q) {
            const queryMatches = allMenuItems.filter(
              (m) =>
                m.name.toLowerCase().includes(q) ||
                (m.description && m.description.toLowerCase().includes(q)) ||
                (m.ingredients && m.ingredients.toLowerCase().includes(q))
            );

            if (queryMatches.length > 0) {
              score += queryMatches.length * 2;
              matchedHighlights.push(
                `🍽️ Signature Dishes matching '${q}': ${queryMatches
                  .slice(0, 3)
                  .map((d) => `${d.name} (LKR ${d.price})`)
                  .join(", ")}`
              );
            }

            // Check in venue description & vibes
            if (venue.description.toLowerCase().includes(q) || venue.name.toLowerCase().includes(q)) {
              score += 3;
            }
          }

          // Review vibe matches
          const allConfirmedVibes: string[] = [];
          venue.reviews.forEach((r) => {
            const vibes = safeJsonParse<string[]>(r.confirmedVibes, []);
            allConfirmedVibes.push(...vibes);
          });

          if (vibe) {
            const vibeLower = vibe.toLowerCase();
            const matchingVibes = allConfirmedVibes.filter((v) => v.toLowerCase().includes(vibeLower));
            if (matchingVibes.length > 0) {
              score += 3;
              matchedHighlights.push(`✨ Vibe confirmed by diners: ${matchingVibes[0]}`);
            }
          }

          // Calculate average rating
          const avgRating =
            venue.reviews.length > 0
              ? (venue.reviews.reduce((acc, r) => acc + r.rating, 0) / venue.reviews.length).toFixed(1)
              : "5.0";

          return {
            restaurantId: venue.id,
            name: venue.name,
            slug: venue.slug,
            city: venue.city,
            cuisine: venue.cuisine,
            address: venue.address,
            slotDurationMinutes: venue.slotDurationMinutes,
            zones: venue.zones.map((z) => z.name),
            averageRating: `${avgRating} ★ (${venue.reviews.length} reviews)`,
            dressCode: policy?.dressCode || "Casual",
            amenities: {
              parking: policy?.hasParking ? policy.parkingDetails || "Available" : "No",
              petFriendly: policy?.isPetFriendly ? policy.petPolicyDetails || "Yes" : "No",
              corkage: policy?.corkageFeeAllowed ? policy.corkageFeeDetails || "Yes" : "No",
            },
            sampleMenuItems: allMenuItems.slice(0, 5).map((i) => ({
              name: i.name,
              price: `LKR ${i.price.toLocaleString()}`,
              ingredients: i.ingredients || undefined,
              dietary: [
                i.isVegetarian ? "Veg" : "",
                i.isVegan ? "Vegan" : "",
                i.isHalal ? "Halal" : "",
                i.isGlutenFree ? "Gluten-Free" : "",
                i.isPeanutFree ? "Peanut-Free" : "",
              ]
                .filter(Boolean)
                .join(", "),
            })),
            matchedHighlights,
            score,
          };
        })
        .filter((r) => r.score >= 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);

      return {
        found: scoredResults.length > 0,
        count: scoredResults.length,
        results: scoredResults,
      };
    } catch (err: unknown) {
      console.error("searchDiningKnowledge error:", err);
      return { found: false, error: "Failed to search restaurant knowledge base." };
    }
  },
});

// ─────────────────────────────────────────────────────────────
// TOOL 2: CHECK LIVE TABLE AVAILABILITY
// ─────────────────────────────────────────────────────────────
export const checkTableAvailability = tool({
  description:
    "Check available dining tables, zones (e.g. Indoor, Patio, Rooftop), and capacity for a specific restaurant on a given date and time.",
  inputSchema: z.object({
    restaurantId: z.string().describe("The ID or slug of the restaurant"),
    date: z.string().describe("Date in YYYY-MM-DD format (e.g. '2026-10-31')"),
    timeSlot: z.string().describe("Time in HH:mm 24-hour format (e.g. '19:30' or '20:00')"),
    guestCount: z.number().describe("Total number of guests / party size (1-30)"),
    preferredZone: z.string().optional().describe("Optional zone preference e.g. 'Rooftop', 'Patio', 'Indoor'"),
  }),
  execute: async ({ restaurantId, date, timeSlot, guestCount, preferredZone }) => {
    try {
      // 1. Resolve restaurant by ID or slug
      const restaurant = await prisma.restaurant.findFirst({
        where: {
          OR: [{ id: restaurantId }, { slug: restaurantId }],
          status: "APPROVED",
        },
        include: {
          zones: {
            include: {
              tables: {
                where: { isActive: true },
                orderBy: { minGuests: "asc" },
              },
            },
          },
        },
      });

      if (!restaurant) {
        return { available: false, error: "Restaurant not found or not approved." };
      }

      // 2. Compute slot start & end
      const [hours, minutes] = timeSlot.split(":").map(Number);
      const startTime = new Date(`${date}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00Z`);
      const slotDuration = restaurant.slotDurationMinutes || 90;
      const endTime = new Date(startTime.getTime() + slotDuration * 60000);

      // 3. Find conflicting active reservations
      const conflicts = await prisma.reservation.findMany({
        where: {
          restaurantId: restaurant.id,
          status: { in: ["CONFIRMED", "SEATED"] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        select: { tableId: true },
      });

      const bookedTableIds = new Set(conflicts.map((c) => c.tableId));

      // 4. Find all free tables that fit the guestCount
      const availableZones: {
        zoneId: string;
        zoneName: string;
        availableTables: {
          tableId: string;
          label: string;
          minGuests: number;
          maxGuests: number;
        }[];
      }[] = [];

      for (const zone of restaurant.zones) {
        // If preferredZone specified, filter loosely
        if (preferredZone && !zone.name.toLowerCase().includes(preferredZone.toLowerCase())) {
          continue;
        }

        const freeTables = zone.tables.filter(
          (t) => !bookedTableIds.has(t.id) && t.maxGuests >= guestCount && t.minGuests <= guestCount
        );

        if (freeTables.length > 0) {
          availableZones.push({
            zoneId: zone.id,
            zoneName: zone.name,
            availableTables: freeTables.map((t) => ({
              tableId: t.id,
              label: t.label,
              minGuests: t.minGuests,
              maxGuests: t.maxGuests,
            })),
          });
        }
      }

      const totalAvailable = availableZones.reduce((acc, z) => acc + z.availableTables.length, 0);

      if (totalAvailable === 0) {
        return {
          available: false,
          restaurantName: restaurant.name,
          date,
          timeSlot,
          guestCount,
          message: `No tables currently free for ${guestCount} guests on ${date} at ${timeSlot}. Suggest checking an earlier or later slot (e.g. 30-60 mins apart) or another zone.`,
        };
      }

      return {
        available: true,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        date,
        timeSlot,
        durationMinutes: slotDuration,
        guestCount,
        availableZones,
        bestRecommendedTable: availableZones[0].availableTables[0],
        message: `Great news! ${totalAvailable} table(s) available for ${guestCount} diners.`,
      };
    } catch (err: unknown) {
      console.error("checkTableAvailability error:", err);
      return { available: false, error: "Failed to verify table availability." };
    }
  },
});

// ─────────────────────────────────────────────────────────────
// TOOL 3: AUTONOMOUS TABLE RESERVATION & PASS DISPATCH
// ─────────────────────────────────────────────────────────────
export const bookTable = tool({
  description:
    "Complete and confirm a dining table reservation in Nook, generating an instant QR pass token and dispatching in-app notifications.",
  inputSchema: z.object({
    restaurantId: z.string().describe("Restaurant ID"),
    tableId: z.string().describe("Specific Table ID chosen from checkTableAvailability"),
    date: z.string().describe("Date in YYYY-MM-DD format"),
    timeSlot: z.string().describe("Time slot in HH:mm format"),
    guestCount: z.number().describe("Party size (number of guests)"),
    guestName: z.string().describe("Full name of the diner"),
    guestPhone: z.string().describe("Contact telephone number with digits"),
    specialRequests: z
      .string()
      .optional()
      .describe("Special dining notes e.g. 'Allergic to peanuts', 'Celebrating birthday'"),
    guestUserId: z.string().optional().describe("Logged in User ID if available"),
  }),
  execute: async ({
    restaurantId,
    tableId,
    date,
    timeSlot,
    guestCount,
    guestName,
    guestPhone,
    specialRequests,
    guestUserId,
  }) => {
    try {
      const cleanName = guestName.trim();
      const cleanPhone = guestPhone.trim();

      if (!cleanName || cleanName.length < 2) {
        return { success: false, error: "Please provide a valid full name for the booking." };
      }

      if (!cleanPhone || cleanPhone.replace(/\D/g, "").length < 7) {
        return { success: false, error: "Please provide a valid contact phone number." };
      }

      // 1. Fetch restaurant and table
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        include: {
          tables: {
            where: { id: tableId },
            include: { zone: true },
          },
        },
      });

      if (!restaurant) {
        return { success: false, error: "Restaurant not found." };
      }

      const table = restaurant.tables[0];
      if (!table) {
        return { success: false, error: "Selected table not found in this restaurant." };
      }

      // 2. Compute exact start & end time
      const [h, m] = timeSlot.split(":").map(Number);
      const startTime = new Date(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`);
      const slotMinutes = restaurant.slotDurationMinutes || 90;
      const endTime = new Date(startTime.getTime() + slotMinutes * 60000);

      // 3. Prevent double booking collision
      const conflicting = await prisma.reservation.findFirst({
        where: {
          tableId: table.id,
          status: { in: ["CONFIRMED", "SEATED"] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      });

      if (conflicting) {
        return {
          success: false,
          error: `Table "${table.label}" was just reserved by another diner for this time slot. Please choose another table or time.`,
        };
      }

      // 4. Generate unique secure QR Pass Token
      const qrCodeToken = `NOOK-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Date.now()
        .toString(36)
        .slice(-4)
        .toUpperCase()}`;

      // 5. Create reservation
      const reservation = await prisma.reservation.create({
        data: {
          restaurantId: restaurant.id,
          tableId: table.id,
          guestId: guestUserId || null,
          guestName: cleanName,
          guestPhone: cleanPhone,
          guestCount,
          specialRequests: specialRequests?.trim() || null,
          startTime,
          endTime,
          status: "CONFIRMED",
          qrCodeToken,
        },
      });

      // 6. Dispatch In-App Notifications
      try {
        // Diner notification
        if (guestUserId) {
          await createSystemNotification({
            userId: guestUserId,
            title: "Booking Confirmed! 🍽️",
            message: `Your reservation at ${restaurant.name} on ${date} at ${timeSlot} is confirmed. Pass Token: ${qrCodeToken}`,
            type: "BOOKING_CONFIRMED",
            link: "/bookings",
          });
        }

        // Restaurant Host notification
        if (restaurant.ownerId) {
          await createSystemNotification({
            userId: restaurant.ownerId,
            title: "New AI Table Booking 🛎️",
            message: `${cleanName} booked table "${table.label}" (${table.zone.name}) for ${guestCount} guests on ${date} at ${timeSlot}.`,
            type: "BOOKING_CONFIRMED",
            link: "/host/dashboard",
          });
        }

        // Manager notification
        if (restaurant.managerId && restaurant.managerId !== restaurant.ownerId) {
          await createSystemNotification({
            userId: restaurant.managerId,
            title: "New Guest Reservation 🛎️",
            message: `${cleanName} (${guestCount} guests) - ${date} at ${timeSlot}`,
            type: "BOOKING_CONFIRMED",
            link: "/manager/dashboard",
          });
        }
      } catch (notifErr) {
        console.error("Agent booking notification failed:", notifErr);
      }

      return {
        success: true,
        reservationId: reservation.id,
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        tableLabel: table.label,
        zoneName: table.zone.name,
        date,
        timeSlot,
        guestCount,
        guestName: cleanName,
        qrCodeToken,
        passUrl: `/bookings?id=${reservation.id}`,
        message: `Reservation confirmed for ${cleanName}! Table "${table.label}" (${table.zone.name}) at ${restaurant.name} on ${date} at ${timeSlot}.`,
      };
    } catch (err: unknown) {
      console.error("bookTable error:", err);
      return { success: false, error: err instanceof Error ? err.message : "Failed to create reservation." };
    }
  },
});

// ─────────────────────────────────────────────────────────────
// TOOL 4: GET RESTAURANT METRICS (FOR HOSTS & MANAGERS)
// ─────────────────────────────────────────────────────────────
export const getRestaurantMetrics = tool({
  description:
    "Get operational metrics for restaurants owned or managed by the user: total bookings today, seated diners, upcoming reservations, capacity utilization, and pending no-shows.",
  inputSchema: z.object({
    restaurantId: z.string().optional().describe("Specific restaurant ID (optional if user manages only one)"),
    date: z.string().optional().describe("Date in YYYY-MM-DD format (defaults to today)"),
  }),
  execute: async ({ restaurantId, date }) => {
    try {
      const todayStr = date || new Date().toISOString().split("T")[0];
      const startOfDay = new Date(`${todayStr}T00:00:00Z`);
      const endOfDay = new Date(`${todayStr}T23:59:59.999Z`);

      const whereClause: {
        id?: string;
      } = {};
      if (restaurantId) whereClause.id = restaurantId;

      const restaurants = await prisma.restaurant.findMany({
        where: whereClause,
        include: {
          tables: { where: { isActive: true } },
          zones: true,
          reservations: {
            where: {
              startTime: { gte: startOfDay, lte: endOfDay },
            },
            include: {
              table: true,
            },
          },
        },
        take: 5,
      });

      if (restaurants.length === 0) {
        return { success: false, message: "No matching restaurants found." };
      }

      const summaries = restaurants.map((r) => {
        const totalTables = r.tables.length;
        const totalSeats = r.tables.reduce((sum, t) => sum + t.maxGuests, 0);
        const dayReservations = r.reservations;

        const confirmed = dayReservations.filter((res) => res.status === "CONFIRMED");
        const seated = dayReservations.filter((res) => res.status === "SEATED");
        const completed = dayReservations.filter((res) => res.status === "COMPLETED");
        const noShows = dayReservations.filter((res) => res.status === "NO_SHOW");
        const cancelled = dayReservations.filter((res) => res.status === "CANCELLED");

        // Check overdue (> 15 mins late)
        const now = Date.now();
        const overdue = confirmed.filter((res) => now > new Date(res.startTime).getTime() + 15 * 60000);

        return {
          id: r.id,
          name: r.name,
          city: r.city,
          date: todayStr,
          totalTables,
          totalSeats,
          totalBookingsToday: dayReservations.length,
          confirmedCount: confirmed.length,
          seatedCount: seated.length,
          completedCount: completed.length,
          noShowsCount: noShows.length,
          cancelledCount: cancelled.length,
          overdueUnseatedCount: overdue.length,
          activeTablesCount: totalTables,
          zonesCount: r.zones.length,
        };
      });

      return {
        success: true,
        date: todayStr,
        restaurants: summaries,
      };
    } catch (err: unknown) {
      console.error("getRestaurantMetrics error:", err);
      return { success: false, error: err instanceof Error ? err.message : "Failed to load metrics." };
    }
  },
});

// ─────────────────────────────────────────────────────────────
// TOOL 5: QUICK GUEST CHECK-IN & NO-SHOW MANAGEMENT (FOR MANAGERS)
// ─────────────────────────────────────────────────────────────
export const manageGuestArrival = tool({
  description:
    "Check-in a diner by reservation ID or token, or mark an overdue diner as NO_SHOW to free table capacity immediately.",
  inputSchema: z.object({
    action: z.enum(["SEAT_GUEST", "MARK_NO_SHOW"]).describe("Whether to seat the guest or mark as no-show"),
    reservationId: z.string().describe("The ID of the reservation"),
  }),
  execute: async ({ action, reservationId }) => {
    try {
      const reservation = await prisma.reservation.findUnique({
        where: { id: reservationId },
        include: {
          restaurant: { select: { name: true, ownerId: true, managerId: true } },
          table: true,
        },
      });

      if (!reservation) {
        return { success: false, error: "Reservation not found." };
      }

      if (action === "SEAT_GUEST") {
        await prisma.reservation.update({
          where: { id: reservationId },
          data: { status: "SEATED" },
        });

        if (reservation.guestId) {
          await createSystemNotification({
            userId: reservation.guestId,
            title: "Welcome! You are Seated 🥂",
            message: `You are now checked in at ${reservation.restaurant.name}, Table ${reservation.table.label}. Enjoy your dining experience!`,
            type: "SEATED",
            link: "/bookings",
          });
        }

        return {
          success: true,
          status: "SEATED",
          message: `Guest ${reservation.guestName} has been checked in and seated at Table "${reservation.table.label}".`,
        };
      } else {
        await prisma.reservation.update({
          where: { id: reservationId },
          data: { status: "NO_SHOW" },
        });

        if (reservation.guestId) {
          await createSystemNotification({
            userId: reservation.guestId,
            title: "Reservation Marked No-Show ⚠️",
            message: `Your booking at ${reservation.restaurant.name} was marked as No-Show and Table ${reservation.table.label} was released.`,
            type: "SYSTEM",
            link: "/bookings",
          });
        }

        return {
          success: true,
          status: "NO_SHOW",
          message: `Reservation for ${reservation.guestName} marked as NO-SHOW. Table "${reservation.table.label}" has been freed immediately.`,
        };
      }
    } catch (err: unknown) {
      console.error("manageGuestArrival error:", err);
      return { success: false, error: err instanceof Error ? err.message : "Failed to execute guest arrival action." };
    }
  },
});
