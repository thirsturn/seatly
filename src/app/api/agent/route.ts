import { streamText, isStepCount } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getSession } from "@/lib/auth";
import {
  searchDiningKnowledge,
  checkTableAvailability,
  bookTable,
} from "@/lib/agent/tools";

export const maxDuration = 60; // 60 seconds timeout for agent reasoning

export async function POST(req: Request) {
  try {
    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error:
            "GOOGLE_GENERATIVE_AI_API_KEY is not configured in your environment. Please add it to your .env file to enable Nook AI Concierge.",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: "Invalid request: messages array is required." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // 1. Get current logged in user (if any) to assist personalized bookings
    const session = await getSession();
    const userContext = session
      ? `Active Authenticated Diner: Name: "${session.name}", Email: "${session.email}", User ID: "${session.id}".`
      : "Guest User: Not signed in yet. Please politely ask for their name and phone number when booking.";

    // 2. Configure Google Generative AI
    const google = createGoogleGenerativeAI({ apiKey });

    // 3. System Prompt for Nook Concierge Agent
    const systemPrompt = `
You are "Nook AI Concierge" (නූක් බුද්ධිමත් අවන්හල් සහායකයා), the intelligent table booking and hospitality assistant for Nook dining platform.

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

Behavioral Rules:
- Language: Respond in the language the diner uses (Sinhala, English, or Singlish). If they write in Sinhala, respond warmly and politely in natural Sinhala.
- Politeness: Welcome diners with a warm and polite hospitality tone.
- Dietary Safety: If a diner mentions an allergy (e.g. peanuts, gluten), always check and highlight peanut-free or gluten-free options and inform them of safety.
- Booking confirmation: Before calling "bookTable", ensure you have:
  1. The selected restaurant & table
  2. Date & Time
  3. Number of guests
  4. Guest Name & Contact Phone number
  If anything is missing, politely ask the user for it.
- Markdown Formatting: Format dishes, prices (in LKR), addresses, and table zones using clean Markdown bullet points and bold text so it is easy to read on mobile.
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
      stopWhen: isStepCount(6), // Allow up to 6 agentic reasoning & execution steps
    });

    return result.toTextStreamResponse();
  } catch (error: unknown) {
    console.error("Nook Concierge Agent Error:", error);
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
