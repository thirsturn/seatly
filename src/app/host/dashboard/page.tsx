import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import LiveFloorMatrix, { TableWithStatus } from "@/components/host/liveFloorMatrix";
import Link from "next/link";
import { Store, QrCode } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HostDashboardPage() {
  // Query the default demo host restaurant with zones and tables
  const restaurant = await prisma.restaurant.findFirst({
    include: {
      zones: {
        include: {
          tables: {
            where: { isActive: true },
          },
        },
      },
      reservations: {
        where: {
          status: { in: ["CONFIRMED", "SEATED"] },
        },
        orderBy: {
          startTime: "asc",
        },
      },
    },
  });

  if (!restaurant) {
    return (
      <div className="min-h-screen flex flex-col bg-black text-neutral-100">
        <NavBar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <Store className="w-12 h-12 text-neutral-600" />
          <h2 className="text-xl font-bold text-white">No restaurant found</h2>
          <p className="text-xs text-neutral-400">Please seed your database or onboard a venue first.</p>
        </div>
      </div>
    );
  }

  // 1. Prepare table data with real-time derived status
  const tablesWithStatus: TableWithStatus[] = [];

  for (const zone of restaurant.zones) {
    for (const table of zone.tables) {
      // Check if table currently has a SEATED or CONFIRMED reservation
      const activeRes = restaurant.reservations.find(
        (r) => r.tableId === table.id
      );

      let status: "VACANT" | "RESERVED" | "SEATED" = "VACANT";

      if (activeRes) {
        if (activeRes.status === "SEATED") {
          status = "SEATED";
        } else if (activeRes.status === "CONFIRMED") {
          status = "RESERVED";
        }
      }

      tablesWithStatus.push({
        id: table.id,
        label: table.label,
        minGuests: table.minGuests,
        maxGuests: table.maxGuests,
        zoneId: zone.id,
        zoneName: zone.name,
        status,
        activeReservation: activeRes
          ? {
              id: activeRes.id,
              guestName: activeRes.guestName,
              guestCount: activeRes.guestCount,
              startTime: activeRes.startTime,
              endTime: activeRes.endTime,
              specialRequests: activeRes.specialRequests,
            }
          : undefined,
      });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Host Header & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold mb-2">
              <Store className="w-3.5 h-3.5" />
              Live Host Floorboard
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {restaurant.name}
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Live table occupancy matrix, walk-in allocation, and check-in management.
            </p>
          </div>

          {/* Action Tools */}
          <div className="flex items-center gap-3">
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-bold transition-all"
            >
              <QrCode className="w-4 h-4 text-tangerine-400" />
              <span>Diner Passes</span>
            </Link>
          </div>
        </div>

        {/* The Live Floor Matrix */}
        <LiveFloorMatrix
          restaurantId={restaurant.id}
          zones={restaurant.zones.map((z) => ({ id: z.id, name: z.name }))}
          initialTables={tablesWithStatus}
        />

      </main>
    </div>
  );
}