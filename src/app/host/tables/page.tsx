import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import TableZoneBuilder, { ZoneWithTables } from "@/components/host/TableZoneBuilder";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { Store, Layers, SlidersHorizontal, LayoutGrid } from "lucide-react";

export const dynamic = "force-dynamic";

interface HostTablesPageProps {
  searchParams: Promise<{
    restaurantId?: string;
  }>;
}

export default async function HostTablesPage({ searchParams }: HostTablesPageProps) {
  const { restaurantId } = (await searchParams) || {};
  const session = await getSession();

  let whereClause = {};
  if (restaurantId) {
    whereClause = { id: restaurantId };
  } else if (session?.role === "HOST") {
    whereClause = { ownerId: session.id };
  }

  // Query host restaurant with zones and tables from database
  let restaurant = await prisma.restaurant.findFirst({
    where: whereClause,
    include: {
      zones: {
        include: {
          tables: {
            orderBy: {
              label: "asc",
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  if (!restaurant) {
    restaurant = await prisma.restaurant.findFirst({
      include: {
        zones: {
          include: {
            tables: {
              orderBy: {
                label: "asc",
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });
  }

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

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Host Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold mb-2">
              <Layers className="w-3.5 h-3.5" />
              Floor Plan & Table Builder
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {restaurant.name}
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Configure dining atmospheres, manage seating zones, and add custom tables with capacity limits.
            </p>
          </div>

          {/* Nav Switcher: Dashboard vs Tables */}
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-neutral-900 border border-neutral-800">
            <Link
              href="/host/dashboard"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Live Floorboard</span>
            </Link>
            <Link
              href="/host/tables"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-tangerine-500 text-black shadow-md shadow-tangerine-500/20"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Table Zones</span>
            </Link>
          </div>
        </div>

        {/* Interactive Zone & Table Builder Component */}
        <TableZoneBuilder
          restaurantId={restaurant.id}
          initialZones={restaurant.zones as ZoneWithTables[]}
        />

      </main>
    </div>
  );
}