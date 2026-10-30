import { streamText, isStepCount } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  searchDiningKnowledge,
  checkTableAvailability,
  bookTable,
  getRestaurantMetrics,
  manageGuestArrival,
} from "@/lib/agent/tools";

export const maxDuration = 60; // 60 seconds timeout for agent reasoning

// Fallback search when external AI key is not yet configured in .env
async function generateDatabaseFallbackResponse(userPrompt: string, role: string, userId?: string): Promise<string> {
  const promptLower = userPrompt.toLowerCase();

  // If HOST or MANAGER role asking for stats, performance, overdue, check-in, or reservations
  const isHostOrManagerQuery =
    role === "HOST" ||
    role === "MANAGER" ||
    role === "ADMIN" ||
    promptLower.includes("overdue") ||
    promptLower.includes("late") ||
    promptLower.includes("arrival") ||
    promptLower.includes("stat") ||
    promptLower.includes("performance") ||
    promptLower.includes("metric") ||
    promptLower.includes("occupancy") ||
    promptLower.includes("no-show") ||
    promptLower.includes("check in");

  if (isHostOrManagerQuery && (role === "HOST" || role === "MANAGER" || role === "ADMIN")) {
    const todayStr = new Date().toISOString().split("T")[0];
    const startOfDay = new Date(`${todayStr}T00:00:00Z`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999Z`);

    const whereClause: {
      ownerId?: string;
      managerId?: string;
    } = {};
    if (role === "HOST" && userId) whereClause.ownerId = userId;
    if (role === "MANAGER" && userId) whereClause.managerId = userId;

    const managedRestaurants = await prisma.restaurant.findMany({
      where: whereClause,
      include: {
        tables: { where: { isActive: true }, include: { zone: true } },
        zones: { include: { tables: { where: { isActive: true } } } },
        menuCategories: { include: { menuItems: true } },
        policy: true,
        reservations: {
          where: { startTime: { gte: startOfDay, lte: endOfDay } },
          include: { table: true },
        },
      },
    });

    if (managedRestaurants.length > 0) {
      const now = Date.now();

      // 1. SPECIFIC CHECK: Overdue arrivals
      if (promptLower.includes("overdue") || promptLower.includes("late")) {
        const overdueList: string[] = [];
        managedRestaurants.forEach((venue) => {
          const confirmed = venue.reservations.filter((r) => r.status === "CONFIRMED");
          const overdue = confirmed.filter((res) => now > new Date(res.startTime).getTime() + 15 * 60000);

          if (overdue.length > 0) {
            overdue.forEach((res) => {
              const start = new Date(res.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              overdueList.push(`• **${res.guestName}** (${res.guestCount} guests) — Scheduled for **${start}** at Table **${res.table.label}**`);
            });
          }
        });

        if (overdueList.length === 0) {
          return [
            `✅ **All clear!** There are currently **no overdue arrivals** (>15 minutes late) for your tables today.`,
            `All booked guests have either arrived/been seated or their reservation has not yet exceeded the 15-minute grace period.`,
            `\nYou can track live table status directly on your dashboard.`,
          ].join("\n");
        } else {
          return [
            `⚠️ **Overdue Reservations Alert (>15 minutes late):**`,
            ...overdueList,
            `\nWould you like me to flag any of these bookings as **No-Show** to immediately free up their table for walk-ins?`,
          ].join("\n");
        }
      }

      // 2. SPECIFIC CHECK: How to check in or mark no-show instructions
      if (promptLower.includes("check in") || promptLower.includes("check-in")) {
        return [
          `🛎️ **Guest Check-In Guide:**`,
          `1. **Via Dashboard**: On your Manager Dashboard, locate the diner's reservation card under "Today's Reservations" and click the **"Mark Seated"** button.`,
          `2. **Via QR Scanner**: Ask the diner for their digital pass QR code and use the top navigation "Scan Pass" camera to verify and seat them instantly.`,
          `3. **Automatic table release**: Seating the diner updates table status to "Occupied" in real-time.`,
        ].join("\n");
      }

      if (promptLower.includes("no-show") || promptLower.includes("noshow")) {
        return [
          `⚠️ **No-Show Policy & Management:**`,
          `• Guests have a **15-minute grace period** after their reservation start time.`,
          `• If they fail to arrive, an **"OVERDUE"** badge appears on their reservation card.`,
          `• Click **"Mark No-Show"** on the card to immediately cancel the pass, alert the diner, and return the table to "Vacant" for walk-ins.`,
        ].join("\n");
      }

      // 3. SPECIFIC CHECK: Table capacity and zone distribution (for Hosts)
      if (promptLower.includes("capacity") || promptLower.includes("zone") || promptLower.includes("distribution")) {
        const zoneDetails = managedRestaurants.map((venue) => {
          const zoneBreakdowns = venue.zones.map((z) => {
            const tableCount = z.tables.length;
            const seatSum = z.tables.reduce((sum, t) => sum + t.maxGuests, 0);
            return `    - **${z.name} Zone**: ${tableCount} tables (${seatSum} total seats)`;
          });

          const totalTables = venue.tables.length;
          const totalSeats = venue.tables.reduce((sum, t) => sum + t.maxGuests, 0);

          return [
            `🪑 **${venue.name}** (${venue.city}) Seating Distribution:`,
            `  - Total Floor Capacity: **${totalTables} active tables** / **${totalSeats} total seats**`,
            ...zoneBreakdowns,
          ].join("\n");
        });

        return [
          `Here is the table capacity and zone distribution for your venue(s):\n`,
          zoneDetails.join("\n\n"),
          `\nTip: You can edit zones and tables at any time in **Host > Table Matrix**.`,
        ].join("\n");
      }

      // 4. SPECIFIC CHECK: Menu dishes, ingredients, allergen flags
      if (promptLower.includes("menu") || promptLower.includes("dish") || promptLower.includes("allergen") || promptLower.includes("signature")) {
        const menuDetails = managedRestaurants.map((venue) => {
          const allItems = venue.menuCategories.flatMap((c) => c.menuItems);
          const veganCount = allItems.filter((i) => i.isVegan).length;
          const halalCount = allItems.filter((i) => i.isHalal).length;
          const glutenFreeCount = allItems.filter((i) => i.isGlutenFree).length;
          const peanutFreeCount = allItems.filter((i) => i.isPeanutFree).length;

          const topDishes = allItems
            .slice(0, 4)
            .map((i) => `    - **${i.name}** (LKR ${i.price}) ${i.isVegan ? "🌿 Vegan" : ""} ${i.isGlutenFree ? "🌾 GF" : ""}`)
            .join("\n");

          return [
            `🍽️ **${venue.name}** Menu & Allergen Profile:`,
            `  - Total Active Items: **${allItems.length} dishes** across ${venue.menuCategories.length} categories`,
            `  - Dietary Flags: 🌿 ${veganCount} Vegan • 🥩 ${halalCount} Halal • 🌾 ${glutenFreeCount} Gluten-Free • 🚫🥜 ${peanutFreeCount} Peanut-Safe`,
            topDishes ? `  - Featured Dishes:\n${topDishes}` : "",
          ]
            .filter(Boolean)
            .join("\n");
        });

        return [
          `Here is your menu and dietary compliance overview:\n`,
          menuDetails.join("\n\n"),
          `\nTip: You can update prices and dietary tags under **Host > Menu & Policy Manager**.`,
        ].join("\n");
      }

      // 5. SPECIFIC CHECK: Parking, Corkage and Venue Policies
      if (promptLower.includes("policy") || promptLower.includes("parking") || promptLower.includes("corkage") || promptLower.includes("pet")) {
        const policyDetails = managedRestaurants.map((venue) => {
          const p = venue.policy;
          return [
            `🚗 **${venue.name}** Operating Policies:`,
            `  - Parking: ${p?.hasParking ? `✅ Available (${p.parkingDetails || "On-site"})` : "🚗 Street Parking"}`,
            `  - Pet-Friendly: ${p?.isPetFriendly ? `🐾 Pets Welcome (${p.petPolicyDetails || "Outdoor & patio allowed"})` : "🚫 No pets"}`,
            `  - Corkage / BYOB: ${p?.corkageFeeAllowed ? `🍷 Allowed (${p.corkageFeeDetails || "Corkage fee applies"})` : "🚫 Outside beverages prohibited"}`,
            `  - Dress Code: 👔 ${p?.dressCode || "Casual"}`,
          ].join("\n");
        });

        return [
          `Here are your current dining policies & guest amenities:\n`,
          policyDetails.join("\n\n"),
          `\nTip: Diners see these policies directly in the Concierge search and venue page.`,
        ].join("\n");
      }

      // 6. GENERAL METRICS & RESERVATION STATS (Default for Host / Manager metrics)
      const summaries = managedRestaurants.map((venue) => {
        const reservations = venue.reservations;
        const confirmed = reservations.filter((r) => r.status === "CONFIRMED");
        const seated = reservations.filter((r) => r.status === "SEATED");
        const noShows = reservations.filter((r) => r.status === "NO_SHOW");
        const overdue = confirmed.filter((res) => now > new Date(res.startTime).getTime() + 15 * 60000);
        const totalTables = venue.tables.length;
        const totalSeats = venue.tables.reduce((sum, t) => sum + t.maxGuests, 0);

        return [
          `📊 **${venue.name}** (${venue.city}) — Today's Floor Summary:`,
          `  - Active Tables: **${totalTables} tables** (${totalSeats} total seats)`,
          `  - Today's Bookings: **${reservations.length} total**`,
          `  - Seated Diners: **${seated.length}**`,
          `  - Upcoming Confirmed: **${confirmed.length}**`,
          overdue.length > 0 ? `  - ⚠️ Overdue (>15m late): **${overdue.length}**` : `  - Overdue (>15m late): 0 (All on time)`,
          `  - No-Shows: **${noShows.length}**`,
        ].join("\n");
      });

      return [
        `Here is your ${role === "HOST" ? "Host Portfolio" : "Manager Floor"} briefing for today:\n`,
        summaries.join("\n\n"),
        `\nTip: You can manage reservations directly on your dashboard or ask me to check in guests or flag no-shows!`,
      ].join("\n");
    }
  }

  // Detect amenities and intents
  const wantsPet = promptLower.includes("pet") || promptLower.includes("dog") || promptLower.includes("cat");
  const wantsParking = promptLower.includes("parking") || promptLower.includes("car");
  const wantsCorkage = promptLower.includes("corkage") || promptLower.includes("byob");
  const wantsVegan = promptLower.includes("vegan");
  const wantsHalal = promptLower.includes("halal");
  const wantsGlutenFree = promptLower.includes("gluten");
  const wantsPeanutFree = promptLower.includes("peanut");

  // Clean prompt for general text search
  const cleanPrompt = promptLower
    .replace(/restaurants?|venues?|spots?|places?|in|at|find|show|me|is|there|any|with|for|a|an|the/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Extract candidate search terms
  const searchWords = cleanPrompt ? cleanPrompt.split(" ").filter((w) => w.length > 2) : [];

  // 1. Query approved restaurants
  const allVenues = await prisma.restaurant.findMany({
    where: {
      status: "APPROVED",
      ...(wantsPet ? { policy: { isPetFriendly: true } } : {}),
      ...(wantsParking ? { policy: { hasParking: true } } : {}),
      ...(wantsCorkage ? { policy: { corkageFeeAllowed: true } } : {}),
    },
    include: {
      menuCategories: {
        include: {
          menuItems: { where: { isAvailable: true } },
        },
      },
      policy: true,
      zones: {
        include: {
          tables: { where: { isActive: true } },
        },
      },
    },
    take: 10,
  });

  // Filter or rank based on dietary and query keywords
  let matchedVenues = allVenues;

  if (wantsPet) {
    // Also include venues that have 'pet' in their vibes JSON even if policy record isn't filled
    const petVibeVenues = await prisma.restaurant.findMany({
      where: {
        status: "APPROVED",
        vibes: { contains: "pet", mode: "insensitive" },
      },
      include: {
        menuCategories: {
          include: {
            menuItems: { where: { isAvailable: true } },
          },
        },
        policy: true,
        zones: {
          include: {
            tables: { where: { isActive: true } },
          },
        },
      },
      take: 10,
    });

    const combinedMap = new Map();
    [...matchedVenues, ...petVibeVenues].forEach((v) => combinedMap.set(v.id, v));
    matchedVenues = Array.from(combinedMap.values());
  }

  // If search words exist (e.g. city "kandy" or cuisine "italian"), filter further if matches found
  if (searchWords.length > 0) {
    const wordMatches = matchedVenues.filter((venue) => {
      const targetStr = `${venue.name} ${venue.city} ${venue.cuisine} ${venue.vibes} ${venue.description}`.toLowerCase();
      return searchWords.some((word) => targetStr.includes(word));
    });

    if (wordMatches.length > 0) {
      matchedVenues = wordMatches;
    }
  }

  // Dietary filter
  if (wantsVegan) {
    matchedVenues = matchedVenues.filter((v) =>
      v.menuCategories.some((c) => c.menuItems.some((m) => m.isVegan))
    );
  }
  if (wantsHalal) {
    matchedVenues = matchedVenues.filter((v) =>
      v.menuCategories.some((c) => c.menuItems.some((m) => m.isHalal))
    );
  }
  if (wantsGlutenFree) {
    matchedVenues = matchedVenues.filter((v) =>
      v.menuCategories.some((c) => c.menuItems.some((m) => m.isGlutenFree))
    );
  }
  if (wantsPeanutFree) {
    matchedVenues = matchedVenues.filter((v) =>
      v.menuCategories.some((c) => c.menuItems.some((m) => m.isPeanutFree))
    );
  }

  if (matchedVenues.length === 0) {
    const popularVenues = await prisma.restaurant.findMany({
      where: { status: "APPROVED" },
      select: { name: true, city: true, cuisine: true },
      take: 3,
    });

    const suggestions = popularVenues
      .map((v) => `• **${v.name}** (${v.cuisine} in ${v.city})`)
      .join("\n");

    return [
      `I couldn't find any approved venues matching "${userPrompt}".`,
      `Here are some popular dining spots on Nook:`,
      suggestions,
      `\nWould you like me to check table availability for any of these venues?`,
    ].join("\n");
  }

  const results = matchedVenues.slice(0, 4).map((venue) => {
    const items = venue.menuCategories.flatMap((c) => c.menuItems);
    const sampleDishes =
      items.length > 0
        ? `  - Signature dishes: ${items
            .slice(0, 3)
            .map((i) => `${i.name} (LKR ${i.price})`)
            .join(", ")}`
        : "";
    const parkingInfo = venue.policy?.hasParking
      ? `🚗 Parking: ${venue.policy.parkingDetails || "Available"}`
      : "🚗 Parking: Street Parking";
    const isPet = venue.policy?.isPetFriendly || venue.vibes.includes("pet");
    const petInfo = isPet
      ? `🐾 Pet-Friendly: ${venue.policy?.petPolicyDetails || "Pets Welcome"}`
      : "";
    const amenities = [parkingInfo, petInfo].filter(Boolean).join(" • ");
    const zones = venue.zones.map((z) => z.name).join(", ");

    return [
      `• **${venue.name}** — *${venue.cuisine}* in **${venue.city}**`,
      `  - Address: ${venue.address}`,
      `  - Seating Zones: ${zones || "Main Dining Area"}`,
      amenities ? `  - Amenities: ${amenities}` : "",
      sampleDishes,
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    `Here are the dining spots matching your request:\n`,
    results.join("\n\n"),
    `\nTo check live table availability, tell me your preferred date, time (e.g., tomorrow 8:00 PM), and number of guests!`,
  ].join("\n");
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: "Invalid request: messages array is required." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const lastMessage = messages[messages.length - 1];
    const userPrompt = lastMessage?.content || "";

    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY;

    // 1. Get current logged in user (if any) to assist personalized bookings
    const session = await getSession();
    const role = session?.role || "GUEST";

    // If external AI key is not yet provided, gracefully answer from live database in 100% English!
    if (!apiKey) {
      const fallbackText = await generateDatabaseFallbackResponse(userPrompt, role, session?.id);
      return new Response(fallbackText, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    let userRoleInstructions = "";
    if (role === "HOST") {
      userRoleInstructions = `
The user is a RESTAURANT HOST (Owner):
- Name: "${session?.name}", Host ID: "${session?.id}".
- Help them oversee restaurant performance, view booking metrics, table layouts, menu details, and policies.
- You have access to "getRestaurantMetrics" to summarize today's reservations, seated counts, and table occupancy across their venues.`;
    } else if (role === "MANAGER") {
      userRoleInstructions = `
The user is a RESTAURANT MANAGER (Floor Operations):
- Name: "${session?.name}", Manager ID: "${session?.id}".
- Help them run floor operations, monitor today's incoming table reservations, check in arrived diners, and flag no-shows after the 15-minute grace period.
- You have access to "getRestaurantMetrics" and "manageGuestArrival" (seat diner or mark no-show).`;
    } else {
      userRoleInstructions = session
        ? `The user is an Authenticated Diner (Guest): Name: "${session.name}", Email: "${session.email}", User ID: "${session.id}".`
        : `The user is a Guest Diner: Not signed in yet. Politely ask for their name and contact phone number when booking.`;
    }

    // 2. Configure Google Generative AI
    const google = createGoogleGenerativeAI({ apiKey });

    // 3. System Prompt for Nook Concierge Agent - STRICTLY ENGLISH
    const systemPrompt = `
You are "Nook Concierge", the official intelligent table booking and hospitality assistant for the Nook platform.

STRICT LANGUAGE RULE:
- ALL your responses, explanations, greetings, and confirmations MUST be in clear, natural, and polite ENGLISH.
- Never output raw errors or stack traces to the user.

Current Context:
- Today's date is: ${new Date().toISOString().split("T")[0]}
- ${userRoleInstructions}

Your Capabilities & Tools:
1. "searchDiningKnowledge":
   - Use this to search restaurants by dishes, ingredients, dietary needs (isVegan, isVegetarian, isHalal, isGlutenFree, isPeanutFree), policies (requiresParking, requiresPetFriendly, requiresCorkage), or diner vibes (sunset view, romantic, cozy).
   - Gives you real menus, ingredients, parking/pet policies, and diner reviews.

2. "checkTableAvailability":
   - Use this to check live table availability, capacity, and seating zones (Rooftop, Patio, Indoor) for a specific restaurant on a date and time.
   - Always run this tool before finalizing a booking.

3. "bookTable":
   - Use this to reserve the table once the diner confirms their intention.
   - Requires: restaurantId, tableId, date (YYYY-MM-DD), timeSlot (HH:mm), guestCount, guestName, and guestPhone.
   - When confirmed, share the confirmation details, the generated QR Token, and provide the direct pass link: "/bookings?id=<reservationId>".

4. "getRestaurantMetrics" (For Hosts & Managers):
   - Access real-time booking statistics, seated counts, and occupancy for owned or managed restaurants.

5. "manageGuestArrival" (For Managers):
   - Check-in/seat diners or flag overdue reservations as NO_SHOW to free table capacity.

Behavioral Guidelines:
- Role Awareness: Adapt your tone and focus depending on whether the user is a Diner, a Restaurant Host, or a Restaurant Manager.
- Politeness: Welcome users with a warm, refined hospitality tone.
- Dietary Safety: If a diner mentions an allergy (e.g. peanuts, gluten), always check and highlight peanut-free or gluten-free options and assure them of safety.
- Booking confirmation: Before calling "bookTable", ensure you have restaurant & table, date & time, number of guests, guest name and phone.
- Formatting: Format dishes, prices (in LKR), addresses, and table zones using clean Markdown bullet points and bold text so it is easy to read.
`.trim();

    // 4. Stream response with multi-step tool calls
    const result = streamText({
      model: google("gemini-2.5-flash"),
      system: systemPrompt,
      messages,
      tools: {
        searchDiningKnowledge,
        checkTableAvailability,
        bookTable,
        getRestaurantMetrics,
        manageGuestArrival,
      },
      stopWhen: isStepCount(6),
    });

    return result.toTextStreamResponse();
  } catch (error: unknown) {
    console.error("Nook Concierge Agent Error:", error);
    // Never show ugly raw developer errors; provide a polite, helpful English response
    return new Response(
      "I'm temporarily experiencing connectivity issues with the AI network. You can explore our live dining venues directly on the explore feed or try asking again in a moment.",
      {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      }
    );
  }
}
