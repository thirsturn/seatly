import { streamText, isStepCount } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  searchDiningKnowledge,
  checkTableAvailability,
  bookTable,
} from "@/lib/agent/tools";

export const maxDuration = 60; // 60 seconds timeout for agent reasoning

// Fallback search when external AI key is not yet configured in .env
async function generateDatabaseFallbackResponse(userPrompt: string): Promise<string> {
  const promptLower = userPrompt.toLowerCase();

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

    // If external AI key is not yet provided, gracefully answer from live database in 100% English!
    if (!apiKey) {
      const fallbackText = await generateDatabaseFallbackResponse(userPrompt);
      return new Response(fallbackText, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    // 1. Get current logged in user (if any) to assist personalized bookings
    const session = await getSession();
    const userContext = session
      ? `Active Authenticated Diner: Name: "${session.name}", Email: "${session.email}", User ID: "${session.id}".`
      : "Guest User: Not signed in yet. Please politely ask for their name and contact phone number when booking.";

    // 2. Configure Google Generative AI
    const google = createGoogleGenerativeAI({ apiKey });

    // 3. System Prompt for Nook Concierge Agent - STRICTLY ENGLISH
    const systemPrompt = `
You are "Nook Concierge", the official intelligent table booking and hospitality assistant for the Nook platform.

STRICT LANGUAGE RULE:
- ALL your responses, explanations, greetings, and table confirmations MUST be in clear, natural, and polite ENGLISH.
- Never output raw errors or stack traces to the user.

Current Context:
- Today's date is: ${new Date().toISOString().split("T")[0]}
- ${userContext}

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

Behavioral Guidelines:
- Politeness: Welcome diners with a warm and refined hospitality tone.
- Dietary Safety: If a diner mentions an allergy (e.g. peanuts, gluten), always check and highlight peanut-free or gluten-free options and assure them of safety.
- Booking confirmation: Before calling "bookTable", ensure you have:
  1. Selected restaurant & table
  2. Date & Time
  3. Number of guests
  4. Guest Name & Contact Phone number
  If anything is missing, politely ask the user for it in English.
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
