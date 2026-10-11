import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: restaurantId } = await params;
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");
    const timeSlot = searchParams.get("timeSlot");

    if (!restaurantId || !date || !timeSlot) {
      return NextResponse.json({ success: true, bookedTableIds: [] }, {
        headers: { "Cache-Control": "no-store, max-age=0" }
      });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { slotDurationMinutes: true },
    });

    if (!restaurant) {
      return NextResponse.json(
        { success: false, error: "Venue not found.", bookedTableIds: [] },
        { status: 404, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const startTime = new Date(`${date}T${timeSlot}:00Z`);
    if (isNaN(startTime.getTime())) {
      return NextResponse.json({ success: true, bookedTableIds: [] }, {
        headers: { "Cache-Control": "no-store, max-age=0" }
      });
    }
    const durationMinutes = restaurant.slotDurationMinutes || 90;
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);

    const overlappingReservations = await prisma.reservation.findMany({
      where: {
        restaurantId,
        status: { in: ["CONFIRMED", "SEATED"] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
      select: {
        tableId: true,
      },
    });

    const bookedTableIds = Array.from(new Set(overlappingReservations.map((r) => r.tableId)));

    return NextResponse.json(
      { success: true, bookedTableIds },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: unknown) {
    console.error("Availability API route error:", err);
    return NextResponse.json(
      { success: false, bookedTableIds: [] },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
